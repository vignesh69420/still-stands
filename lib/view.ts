import type { EveMessage } from "eve/react";
import type { CallOutput, FindOutput, NoVerdictOutput, RouteOutput, Verdict, VerdictOutput } from "./case";
import { serviceName } from "./catalogue";
import { movesIn } from "./switches";

/** Turns what the agent did into what the page draws. Pure, so a recording is drawn exactly like a live check. */

export type StepState = "running" | "done" | "failed";

interface Told<Kind extends string, Output> {
  readonly id: string;
  readonly kind: Kind;
  readonly state: StepState;
  /** The service this step is about, when it is about one. */
  readonly service: string | null;
  /** What the agent asked for, in its words. */
  readonly ask: string;
  readonly output: Output | null;
  readonly problem: string | null;
}

export type Step =
  | { readonly id: string; readonly kind: "switch"; readonly service: string; readonly off: boolean }
  | Told<"find", FindOutput>
  | Told<"route", RouteOutput>
  | Told<"call", CallOutput>
  | Told<"verdict", VerdictOutput>
  | Told<"none", NoVerdictOutput>;

export interface Pillar {
  readonly key: string;
  readonly service: string;
  /** reading: it answered, and no verdict rests on it yet. */
  readonly state: "reading" | "holding" | "out";
  readonly method: string;
  readonly path: string;
  /** The web page the quote is from, when the service searched the web. */
  readonly page: string | null;
  readonly quote: string | null;
  readonly says: string | null;
  readonly reads: "for" | "against" | null;
  readonly at: string;
  readonly text: string;
}

export type Standing = Verdict | "idle" | "checking" | "collapsed" | "stopped";

/** What the check took, counted from the steps on the page. */
export interface Work {
  readonly searches: number;
  readonly calls: number;
  /** Different services that were called. */
  readonly services: number;
  /** Calls that brought an error instead of a reply. */
  readonly failed: number;
  /** Notes Produck learned about a route, read by the agent. */
  readonly quirks: number;
  /** Verdicts the code turned down. */
  readonly refused: number;
}

export interface CaseView {
  readonly claim: string | null;
  readonly steps: readonly Step[];
  readonly off: ReadonlySet<string>;
  /** Two places under the slab, or three. Null is a place still waiting for a source. */
  readonly places: readonly (Pillar | null)[];
  readonly standing: Standing;
  readonly finding: string | null;
  readonly doing: string | null;
  /** Sources knocked out from under a verdict, after which the agent reached another one. */
  readonly survived: number;
  readonly work: Work;
}

type ToolPart = Extract<EveMessage["parts"][number], { type: "tool" }>;

const KINDS = {
  find_service: "find",
  read_route: "route",
  call_service: "call",
  give_verdict: "verdict",
  no_verdict: "none",
} as const;

const textOf = (message: EveMessage): string =>
  message.parts.map((part) => (part.type === "text" ? part.text : "")).join("");

function toStep(part: ToolPart, routes: Map<string, string>): Step | null {
  const kind = KINDS[part.name as keyof typeof KINDS];
  if (!kind) return null;
  const failed = part.state === "failed" || part.state === "rejected" || part.state === "cancelled";
  const state: StepState = failed ? "failed" : part.state === "completed" ? "done" : "running";
  const input = (part.input ?? {}) as { need?: string; route_id?: string };
  const output = state === "done" ? (part.output as never) : null;
  if (kind === "find" && output) {
    for (const found of (output as FindOutput).services) {
      for (const route of found.routes) routes.set(route.routeId, found.id);
    }
  }
  return {
    id: part.callId,
    kind,
    state,
    service: input.route_id ? (routes.get(input.route_id) ?? null) : null,
    ask: input.need ?? input.route_id ?? "",
    output,
    problem: failed ? (part.error?.message ?? "It stopped.").replace(/^Error:\s*/i, "") : null,
  };
}

/** One check: the claim, and everything that happened to it. */
export interface Course {
  readonly claim: string | null;
  readonly steps: readonly Step[];
}

export function courseOf(messages: readonly EveMessage[]): Course {
  const steps: Step[] = [];
  const routes = new Map<string, string>();
  let claim: string | null = null;
  for (const message of messages) {
    if (message.role === "user") {
      const text = textOf(message).trim();
      const moves = movesIn(text);
      for (const move of moves) steps.push({ id: `${message.id}:${move.service}`, kind: "switch", ...move });
      if (moves.length === 0) claim ??= text;
      continue;
    }
    for (const part of message.parts) {
      const step = part.type === "tool" ? toStep(part, routes) : null;
      if (step) steps.push(step);
    }
  }
  return { claim, steps };
}

export function viewOf({ claim, steps }: Course, working: boolean): CaseView {
  const off = new Set<string>();
  const replies = new Map<string, CallOutput>();
  let places: (Pillar | null)[] = [null, null];
  let verdict: VerdictOutput | null = null;
  let none: NoVerdictOutput | null = null;
  let hits = 0;
  let survived = 0;

  for (const step of steps) {
    if (step.kind === "switch") {
      if (step.off) off.add(step.service);
      else off.delete(step.service);
      none = null;
      if (step.off && verdict && places.some((pillar) => pillar?.service === step.service && pillar.state === "holding")) hits += 1;
      places = places.map((pillar) => {
        if (pillar?.service !== step.service) return pillar;
        return { ...pillar, state: step.off ? "out" : pillar.quote ? "holding" : "reading" };
      });
    } else if (step.kind === "call" && step.output?.ok) {
      if (step.output.evidenceId) replies.set(step.output.evidenceId, step.output);
      places = settle(places, step.output);
    } else if (step.kind === "verdict" && step.output) {
      verdict = step.output;
      none = null;
      survived += hits;
      hits = 0;
      places = rest(places, step.output, replies);
    } else if (step.kind === "none" && step.output) {
      none = step.output;
    }
  }

  const lost = places.some((pillar) => pillar?.state === "out");
  const settled = verdict !== null && !lost && hits === 0;
  const standing: Standing = none
    ? "collapsed"
    : settled && verdict
      ? verdict.verdict
      : working
        ? "checking"
        : claim
          ? "stopped"
          : "idle";
  return {
    claim,
    steps,
    off,
    places,
    standing,
    finding: none ? none.reason : settled && verdict ? verdict.finding : null,
    doing: working ? doing(steps) : null,
    survived,
    work: workOf(steps),
  };
}

function workOf(steps: readonly Step[]): Work {
  const calls = steps.flatMap((step) => (step.kind === "call" && step.output && step.output.problem !== "off" ? [step.output] : []));
  return {
    searches: steps.filter((step) => step.kind === "find" && step.output).length,
    calls: calls.length,
    services: new Set(calls.map((call) => call.service)).size,
    failed: calls.filter((call) => !call.ok && call.problem !== "empty").length,
    quirks: steps.reduce((sum, step) => sum + (step.kind === "route" ? (step.output?.quirks.length ?? 0) : 0), 0),
    refused: steps.filter((step) => step.kind === "verdict" && step.state === "failed").length,
  };
}

/** A fresh reply takes an empty place, or the place of a source that was knocked out. */
function settle(places: readonly (Pillar | null)[], call: CallOutput): (Pillar | null)[] {
  const pillar: Pillar = {
    key: call.evidenceId ?? call.path,
    service: call.service,
    state: "reading",
    method: call.method,
    path: call.path,
    page: null,
    quote: null,
    says: null,
    reads: null,
    at: call.at,
    text: call.text,
  };
  const same = places.findIndex((place) => place?.service === call.service);
  if (same !== -1) return places[same]?.state === "reading" ? places.with(same, pillar) : [...places];
  const free = places.findIndex((place) => place === null || place.state === "out");
  return free === -1 ? [...places] : places.with(free, pillar);
}

/** The verdict's sources take the places. One that is already standing keeps its own. */
function rest(places: readonly (Pillar | null)[], verdict: VerdictOutput, replies: ReadonlyMap<string, CallOutput>): (Pillar | null)[] {
  const pillars = verdict.supports.map((support): Pillar => {
    const reply = replies.get(support.evidenceId);
    return {
      key: support.evidenceId,
      service: support.service,
      state: "holding",
      method: reply?.method ?? "GET",
      path: support.path,
      page: support.page,
      quote: support.quote,
      says: support.says,
      reads: support.reads,
      at: support.at,
      text: reply?.text ?? support.quote,
    };
  });
  const next: (Pillar | null)[] = Array.from({ length: Math.max(2, pillars.length) }, () => null);
  const waiting: Pillar[] = [];
  for (const pillar of pillars) {
    const own = places.findIndex((place) => place?.service === pillar.service);
    if (own !== -1 && own < next.length) next[own] = pillar;
    else waiting.push(pillar);
  }
  return next.map((place) => place ?? waiting.shift() ?? null);
}

function doing(steps: readonly Step[]): string {
  const last = steps.at(-1);
  if (!last) return "Working out what would settle it";
  if (last.kind === "switch") {
    if (!last.off) return "Checking again";
    const kept = steps.findLastIndex((step) => step.kind !== "switch" || !step.off);
    const out = steps.length - 1 - kept;
    return out > 1 ? `${out} services are out. Looking for others` : `${serviceName(last.service)} is out. Looking for another source`;
  }
  if (last.state !== "running") return "Weighing the replies";
  const name = last.service ? serviceName(last.service) : "a service";
  if (last.kind === "find") return last.ask ? `Searching for: ${last.ask}` : "Searching for a service";
  if (last.kind === "route") return `Reading how to call ${name}`;
  if (last.kind === "call") return `Calling ${name}`;
  return "Testing the verdict";
}

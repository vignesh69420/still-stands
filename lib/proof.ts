import { isWebSearch, serviceName } from "./catalogue";
import type { CaseView, Standing, Step, Work } from "./view";

export const VERDICTS: Record<Standing, string> = {
  idle: "",
  checking: "Checking",
  stands: "Stands",
  falls: "Falls",
  split: "Sources disagree",
  collapsed: "Can't tell",
  stopped: "Stopped",
};

interface ProofSource {
  readonly service: string;
  readonly kind: "API" | "Web page";
  readonly call: string;
  readonly page: string | null;
  readonly at: string;
  readonly reads: "for" | "against" | null;
  readonly quote: string | null;
  readonly says: string | null;
  /** What the agent was given, so the quote can be looked up in it. */
  readonly reply: string;
}

/** A finished check, to keep or pass on. It is a record and not a signature: calling the same services again is the check. */
export interface Proof {
  readonly app: "Still Stands";
  readonly site: string;
  readonly claim: string;
  readonly verdict: string;
  readonly finding: string | null;
  /** When the recorded run was made, or null for a live check. */
  readonly recordedRun: string | null;
  readonly knockOutsSurvived: number;
  readonly knockedOut: readonly string[];
  readonly work: Work;
  readonly sources: readonly ProofSource[];
  readonly steps: readonly string[];
}

export const SITE = "https://still-stands.vercel.app";

export const isFinished = (standing: Standing): boolean => ["stands", "falls", "split", "collapsed"].includes(standing);

export function proofOf(view: CaseView, recordedRun: string | null = null): Proof {
  return {
    app: "Still Stands",
    site: SITE,
    claim: view.claim ?? "",
    verdict: VERDICTS[view.standing],
    finding: view.finding,
    recordedRun,
    knockOutsSurvived: view.survived,
    knockedOut: [...view.off].map(serviceName),
    work: view.work,
    sources: view.places.flatMap((pillar) =>
      pillar?.state === "holding"
        ? [
            {
              service: serviceName(pillar.service),
              kind: isWebSearch(pillar.service) ? ("Web page" as const) : ("API" as const),
              call: `${pillar.method} ${pillar.path}`,
              page: pillar.page,
              at: pillar.at,
              reads: pillar.reads,
              quote: pillar.quote,
              says: pillar.says,
              reply: pillar.text,
            },
          ]
        : [],
    ),
    steps: view.steps.map(lineOf),
  };
}

function lineOf(step: Step): string {
  if (step.kind === "switch") return `${serviceName(step.service)} ${step.off ? "knocked out" : "switched on again"}`;
  if (step.kind === "find") return `Searched Produck for: ${step.ask}`;
  const name = step.service ? serviceName(step.service) : "a service";
  if (step.kind === "route") return `Read the manual of ${name}`;
  if (step.kind === "call") {
    const reply = step.output;
    if (!reply) return `Called ${name}, with no reply`;
    return `${reply.ok ? "Called" : "Tried"} ${name}: ${reply.method} ${reply.path}, ${reply.problem === "off" ? "refused because it is knocked out" : `status ${reply.status}`}`;
  }
  if (step.kind === "verdict") return step.output ? `Verdict: ${VERDICTS[step.output.verdict]}` : `Verdict refused: ${step.problem ?? "it broke a rule"}`;
  return step.output ? `No verdict: ${step.output.reason}` : "Kept looking";
}

/** The same record as a short text, to paste into a message or a document. */
export function proofText(proof: Proof): string {
  const survived = proof.knockOutsSurvived;
  const { searches, calls } = proof.work;
  return [
    `**${proof.verdict}:** ${proof.claim}`,
    ...(proof.finding ? ["", proof.finding] : []),
    ...(proof.sources.length > 0 ? [""] : []),
    ...proof.sources.map((source) => `- **${source.service}** (${source.page ?? source.call}, ${timeOf(source.at)}): "${oneLine(source.quote ?? "")}"`),
    "",
    `${survived > 0 ? `Survived ${survived} ${survived === 1 ? "knock-out" : "knock-outs"}. ` : ""}${searches} ${searches === 1 ? "search" : "searches"} and ${calls} live ${calls === 1 ? "call" : "calls"} through Produck.`,
    proof.recordedRun ? `A recorded run from ${timeOf(proof.recordedRun)}. Check it again at ${proof.site}` : `Check it again at ${proof.site}`,
  ].join("\n");
}

const oneLine = (text: string): string => text.replace(/\s+/g, " ").trim();

export const timeOf = (at: string): string =>
  `${new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(at))} IST`;

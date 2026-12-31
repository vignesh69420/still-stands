import type { ModelMessage } from "ai";
import { defineState } from "eve/context";
import { movesIn, switchedOff } from "../../lib/switches";
import type { Evidence } from "./judge";

/** Everything the agent has gathered in one conversation. It survives restarts, and nothing else feeds a verdict. */
interface Dossier {
  readonly requests: number;
  /** Every need the agent has searched for, once each. */
  readonly needs: readonly string[];
  /** Every service it has called, whether or not it answered. */
  readonly tried: readonly string[];
  readonly routes: Readonly<Record<string, { readonly service: string; readonly method: string; readonly path: string }>>;
  readonly evidence: readonly Evidence[];
}

export const dossier = defineState<Dossier>("still-stands.dossier.3", () => ({
  requests: 0,
  needs: [],
  tried: [],
  routes: {},
  evidence: [],
}));

/** Requests to Produck in one conversation: enough for a check and several knock-outs, not for a runaway. */
export const MAX_REQUESTS = 90;
/** Keeps the saved state small: old evidence goes first, since a verdict only ever needs recent finds. */
const MAX_EVIDENCE = 14;

export function spend(requests: number): void {
  const used = dossier.get().requests;
  if (used + requests > MAX_REQUESTS) {
    throw new Error("This conversation has used up its requests. Decide with the evidence you have, or call no_verdict.");
  }
  dossier.update((now) => ({ ...now, requests: now.requests + requests }));
}

export function markTried(service: string): void {
  dossier.update((now) => (now.tried.includes(service) ? now : { ...now, tried: [...now.tried, service] }));
}

export function addEvidence(item: Omit<Evidence, "id">): string {
  const id = `e${nextNumber(dossier.get().evidence)}`;
  dossier.update((now) => ({ ...now, evidence: [...now.evidence, { ...item, id }].slice(-MAX_EVIDENCE) }));
  return id;
}

const nextNumber = (evidence: readonly Evidence[]): number =>
  evidence.reduce((highest, item) => Math.max(highest, Number(item.id.slice(1))), 0) + 1;

/** The services the visitor has knocked out, read from the conversation this call was made in. */
export const offIn = (messages: readonly ModelMessage[]): Set<string> => switchedOff(saidIn(messages));

/** How many times the visitor has knocked something out. Several services at once are one time. */
export const knocksIn = (messages: readonly ModelMessage[]): number => saidIn(messages).filter((text) => movesIn(text)[0]?.off).length;

/** The claim opens the conversation, and one conversation holds one claim. */
export const claimIn = (messages: readonly ModelMessage[]): string => saidIn(messages)[0] ?? "";

const saidIn = (messages: readonly ModelMessage[]): string[] =>
  messages
    .filter((message) => message.role === "user")
    .flatMap((message) =>
      typeof message.content === "string"
        ? [message.content]
        : message.content.flatMap((part) => (part.type === "text" ? [part.text] : [])),
    );

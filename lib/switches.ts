import { service, serviceName } from "./catalogue";

/**
 * Knocking a source out is a message to the agent, not a hidden flag. The words a visitor's
 * press sends start with a tag for each service, and every tool reads the tags in the
 * conversation before it does anything. So a source that is out stays out through retries,
 * restarts and redeploys.
 */
const TAG = /\[(out|back):([a-z0-9-]+)\]/g;
const LEAD = /^(?:\[(?:out|back):[a-z0-9-]+\]\s*)+/;

export interface Move {
  readonly service: string;
  readonly off: boolean;
}

/** One press of a switch or a quick test: some services, all turned the same way. */
export function switchMessage(ids: readonly string[], on: boolean): string {
  const tags = ids.map((id) => `[${on ? "back" : "out"}:${id}]`).join(" ");
  const names = new Intl.ListFormat("en", { type: "conjunction" }).format(ids.map(serviceName));
  const one = ids.length === 1;
  return on
    ? `${tags} ${names} ${one ? "is" : "are"} switched on again.`
    : `${tags} ${names} ${one ? "is" : "are"} switched off. Anything ${one ? "it" : "they"} told you no longer counts.`;
}

/** The moves a message opens with. A tag further in is only text. */
export const movesIn = (text: string): Move[] =>
  [...(LEAD.exec(text.trim())?.[0] ?? "").matchAll(TAG)].flatMap(([, way, id]) => (id ? [{ service: id, off: way === "out" }] : []));

/** True only for the exact words a switch sends, so nobody can slip the agent other words behind a tag. */
export function isSwitchMessage(text: string): boolean {
  const moves = movesIn(text);
  const ids = moves.map((move) => move.service);
  const first = moves[0];
  return first !== undefined && new Set(ids).size === ids.length && ids.every((id) => service(id)) && text.trim() === switchMessage(ids, !first.off);
}

/** The services that are out after these messages, oldest first. */
export function switchedOff(messages: Iterable<string>): Set<string> {
  const off = new Set<string>();
  for (const text of messages) {
    for (const move of movesIn(text)) {
      if (move.off) off.add(move.service);
      else off.delete(move.service);
    }
  }
  return off;
}

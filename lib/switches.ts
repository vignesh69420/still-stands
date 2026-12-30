/**
 * Knocking a source out is a message to the agent, not a hidden flag. The words a visitor's
 * press sends start with a tag, and every tool reads the tags in the conversation before it
 * does anything. So a source that is out stays out through retries, restarts and redeploys.
 */
const TAG = /\[(out|back):([a-z0-9-]+)\]/g;

export const knockOutMessage = (id: string, name: string): string =>
  `[out:${id}] ${name} is switched off. Anything it told you no longer counts.`;

export const bringBackMessage = (id: string, name: string): string =>
  `[back:${id}] ${name} is switched on again.`;

export const knockOutManyMessage = (entries: readonly { readonly id: string; readonly name: string }[]): string => {
  const tags = entries.map((entry) => `[out:${entry.id}]`).join(" ");
  const names = entries.map((entry) => entry.name).join(", ");
  return `${tags} ${names} are switched off. Anything they told you no longer counts.`;
};

export const bringBackManyMessage = (entries: readonly { readonly id: string; readonly name: string }[]): string => {
  const tags = entries.map((entry) => `[back:${entry.id}]`).join(" ");
  return `${tags} Switched back on.`;
};

export const isSwitchMessage = (text: string): boolean => /^\[(out|back):/.test(text.trim());

export interface SwitchMove {
  readonly service: string;
  readonly off: boolean;
}

/** Every switch move carried by one user message, in order. */
export function switchMovesIn(text: string): SwitchMove[] {
  const moves: SwitchMove[] = [];
  for (const [, move, id] of text.matchAll(TAG)) {
    if (!id) continue;
    moves.push({ service: id, off: move === "out" });
  }
  return moves;
}

/** The services that are out after these messages, oldest first. */
export function switchedOff(messages: Iterable<string>): Set<string> {
  const off = new Set<string>();
  for (const text of messages) {
    for (const move of switchMovesIn(text)) {
      if (move.off) off.add(move.service);
      else off.delete(move.service);
    }
  }
  return off;
}

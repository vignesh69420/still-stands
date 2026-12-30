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

export const isSwitchMessage = (text: string): boolean => /^\[(out|back):/.test(text.trim());

/** The services that are out after these messages, oldest first. */
export function switchedOff(messages: Iterable<string>): Set<string> {
  const off = new Set<string>();
  for (const text of messages) {
    for (const [, move, id] of text.matchAll(TAG)) {
      if (!id) continue;
      if (move === "out") off.add(id);
      else off.delete(id);
    }
  }
  return off;
}

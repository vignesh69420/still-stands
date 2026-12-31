import { isWebSearch } from "../../lib/catalogue";

/** Two pages can settle most claims, so giving up takes two web searches that were really tried. */
const ENOUGH = 2;

/**
 * The web searches to call before giving up: found by the agent's own searches, still switched on
 * and never called. Empty once two that are still on have been tried, so a hopeless claim ends soon.
 */
export function searchesLeft(found: readonly string[], tried: readonly string[], off: ReadonlySet<string>): string[] {
  const on = [...new Set(found)].filter((service) => isWebSearch(service) && !off.has(service));
  const missing = ENOUGH - on.filter((service) => tried.includes(service)).length;
  return on.filter((service) => !tried.includes(service)).slice(0, Math.max(0, missing));
}

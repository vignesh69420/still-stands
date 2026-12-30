import { defineTool } from "eve/tools";
import { z } from "zod";
import type { FindOutput, FoundService } from "../../lib/case";
import { serviceName } from "../../lib/catalogue";
import { dossier, offIn, spend } from "../lib/dossier";
import { discover, failedInside, isReading } from "../lib/produck";
import { foundIn } from "../lib/read";

export default defineTool({
  description:
    "Ask Produck which services can answer a need, best first, with the routes you can call on each. Say the need in a few plain words, like 'current price of a cryptocurrency', 'research papers on a topic' or 'search the web for a page'. Pass `service` to look for other routes inside one service.",
  inputSchema: z.object({
    need: z.string().min(3).max(140),
    service: z
      .string()
      .regex(/^[a-z0-9-]{2,40}$/)
      .optional()
      .describe("A service id from an earlier search, to list more of its routes."),
  }),
  async execute({ need, service: only }, ctx): Promise<FindOutput> {
    const off = offIn(ctx.messages);
    const started = Date.now();
    spend(1);
    const answer = await discover(need, only, ctx.abortSignal);
    if (answer.status === 402 || answer.status === 429) throw new Error("Produck's credits or rate limit are used up for now. Call no_verdict and say so.");
    if (!answer.ok || failedInside(answer.data)) throw new Error(`Produck's search answered ${answer.status || "nothing"}. Try again in other words.`);

    const ranked = foundIn(answer.data).map((found): FoundService => {
      const routes = found.routes.filter((route) => isReading(route.method, route.path));
      const state = off.has(found.id) ? "off" : routes.length > 0 ? "ready" : found.open > 0 ? "idle" : "closed";
      return { id: found.id, name: serviceName(found.id), state, routes: state === "ready" ? routes : [] };
    });
    const services = best(ranked);
    dossier.update((now) => ({
      ...now,
      needs: [...new Set([...now.needs, `${only ?? ""} ${need}`.trim().toLowerCase()])],
      routes: {
        ...now.routes,
        ...Object.fromEntries(
          services.flatMap(({ id, routes }) => routes.map(({ routeId, method, path }) => [routeId, { service: id, method, path }])),
        ),
      },
    }));
    return { kind: "found", need, services, ms: Date.now() - started, saved: answer.saved === true };
  },
  toModelOutput(output) {
    return {
      type: "json",
      value: {
        now: new Date().toISOString().slice(0, 16),
        services: output.services.map((entry) =>
          entry.state === "ready"
            ? {
                service: entry.id,
                routes: entry.routes.map(({ routeId, about, params, proven }) => ({ route_id: routeId, about, params: [...params], good_replies_on_record: proven })),
              }
            : { service: entry.id, cannot_use: entry.state === "off" ? "switched off by the visitor" : entry.state === "idle" ? "nothing open for this need" : "needs an account of its own" },
        ),
      },
    };
  },
});

const READY = 4;

/** The best few that can be used now, and whatever was passed over on the way down to them. */
export function best(ranked: readonly FoundService[]): FoundService[] {
  const last = ranked.filter((entry) => entry.state === "ready")[READY - 1];
  return last ? ranked.slice(0, ranked.indexOf(last) + 1) : [...ranked];
}

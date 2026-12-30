import { defineTool } from "eve/tools";
import { z } from "zod";
import type { FindOutput, FoundService } from "../../lib/case";
import { isOpen, service, serviceName } from "../../lib/catalogue";
import { dossier, offIn, spend } from "../lib/dossier";
import { searchProviders, searchRoutes } from "../lib/produck";
import { providersIn, routesIn } from "../lib/read";

const LOOK_INSIDE = 3;
const ROUTES_EACH = 3;

export default defineTool({
  description:
    "Ask Produck which services can answer a need, best first, with the routes to call on the top ones. Say the need in a few plain words, like 'current price of a cryptocurrency' or 'research papers on a topic'. Pass `service` to look for other routes inside one service.",
  inputSchema: z.object({
    need: z.string().min(3).max(140),
    service: z.string().max(40).optional().describe("A service id from an earlier search, to list more of its routes."),
  }),
  async execute({ need, service: only }, ctx): Promise<FindOutput> {
    const off = offIn(ctx.messages);
    const started = Date.now();

    let saved = true;
    let ranked = only ? [only.toLowerCase()] : [];
    if (!only) {
      spend(1);
      const answer = await searchProviders(need, ctx.abortSignal);
      if (!answer.ok) throw new Error(`Produck's search answered ${answer.status || "nothing"}. Try again in other words.`);
      saved = answer.saved === true;
      ranked = providersIn(answer.data);
    }

    const ready = ranked.filter((id) => isOpen(id) && !off.has(id)).slice(0, LOOK_INSIDE);
    spend(ready.length);
    const inside = new Map(
      await Promise.all(
        ready.map(async (id) => {
          const answer = await searchRoutes(need, id, ctx.abortSignal);
          if (!answer.saved) saved = false;
          const routes = answer.ok ? routesIn(answer.data).filter((route) => isReading(route.method, route.path)) : [];
          return [id, routes.slice(0, ROUTES_EACH)] as const;
        }),
      ),
    );

    dossier.update((now) => ({
      ...now,
      searches: now.searches + 1,
      routes: {
        ...now.routes,
        ...Object.fromEntries(
          [...inside].flatMap(([id, routes]) =>
            routes.map((route) => [route.routeId, { service: id, method: route.method, path: route.path }]),
          ),
        ),
      },
    }));

    const services = ranked.slice(0, 8).map((id): FoundService => {
      const state = off.has(id) ? "off" : isOpen(id) ? "ready" : service(id) ? "needs-key" : "unknown";
      return { id, name: serviceName(id), state, routes: inside.get(id) ?? [] };
    });
    return { kind: "found", need, services, ms: Date.now() - started, saved: saved && ranked.length > 0 };
  },
  toModelOutput(output) {
    return {
      type: "json",
      value: {
        today: new Date().toISOString().slice(0, 16),
        services: output.services.map((entry) =>
          entry.state === "ready"
            ? { service: entry.id, routes: entry.routes.map((route) => ({ ...route })) }
            : { service: entry.id, cannot_use: entry.state === "off" ? "switched off by the visitor" : "needs its own key" },
        ),
      },
    };
  },
});

/** The agent only reads. A POST is let through where the service uses it to ask a question. */
export const isReading = (method: string, path: string): boolean =>
  method === "GET" || method === "HEAD" || (method === "POST" && /(query|search|lookup)/i.test(path));

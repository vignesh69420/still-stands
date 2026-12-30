import { defineTool } from "eve/tools";
import { z } from "zod";
import type { RouteOutput } from "../../lib/case";
import { dossier, spend } from "../lib/dossier";
import { inspectRoute } from "../lib/produck";
import { manualOf, quirksIn } from "../lib/read";
import { shrink } from "../lib/shrink";

export default defineTool({
  description:
    "Read one route's parameters, and the quirks Produck learned from earlier callers' failures. Use it before a call whose parameters you don't know, and after a call was refused.",
  inputSchema: z.object({ route_id: z.string().min(1).max(200) }),
  async execute({ route_id }, ctx): Promise<RouteOutput> {
    const known = dossier.get().routes[route_id];
    if (!known) throw new Error("That route wasn't in any search. Use a routeId that find_service returned.");
    spend(1);
    const answer = await inspectRoute(route_id, ctx.abortSignal);
    if (!answer.ok) throw new Error(`Produck answered ${answer.status || "nothing"} for that route.`);
    return {
      kind: "route",
      routeId: route_id,
      service: known.service,
      path: known.path,
      quirks: quirksIn(answer.data),
      details: shrink(manualOf(answer.data), 4_000),
      ms: answer.ms,
      saved: answer.saved === true,
    };
  },
  toModelOutput: (output) => ({ type: "text", value: output.details }),
});

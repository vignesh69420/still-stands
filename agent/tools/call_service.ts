import { defineTool } from "eve/tools";
import { z } from "zod";
import type { CallOutput } from "../../lib/case";
import { serviceName } from "../../lib/catalogue";
import { addEvidence, claimIn, dossier, markTried, offIn, spend } from "../lib/dossier";
import { callRoute, isReading } from "../lib/produck";
import { calledIn, isBare } from "../lib/read";
import { shrink } from "../lib/shrink";

const values = z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]));
const EMPTY = "The reply was empty. The name or id may be wrong, so this proves nothing yet.";

export default defineTool({
  description:
    "Call one route through Produck and keep the reply as evidence. Ask for a small reply: few rows, only the fields you need, and short extracts when it searches the web. A refused call says why, so fix it and call again.",
  inputSchema: z.object({
    route_id: z.string().min(1).max(200),
    path_params: values.optional().describe("Values for the {placeholders} in the path."),
    query: values.optional().describe("Query-string parameters."),
    body: z.record(z.string(), z.unknown()).optional().describe("JSON body, only for a POST route."),
  }),
  async execute({ route_id, path_params, query, body }, ctx): Promise<CallOutput> {
    const route = dossier.get().routes[route_id];
    if (!route) throw new Error("That route wasn't in any search. Use a routeId that find_service returned.");
    if (!isReading(route.method, route.path)) throw new Error("This agent only reads, and that route changes something.");

    const base = { kind: "called", service: route.service, method: route.method, path: fill(route.path, path_params), at: new Date().toISOString() } as const;
    if (offIn(ctx.messages).has(route.service)) {
      const text = `${serviceName(route.service)} is switched off by the visitor. Find another service.`;
      return { ...base, ok: false, evidenceId: null, status: 0, ms: 0, text, problem: "off" };
    }

    markTried(route.service);
    spend(1);
    const args = { ...(path_params && { path_params }), ...(query && { query }), ...(body && { body }) };
    const answer = await callRoute(route_id, args, ctx.abortSignal);
    const called = calledIn(answer);
    const text = called.ok ? shrink(called.body, undefined, claimIn(ctx.messages)) : shrink(called.body, 900);
    if (!called.ok) {
      const problem = called.needsKey ? "needs-key" : called.status >= 300 && called.status < 500 ? "refused" : "failed";
      return { ...base, ok: false, evidenceId: null, status: called.status, ms: answer.ms, text, problem };
    }
    if (isBare(called.body)) return { ...base, ok: false, evidenceId: null, status: called.status, ms: answer.ms, text: EMPTY, problem: "empty" };
    const page = typeof body?.["url"] === "string" ? body["url"] : undefined;
    const evidenceId = addEvidence({ service: route.service, path: base.path, at: base.at, text, ...(page && { page }) });
    return { ...base, ok: true, evidenceId, status: called.status, ms: answer.ms, text, problem: null };
  },
  toModelOutput(output) {
    if (output.ok) return { type: "text", value: `evidence_id: ${output.evidenceId}\nfrom: ${output.service}\n${output.text}` };
    const hint =
      output.problem === "refused" || output.problem === "empty"
        ? "\nRead the route, fix the arguments and call once more, or use another service."
        : output.problem === "failed"
          ? "\nIt may have choked on an optional field. Call once more with only the fields you need, or use another service."
          : "\nUse another service.";
    return { type: "error-text", value: `${output.status || "no answer"}: ${output.text}${output.problem === "off" ? "" : hint}` };
  },
});

const fill = (path: string, params: Record<string, unknown> | undefined): string =>
  path.replace(/\{([^}]+)\}/g, (whole, name: string) => (params?.[name] === undefined ? whole : String(params[name])));

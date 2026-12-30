import { recall, remember } from "@/lib/tally";

/**
 * Temporary, for the first hour of going live: shows the real shapes of Produck's replies, which its
 * docs don't spell out. Fixed harmless questions, asked once and then answered from memory.
 */
const BASE = "https://agentic.tryproduck.com/api/v1";
export const maxDuration = 60;

async function ask(method: string, path: string, body?: unknown, max = 3_000): Promise<unknown> {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: { authorization: `Bearer ${process.env.PRODUCK_API_KEY}`, "content-type": "application/json" },
    ...(body !== undefined && { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(20_000),
  });
  const text = await response.text();
  const notes = [...response.headers].filter(([name]) => !/^(set-cookie|report-to|nel|strict|cf-|server|date|via|vary|alt-svc)/i.test(name));
  return { status: response.status, notes, text: text.slice(0, max), length: text.length };
}

const part = async (name: string, run: () => Promise<unknown>): Promise<[string, unknown]> => {
  try {
    return [name, await run()];
  } catch (error) {
    return [name, String(error)];
  }
};

export async function GET(request: Request): Promise<Response> {
  const step = new URL(request.url).searchParams.get("step") ?? "";
  const price = { route_id: "coingecko:get:/simple/price" };
  const steps: Record<string, () => Promise<[string, unknown][]>> = {
    modes: async () => {
      const services = await ask("GET", "/services", undefined, 60_000);
      const list = JSON.parse((services as { text: string }).text) as { services?: Record<string, unknown>[] };
      return [["modes", (list.services ?? []).map((entry) => `${entry["id"]} ${entry["auth_mode"]} ${entry["route_count"]}`)], ["keys", Object.keys(list)]];
    },
    route: async () => [await part("route", () => ask("GET", `/routes/${encodeURIComponent(price.route_id)}`))],
    call: async () => [
      await part("query_params", () => ask("POST", "/call", { ...price, query_params: { ids: "bitcoin", vs_currencies: "usd" } })),
      await part("query", () => ask("POST", "/call", { ...price, query: { ids: "bitcoin", vs_currencies: "usd" } })),
      await part("none", () => ask("POST", "/call", { route_id: "github:get:/repos/{owner}/{repo}" })),
    ],
  };
  const run = steps[step];
  if (!run) return Response.json({ steps: Object.keys(steps) }, { status: 404 });
  const key = `probe:${step}`;
  const known = await recall(key);
  if (known) return Response.json(known);
  const result = Object.fromEntries(await run());
  await remember(key, result);
  return Response.json(result);
}

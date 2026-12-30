import { recall, remember } from "@/lib/tally";

/**
 * Temporary, for the first hour of going live: shows the real shapes of Produck's replies, which its
 * docs don't spell out. Fixed harmless questions, asked once and then answered from memory.
 */
const BASE = "https://agentic.tryproduck.com/api/v1";
export const maxDuration = 60;

async function ask(method: string, path: string, body?: unknown): Promise<unknown> {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: { authorization: `Bearer ${process.env.PRODUCK_API_KEY}`, "content-type": "application/json" },
    ...(body !== undefined && { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(20_000),
  });
  const text = await response.text();
  const notes = [...response.headers].filter(([name]) => /credit|limit|remaining|usage|cost/i.test(name));
  return { status: response.status, notes, text: text.slice(0, 3_000), length: text.length };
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
  const steps: Record<string, () => Promise<[string, unknown][]>> = {
    find: async () => [
      await part("providers", () => ask("POST", "/search", { query: "current price of bitcoin in US dollars" })),
      await part("routes", () => ask("POST", "/search", { query: "current price of a coin", provider: "coingecko" })),
      await part("github", () => ask("POST", "/search", { query: "repos/get", provider: "github" })),
    ],
    services: async () => [await part("services", () => ask("GET", "/services"))],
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

import { recall, remember } from "@/lib/tally";

/**
 * Temporary, for the first hour of going live: shows the real shapes of Produck's replies, which its
 * docs don't spell out. Fixed harmless questions, asked once and then answered from memory.
 */
const BASE = "https://agentic.tryproduck.com/api/v1";
export const maxDuration = 60;

const NEEDS = [
  "current weather in a city",
  "exchange rate between two currencies",
  "legal record of a company",
  "research papers on a topic",
  "known vulnerabilities of a software package",
  "recent news stories",
  "encyclopedia article on a subject",
  "facts about a code repository",
  "web search results",
  "latitude and longitude of a place",
  "current stock price",
  "download counts of an AI model",
];
const INSIDE = [
  ["defillama", "current price of a coin"],
  ["frankfurter", "latest exchange rate"],
  ["gleif", "legal entity by name"],
  ["hackernews", "search stories"],
  ["nws", "latest observation at a station"],
  ["openalex", "search works"],
  ["open-meteo", "current temperature"],
  ["open-meteo-geocoding", "find a place"],
  ["osv", "vulnerabilities of a package"],
  ["wikipedia", "summary of an article"],
] as const;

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
  type Entry = Record<string, unknown>;
  const read = async (body: Entry): Promise<Entry[]> => {
    const reply = (await ask("POST", "/search", body, 200_000)) as { text: string };
    const data = JSON.parse(reply.text) as { providers?: Entry[]; candidates?: Entry[] };
    return data.providers ?? data.candidates ?? [];
  };
  const steps: Record<string, () => Promise<[string, unknown][]>> = {
    tools: async () => [
      await part("tools", async () => {
        const response = await fetch(BASE.replace("/api/v1", "/mcp"), {
          method: "POST",
          headers: { authorization: `Bearer ${process.env.PRODUCK_API_KEY}`, "content-type": "application/json", accept: "application/json, text/event-stream" },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
          signal: AbortSignal.timeout(20_000),
        });
        return (await response.text()).slice(0, 9_000);
      }),
      await part("globals", () => ask("POST", "/search/code", { code: "async () => Object.getOwnPropertyNames(globalThis).filter((n) => !/^[A-Z]/.test(n))" })),
      await part("closed", () => ask("POST", "/call", { route_id: "defillama:get:/prices/current/{coins}", path_params: { coins: "coingecko:bitcoin" } })),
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

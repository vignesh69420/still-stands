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
    counts: async () => [
      await part("counts", () =>
        ask("POST", "/search/code", { code: "async () => services.map((s) => [s.id, s.auth_mode, JSON.stringify(s.route_auth_counts)].join(' ')).filter((s) => /public|instant/.test(s))" }, 20_000),
      ),
    ],
    open: async () => [
      await part("open", () =>
        ask(
          "POST",
          "/search/code",
          {
            code: `async () => {
  const open = services.filter((s) => { const c = s.route_auth_counts || {}; return (c.public || 0) + (c.instant || 0) > 0; }).map((s) => s.id);
  const asks = ["search", "get by id", "latest current value", "list", "price or rate", "statistics", "alerts or advisories", "article summary"];
  const out = {};
  await Promise.all(open.map(async (id) => {
    const found = new Map();
    await Promise.all(asks.map(async (q) => {
      try { const r = await produck.search(q, { provider: id, limit: 25 }); for (const c of r.candidates || []) if (c.auth_status !== "connect_required") found.set(c.routeId, c.auth_status + " " + c.verified2xxCount); } catch (e) { found.set("error " + q, String(e).slice(0, 80)); }
    }));
    out[id] = [...found].map(([k, v]) => k + " " + v);
  }));
  return out;
}`,
          },
          40_000,
        ),
      ),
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

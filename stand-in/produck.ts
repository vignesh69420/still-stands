/**
 * A stand-in for Produck, for building and testing without a key. Its numbers are invented and
 * its reply shapes are guesses from Produck's docs, so nothing it says is ever shown as real.
 *
 *   node stand-in/produck.ts            then set PRODUCK_BASE_URL=http://127.0.0.1:4010/api/v1
 */
import { createServer } from "node:http";

interface Route {
  readonly provider: string;
  readonly routeId: string;
  readonly method: string;
  readonly path: string;
  readonly summary: string;
  readonly topics: RegExp;
  readonly needs?: string;
  readonly quirks?: readonly string[];
  readonly reply: (params: Record<string, string>) => unknown;
}

const ROUTES: readonly Route[] = [
  {
    provider: "coingecko",
    routeId: "coingecko.simple.price",
    method: "GET",
    path: "/simple/price",
    summary: "Current price of one or more coins",
    topics: /price|bitcoin|crypto|coin/i,
    needs: "vs_currencies",
    quirks: ["vs_currencies is required, though the spec marks it optional."],
    reply: () => ({ bitcoin: { usd: 101234, last_updated_at: 1798640000 } }),
  },
  {
    provider: "defillama",
    routeId: "defillama.prices.current",
    method: "GET",
    path: "/prices/current/{coins}",
    summary: "Current prices of tokens by contract address",
    topics: /price|bitcoin|crypto|coin/i,
    reply: () => ({ coins: { "ethereum:0x2260fac5e5542a773aa44fbcfedf7c193bc2c599": { symbol: "WBTC", price: 101102.4, confidence: 0.99 } } }),
  },
  {
    provider: "wikipedia",
    routeId: "wikipedia.page.summary",
    method: "GET",
    path: "/page/summary/{title}",
    summary: "Short summary of an article",
    topics: /./,
    reply: () => ({ title: "Bitcoin", extract: "Stand-in text. In this invented article, bitcoin traded above 100,000 US dollars in late 2026." }),
  },
  {
    provider: "hackernews",
    routeId: "hackernews.search",
    method: "GET",
    path: "/search",
    summary: "Search stories",
    topics: /news|story|discussion|./i,
    reply: () => ({ hits: [{ title: "Stand-in story: Bitcoin holds above 100,000 dollars", points: 412, created_at: "2026-12-30T08:00:00Z" }] }),
  },
];
const LOCKED = [
  { provider: "twelve-data", topics: /price|bitcoin|crypto|coin/i },
  { provider: "exa", topics: /./ },
];

const cardOf = ({ provider, routeId, method, path, summary }: Route) => ({ provider, routeId, method, path, summary });
const json = (status: number, value: unknown) => ({ status, body: JSON.stringify(value) });

export function answer(method: string, path: string, body: Record<string, unknown>) {
  if (method === "POST" && path === "/api/v1/search") {
    const query = String(body["query"] ?? "");
    if (typeof body["provider"] === "string") {
      return json(200, { candidates: ROUTES.filter((route) => route.provider === body["provider"]).map(cardOf) });
    }
    const found = [...ROUTES, ...LOCKED].filter((entry) => entry.topics.test(query)).map((entry) => entry.provider);
    return json(200, { candidates: [...new Set(found)].map((provider) => ({ provider })) });
  }
  if (method === "GET" && path.startsWith("/api/v1/routes/")) {
    const route = ROUTES.find((entry) => entry.routeId === decodeURIComponent(path.slice("/api/v1/routes/".length)));
    if (!route) return json(404, { error: "No such route" });
    return json(200, { routeId: route.routeId, method: route.method, path: route.path, summary: route.summary, quirks: route.quirks ?? [] });
  }
  if (method === "POST" && path === "/api/v1/call") {
    const route = ROUTES.find((entry) => entry.routeId === body["route_id"]);
    if (!route) return json(404, { error: "No such route" });
    const query = (body["query_params"] ?? {}) as Record<string, string>;
    if (route.needs && !(route.needs in query)) return json(200, { ok: false, status: 422, error: `Missing parameter ${route.needs}` });
    return json(200, { ok: true, status: 200, data: route.reply(query) });
  }
  return json(404, { error: "Not found" });
}

if (import.meta.main) {
  const pause = Number(process.env.STAND_IN_PAUSE_MS ?? 700);
  createServer((request, response) => {
    let text = "";
    request.on("data", (chunk: Buffer) => (text += chunk.toString()));
    request.on("end", () => {
      const reply = answer(request.method ?? "GET", request.url ?? "/", text ? (JSON.parse(text) as Record<string, unknown>) : {});
      setTimeout(() => response.writeHead(reply.status, { "content-type": "application/json" }).end(reply.body), pause);
    });
  }).listen(4010, "127.0.0.1", () => console.log("Stand-in for Produck on http://127.0.0.1:4010/api/v1"));
}

/**
 * A stand-in for Produck, for building and testing without a key. Its replies have the shapes the
 * real API gave on 30 December 2026, and its numbers are invented, so nothing it says is shown as real.
 *
 *   node stand-in/produck.ts            then set PRODUCK_BASE_URL=http://127.0.0.1:4010/api/v1
 */
import { createServer } from "node:http";

interface Route {
  readonly provider: string;
  readonly routeId: string;
  readonly path: string;
  readonly summary: string;
  readonly auth: "public" | "instant" | "connect_required";
  readonly topics: RegExp;
  readonly needs?: string;
  readonly quirks?: readonly string[];
  readonly reply: (query: Record<string, string>) => unknown;
}

const PRICE = /price|bitcoin|crypto|coin/i;
const ROUTES: readonly Route[] = [
  {
    provider: "coingecko",
    routeId: "coingecko:get:/simple/price",
    path: "/simple/price",
    summary: "Coin Price by IDs, Symbols, or Names",
    auth: "public",
    topics: PRICE,
    needs: "vs_currencies",
    quirks: ["vs_currencies is required."],
    reply: () => ({ bitcoin: { usd: 101234 } }),
  },
  {
    provider: "twelve-data",
    routeId: "twelve-data:get:/price",
    path: "/price",
    summary: "Latest price",
    auth: "instant",
    topics: PRICE,
    reply: () => ({ price: "101102.4" }),
  },
  { provider: "defillama", routeId: "defillama:get:/prices/current/{coins}", path: "/prices/current/{coins}", summary: "Current prices", auth: "connect_required", topics: PRICE, reply: () => ({}) },
  {
    provider: "exa",
    routeId: "exa:post:/search",
    path: "/search",
    summary: "Search",
    auth: "instant",
    topics: /web|page|news/i,
    reply: () => ({
      results: [
        { title: "Stand-in page", url: "https://example.com/bitcoin", highlights: ["Stand-in text: bitcoin holds above 100,000 dollars today."] },
        { title: "Another", url: "https://example.org/other", highlights: ["Nothing useful."] },
      ],
    }),
  },
  { provider: "firecrawl", routeId: "firecrawl:post:/crawl", path: "/crawl", summary: "Crawl a site", auth: "instant", topics: /web|page/i, reply: () => ({}) },
  {
    provider: "firecrawl",
    routeId: "firecrawl:post:/search",
    path: "/search",
    summary: "Search",
    auth: "instant",
    topics: /web|page/i,
    reply: () => ({ data: [{ title: "Stand-in report", url: "https://example.net/report", description: "Stand-in text: one bitcoin changed hands above 100,000 dollars this morning." }] }),
  },
  {
    provider: "wikipedia",
    routeId: "wikipedia:get:/page/summary/{title}",
    path: "/page/summary/{title}",
    summary: "Get basic metadata and simplified article introduction.",
    auth: "public",
    topics: /article|web|page|news/i,
    reply: () => ({ title: "Bitcoin", extract: "Stand-in text. In this invented article, bitcoin traded above 100,000 US dollars in late 2026." }),
  },
];

const methodOf = (route: Route): string => route.routeId.split(":")[1]?.toUpperCase() ?? "GET";
const cardOf = (route: Route) => ({
  routeId: route.routeId,
  providerId: route.provider,
  method: methodOf(route),
  path: route.path,
  summary: route.summary,
  card: { requiredParams: route.needs ? [{ name: route.needs, in: "query", type: "string" }] : [] },
  verified2xxCount: route.auth === "public" ? 4 : 0,
  auth_status: route.auth,
  learned_quirks: route.quirks ?? [],
});
const manual = (routeId: string) => {
  const route = ROUTES.find((entry) => entry.routeId === routeId);
  if (!route) return null;
  return { ...cardOf(route), schema: { parameters: route.needs ? [{ in: "query", name: route.needs, required: true, schema: { type: "string" } }] : [] } };
};

/** What Produck's code tools offer to the code they are sent. */
const services = [...new Set(ROUTES.map((route) => route.provider))].map((id) => {
  const own = ROUTES.filter((route) => route.provider === id);
  const count = (auth: Route["auth"]): number => own.filter((route) => route.auth === auth).length;
  return { id, route_auth_counts: { public: count("public"), instant: count("instant"), managed: count("connect_required") } };
});
const produck = {
  search: async (need: string, { provider }: { provider?: string } = {}) =>
    provider
      ? { candidates: ROUTES.filter((route) => route.provider === provider).map(cardOf) }
      : { providers: [...new Set(ROUTES.filter((route) => route.topics.test(need)).map((route) => route.provider))].map((id) => ({ id })) },
  getRoute: async (routeId: string) => manual(routeId),
};

const json = (status: number, value: unknown) => ({ status, body: JSON.stringify(value) });

export async function answer(method: string, path: string, body: Record<string, unknown>) {
  if (method === "POST" && path === "/api/v1/search/code") {
    try {
      // Runs this app's own discovery script, on this machine only, so rehearsals cover it too.
      const run = new Function("services", "produck", `return (${String(body["code"])})()`) as (...given: unknown[]) => Promise<unknown>;
      return json(200, { result: await run(services, produck), error: null, logs: [] });
    } catch (error) {
      return json(200, { result: null, error: String(error), logs: [] });
    }
  }
  if (method === "GET" && path.startsWith("/api/v1/routes/")) {
    const route = manual(decodeURIComponent(path.slice("/api/v1/routes/".length)));
    return route ? json(200, route) : json(404, { error: "route_not_found" });
  }
  if (method === "POST" && path === "/api/v1/call") {
    const route = ROUTES.find((entry) => entry.routeId === body["route_id"]);
    if (!route) return json(404, { error: "route_not_found" });
    if (route.auth === "connect_required") return json(401, { error: "unauthenticated_access", message: "access denied, not authenticated" });
    const query = (body["query"] ?? {}) as Record<string, string>;
    if (route.needs && !(route.needs in query)) {
      const errors = [{ field: `query.${route.needs}`, problem: "missing", expected: "string" }];
      return json(400, { error: "preflight_failed", route_id: route.routeId, errors, learned_quirks: route.quirks ?? [] });
    }
    return json(200, { route_id: route.routeId, status: 200, body: route.reply(query), body_truncated: false, latency_ms: 40 });
  }
  return json(404, { error: "not_found" });
}

if (import.meta.main) {
  const pause = Number(process.env.STAND_IN_PAUSE_MS ?? 700);
  createServer((request, response) => {
    let text = "";
    request.on("data", (chunk: Buffer) => (text += chunk.toString()));
    request.on("end", async () => {
      const reply = await answer(request.method ?? "GET", request.url ?? "/", text ? (JSON.parse(text) as Record<string, unknown>) : {});
      setTimeout(() => response.writeHead(reply.status, { "content-type": "application/json" }).end(reply.body), pause);
    });
  }).listen(4010, "127.0.0.1", () => console.log("Stand-in for Produck on http://127.0.0.1:4010/api/v1"));
}

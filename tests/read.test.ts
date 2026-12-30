import { describe, expect, it } from "vitest";
import { discover } from "../agent/lib/produck";
import { calledIn, foundIn, isBare, manualOf, quirksIn } from "../agent/lib/read";
import { passages, shrink } from "../agent/lib/shrink";
import { best } from "../agent/tools/find_service";
import type { FoundService } from "../lib/case";
import { answer } from "../stand-in/produck";

describe("reading Produck", () => {
  it("reads what the discovery script returns, and skips a route it can't call", () => {
    const route = { routeId: "r1", method: "get", path: "/repos/{owner}", about: "A repository", params: ["owner* (path)"], proven: 5 };
    expect(foundIn({ result: [{ id: "GitHub", open: 9, routes: [route, { routeId: "r2" }] }, { id: "stripe", routes: [] }, { routes: [] }] })).toEqual([
      { id: "github", open: 9, routes: [{ ...route, method: "GET" }] },
      { id: "stripe", open: 0, routes: [] },
    ]);
    expect(foundIn({ result: null, error: "x is not defined" })).toEqual([]);
  });
  it("finds quirks in any wording", () => {
    expect(quirksIn({ learned_quirks: ["Send a user agent", { summary: "Dates are UTC" }] })).toEqual(["Send a user agent", "Dates are UTC"]);
    expect(quirksIn(null)).toEqual([]);
  });
  it("leaves example replies out of the manual, so none can be quoted", () => {
    const text = JSON.stringify(manualOf({ routeId: "r", schema: { parameters: [{ name: "ids", in: "query" }], responses: { 200: { example: { usd: 76975 } } } } }));
    expect(text).toContain("ids");
    expect(text).not.toContain("76975");
  });
  it("believes the service's own status over the router's", () => {
    expect(calledIn({ ok: true, status: 200, data: { status: 422, body: { error: "Missing" } } })).toMatchObject({ ok: false, status: 422, body: { error: "Missing" } });
    expect(calledIn({ ok: true, status: 200, data: { status: 200, body: { a: 1 } } })).toMatchObject({ ok: true, body: { a: 1 } });
  });
  it("doesn't take a redirect for an answer", () => {
    expect(calledIn({ ok: true, status: 200, data: { status: 301, body: "<title>Redirect</title>" } })).toMatchObject({ ok: false, status: 301 });
  });
  it("tells a missing account from a bad request", () => {
    expect(calledIn({ ok: false, status: 401, data: { error: "unauthenticated_access" } }).needsKey).toBe(true);
    expect(calledIn({ ok: false, status: 400, data: { error: "preflight_failed" } }).needsKey).toBe(false);
  });
  it("sees that an empty reply is empty", () => {
    expect([{}, [], null, ""].every(isBare)).toBe(true);
    expect(isBare({ price: 0 })).toBe(false);
  });
});

it("ranks services in one request and keeps only open routes that read", async () => {
  process.env.PRODUCK_API_KEY = "stand-in";
  const real = globalThis.fetch;
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    const reply = await answer("POST", "/api/v1/search/code", JSON.parse(String(init.body)) as Record<string, unknown>);
    return new Response(reply.body, { status: reply.status });
  }) as typeof fetch;
  try {
    const found = foundIn((await discover('current price of "bitcoin"')).data);
    expect(found.map((entry) => [entry.id, entry.routes.length])).toEqual([
      ["coingecko", 1],
      ["twelve-data", 1],
      ["defillama", 0],
    ]);
    expect(found[0]?.routes[0]?.params).toEqual(["vs_currencies* (query, string)"]);
    const web = foundIn((await discover("search the web for a page")).data);
    expect(web.find((entry) => entry.id === "firecrawl")?.routes.map((route) => route.path)).toEqual(["/search"]);
  } finally {
    globalThis.fetch = real;
  }
});

it("shrinks a huge reply until it fits, and says what it left out", () => {
  const big = { rows: Array.from({ length: 500 }, (_, n) => ({ n, text: "x".repeat(400), empty: null })) };
  const small = shrink(big, 2_000);
  expect(small.length).toBeLessThanOrEqual(2_000);
  expect(small).toContain("more left out");
  expect(small).not.toContain("null");
});

it("keeps the part of a long page that the claim is about", () => {
  const filler = Array.from({ length: 200 }, (_, n) => `<p>The wall in China was rebuilt in year ${n}.</p>`).join("");
  const page = `<head><title>x</title></head>${filler}<p>It can&#39;t be seen from the Moon with the naked eye.</p>${filler}`;
  const kept = passages(page, "The Great Wall of China is visible from the Moon", 1_000);
  expect(kept.length).toBeLessThanOrEqual(1_000);
  expect(kept).toContain("It can't be seen from the Moon with the naked eye.");
  expect(kept).not.toContain("<");
  expect(shrink({ data: { markdown: page } }, 1_800, "visible from the Moon")).toContain("It can't be seen from the Moon with the naked eye.");
});

it("reads further down the ranking when the visitor has switched the best ones off", () => {
  const route = { routeId: "r", method: "GET", path: "/x", about: "", params: [], proven: 0 };
  const entry = (id: string, state: FoundService["state"]): FoundService => ({ id, name: id, state, routes: state === "ready" ? [route] : [] });
  const ranked = [entry("a", "off"), entry("b", "ready"), entry("c", "closed"), entry("d", "ready"), entry("e", "ready"), entry("f", "ready"), entry("g", "ready")];
  expect(best(ranked).map(({ id }) => id)).toEqual(["a", "b", "c", "d", "e", "f"]);
  expect(best(ranked.slice(0, 3))).toHaveLength(3);
});

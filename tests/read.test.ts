import { describe, expect, it } from "vitest";
import { calledIn, providersIn, quirksIn, routesIn } from "../agent/lib/read";
import { shrink } from "../agent/lib/shrink";

describe("reading Produck", () => {
  it("lists providers once, in Produck's order, whatever the field is called", () => {
    expect(providersIn({ candidates: [{ provider: "coingecko" }, { provider: { id: "osv" } }, { provider: "coingecko" }] })).toEqual(["coingecko", "osv"]);
    expect(providersIn({ data: { providers: [{ slug: "nws" }] } })).toEqual(["nws"]);
    expect(providersIn("oops")).toEqual([]);
  });
  it("reads the documented route shape and skips what can't be called", () => {
    const routes = routesIn({ candidates: [{ routeId: "r1", method: "get", path: "/repos/{owner}" }, { routeId: "r2" }] });
    expect(routes).toEqual([{ routeId: "r1", method: "GET", path: "/repos/{owner}", about: "" }]);
  });
  it("finds quirks, at the top or inside the route", () => {
    expect(quirksIn({ route: { quirks: ["Send a user agent", { summary: "Dates are UTC" }] } })).toEqual(["Send a user agent", "Dates are UTC"]);
    expect(quirksIn(null)).toEqual([]);
  });
  it("believes the service's own status over the router's", () => {
    expect(calledIn({ ok: true, status: 200, data: { status: 422, error: "Missing" } })).toMatchObject({ ok: false, status: 422, body: "Missing" });
    expect(calledIn({ ok: true, status: 200, data: { ok: true, status: 200, data: { a: 1 } } })).toMatchObject({ ok: true, body: { a: 1 } });
    expect(calledIn({ ok: true, status: 200, data: { full_name: "octocat/Hello-World" } })).toMatchObject({ ok: true, body: { full_name: "octocat/Hello-World" } });
  });
  it("tells a missing key from a bad request", () => {
    expect(calledIn({ ok: false, status: 400, data: { error: "Provider credentials required", connect_url: "https://example.com" } }).needsKey).toBe(true);
    expect(calledIn({ ok: false, status: 400, data: { error: "Missing parameter ids" } }).needsKey).toBe(false);
  });
});

it("shrinks a huge reply until it fits, and says what it left out", () => {
  const big = { rows: Array.from({ length: 500 }, (_, n) => ({ n, text: "x".repeat(400), empty: null })) };
  const small = shrink(big, 2_000);
  expect(small.length).toBeLessThanOrEqual(2_000);
  expect(small).toContain("more left out");
  expect(small).not.toContain("null");
});

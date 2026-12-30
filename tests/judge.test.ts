import { describe, expect, it } from "vitest";
import { type Evidence, isQuoted, originOf, type Reading, rule } from "../agent/lib/judge";

const evidence = (id: string, service: string, text: string, origin = service): Evidence => ({ id, service, origin, path: "/x", at: "2026-12-30T00:00:00Z", text });
const reading = (evidence_id: string, quote: string, reads: Reading["reads"] = "for"): Reading => ({ evidence_id, quote, says: "it says so", reads });
const none = new Set<string>();

const gecko = evidence("e1", "coingecko", '{"bitcoin":{"usd":93512.5}}');
const wiki = evidence("e2", "wikipedia", "Bitcoin traded above 90,000 US dollars.");
const llama = evidence("e3", "defillama", '{"coins":{"coingecko:bitcoin":{"price":93510}}}', "coingecko");

describe("a verdict", () => {
  it("stands when two independent sources back the claim", () => {
    const ruling = rule([reading("e1", "93512.5"), reading("e2", "above 90,000 US dollars")], [gecko, wiki], none);
    expect(ruling).toMatchObject({ ok: true, verdict: "stands" });
  });
  it("falls when both contradict it, and is split when they disagree", () => {
    expect(rule([reading("e1", "93512.5", "against"), reading("e2", "above 90,000", "against")], [gecko, wiki], none)).toMatchObject({ verdict: "falls" });
    expect(rule([reading("e1", "93512.5", "against"), reading("e2", "above 90,000")], [gecko, wiki], none)).toMatchObject({ verdict: "split" });
  });
  it("is refused on one source, or on one source used twice", () => {
    expect(rule([reading("e1", "93512.5")], [gecko], none)).toMatchObject({ ok: false });
    expect(rule([reading("e1", "93512.5"), reading("e1", "bitcoin")], [gecko], none)).toMatchObject({ ok: false, why: expect.stringContaining("used twice") });
  });
  it("is refused when two services pass on the same data", () => {
    expect(rule([reading("e1", "93512.5"), reading("e3", "93510")], [gecko, llama], none)).toMatchObject({ ok: false, why: expect.stringContaining("same data") });
  });
  it("is refused when a quote isn't in the reply, or the source was knocked out", () => {
    expect(rule([reading("e1", "101,000"), reading("e2", "above 90,000")], [gecko, wiki], none)).toMatchObject({ ok: false, why: expect.stringContaining("not in e1") });
    expect(rule([reading("e1", "93512.5"), reading("e2", "above 90,000")], [gecko, wiki], new Set(["wikipedia"]))).toMatchObject({
      ok: false,
      why: expect.stringContaining("switched off"),
    });
  });
  it("is refused on evidence nobody collected", () => {
    expect(rule([reading("e9", "93512.5"), reading("e2", "above 90,000")], [gecko, wiki], none)).toMatchObject({ ok: false });
  });
});

describe("a quote", () => {
  it("must be whole: part of a number doesn't count", () => {
    expect(isQuoted("93512", gecko.text)).toBe(false);
    expect(isQuoted("512.5", gecko.text)).toBe(false);
    expect(isQuoted("93512.5", gecko.text)).toBe(true);
    expect(isQuoted("90", wiki.text)).toBe(false);
    expect(isQuoted("90,000", wiki.text)).toBe(true);
  });
  it("forgives spacing, case and curly quotes, and nothing else", () => {
    expect(isQuoted("bitcoin  Traded", wiki.text)).toBe(true);
    expect(isQuoted("it’s", "It's here")).toBe(true);
    expect(isQuoted("Bitcoin fell", wiki.text)).toBe(false);
  });
});

it("knows that DefiLlama passes on CoinGecko's price when asked by CoinGecko's name", () => {
  expect(originOf("defillama", { path_params: { coins: "coingecko:bitcoin" } })).toBe("coingecko");
  expect(originOf("defillama", { path_params: { coins: "ethereum:0x2260" } })).toBe("defillama");
});

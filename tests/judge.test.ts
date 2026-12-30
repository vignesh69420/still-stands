import { describe, expect, it } from "vitest";
import { type Evidence, isQuoted, type Reading, rule, sourceOf } from "../agent/lib/judge";

const evidence = (id: string, service: string, text: string): Evidence => ({ id, service, path: "/x", at: "2026-12-30T00:00:00Z", text });
const reading = (evidence_id: string, quote: string, reads: Reading["reads"] = "for"): Reading => ({ evidence_id, quote, says: "it says so", reads });
const none = new Set<string>();

const gecko = evidence("e1", "coingecko", '{"bitcoin":{"usd":93512.5}}');
const wiki = evidence("e2", "wikipedia", "Bitcoin traded above 90,000 US dollars.");
const results = (...pages: [url: string, text: string][]) => JSON.stringify({ results: pages.map(([url, text]) => ({ url, highlights: [text] })) });
const web = evidence("e3", "exa", results(["https://www.coingecko.com/en/coins/bitcoin", "Bitcoin is at $93,510 now"], ["https://news.example/btc", "One coin\nsells for $93,498"]));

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
  it("counts a web search as the page it quotes", () => {
    const own = rule([reading("e1", "93512.5"), reading("e3", "sells for $93,498")], [gecko, web], none);
    expect(own).toMatchObject({ ok: true, supports: [{ page: null }, { page: "https://news.example/btc" }] });
    expect(rule([reading("e1", "93512.5"), reading("e3", "$93,510")], [gecko, web], none)).toMatchObject({ ok: false, why: expect.stringContaining("same data") });
    expect(rule([reading("e2", "above 90,000"), reading("e3", "$93,510")], [wiki, web], new Set(["coingecko"]))).toMatchObject({ ok: false, why: expect.stringContaining("switched off") });
  });
  it("takes one source from each service, so one knock-out can't take both", () => {
    expect(rule([reading("e3", "$93,510"), reading("e3", "sells for $93,498")], [web], none)).toMatchObject({ ok: false, why: expect.stringContaining("came through") });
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
    expect(isQuoted("{}", "{}")).toBe(false);
  });
});

it("won't guess which page a quote is from", () => {
  expect(sourceOf(web, "highlights")).toMatchObject({ origin: "coingecko" });
  expect(sourceOf(web, "not there")).toBeNull();
  expect(sourceOf({ ...web, text: "cut off {" }, "cut off")).toBeNull();
});

it("counts a page that was read whole as that page's own", () => {
  const read = { ...evidence("e4", "firecrawl", '{"markdown":"It fell to 12."}'), page: "https://en.wikipedia.org/wiki/X" };
  expect(sourceOf(read, "It fell to 12.")).toEqual({ origin: "wikipedia", page: "https://en.wikipedia.org/wiki/X" });
  expect(sourceOf({ ...read, page: "javascript:alert(1)" }, "It fell to 12.")).toBeNull();
});

it("reads link/source_url fields and refuses a search engine quoting its own wrapper domain", () => {
  const viaLink = evidence("e5", "parallel", JSON.stringify({ results: [{ link: "https://reuters.com/fx", snippet: "Dollar hit 93.5 INR" }] }));
  expect(sourceOf(viaLink, "93.5 INR")).toEqual({ origin: "reuters.com", page: "https://reuters.com/fx" });
  const selfHosted = evidence("e6", "exa", results(["https://exa.ai/answers/fx", "USDINR is currently at 93.67 today"]));
  expect(rule([reading("e1", "93512.5"), reading("e6", "93.67 today")], [gecko, selfHosted], none)).toMatchObject({
    ok: false,
    why: expect.stringContaining("own domain"),
  });
});

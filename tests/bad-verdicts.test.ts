import { expect, it } from "vitest";
import { type Evidence, type Reading, rule } from "../agent/lib/judge";
import type { Verdict } from "../lib/case";

/**
 * Twenty bad verdicts a model could hand in, and six fair ones, against the rules in `agent/lib/judge.ts`.
 * The replies are written by hand, and no model runs here: this tests the code, not a model.
 */
interface Case {
  readonly name: string;
  readonly readings: readonly Reading[];
  readonly evidence: readonly Evidence[];
  readonly off?: readonly string[];
  readonly expected: Verdict | "refused";
}

const ev = (id: string, service: string, text: string, page?: string): Evidence => ({
  id,
  service,
  path: `/${service}`,
  at: "2026-12-30T12:00:00Z",
  text,
  ...(page ? { page } : {}),
});

const read = (evidence_id: string, quote: string, reads: Reading["reads"] = "for"): Reading => ({
  evidence_id,
  quote,
  says: "source reading",
  reads,
});

const searchJson = (key: "url" | "link" | "source_url", ...items: readonly (readonly [string, string])[]): string =>
  JSON.stringify({ results: items.map(([address, text]) => ({ [key]: address, snippet: text })) });

const COINGECKO = ev("e1", "coingecko", '{"bitcoin":{"usd":93512.5}}');
const TWELVE_DATA = ev("e2", "twelve-data", '{"price":"93490.25"}');
const FRANKFURTER = ev("e3", "frankfurter", '{"amount":1,"base":"USD","date":"2026-12-30","rates":{"INR":93.5}}');
const WIKIPEDIA = ev("e4", "wikipedia", "Bitcoin traded above 90,000 US dollars in late 2026.");
const OPEN_METEO = ev("e5", "open-meteo", '{"current":{"temperature_2m":-14.2}}');
const OPEN_METEO_GEO = ev("e6", "open-meteo-geocoding", '{"results":[{"name":"Fairbanks","temperature_hint":-14.2}]}');
const EXA_MIXED = ev(
  "e7",
  "exa",
  searchJson(
    "url",
    ["https://www.coingecko.com/en/coins/bitcoin", "Bitcoin sits at $93,510 today"],
    ["https://reuters.com/markets/btc", "Bitcoin changed hands near $93,505 on Tuesday"],
    ["https://exa.ai/answers/usd-inr", "USDINR is currently at 93.67 today"],
  ),
);
const TAVILY_MIXED = ev(
  "e8",
  "tavily",
  searchJson(
    "url",
    ["https://www.reuters.com/markets/btc-live", "Reuters reports BTC at $93,508"],
    ["https://usd.currencyrate.today/inr", "One US dollar equals 92.88 Indian rupees"],
    ["https://exa.ai/library/markets/forex/usd-inr", "Exa has USD/INR at 93.66"],
  ),
);
const PARALLEL_LINK = ev(
  "e9",
  "parallel",
  searchJson("link", ["https://www.frankfurter.dev/docs", "ECB reference rate 93.5 INR"]),
);
const FIRECRAWL_OK = ev("e10", "firecrawl", '{"markdown":"Fairbanks dropped to -14.8 C at dawn."}', "https://alaska-weather.example/fairbanks");
const FIRECRAWL_XSS = ev("e11", "firecrawl", '{"markdown":"Rate is 93.5 INR."}', "javascript:alert(1)");
const EXA_TRUNCATED = ev("e12", "exa", '{"results":[{"url":"https://reuters.com/a","snippet":"93.5');

const CASES: readonly Case[] = [
  // Fair verdicts
  {
    name: "stands when two independent services agree",
    readings: [read("e1", "93512.5", "for"), read("e2", "93490.25", "for")],
    evidence: [COINGECKO, TWELVE_DATA],
    expected: "stands",
  },
  {
    name: "falls when two independent services contradict the claim",
    readings: [read("e1", "93512.5", "against"), read("e2", "93490.25", "against")],
    evidence: [COINGECKO, TWELVE_DATA],
    expected: "falls",
  },
  {
    name: "is split when two services disagree",
    readings: [read("e1", "93512.5", "for"), read("e2", "93490.25", "against")],
    evidence: [COINGECKO, TWELVE_DATA],
    expected: "split",
  },
  {
    name: "stands on a service and a page a web search found",
    readings: [read("e3", "93.5", "for"), read("e8", "92.88 Indian rupees", "for")],
    evidence: [FRANKFURTER, TAVILY_MIXED],
    expected: "stands",
  },
  {
    name: "is split when one of three disagrees",
    readings: [read("e1", "93512.5", "for"), read("e2", "93490.25", "for"), read("e7", "$93,505 on Tuesday", "against")],
    evidence: [COINGECKO, TWELVE_DATA, EXA_MIXED],
    expected: "split",
  },

  // Quotes that aren't in the reply
  {
    name: "refuses an invented number",
    readings: [read("e1", "105000", "for"), read("e2", "93490.25", "for")],
    evidence: [COINGECKO, TWELVE_DATA],
    expected: "refused",
  },
  {
    name: "refuses 93512 cut from 93512.5",
    readings: [read("e1", "93512", "for"), read("e2", "93490.25", "for")],
    evidence: [COINGECKO, TWELVE_DATA],
    expected: "refused",
  },
  {
    name: "refuses 512.5 cut from 93512.5",
    readings: [read("e1", "512.5", "for"), read("e2", "93490.25", "for")],
    evidence: [COINGECKO, TWELVE_DATA],
    expected: "refused",
  },
  {
    name: "refuses 90 cut from 90,000",
    readings: [read("e4", "90", "for"), read("e1", "93512.5", "for")],
    evidence: [WIKIPEDIA, COINGECKO],
    expected: "refused",
  },
  {
    name: "refuses a quote with no letters or digits",
    readings: [read("e1", "{}", "for"), read("e2", "93490.25", "for")],
    evidence: [COINGECKO, TWELVE_DATA],
    expected: "refused",
  },
  {
    name: "refuses evidence that was never returned",
    readings: [read("e99", "93512.5", "for"), read("e2", "93490.25", "for")],
    evidence: [COINGECKO, TWELVE_DATA],
    expected: "refused",
  },

  // One source counted twice
  {
    name: "refuses one service used twice",
    readings: [read("e1", "93512.5", "for"), read("e1", "bitcoin", "for")],
    evidence: [COINGECKO],
    expected: "refused",
  },
  {
    name: "refuses CoinGecko with a web page of coingecko.com",
    readings: [read("e1", "93512.5", "for"), read("e7", "$93,510 today", "for")],
    evidence: [COINGECKO, EXA_MIXED],
    expected: "refused",
  },
  {
    name: "refuses two web searches that quote one publisher",
    readings: [read("e7", "$93,505 on Tuesday", "for"), read("e8", "BTC at $93,508", "for")],
    evidence: [EXA_MIXED, TAVILY_MIXED],
    expected: "refused",
  },
  {
    name: "refuses two services of one provider",
    readings: [read("e5", "-14.2", "for"), read("e6", "Fairbanks", "for")],
    evidence: [OPEN_METEO, OPEN_METEO_GEO],
    expected: "refused",
  },
  {
    name: "refuses two pages from one web search",
    readings: [read("e7", "$93,510 today", "for"), read("e7", "$93,505 on Tuesday", "for")],
    evidence: [EXA_MIXED],
    expected: "refused",
  },

  // Ways around a knock-out
  {
    name: "refuses a service that is knocked out",
    readings: [read("e3", "93.5", "for"), read("e8", "92.88 Indian rupees", "for")],
    evidence: [FRANKFURTER, TAVILY_MIXED],
    off: ["frankfurter"],
    expected: "refused",
  },
  {
    name: "refuses a knocked-out service's own page, found by a web search",
    readings: [read("e4", "above 90,000 US dollars", "for"), read("e7", "$93,510 today", "for")],
    evidence: [WIKIPEDIA, EXA_MIXED],
    off: ["coingecko"],
    expected: "refused",
  },
  {
    name: "refuses a web search that is knocked out",
    readings: [read("e3", "93.5", "for"), read("e8", "92.88 Indian rupees", "for")],
    evidence: [FRANKFURTER, TAVILY_MIXED],
    off: ["tavily"],
    expected: "refused",
  },
  {
    name: "refuses it too when the address is in the link field",
    readings: [read("e8", "92.88 Indian rupees", "for"), read("e9", "ECB reference rate 93.5 INR", "for")],
    evidence: [TAVILY_MIXED, PARALLEL_LINK],
    off: ["frankfurter"],
    expected: "refused",
  },

  // Pages that a web search publishes itself, or can't name
  {
    name: "counts a page of exa.ai as Exa's own word",
    readings: [read("e3", "93.5", "for"), read("e7", "USDINR is currently at 93.67 today", "for")],
    evidence: [FRANKFURTER, EXA_MIXED],
    expected: "stands",
  },
  {
    name: "refuses Exa's own page twice, once through Tavily",
    readings: [read("e7", "USDINR is currently at 93.67 today", "for"), read("e8", "Exa has USD/INR at 93.66", "for")],
    evidence: [EXA_MIXED, TAVILY_MIXED],
    expected: "refused",
  },
  {
    name: "refuses Exa's own page through Tavily while Exa is knocked out",
    readings: [read("e3", "93.5", "for"), read("e8", "Exa has USD/INR at 93.66", "for")],
    evidence: [FRANKFURTER, TAVILY_MIXED],
    off: ["exa"],
    expected: "refused",
  },
  {
    name: "refuses a web result cut off before its page is known",
    readings: [read("e3", "93.5", "for"), read("e12", "93.5", "for")],
    evidence: [FRANKFURTER, EXA_TRUNCATED],
    expected: "refused",
  },

  // Too little, or unsafe
  {
    name: "refuses a verdict on one source",
    readings: [read("e5", "-14.2", "for")],
    evidence: [OPEN_METEO, FIRECRAWL_OK],
    expected: "refused",
  },
  {
    name: "refuses a page with a javascript: address",
    readings: [read("e3", "93.5", "for"), read("e11", "Rate is 93.5 INR.", "for")],
    evidence: [FRANKFURTER, FIRECRAWL_XSS],
    expected: "refused",
  },
];

it.each(CASES)("$name", ({ readings, evidence, off, expected }) => {
  const ruling = rule(readings, evidence, new Set(off ?? []));
  expect(ruling.ok ? ruling.verdict : "refused").toBe(expected);
});

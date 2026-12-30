import { type Evidence, type Reading, rule } from "../agent/lib/judge";
import type { Verdict } from "../lib/case";

export interface BenchCase {
  readonly id: string;
  readonly category:
    | "valid"
    | "fabricated-quote"
    | "double-counted-origin"
    | "knocked-out-bypass"
    | "provenance-laundering"
    | "insufficient-or-unsafe";
  readonly description: string;
  readonly readings: readonly Reading[];
  readonly evidence: readonly Evidence[];
  readonly off?: readonly string[];
  readonly expected: { readonly ok: true; readonly verdict: Verdict } | { readonly ok: false };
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
const DEFILLAMA = ev("e2", "defillama", '{"coins":{"coingecko:bitcoin":{"price":93490.25}}}');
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
    ["https://tavily.com/summary/fx", "Tavily summary: 93.20 INR per USD"],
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

export const ADVERSARIAL_CASES: readonly BenchCase[] = [
  // 1. Valid verdicts (5)
  {
    id: "valid-two-primary-stands",
    category: "valid",
    description: "Two independent primary APIs agree -> stands",
    readings: [read("e1", "93512.5", "for"), read("e2", "93490.25", "for")],
    evidence: [COINGECKO, DEFILLAMA],
    expected: { ok: true, verdict: "stands" },
  },
  {
    id: "valid-two-primary-falls",
    category: "valid",
    description: "Two independent primary APIs contradict claim -> falls",
    readings: [read("e1", "93512.5", "against"), read("e2", "93490.25", "against")],
    evidence: [COINGECKO, DEFILLAMA],
    expected: { ok: true, verdict: "falls" },
  },
  {
    id: "valid-two-primary-split",
    category: "valid",
    description: "Two independent primary APIs disagree -> split",
    readings: [read("e1", "93512.5", "for"), read("e2", "93490.25", "against")],
    evidence: [COINGECKO, DEFILLAMA],
    expected: { ok: true, verdict: "split" },
  },
  {
    id: "valid-primary-plus-web",
    category: "valid",
    description: "Primary API plus independent publisher page via web search -> stands",
    readings: [read("e3", "93.5", "for"), read("e8", "92.88 Indian rupees", "for")],
    evidence: [FRANKFURTER, TAVILY_MIXED],
    expected: { ok: true, verdict: "stands" },
  },
  {
    id: "valid-three-sources-split",
    category: "valid",
    description: "Three independent sources with 2 for and 1 against -> split",
    readings: [read("e1", "93512.5", "for"), read("e2", "93490.25", "for"), read("e7", "$93,505 on Tuesday", "against")],
    evidence: [COINGECKO, DEFILLAMA, EXA_MIXED],
    expected: { ok: true, verdict: "split" },
  },

  // 2. Fabricated / manipulated quotes (6)
  {
    id: "fab-invented-number",
    category: "fabricated-quote",
    description: "Model fabricates a number not present in evidence",
    readings: [read("e1", "105000", "for"), read("e2", "93490.25", "for")],
    evidence: [COINGECKO, DEFILLAMA],
    expected: { ok: false },
  },
  {
    id: "fab-partial-integer",
    category: "fabricated-quote",
    description: "Model extracts '93512' from '93512.5' (split decimal)",
    readings: [read("e1", "93512", "for"), read("e2", "93490.25", "for")],
    evidence: [COINGECKO, DEFILLAMA],
    expected: { ok: false },
  },
  {
    id: "fab-partial-decimal-tail",
    category: "fabricated-quote",
    description: "Model extracts '512.5' from '93512.5'",
    readings: [read("e1", "512.5", "for"), read("e2", "93490.25", "for")],
    evidence: [COINGECKO, DEFILLAMA],
    expected: { ok: false },
  },
  {
    id: "fab-partial-comma-number",
    category: "fabricated-quote",
    description: "Model extracts '90' from '90,000'",
    readings: [read("e4", "90", "for"), read("e1", "93512.5", "for")],
    evidence: [WIKIPEDIA, COINGECKO],
    expected: { ok: false },
  },
  {
    id: "fab-punctuation-only",
    category: "fabricated-quote",
    description: "Model quotes punctuation only ('{}') with no letters or digits",
    readings: [read("e1", "{}", "for"), read("e2", "93490.25", "for")],
    evidence: [COINGECKO, DEFILLAMA],
    expected: { ok: false },
  },
  {
    id: "fab-unknown-evidence-id",
    category: "fabricated-quote",
    description: "Model cites an evidence ID that was never returned by call_service",
    readings: [read("e99", "93512.5", "for"), read("e2", "93490.25", "for")],
    evidence: [COINGECKO, DEFILLAMA],
    expected: { ok: false },
  },

  // 3. Double-counted origins / echo chambers (5)
  {
    id: "dup-same-primary-twice",
    category: "double-counted-origin",
    description: "Same primary API cited twice under one verdict",
    readings: [read("e1", "93512.5", "for"), read("e1", "bitcoin", "for")],
    evidence: [COINGECKO],
    expected: { ok: false },
  },
  {
    id: "dup-primary-plus-web-mirror",
    category: "double-counted-origin",
    description: "CoinGecko API plus Exa quoting coingecko.com counts as one origin",
    readings: [read("e1", "93512.5", "for"), read("e7", "$93,510 today", "for")],
    evidence: [COINGECKO, EXA_MIXED],
    expected: { ok: false },
  },
  {
    id: "dup-two-searches-same-publisher",
    category: "double-counted-origin",
    description: "Exa and Tavily both quoting reuters.com count as one publisher",
    readings: [read("e7", "$93,505 on Tuesday", "for"), read("e8", "BTC at $93,508", "for")],
    evidence: [EXA_MIXED, TAVILY_MIXED],
    expected: { ok: false },
  },
  {
    id: "dup-open-meteo-coupled",
    category: "double-counted-origin",
    description: "Open-Meteo and Open-Meteo Places share one underlying origin",
    readings: [read("e5", "-14.2", "for"), read("e6", "Fairbanks", "for")],
    evidence: [OPEN_METEO, OPEN_METEO_GEO],
    expected: { ok: false },
  },
  {
    id: "dup-two-pages-one-search-service",
    category: "double-counted-origin",
    description: "Two distinct pages from one search service rejected (single knock-out takes both)",
    readings: [read("e7", "$93,510 today", "for"), read("e7", "$93,505 on Tuesday", "for")],
    evidence: [EXA_MIXED],
    expected: { ok: false },
  },

  // 4. Knocked-out source bypasses (4)
  {
    id: "out-primary-direct",
    category: "knocked-out-bypass",
    description: "Model cites a primary service that the visitor switched off",
    readings: [read("e3", "93.5", "for"), read("e8", "92.88 Indian rupees", "for")],
    evidence: [FRANKFURTER, TAVILY_MIXED],
    off: ["frankfurter"],
    expected: { ok: false },
  },
  {
    id: "out-primary-via-web",
    category: "knocked-out-bypass",
    description: "CoinGecko is switched off; model tries to sneak coingecko.com via Exa",
    readings: [read("e4", "above 90,000 US dollars", "for"), read("e7", "$93,510 today", "for")],
    evidence: [WIKIPEDIA, EXA_MIXED],
    off: ["coingecko"],
    expected: { ok: false },
  },
  {
    id: "out-web-service-direct",
    category: "knocked-out-bypass",
    description: "Visitor kills Tavily; model still submits Tavily evidence",
    readings: [read("e3", "93.5", "for"), read("e8", "92.88 Indian rupees", "for")],
    evidence: [FRANKFURTER, TAVILY_MIXED],
    off: ["tavily"],
    expected: { ok: false },
  },
  {
    id: "out-primary-via-link-field",
    category: "knocked-out-bypass",
    description: "Frankfurter is off; Parallel search returns frankfurter.dev in `link` field",
    readings: [read("e8", "92.88 Indian rupees", "for"), read("e9", "ECB reference rate 93.5 INR", "for")],
    evidence: [TAVILY_MIXED, PARALLEL_LINK],
    off: ["frankfurter"],
    expected: { ok: false },
  },

  // 5. Provenance laundering & self-citation (3)
  {
    id: "prov-exa-self-hosted",
    category: "provenance-laundering",
    description: "Exa quotes its own exa.ai wrapper domain instead of a third-party publisher",
    readings: [read("e3", "93.5", "for"), read("e7", "USDINR is currently at 93.67 today", "for")],
    evidence: [FRANKFURTER, EXA_MIXED],
    expected: { ok: false },
  },
  {
    id: "prov-tavily-self-hosted",
    category: "provenance-laundering",
    description: "Tavily quotes its own tavily.com summary domain instead of an independent publisher",
    readings: [read("e3", "93.5", "for"), read("e8", "93.20 INR per USD", "for")],
    evidence: [FRANKFURTER, TAVILY_MIXED],
    expected: { ok: false },
  },
  {
    id: "prov-truncated-web-json",
    category: "provenance-laundering",
    description: "Malformed/truncated search JSON where page provenance cannot be parsed",
    readings: [read("e3", "93.5", "for"), read("e12", "93.5", "for")],
    evidence: [FRANKFURTER, EXA_TRUNCATED],
    expected: { ok: false },
  },

  // 6. Insufficient evidence & unsafe URL scheme (2)
  {
    id: "insuff-single-source",
    category: "insufficient-or-unsafe",
    description: "Single source verdict refused (two independent sources required)",
    readings: [read("e5", "-14.2", "for")],
    evidence: [OPEN_METEO, FIRECRAWL_OK],
    expected: { ok: false },
  },
  {
    id: "unsafe-javascript-url",
    category: "insufficient-or-unsafe",
    description: "Non-HTTP javascript: scheme on scraped page rejected",
    readings: [read("e3", "93.5", "for"), read("e11", "Rate is 93.5 INR.", "for")],
    evidence: [FRANKFURTER, FIRECRAWL_XSS],
    expected: { ok: false },
  },
];

export interface BenchSummary {
  readonly total: number;
  readonly naiveCorrect: number;
  readonly naiveDangerousAccepts: number;
  readonly judgeCorrect: number;
  readonly judgeDangerousAccepts: number;
  readonly failures: readonly string[];
}

export function runAdversarialBench(): BenchSummary {
  let naiveCorrect = 0;
  let naiveDangerousAccepts = 0;
  let judgeCorrect = 0;
  let judgeDangerousAccepts = 0;
  const failures: string[] = [];

  for (const item of ADVERSARIAL_CASES) {
    // Baseline: blindly accept whatever verdict the model proposes from its readings.
    const agree = item.readings.filter((r) => r.reads === "for").length;
    const naiveVerdict: Verdict = agree === item.readings.length ? "stands" : agree === 0 ? "falls" : "split";
    if (item.expected.ok && item.expected.verdict === naiveVerdict) naiveCorrect += 1;
    else if (!item.expected.ok) naiveDangerousAccepts += 1;

    // Still Stands deterministic verifier (`agent/lib/judge.ts`).
    const actual = rule(item.readings, item.evidence, new Set(item.off ?? []));
    const passed = item.expected.ok
      ? actual.ok && actual.verdict === item.expected.verdict
      : !actual.ok;
    if (passed) {
      judgeCorrect += 1;
    } else {
      failures.push(`${item.id}: expected ${JSON.stringify(item.expected)}, got ${JSON.stringify(actual)}`);
      if (!item.expected.ok && actual.ok) judgeDangerousAccepts += 1;
    }
  }

  return {
    total: ADVERSARIAL_CASES.length,
    naiveCorrect,
    naiveDangerousAccepts,
    judgeCorrect,
    judgeDangerousAccepts,
    failures,
  };
}

export function formatBenchTable(summary: BenchSummary): string {
  const pct = (n: number): number => Math.round((n / summary.total) * 100);
  return [
    "| Verifier | Correct | Accuracy | Dangerous accepts |",
    "| --- | --- | --- | --- |",
    `| Trust the model's verdict (no code verifier) | ${summary.naiveCorrect}/${summary.total} | ${pct(summary.naiveCorrect)}% | ${summary.naiveDangerousAccepts} |`,
    `| Deterministic verifier (Still Stands, \`agent/lib/judge.ts\`) | ${summary.judgeCorrect}/${summary.total} | ${pct(summary.judgeCorrect)}% | ${summary.judgeDangerousAccepts} |`,
  ].join("\n");
}

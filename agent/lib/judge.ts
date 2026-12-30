import type { Support, Verdict } from "../../lib/case";
import { isWebSearch, serviceName } from "../../lib/catalogue";

/**
 * The model says what each source reads. This file decides the verdict, and refuses one the
 * evidence can't carry: a made-up quote, a source that is out, or one source counted twice.
 */
export interface Evidence {
  readonly id: string;
  readonly service: string;
  readonly path: string;
  readonly at: string;
  readonly text: string;
  /** The address the agent asked for, when it had one web page read. */
  readonly page?: string;
}

export interface Reading {
  readonly evidence_id: string;
  readonly quote: string;
  readonly says: string;
  readonly reads: "for" | "against";
}

export type Ruling =
  | { readonly ok: true; readonly verdict: Verdict; readonly supports: readonly Support[] }
  | { readonly ok: false; readonly why: string };

const flat = (text: string): string =>
  text
    .normalize("NFKC")
    .replace(/\\"/g, '"')
    .replace(/\\[nrt]/g, " ")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

const isWord = (char: string | undefined): boolean => char !== undefined && /[\p{L}\p{N}]/u.test(char);

const isDigit = (char: string | undefined): boolean => char !== undefined && char >= "0" && char <= "9";

/** True when the quote is in the text as whole words, so neither "93" nor "512" is found inside "93.512". */
export function isQuoted(quote: string, text: string): boolean {
  const needle = flat(quote);
  const hay = flat(text);
  if (needle.length < 2 || !/[\p{L}\p{N}]/u.test(needle)) return false;
  for (let from = hay.indexOf(needle); from !== -1; from = hay.indexOf(needle, from + 1)) {
    const before = hay[from - 1];
    const after = hay[from + needle.length];
    const cutsBefore = isWord(needle[0]) && isWord(before);
    const cutsAfter = isWord(needle[needle.length - 1]) && isWord(after);
    const splitsBefore = isDigit(needle[0]) && /[.,]/.test(before ?? "") && isDigit(hay[from - 2]);
    const splitsAfter = isDigit(needle[needle.length - 1]) && /[.,]/.test(after ?? "") && isDigit(hay[from + needle.length + 1]);
    if (!cutsBefore && !cutsAfter && !splitsBefore && !splitsAfter) return true;
  }
  return false;
}

/** Sites that belong to a service in the catalogue, so the same data can't count again through the web. */
const HOME: readonly (readonly [RegExp, string])[] = [
  [/(^|\.)coingecko\.com$/, "coingecko"],
  [/(^|\.)wikipedia\.org$/, "wikipedia"],
  [/(^|\.)github\.com$/, "github"],
  [/^news\.ycombinator\.com$/, "hackernews"],
  [/(^|\.)weather\.gov$/, "nws"],
  [/(^|\.)open-meteo\.com$/, "open-meteo"],
  [/(^|\.)openalex\.org$/, "openalex"],
  [/(^|\.)gleif\.org$/, "gleif"],
  [/^osv\.dev$/, "osv"],
  [/(^|\.)frankfurter\.dev$/, "frankfurter"],
  [/(^|\.)finnhub\.io$/, "finnhub"],
  [/(^|\.)twelvedata\.com$/, "twelve-data"],
  [/(^|\.)defillama\.com$/, "defillama"],
  [/(^|\.)huggingface\.co$/, "hugging-face"],
  [/(^|\.)vercel\.com$/, "vercel"],
  [/(^|\.)apollo\.io$/, "apollo"],
  [/(^|\.)companyenrich\.com$/, "companyenrich"],
  [/(^|\.)graphhopper\.com$/, "graphhopper"],
  [/(^|\.)openrouter\.ai$/, "openrouter"],
  [/(^|\.)replicate\.com$/, "replicate"],
  [/(^|\.)supadata\.ai$/, "supadata"],
];

/** Search engines' own wrapper domains: a quote from the search engine's own host isn't an independent publisher. */
const SELF_HOST: Readonly<Record<string, RegExp>> = {
  exa: /(^|\.)exa\.ai$/,
  tavily: /(^|\.)tavily\.com$/,
  firecrawl: /(^|\.)firecrawl\.dev$/,
  parallel: /(^|\.)parallel\.ai$/,
};

interface Source {
  /** Who the data really comes from. Two services passing on one origin are one source. */
  readonly origin: string;
  readonly page: string | null;
  readonly selfHosted?: true;
}

/** Where a quote really comes from, or null when a web search can't say which page holds it. */
export function sourceOf(item: Evidence, quote: string): Source | null {
  if (!isWebSearch(item.service)) return { origin: item.service === "open-meteo-geocoding" ? "open-meteo" : item.service, page: null };
  const url = item.page && isPage(item.page) ? item.page : pagesIn(item.text).find((entry) => isQuoted(quote, entry.text))?.url;
  if (!url) return null;
  const host = new URL(url).hostname.replace(/^www\./, "");
  if (SELF_HOST[item.service]?.test(host)) return { origin: item.service, page: url, selfHosted: true };
  return { origin: HOME.find(([site]) => site.test(host))?.[1] ?? host, page: url };
}

const isPage = (url: string): boolean => URL.canParse(url) && /^https?:/.test(url);

const urlOf = (record: Record<string, unknown>): string | undefined => {
  for (const key of ["url", "link", "source_url", "sourceUrl"]) {
    const value = record[key];
    if (typeof value === "string" && isPage(value)) return value;
  }
  return undefined;
};

function pagesIn(text: string): { url: string; text: string }[] {
  const pages: { url: string; text: string }[] = [];
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (typeof value === "object" && value !== null) {
      const url = urlOf(value as Record<string, unknown>);
      if (url) pages.push({ url, text: JSON.stringify(value) });
      else Object.values(value).forEach(walk);
    }
  };
  try {
    walk(JSON.parse(text));
  } catch {
    return [];
  }
  return pages;
}

export function rule(readings: readonly Reading[], evidence: readonly Evidence[], off: ReadonlySet<string>): Ruling {
  const supports: Support[] = [];
  const origins = new Map<string, string>();
  for (const reading of readings) {
    const item = evidence.find((entry) => entry.id === reading.evidence_id);
    if (!item) return { ok: false, why: `There is no evidence ${reading.evidence_id}. Use an id that call_service returned.` };
    const name = serviceName(item.service);
    if (off.has(item.service)) return { ok: false, why: `${name} is switched off, so ${item.id} no longer counts. Find another service.` };
    if (!isQuoted(reading.quote, item.text)) {
      return { ok: false, why: `"${reading.quote}" is not in ${item.id}. Copy the quote exactly, or call again for a reply that holds it.` };
    }
    const source = sourceOf(item, reading.quote);
    if (!source) return { ok: false, why: `"${reading.quote}" isn't within one page of ${item.id}. Quote the text of a single result.` };
    if (source.selfHosted) {
      return { ok: false, why: `That result is on ${name}'s own domain, not an independent publisher. Quote a third-party page or call another service.` };
    }
    if (off.has(source.origin)) {
      return { ok: false, why: `That page is ${serviceName(source.origin)}'s own, and ${serviceName(source.origin)} is switched off. Quote another page.` };
    }
    const twin = origins.get(source.origin);
    if (twin) {
      const why = twin === item.service ? `${name} is used twice.` : `${name} and ${serviceName(twin)} pass on the same data.`;
      return { ok: false, why: `${why} That is one source. Find a second, independent one.` };
    }
    if (supports.some((support) => support.service === item.service)) {
      return { ok: false, why: `Both quotes came through ${name}, so knocking it out would take both. Use a second service.` };
    }
    origins.set(source.origin, item.service);
    supports.push({
      evidenceId: item.id,
      service: item.service,
      path: item.path,
      page: source.page,
      quote: reading.quote.trim(),
      says: reading.says.trim(),
      reads: reading.reads,
      at: item.at,
    });
  }
  if (supports.length < 2) return { ok: false, why: "One source is not enough. Find a second, independent one." };
  const agree = supports.filter((support) => support.reads === "for").length;
  const verdict: Verdict = agree === supports.length ? "stands" : agree === 0 ? "falls" : "split";
  return { ok: true, verdict, supports };
}

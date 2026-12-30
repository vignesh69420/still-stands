import type { Support, Verdict } from "../../lib/case";
import { serviceName } from "../../lib/catalogue";

/**
 * The model says what each source reads. This file decides the verdict, and refuses one the
 * evidence can't carry: a made-up quote, a source that is out, or one source counted twice.
 */
export interface Evidence {
  readonly id: string;
  readonly service: string;
  /** Who the data really comes from. Two services passing on one origin are one source. */
  readonly origin: string;
  readonly path: string;
  readonly at: string;
  readonly text: string;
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
  text.normalize("NFKC").replace(/\\"/g, '"').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();

const isWord = (char: string | undefined): boolean => char !== undefined && /[\p{L}\p{N}]/u.test(char);

const isDigit = (char: string | undefined): boolean => char !== undefined && char >= "0" && char <= "9";

/** True when the quote is in the text as whole words, so neither "93" nor "512" is found inside "93.512". */
export function isQuoted(quote: string, text: string): boolean {
  const needle = flat(quote);
  const hay = flat(text);
  if (needle.length < 2) return false;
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
    const twin = origins.get(item.origin);
    if (twin) {
      const why = twin === item.service ? `${name} is used twice.` : `${name} and ${serviceName(twin)} pass on the same data.`;
      return { ok: false, why: `${why} That is one source. Find a second, independent one.` };
    }
    origins.set(item.origin, item.service);
    supports.push({
      evidenceId: item.id,
      service: item.service,
      path: item.path,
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

/** DefiLlama answers "coingecko:bitcoin" with CoinGecko's own price, so asking both proves nothing. */
export function originOf(service: string, args: unknown): string {
  if (service === "defillama" && /coingecko:/i.test(JSON.stringify(args ?? ""))) return "coingecko";
  if (service === "open-meteo-geocoding") return "open-meteo";
  return service;
}

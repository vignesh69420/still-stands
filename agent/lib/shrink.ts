/**
 * Cuts a reply down until a model can read it cheaply: empty fields and linked-data labels go first. Evidence stores the result of this,
 * so a quote is only ever checked against text the model was really shown.
 */
export const EVIDENCE_CHARS = 5_000;

const STEPS = [
  { list: 20, string: 1_500 },
  { list: 8, string: 900 },
  { list: 4, string: 600 },
  { list: 2, string: 350 },
  { list: 1, string: 200 },
] as const;

export function shrink(value: unknown, limit = EVIDENCE_CHARS, claim = ""): string {
  if (typeof value === "string") return claim ? passages(value, claim, limit) : clip(value.replace(/\s+/g, " ").trim(), limit);
  let out = "";
  for (const step of STEPS) {
    out = JSON.stringify(cut(value, step.list, step.string, claim)) ?? "";
    if (out.length <= limit) return out;
  }
  return clip(out, limit);
}

/**
 * A long web page is mostly about something else. The passages that share the claim's rarest words are
 * kept, in the page's own order.
 */
export function passages(page: string, claim: string, limit = EVIDENCE_CHARS): string {
  const text = page
    .replace(/<(script|style|head)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(?:nbsp|#160);/g, " ")
    .replace(/&(?:quot|#34);/g, '"')
    .replace(/&(?:apos|#39);/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= limit) return text;
  const pieces = text.match(/.{1,400}(?:[.!?]\s|$)|.{1,400}/g) ?? [];
  const lower = pieces.map((piece) => piece.toLowerCase());
  const words = [...new Set(claim.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [])];
  const weight = new Map(words.map((word) => [word, 1 / Math.max(1, lower.filter((piece) => piece.includes(word)).length)]));
  const score = lower.map((piece) => words.reduce((sum, word) => sum + (piece.includes(word) ? (weight.get(word) ?? 0) : 0), 0));
  const kept = [...pieces.keys()]
    .sort((a, b) => (score[b] ?? 0) - (score[a] ?? 0))
    .slice(0, Math.max(1, Math.floor(limit / 405)))
    .sort((a, b) => a - b);
  return clip(kept.map((index) => pieces[index]?.trim()).join(" … "), limit);
}

function cut(value: unknown, list: number, string: number, claim: string): unknown {
  if (typeof value === "string") return claim && value.length > string ? passages(value, claim, string) : clip(value, string);
  if (Array.isArray(value)) {
    const kept = value.slice(0, list).map((item) => cut(item, list, string, claim));
    return value.length > list ? [...kept, `(${value.length - list} more left out)`] : kept;
  }
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([name, inner]) => !name.startsWith("@") && inner !== null && inner !== "" && !(Array.isArray(inner) && inner.length === 0))
        .map(([name, inner]) => [name, cut(inner, list, string, claim)]),
    );
  }
  return value;
}

const clip = (text: string, limit: number): string => (text.length <= limit ? text : `${text.slice(0, limit - 1)}…`);

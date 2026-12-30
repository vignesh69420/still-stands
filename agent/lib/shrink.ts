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

export function shrink(value: unknown, limit = EVIDENCE_CHARS): string {
  if (typeof value === "string") return clip(value.replace(/\s+/g, " ").trim(), limit);
  let out = "";
  for (const step of STEPS) {
    out = JSON.stringify(cut(value, step.list, step.string)) ?? "";
    if (out.length <= limit) return out;
  }
  return clip(out, limit);
}

function cut(value: unknown, list: number, string: number): unknown {
  if (typeof value === "string") return clip(value, string);
  if (Array.isArray(value)) {
    const kept = value.slice(0, list).map((item) => cut(item, list, string));
    return value.length > list ? [...kept, `(${value.length - list} more left out)`] : kept;
  }
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([name, inner]) => !name.startsWith("@") && inner !== null && inner !== "" && !(Array.isArray(inner) && inner.length === 0))
        .map(([name, inner]) => [name, cut(inner, list, string)]),
    );
  }
  return value;
}

const clip = (text: string, limit: number): string => (text.length <= limit ? text : `${text.slice(0, limit - 1)}…`);

import { recall, remember } from "../../lib/tally";

/** The only door out. Every fact the agent uses comes through these four Produck endpoints. */
const BASE = process.env.PRODUCK_BASE_URL ?? "https://agentic.tryproduck.com/api/v1";
const TIMEOUT_MS = 25_000;

export interface Answer {
  readonly ok: boolean;
  readonly status: number;
  readonly data: unknown;
  readonly ms: number;
  /** True when Produck gave this same reply to an earlier search today, so no credit was spent. */
  readonly saved?: true;
}

async function request(method: "GET" | "POST", path: string, body?: unknown, signal?: AbortSignal): Promise<Answer> {
  const key = process.env.PRODUCK_API_KEY;
  if (!key) throw new Error("PRODUCK_API_KEY is not set, so no service can be reached.");
  const started = Date.now();
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  try {
    const response = await fetch(`${BASE}${path}`, {
      method,
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json", accept: "application/json" },
      ...(body !== undefined && { body: JSON.stringify(body) }),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    const text = await response.text();
    return { ok: response.ok, status: response.status, data: parse(text), ms: Date.now() - started };
  } catch (error) {
    if (signal?.aborted) throw error;
    const reason = error instanceof Error && error.name === "TimeoutError" ? "No answer in 25 seconds." : "Could not connect.";
    return { ok: false, status: 0, data: { error: reason }, ms: Date.now() - started };
  }
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** What Produck lists changes slowly, so a repeat within a day is answered from memory. Calls never are. */
async function onceADay(key: string, ask: () => Promise<Answer>): Promise<Answer> {
  const known = (await recall(key)) as Answer | undefined;
  if (known?.ok) return { ...known, saved: true };
  const answer = await ask();
  if (answer.ok) await remember(key, answer);
  return answer;
}

const plain = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export const searchProviders = (query: string, signal?: AbortSignal) =>
  onceADay(`search:${plain(query)}`, () => request("POST", "/search", { query }, signal));
export const searchRoutes = (query: string, provider: string, signal?: AbortSignal) =>
  onceADay(`search:${provider}:${plain(query)}`, () => request("POST", "/search", { query, provider }, signal));
export const inspectRoute = (routeId: string, signal?: AbortSignal) =>
  onceADay(`route:${routeId}`, () => request("GET", `/routes/${encodeURIComponent(routeId)}`, undefined, signal));

export interface CallArguments {
  readonly path_params?: Record<string, unknown>;
  readonly query_params?: Record<string, unknown>;
  readonly body?: unknown;
}
export const callRoute = (routeId: string, args: CallArguments, signal?: AbortSignal) =>
  request("POST", "/call", { route_id: routeId, ...args }, signal);

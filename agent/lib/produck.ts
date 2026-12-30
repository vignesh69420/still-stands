import { recall, remember } from "../../lib/tally";

/** The only door out. Every fact the agent uses comes through these three Produck endpoints. */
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
  if (answer.ok && !failedInside(answer.data)) await remember(key, answer);
  return answer;
}

/** The code tool answers 200 even when the code in it threw. */
export const failedInside = (data: unknown): string | null => {
  const error = typeof data === "object" && data !== null && "error" in data ? data.error : null;
  return error ? JSON.stringify(error).slice(0, 200) : null;
};

const plain = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/**
 * Discovery in one request, through Produck's own `search` tool: rank services for a need, then keep
 * only the routes this key can really call, with their parameters. A service with none stays in the
 * list, so the page can show that it was passed over.
 */
const discovery = (need: string, only: string | undefined): string => `async () => {
  const need = ${JSON.stringify(need)};
  const only = ${JSON.stringify(only ?? null)};
  const ranked = only ? [{ id: only }] : (await produck.search(need, { limit: 5 })).providers;
  const reach = Object.fromEntries(services.map((s) => [s.id, (s.route_auth_counts.public || 0) + (s.route_auth_counts.instant || 0)]));
  return Promise.all(ranked.map(async ({ id }) => {
    if (!reach[id]) return { id, routes: [] };
    const { candidates } = await produck.search(need, { provider: id, limit: 25 });
    const open = candidates.filter((c) => c.auth_status !== "connect_required").slice(0, ${ROUTES_EACH});
    return { id, routes: await Promise.all(open.map(async (c) => {
      const { schema } = await produck.getRoute(c.routeId);
      const params = (schema?.parameters || []).map((p) => p.name + (p.required ? "*" : "") + " (" + p.in + ")");
      const body = Object.keys(c.card?.requestBody?.properties || {}).map((name) => name + (c.card.requestBody.required?.includes(name) ? "*" : "") + " (body)");
      return { routeId: c.routeId, method: c.method, path: c.path, about: c.summary || c.card?.description || "", params: [...params, ...body].slice(0, 24), proven: c.verified2xxCount || 0, quirks: c.learned_quirks || [] };
    })) };
  }));
}`;
const ROUTES_EACH = 3;

export const discover = (need: string, only?: string, signal?: AbortSignal) =>
  onceADay(`find:${only ?? "any"}:${plain(need)}`, () => request("POST", "/search/code", { code: discovery(need, only) }, signal));
export const inspectRoute = (routeId: string, signal?: AbortSignal) =>
  onceADay(`route:${routeId}`, () => request("GET", `/routes/${encodeURIComponent(routeId)}`, undefined, signal));

export interface CallArguments {
  readonly path_params?: Record<string, unknown>;
  readonly query?: Record<string, unknown>;
  readonly body?: unknown;
}
export const callRoute = (routeId: string, args: CallArguments, signal?: AbortSignal) =>
  request("POST", "/call", { route_id: routeId, ...args }, signal);

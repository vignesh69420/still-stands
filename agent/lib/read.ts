/** Reads Produck's replies without assuming more about their shape than its docs promise. */

type Fields = Record<string, unknown>;
const isFields = (value: unknown): value is Fields => typeof value === "object" && value !== null && !Array.isArray(value);

const text = (fields: Fields, ...names: string[]): string => {
  for (const name of names) {
    const value = fields[name];
    if (typeof value === "string" && value.trim() !== "") return value.trim();
    if (isFields(value)) {
      const inner = text(value, "id", "slug", "name");
      if (inner) return inner;
    }
  }
  return "";
};

/** `candidates` is the documented name. The others are what a list of results is usually called. */
export function listOf(data: unknown): Fields[] {
  if (Array.isArray(data)) return data.filter(isFields);
  if (!isFields(data)) return [];
  for (const name of ["candidates", "providers", "routes", "results", "services", "data"]) {
    const value = data[name];
    if (Array.isArray(value)) return value.filter(isFields);
    if (isFields(value)) {
      const inner = listOf(value);
      if (inner.length > 0) return inner;
    }
  }
  return [];
}

/** Provider ids in the order Produck ranked them, each once. */
export function providersIn(data: unknown): string[] {
  const ids = listOf(data).map((entry) => text(entry, "provider", "providerId", "provider_id", "slug", "serviceId", "service", "id"));
  return [...new Set(ids.filter((id) => id !== "").map((id) => id.toLowerCase()))];
}

export interface RouteCard {
  readonly routeId: string;
  readonly method: string;
  readonly path: string;
  readonly about: string;
}

export function routesIn(data: unknown): RouteCard[] {
  return listOf(data).flatMap((entry) => {
    const routeId = text(entry, "routeId", "route_id", "id");
    const path = text(entry, "path", "url");
    if (!routeId || !path) return [];
    return [
      {
        routeId,
        method: (text(entry, "method") || "GET").toUpperCase(),
        path,
        about: text(entry, "summary", "description", "title", "name", "operationId").slice(0, 180),
      },
    ];
  });
}

/** What Produck has learned about a route from earlier callers' mistakes. */
export function quirksIn(data: unknown): string[] {
  if (!isFields(data)) return [];
  for (const name of ["quirks", "knownQuirks", "known_quirks", "learnedQuirks", "notes"]) {
    const value = data[name];
    if (Array.isArray(value)) {
      return value
        .map((quirk) => (typeof quirk === "string" ? quirk : isFields(quirk) ? text(quirk, "summary", "description", "text", "note", "fix", "message") : ""))
        .filter((quirk) => quirk !== "")
        .map((quirk) => quirk.slice(0, 240))
        .slice(0, 4);
    }
  }
  for (const name of ["route", "data", "card"]) {
    const inner = quirksIn(data[name]);
    if (inner.length > 0) return inner;
  }
  return [];
}

export interface Called {
  readonly ok: boolean;
  readonly status: number;
  readonly body: unknown;
  readonly needsKey: boolean;
}

/** A router can answer 200 about a service that answered 404, so the inner status wins when there is one. */
export function calledIn(answer: { ok: boolean; status: number; data: unknown }): Called {
  const data = answer.data;
  if (!isFields(data)) return { ok: answer.ok, status: answer.status, body: data, needsKey: answer.status === 401 };
  const inner = ["status", "statusCode", "status_code", "upstreamStatus", "upstream_status"]
    .map((name) => data[name])
    .find((value): value is number => typeof value === "number" && value >= 100 && value < 600);
  const status = inner ?? answer.status;
  const said = data["ok"] ?? data["success"];
  const ok = answer.ok && status < 400 && said !== false;
  const wrapped = inner !== undefined || said !== undefined;
  const body = wrapped ? (data["data"] ?? data["body"] ?? data["response"] ?? data["result"] ?? data["error"] ?? data) : data;
  const needsKey =
    !ok &&
    (status === 401 ||
      status === 403 ||
      ["connectUrl", "connect_url", "authorizationUrl"].some((name) => typeof data[name] === "string") ||
      /credential|api key|connect url|not connected/i.test(JSON.stringify(data["error"] ?? data["message"] ?? "")));
  return { ok, status, body, needsKey };
}

/** Reads Produck's replies into the few fields this app uses, and survives a field that is missing. */

type Fields = Record<string, unknown>;
const isFields = (value: unknown): value is Fields => typeof value === "object" && value !== null && !Array.isArray(value);
const words = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

export interface RouteCard {
  readonly routeId: string;
  readonly method: string;
  readonly path: string;
  readonly about: string;
  /** "vs_currencies* (query, string)": the star marks a required one. */
  readonly params: readonly string[];
  /** How many good replies Produck has on record for this route, from every caller. */
  readonly proven: number;
}

export interface Found {
  readonly id: string;
  /** How many of its routes this key can call, for any need. */
  readonly open: number;
  readonly routes: readonly RouteCard[];
}

/** The discovery script's result: services in Produck's order, each with the routes this key can call. */
export function foundIn(data: unknown): Found[] {
  const list = isFields(data) ? data["result"] : data;
  if (!Array.isArray(list)) return [];
  return list.filter(isFields).flatMap((entry) => {
    const id = words(entry["id"]).toLowerCase();
    if (!id) return [];
    const routes = Array.isArray(entry["routes"]) ? entry["routes"].filter(isFields) : [];
    return [{ id, open: typeof entry["open"] === "number" ? entry["open"] : 0, routes: routes.flatMap(cardOf) }];
  });
}

function cardOf(route: Fields): RouteCard[] {
  const routeId = words(route["routeId"]);
  const path = words(route["path"]);
  if (!routeId || !path) return [];
  const params = Array.isArray(route["params"]) ? route["params"].filter((name): name is string => typeof name === "string") : [];
  return [
    {
      routeId,
      method: (words(route["method"]) || "GET").toUpperCase(),
      path,
      about: words(route["about"]).slice(0, 180),
      params,
      proven: typeof route["proven"] === "number" ? route["proven"] : 0,
    },
  ];
}

/** What Produck has learned about a route from earlier callers' mistakes. */
export function quirksIn(data: unknown): string[] {
  const quirks = isFields(data) ? data["learned_quirks"] : null;
  if (!Array.isArray(quirks)) return [];
  return quirks
    .map((quirk) => {
      if (!isFields(quirk)) return words(quirk);
      const told = ["summary", "description", "text", "note", "fix", "message"].map((name) => words(quirk[name])).find(Boolean);
      return told ?? JSON.stringify(quirk);
    })
    .filter((quirk) => quirk !== "")
    .map((quirk) => quirk.slice(0, 240))
    .slice(0, 4);
}

/** The parts of a route's schema that help to call it. Example replies are left out, so none can pass for evidence. */
export function manualOf(data: unknown): unknown {
  if (!isFields(data)) return data;
  const schema = isFields(data["schema"]) ? data["schema"] : {};
  const card = isFields(data["card"]) ? data["card"] : {};
  const parameters = Array.isArray(schema["parameters"]) ? schema["parameters"].filter(isFields) : [];
  return {
    route_id: data["routeId"],
    about: words(card["description"]) || words(data["summary"]),
    parameters: parameters.map((entry) => ({
      name: entry["name"],
      in: entry["in"],
      required: entry["required"] === true,
      about: words(entry["description"]).slice(0, 220),
      schema: entry["schema"],
    })),
    body: schema["requestBody"] ?? card["requestBody"],
    references: schema["requestBody"] ? schema["references"] : undefined,
    learned_quirks: data["learned_quirks"],
  };
}

export interface Called {
  readonly ok: boolean;
  readonly status: number;
  readonly body: unknown;
  readonly needsKey: boolean;
}

/** Produck answers 200 about a service that answered 404, so the inner status wins when there is one. */
export function calledIn(answer: { ok: boolean; status: number; data: unknown }): Called {
  const { data } = answer;
  if (!isFields(data)) return { ok: answer.ok, status: answer.status, body: data, needsKey: answer.status === 401 };
  const inner = data["status"];
  const status = typeof inner === "number" && inner >= 100 && inner < 600 ? inner : answer.status;
  // A redirect carries an address, not an answer.
  const ok = answer.ok && status < 300;
  return { ok, status, body: "body" in data ? data["body"] : data, needsKey: !ok && (status === 401 || status === 403) };
}

/** `{}` and `[]` say that nothing matched. That is often a wrong name, and never proof on its own. */
export const isBare = (body: unknown): boolean =>
  body === null || body === "" || (Array.isArray(body) && body.length === 0) || (isFields(body) && Object.keys(body).length === 0);

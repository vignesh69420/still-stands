import type { EveMessage } from "eve/react";
import { describe, expect, it } from "vitest";
import type { ToolOutput } from "../lib/case";
import { knockOutMessage } from "../lib/switches";
import { courseOf, viewOf as draw } from "../lib/view";

const viewOf = (messages: readonly EveMessage[], working: boolean) => draw(courseOf(messages), working);

let next = 0;
const user = (text: string): EveMessage => ({ id: `u${next++}`, role: "user", parts: [{ type: "text", text }] }) as unknown as EveMessage;
const did = (name: string, output: ToolOutput | null, input: unknown = {}): EveMessage =>
  ({
    id: `a${next++}`,
    role: "assistant",
    parts: [{ type: "tool", callId: `c${next++}`, stepIndex: 0, kind: "tool", name, label: name, state: output ? "completed" : "running", input, output }],
  }) as unknown as EveMessage;
const called = (service: string, evidenceId: string) =>
  did("call_service", { kind: "called", ok: true, evidenceId, service, method: "GET", path: `/${service}`, status: 200, ms: 5, at: "2026-12-30T00:00:00Z", text: "reply", problem: null });
const ruled = (...services: string[]) =>
  did("give_verdict", {
    kind: "verdict",
    verdict: "stands",
    finding: "It does.",
    supports: services.map((service, index) => ({ evidenceId: `e${index}`, service, path: `/${service}`, page: null, quote: "q", says: "s", reads: "for" as const, at: "2026-12-30T00:00:00Z" })),
  });
const names = (view: ReturnType<typeof viewOf>) => view.places.map((place) => (place ? `${place.service}:${place.state}` : null));

describe("the stage", () => {
  const start = [user("A claim"), called("coingecko", "e0"), called("defillama", "e1")];
  const standing = [...start, ruled("defillama", "coingecko")];

  it("fills two places as replies come in, then rests the claim on them without moving them", () => {
    expect(names(viewOf(start, true))).toEqual(["coingecko:reading", "defillama:reading"]);
    const view = viewOf(standing, false);
    expect(view.standing).toBe("stands");
    expect(names(view)).toEqual(["coingecko:holding", "defillama:holding"]);
  });

  it("drops a pillar the moment it is knocked out, and gives its place to the next source", () => {
    const hit = [...standing, user(knockOutMessage("coingecko", "CoinGecko"))];
    expect(viewOf(hit, true)).toMatchObject({ standing: "checking", survived: 0, finding: null });
    expect(names(viewOf(hit, true))).toEqual(["coingecko:out", "defillama:holding"]);
    const found = [...hit, called("wikipedia", "e2")];
    expect(names(viewOf(found, true))).toEqual(["wikipedia:reading", "defillama:holding"]);
    const again = viewOf([...found, ruled("defillama", "wikipedia")], false);
    expect(names(again)).toEqual(["wikipedia:holding", "defillama:holding"]);
    expect(again).toMatchObject({ standing: "stands", survived: 1 });
  });

  it("doesn't count knocking out a service nothing rested on", () => {
    const view = viewOf([...standing, user(knockOutMessage("osv", "OSV")), ruled("coingecko", "defillama")], false);
    expect(view.survived).toBe(0);
    expect(view.off.has("osv")).toBe(true);
  });

  it("never shows an old verdict once a source under it is gone", () => {
    const view = viewOf([...standing, user(knockOutMessage("defillama", "DefiLlama"))], false);
    expect(view.standing).toBe("stopped");
    expect(view.finding).toBeNull();
  });

  it("collapses with a reason when nothing else can hold the claim", () => {
    const view = viewOf([...standing, user(knockOutMessage("defillama", "DefiLlama")), did("no_verdict", { kind: "no-verdict", reason: "Only one source is left." })], false);
    expect(view).toMatchObject({ standing: "collapsed", finding: "Only one source is left." });
  });
});

import { mockModel } from "eve/evals";
import { switchedOff } from "../../lib/switches";

/**
 * Plays the model in rehearsals, against the stand-in for Produck. It follows a script, so it
 * proves the app's plumbing and never a claim. It is not used on the live site.
 */
const QUOTES: Record<string, { quote: string; says: string }> = {
  coingecko: { quote: "101234", says: "One bitcoin costs $101,234 (stand-in)." },
  "twelve-data": { quote: "101102.4", says: "Bitcoin trades at $101,102 (stand-in)." },
  exa: { quote: "bitcoin holds above 100,000 dollars today", says: "A page says it holds above $100,000 (stand-in)." },
  wikipedia: { quote: "above 100,000 US dollars", says: "The article puts it above $100,000 (stand-in)." },
};
const ROUTE: Record<string, { route_id: string; query?: Record<string, string>; path_params?: Record<string, string>; body?: Record<string, unknown> }> = {
  coingecko: { route_id: "coingecko:get:/simple/price", query: { ids: "bitcoin", vs_currencies: "usd" } },
  "twelve-data": { route_id: "twelve-data:get:/price", query: { symbol: "BTC/USD" } },
  exa: { route_id: "exa:post:/search", body: { query: "bitcoin price today", numResults: 2 } },
  wikipedia: { route_id: "wikipedia:get:/page/summary/{title}", path_params: { title: "Bitcoin" } },
};
const ORDER = ["coingecko", "twelve-data", "exa", "wikipedia"];

export const understudy = mockModel({
  modelId: "understudy",
  provider: "rehearsal",
  respond: ({ userMessages, toolResults }) => {
    const off = switchedOff(userMessages);
    const evidence = new Map<string, string>();
    let refused = false;
    let searches = 0;
    for (const result of toolResults) {
      const text = typeof result.output === "string" ? result.output : JSON.stringify(result.output);
      const id = /evidence_id: (e\d+)/.exec(text)?.[1];
      const from = /from: ([a-z0-9-]+)/.exec(text)?.[1];
      if (id && from) evidence.set(from, id);
      if (/preflight_failed/.test(text)) refused = true;
      if (/"services"/.test(text)) searches += 1;
    }
    const usable = ORDER.filter((name) => evidence.has(name) && !off.has(name));
    if (usable.length >= 2) {
      return {
        toolCalls: [
          {
            name: "give_verdict",
            input: {
              finding: "Rehearsal: both stand-in sources put bitcoin above $100,000.",
              sources: usable.slice(0, 2).map((name) => ({ evidence_id: evidence.get(name), reads: "for", ...QUOTES[name] })),
            },
          },
        ],
      };
    }
    const next = ORDER.filter((name) => !evidence.has(name) && !off.has(name));
    if (searches < (off.size > 0 ? Math.min(2 + off.size, 5) : 1)) {
      return { toolCalls: [{ name: "find_service", input: { need: searches === 0 ? "current price of bitcoin" : `a web page or article about bitcoin, words ${searches}` } }] };
    }
    if (next.length === 0) {
      return { toolCalls: [{ name: "no_verdict", input: { reason: "Rehearsal: fewer than two sources are left.", checkable: false } }] };
    }
    if (next[0] === "coingecko" && !refused) {
      return {
        toolCalls: [
          { name: "call_service", input: { route_id: "coingecko:get:/simple/price", query: { ids: "bitcoin" } } },
          { name: "call_service", input: ROUTE["twelve-data"] ?? {} },
        ],
      };
    }
    return { toolCalls: [{ name: "call_service", input: ROUTE[next[0] ?? ""] ?? {} }] };
  },
});

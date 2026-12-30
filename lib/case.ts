/** What the tools hand to the page. The page draws only this, so it can't show more than was found. */

export interface FoundRoute {
  readonly routeId: string;
  readonly method: string;
  readonly path: string;
  readonly about: string;
  readonly params: readonly string[];
  /** Good replies Produck has on record for this route, from every caller. */
  readonly proven: number;
}

export interface FoundService {
  readonly id: string;
  readonly name: string;
  /** idle: it has open routes, and none fits this need. closed: every route needs an account of its own. */
  readonly state: "ready" | "off" | "idle" | "closed";
  readonly routes: readonly FoundRoute[];
}

export interface FindOutput {
  readonly kind: "found";
  readonly need: string;
  readonly services: readonly FoundService[];
  readonly ms: number;
  /** Answered from an identical search earlier today. */
  readonly saved: boolean;
}

export interface RouteOutput {
  readonly kind: "route";
  readonly routeId: string;
  readonly service: string;
  readonly path: string;
  readonly quirks: readonly string[];
  readonly details: string;
  readonly ms: number;
  readonly saved: boolean;
}

export interface CallOutput {
  readonly kind: "called";
  readonly ok: boolean;
  readonly evidenceId: string | null;
  readonly service: string;
  readonly method: string;
  readonly path: string;
  readonly status: number;
  readonly ms: number;
  readonly at: string;
  /** Exactly the text the model was given, or the reason it got none. */
  readonly text: string;
  readonly problem: "refused" | "off" | "needs-key" | "empty" | "failed" | null;
}

export interface Support {
  readonly evidenceId: string;
  readonly service: string;
  readonly path: string;
  /** The page the quote is from, when the service searched the web. */
  readonly page: string | null;
  readonly quote: string;
  readonly says: string;
  readonly reads: "for" | "against";
  readonly at: string;
}

export type Verdict = "stands" | "falls" | "split";

export interface VerdictOutput {
  readonly kind: "verdict";
  readonly verdict: Verdict;
  readonly finding: string;
  readonly supports: readonly Support[];
}

export interface NoVerdictOutput {
  readonly kind: "no-verdict";
  readonly reason: string;
}

export type ToolOutput = FindOutput | RouteOutput | CallOutput | VerdictOutput | NoVerdictOutput;

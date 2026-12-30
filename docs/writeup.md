# Still Stands — Quackathon Submission Write-Up

**Live app:** https://still-stands.vercel.app  
**Source:** https://github.com/vignesh69420/still-stands  
**Theme:** *Give your agents the best services for any task*

## The problem

Most AI agents hardcode 2 or 3 tool integrations. The moment an API returns `502`, hits a rate limit, or gets challenged as biased, the agent either crashes or quietly falls back to hallucinating from training memory.

## What Still Stands does

Paste any factual claim. **Still Stands** starts with **zero hardcoded services**—its prompt names no APIs and gives the agent no browser or web-search tool of its own. Instead:

1. **Dynamic discovery via Produck (`POST /api/v1/search/code`):** For each claim, the agent describes what fact would settle it, and a single Produck code-search script ranks Produck's 55-service catalogue, filters to read-only routes open on a Produck key alone (27 open services), and returns their schemas and proven 2xx counts.
2. **Live calls + learned quirks (`GET /api/v1/routes/:routeId`, `POST /api/v1/call`):** The agent calls two independent services live through Produck. When a call is refused or an upstream service fails (for example, a live `502` from Finnhub), the agent reads Produck's route manual and learned quirks, fixes its call, or pivots automatically to the next ranked service.
3. **Interactive knock-out stress testing:** The claim renders as a physical slab resting on two source pillars. Click **Knock out** on any pillar—or hit **No web search** / **Knock out active** on the 27-service switchboard. The pillar drops, the slab tilts, that service's evidence stops counting immediately, and the agent searches Produck live for a replacement. If fewer than two independent sources survive, the slab collapses cleanly to **Can't tell** instead of guessing.
4. **Code decides, not the model (`agent/lib/judge.ts`):** Deterministic TypeScript verifies every verdict before it reaches the slab—whole-word/whole-number quote matching (`93` cannot match inside `93.512`), origin deduplication (CoinGecko + Exa citing `coingecko.com` counts as one source), search-engine self-wrapper rejection (`exa.ai`, `tavily.com`), and knocked-out source enforcement.
5. **Portable proof receipts:** Every settled claim exposes live Produck telemetry (knock-outs survived, upstream errors recovered, Produck searches, live calls, learned quirks, weak verdicts refused by code) and exports as Markdown (**Copy proof**) or structured JSON (**Export JSON**).

## Proof it works

- **25/25 (100%, 0 dangerous accepts)** on our automated adversarial verifier benchmark (`pnpm bench`), compared to 5/25 (20 dangerous accepts) when trusting a raw model verdict.
- **Real live recordings bundled on the home page:** Two unedited live runs recorded on `still-stands.vercel.app` (including `One US dollar buys more than 90 Indian rupees today` surviving a Frankfurter knock-out *and* a real upstream Finnhub `502` by recovering live via Twelve Data) replay instantly even without spending live quota.
- **Clean verification:** `pnpm check` (`tsc --noEmit`, `oxlint --deny-warnings`, 36/36 Vitest tests) and `pnpm build` pass with zero warnings.

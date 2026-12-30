# Still Stands

Paste a claim. An agent finds live services to check it, and gives a verdict only when two independent ones answer. Then knock its sources out, one by one, and see if the claim still stands.

**Live:** https://still-stands.vercel.app · Built for the Produck Quackathon, 30 December 2026 to 1 January 2027.

The theme was *give your agents the best services for any task*. The best service for a task can also be down, slow or wrong, and most agents then stop or make something up. This one asks Produck for another service, in front of you, and carries on.

## What happens

```mermaid
%%{init: {"theme": "base", "themeVariables": {"primaryColor": "#fff", "primaryTextColor": "#000", "primaryBorderColor": "#808080", "lineColor": "#808080", "edgeLabelBackground": "#fff", "textColor": "#000"}}}%%
flowchart TD
  claim["A claim"] --> finder["Produck: search<br/>who could know this?"]
  finder --> route["Produck: call<br/>two services, live"]
  route --> judge{"Code checks<br/>every quote"}
  judge -->|"two sources hold"| verdict["Stands, falls, or<br/>sources disagree"]
  judge -->|"refused, with a reason"| finder
  verdict -->|"you knock a source out"| finder
```

- **It starts with no services.** The instructions name none. For every claim the agent says what it needs to know, and Produck ranks the services that could answer.
- **Every fact comes through Produck.** The agent has no web search and no browser. A refused call comes back with the reason, the agent reads the route and the quirks Produck learned, fixes the call and tries again.
- **Knocking a source out is real.** Its evidence stops counting at once, its next call is refused, and the agent has to search again. You can knock out a single pillar, kill all four web search engines (`No web search`), or drop every active pillar at once (`Knock out active`).
- **It admits defeat.** When fewer than two sources are left, the claim falls to "Can't tell", with what was missing.
- **Portable proof receipts.** Every settled check shows live Produck telemetry (knock-outs survived, upstream errors auto-recovered, Produck searches, live calls, learned quirks read, weak verdicts refused by code) and exports as Markdown (`Copy proof`) or structured JSON (`Export JSON`).

## What the model can't do

The model reads. Code decides (`agent/lib/judge.ts`):

- The model says whether each source reads for or against the claim. The verdict is worked out from those readings.
- Every quote must be in the reply it came from, as whole words and whole numbers, or the verdict is refused.
- Two services that pass on the same data count once. A web search counts as the page it quotes (checking `url`, `link`, and `source_url`), so CoinGecko plus a web search that found `coingecko.com` is one source, and a search engine's own wrapper domain (`exa.ai`, `tavily.com`) is refused.
- A route the agent never found through a search can't be called, and neither can one that changes something.

### Adversarial verifier benchmark

`pnpm bench` runs 25 adversarial cases (`bench/adversarial.ts`, full breakdown in [`bench/results.md`](bench/results.md)) covering fabricated numbers, split decimals (`93512` inside `93512.5`), double-counted origins, knocked-out source bypasses, search-engine self-citations, and `javascript:` URL injection:

| Verifier | Correct | Accuracy | Dangerous accepts |
| --- | --- | --- | --- |
| Trust the model's verdict (no code verifier) | 5/25 | 20% | 20 |
| Deterministic verifier (Still Stands, `agent/lib/judge.ts`) | 25/25 | 100% | 0 |

## How it uses Produck

| The agent's tool | Produck endpoint | For |
| --- | --- | --- |
| `find_service` | `POST /api/v1/search/code` | Produck's `search` tool. One short script ranks the services for a need, looks inside each, and keeps the routes this key can call, with their parameters |
| `read_route` | `GET /api/v1/routes/:routeId` | The full manual of a route and its learned quirks, after a refusal |
| `call_service` | `POST /api/v1/call` | The live call. Produck signs in to the service |

Search results are kept for a day and marked "saved today" on the page. Calls are never cached. Of the 55 services Produck lists, 27 have routes that answer on a Produck key alone, web search, prices, weather, company records and research papers among them. The agent uses those and passes over the rest.

## Built with

[eve](https://github.com/vercel/eve) runs the agent: durable sessions, steering in the middle of a turn, and saved evidence. The page is [Next.js](https://nextjs.org) with [shadcn/ui](https://ui.shadcn.com) and pieces of Vercel's [Open Agents](https://github.com/vercel-labs/open-agents) (MIT, see `THIRD_PARTY.md`), set in Geist. The model is DeepSeek V4.1 Flash through Vercel AI Gateway.

## Run it

Needs Node 24 and pnpm.

```bash
pnpm install
cp .env.example .env.local   # add your Produck key and an AI Gateway key
pnpm dev
```

To try the whole app without a key or any cost, use the stand-ins. Their numbers are invented, and the page says so in a bar across the top.

```bash
node stand-in/produck.ts
REHEARSAL=1 PRODUCK_BASE_URL=http://127.0.0.1:4010/api/v1 PRODUCK_API_KEY=stand-in pnpm dev
```

`pnpm check` runs the types, the linter and all tests (including the 25-case adversarial verifier benchmark).

## Limits

- The public page allows 60 live checks a day for everyone together, and 10 for one visitor. Change them with `CHECKS_PER_DAY` and `CHECKS_PER_VISITOR`. Real recorded live runs stay on the home page for instant replay even when live checks are used up, and show when they were recorded.
- One conversation holds one claim. The signed pass that opens it can't open a second one.
- It checks public, current facts that these services know. It turns down opinions, predictions and claims about private people.
- Two sources that agree can still both be wrong. "See reply" shows exactly what the agent read, and each pillar is badged as `API · <category>` or `Web page`.

# Still Stands

Paste a claim. An agent finds live services to check it, and gives a verdict only when two independent ones answer. Then knock its sources out, one by one, and see if the claim still stands.

**Live:** https://still-stands.vercel.app · Built for the Produck Quackathon, 30 December 2026 to 1 January 2027.

The theme was *give your agents the best services for any task*. The best service for a task can also be down, slow or wrong, and most agents then stop or make something up. This one finds another through Produck, in front of you, and carries on.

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
- **Knocking a source out is real.** Its evidence stops counting at once, its next call is refused, and the agent has to find another through Produck. You can do it in the middle of a check, to one source, to both at once, or to every web search.
- **It shows its work.** The page counts the searches, the live calls, the calls that failed and the verdicts the code refused. Take a finished check with you as a short text (**Copy proof**) or as JSON with every quote and the reply it came from. It is a record and not a signature: ask the services again to check it.
- **It admits defeat.** When fewer than two sources are left, the claim falls to "Can't tell", with what was missing.

## What the model can't do

The model reads. Code decides (`agent/lib/judge.ts`):

- The model says whether each source reads for or against the claim. The verdict is worked out from those readings.
- Every quote must be in the reply it came from, as whole words and whole numbers, or the verdict is refused.
- A redirect or an empty reply is never evidence. A long page is cut down to the passages closest to the claim, and only those can be quoted.
- Two services that pass on the same data count once. A web search counts as the page it quotes, so CoinGecko plus a web search that found coingecko.com is one source. A web search's own pages, like Exa's market pages, count as that service.
- A route the agent never found through a search can't be called, and neither can one that changes something.
- A switch can only send its own words, so nobody can slip the agent other instructions behind a knock-out.

`tests/bad-verdicts.test.ts` hands the rules 20 bad verdicts, such as invented numbers, one source counted twice and ways around a knock-out, and six fair ones. The code has to refuse the first 20 and pass the rest. The replies in it are written by hand and no model runs, so it tests the code and says nothing about how often a model tries.

## How it uses Produck

| The agent's tool | Produck endpoint | For |
| --- | --- | --- |
| `find_service` | `POST /api/v1/search/code` | Produck's `search` tool. One short script ranks the services for a need, looks inside each, and keeps the reading routes this key can call, with their parameters. It ranks deeper than one check needs, so there is a next one when you knock the best one out |
| `read_route` | `GET /api/v1/routes/:routeId` | The full manual of a route and the quirks Produck learned, after a refusal |
| `call_service` | `POST /api/v1/call` | The live call. Produck signs in to the service |

Search results are kept for a day and marked "saved today" on the page. Calls are never cached. Of the 55 services Produck lists, 27 have routes that answer on a Produck key alone, web search, prices, weather, company records and research papers among them. The agent uses those and passes over the rest.

## Built with

[eve](https://github.com/vercel/eve) runs the agent: durable sessions, steering in the middle of a turn, and saved evidence. The page is [Next.js](https://nextjs.org) with [shadcn/ui](https://ui.shadcn.com) and pieces of Vercel's [Open Agents](https://github.com/vercel-labs/open-agents) (MIT, see `THIRD_PARTY.md`), set in Geist. The model is DeepSeek V4.1 Flash through Vercel AI Gateway. The code was written with Claude Code.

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

`pnpm check` runs the types, the linter and the tests.

## Limits

- The public page allows 20 live checks a day for everyone together, and 5 for one visitor, with up to 30 presses of a switch in each. Change the first two with `CHECKS_PER_DAY` and `CHECKS_PER_VISITOR`. Recorded runs stay on the page when they are used up, and say when they were recorded.
- One conversation holds one claim. The signed pass that opens it can't open a second one.
- It checks public, current facts that these services know. It turns down opinions, predictions and claims about private people.
- Two sources that agree can still both be wrong. "See reply" shows exactly what the agent read.

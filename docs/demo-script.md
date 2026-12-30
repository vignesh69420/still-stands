# Still Stands — Under-3-Minute Demo Script (2:25 target)

## 0:00 – 0:20 · Hook (Home page)
- Open **https://still-stands.vercel.app**.
- Say: *"Most AI agents hardcode two APIs and break or hallucinate the moment one goes down. Still Stands starts with zero services—every fact is discovered and called live through Produck—and you can knock its sources out live to see if a claim still stands."*
- Point briefly at the **Recorded runs** below the prompt (always available if live quota is spent).

## 0:20 – 0:55 · Live check (Claim #1)
- Click **"One US dollar buys more than 90 Indian rupees today"**.
- Narrate as steps stream in (~7 seconds):
  - Agent asks Produck `POST /api/v1/search/code` for currency rate services and a second independent source.
  - Two pillars rise under the slab (**Frankfurter** `API · Currencies` + a second independent source) and the slab settles on **Stands**.
- Click **See reply** on Frankfurter to show the exact raw JSON and highlighted verified quote (`93.5`). Close dialog.

## 0:55 – 1:40 · The money shot (Live Knock-Out + Self-Healing)
- Click **Knock out** on **Frankfurter**.
- Show the physical reaction immediately:
  - Frankfurter pillar grays out and drops; the claim slab physically tilts left.
  - Frankfurter flips OFF in the right-hand 27-service **Services** switchboard.
- Watch Produck recover live (~12 seconds):
  - Agent searches Produck again, handles any live upstream error (e.g., Finnhub 502) transparently in **What the agent did**, and lands a fresh independent source (e.g., **Twelve Data**).
  - Slab levels back to **Stands** with **`Survived 1 knock-out`** and the live Produck telemetry strip (`Recovered from 1 upstream error · Produck searches · live calls`).

## 1:40 – 2:05 · Stress-test preset & honest defeat
- Click **No web search** on the right-hand switchboard (kills Exa, Tavily, Firecrawl, and Parallel in one move—forcing Produck to rely strictly on structured APIs) or **Knock out active** to drop every remaining pillar until fewer than two sources remain and the slab collapses cleanly to **Can't tell**.
- Click **Copy proof** / **Export JSON** to show the portable verification receipt.

## 2:05 – 2:25 · Why code decides (Closing)
- Flash [`agent/lib/judge.ts`](../agent/lib/judge.ts) and the `pnpm bench` table in `README.md` (**25/25, 0 dangerous accepts** vs. 5/25 trusting the model).
- Close: *"Produck gives the agent the best live service for the task—and when that service disappears, Produck gives it the next one, verified in code."*

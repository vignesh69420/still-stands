# Adversarial Verifier Benchmark

25 cases testing [`agent/lib/judge.ts`](../agent/lib/judge.ts) across 6 failure classes:

1. **Valid verdicts (5):** two agreeing/contradicting/disagreeing primary APIs, primary + web page, 3-source split.
2. **Fabricated / manipulated quotes (6):** invented figures, split decimals (`93512` inside `93512.5`), split comma numbers (`90` inside `90,000`), punctuation-only quotes, unknown evidence IDs.
3. **Double-counted origins (5):** same primary service twice, primary API + web mirror (`coingecko` + `coingecko.com`), two search engines quoting the same publisher (`reuters.com`), coupled sub-services (`open-meteo` + `open-meteo-geocoding`), two pages from one search service.
4. **Knocked-out source bypasses (4):** direct use of a disabled service, sneaking a disabled primary API through a web search (`url` or `link`), disabled web search service.
5. **Provenance laundering (3):** search-engine self-wrapper domains (`exa.ai`, `tavily.com`), malformed/truncated JSON replies.
6. **Insufficient or unsafe evidence (2):** single-source verdict, `javascript:` URL injection.

| Verifier | Correct | Accuracy | Dangerous accepts |
| --- | --- | --- | --- |
| Trust the model's verdict (no code verifier) | 5/25 | 20% | 20 |
| Deterministic verifier (Still Stands, `agent/lib/judge.ts`) | 25/25 | 100% | 0 |

Reproduce with `pnpm bench`. A dangerous accept is an unverified, double-counted, or knocked-out verdict allowed onto the slab.

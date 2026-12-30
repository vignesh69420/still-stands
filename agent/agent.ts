import { defineAgent } from "eve";
import { defineDynamic } from "eve/models";
import { MODEL } from "../lib/limits";

/** A rehearsal swaps the model for a script, so the whole app can be tested without spending anything. */
export default defineAgent({
  defaultTools: false,
  model: defineDynamic(async () => {
    if (process.env.REHEARSAL === "1") {
      const { understudy } = await import("./lib/understudy");
      return { model: understudy, modelContextWindowTokens: 128_000 };
    }
    return { model: MODEL, reasoning: "low", modelContextWindowTokens: 128_000 };
  }),
  limits: {
    sessionTimeoutMs: 60 * 60 * 1_000,
    sessionUsage: {
      limit: ({ total }) => total.inputTokens - total.cacheReadTokens >= 400_000 || total.outputTokens >= 40_000,
      onExceed: "fail",
    },
  },
});

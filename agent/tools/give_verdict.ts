import { defineTool } from "eve/tools";
import { z } from "zod";
import type { VerdictOutput } from "../../lib/case";
import { dossier, offIn } from "../lib/dossier";
import { rule } from "../lib/judge";

export default defineTool({
  description:
    "Finish the check with two or three independent sources. For each, copy a short exact quote from its evidence and say whether that quote reads for or against the claim. The verdict is worked out from your readings. If it is refused, the reason says what to fix.",
  inputSchema: z.object({
    finding: z.string().min(10).max(220).describe("One plain sentence on what the sources show, with the figure or fact that settles it."),
    sources: z
      .array(
        z.object({
          evidence_id: z.string(),
          quote: z.string().min(2).max(240).describe("Copied exactly from the evidence. When a number settles it, quote only the number, without its field name."),
          says: z.string().min(3).max(110).describe("What the quote means, in plain words."),
          reads: z.enum(["for", "against"]).describe("Whether this source, alone, supports the claim or contradicts it."),
        }),
      )
      .min(1)
      .max(3),
  }),
  execute({ finding, sources }, ctx): VerdictOutput {
    const ruling = rule(sources, dossier.get().evidence, offIn(ctx.messages));
    if (!ruling.ok) throw new Error(ruling.why);
    return { kind: "verdict", verdict: ruling.verdict, finding, supports: ruling.supports };
  },
  endsTurn: () => true,
});

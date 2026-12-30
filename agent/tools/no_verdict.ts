import { defineTool } from "eve/tools";
import { z } from "zod";
import type { NoVerdictOutput } from "../../lib/case";
import { dossier } from "../lib/dossier";

export default defineTool({
  description:
    "Finish without a verdict, when no two independent services can settle the claim, or when it isn't a checkable claim (an opinion, a prediction, a private person). Say why in one sentence.",
  inputSchema: z.object({
    reason: z.string().min(10).max(320).describe("One short, whole sentence, about 25 words."),
    checkable: z.boolean().describe("False when no service could ever settle it."),
  }),
  execute({ reason, checkable }): NoVerdictOutput {
    if (checkable && dossier.get().searches < 2) {
      throw new Error("Search at least twice, in different words, before giving up.");
    }
    return { kind: "no-verdict", reason };
  },
  endsTurn: () => true,
});

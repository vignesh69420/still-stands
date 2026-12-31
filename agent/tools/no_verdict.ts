import { defineTool } from "eve/tools";
import { z } from "zod";
import type { NoVerdictOutput } from "../../lib/case";
import { serviceName } from "../../lib/catalogue";
import { dossier, knocksIn, offIn } from "../lib/dossier";
import { searchesLeft } from "../lib/effort";

export default defineTool({
  description:
    "Finish without a verdict, when no two independent services can settle the claim, or when it isn't a checkable claim (an opinion, a prediction, a private person). Say why in one sentence.",
  inputSchema: z.object({
    reason: z.string().min(10).max(320).describe("One short, whole sentence, about 25 words."),
    checkable: z.boolean().describe("False when no service could ever settle it."),
  }),
  execute({ reason, checkable }, ctx): NoVerdictOutput {
    const enough = Math.min(2 + knocksIn(ctx.messages), 5);
    if (checkable && dossier.get().needs.length < enough) {
      throw new Error("Don't give up yet. Search once more, in words you haven't used, for another service that could know this.");
    }
    const { routes, tried } = dossier.get();
    const left = checkable ? searchesLeft(Object.values(routes).map(({ service }) => service), tried, offIn(ctx.messages)) : [];
    if (left.length > 0) {
      throw new Error(
        `Don't give up yet. Your searches already found ${left.map(serviceName).join(" and ")}, still switched on and not called. Two web searches that find different pages are two sources, so call ${left.length > 1 ? "them" : "it"} now.`,
      );
    }
    return { kind: "no-verdict", reason };
  },
  endsTurn: () => true,
});

import { isWebSearch, serviceName } from "./catalogue";
import type { CaseMetrics, CaseView, Standing } from "./view";

export interface ReceiptSource {
  readonly service: string;
  readonly name: string;
  readonly sourceType: "primary_api" | "web_page";
  readonly method: string;
  readonly path: string;
  readonly page: string | null;
  readonly quote: string | null;
  readonly says: string | null;
  readonly reads: "for" | "against" | null;
  readonly at: string;
}

export interface VerificationReceipt {
  readonly app: "Still Stands";
  readonly generatedAt: string;
  readonly claim: string;
  readonly standing: Standing;
  readonly finding: string | null;
  readonly survivedKnockOuts: number;
  readonly knockedOutServices: readonly string[];
  readonly metrics: CaseMetrics;
  readonly sources: readonly ReceiptSource[];
  readonly trace: readonly string[];
}

const STANDING_LABEL: Record<Standing, string> = {
  idle: "Idle",
  checking: "Checking",
  stands: "Stands",
  falls: "Falls",
  split: "Sources disagree",
  collapsed: "Can't tell",
  stopped: "Stopped",
};

/** Builds a portable, verifiable JSON dossier of a finished check. */
export function buildReceipt(view: CaseView, generatedAt = new Date().toISOString()): VerificationReceipt {
  const sources: ReceiptSource[] = view.places
    .filter((pillar): pillar is NonNullable<typeof pillar> => pillar !== null && pillar.state === "holding")
    .map((pillar) => ({
      service: pillar.service,
      name: serviceName(pillar.service),
      sourceType: isWebSearch(pillar.service) ? "web_page" : "primary_api",
      method: pillar.method,
      path: pillar.path,
      page: pillar.page,
      quote: pillar.quote,
      says: pillar.says,
      reads: pillar.reads,
      at: pillar.at,
    }));

  const trace = view.steps.map((step) => {
    if (step.kind === "switch") return `${step.off ? "Knocked out" : "Restored"} ${serviceName(step.service)}`;
    if (step.kind === "find") return `Searched Produck: ${step.ask}`;
    if (step.kind === "route") return `Read route manual: ${step.service ? serviceName(step.service) : step.ask}`;
    if (step.kind === "call") {
      const name = step.service ? serviceName(step.service) : "service";
      return step.output?.ok
        ? `Called ${name} (${step.output.method} ${step.output.path}, HTTP ${step.output.status})`
        : `Call failed on ${name} (${step.output?.problem ?? "error"}${step.output?.status ? `, HTTP ${step.output.status}` : ""})`;
    }
    if (step.kind === "verdict") return step.state === "failed" ? `Verifier refused verdict: ${step.problem ?? "invalid"}` : "Verifier passed verdict";
    return `No verdict: ${step.output?.reason ?? step.problem ?? ""}`.trim();
  });

  return {
    app: "Still Stands",
    generatedAt,
    claim: view.claim ?? "",
    standing: view.standing,
    finding: view.finding,
    survivedKnockOuts: view.survived,
    knockedOutServices: [...view.off],
    metrics: view.metrics,
    sources,
    trace,
  };
}

/** Formats a concise Markdown proof receipt suitable for pasting into notes, PRs, or articles. */
export function formatReceiptMarkdown(view: CaseView, generatedAt?: string): string {
  const receipt = buildReceipt(view, generatedAt);
  const lines = [
    `## Still Stands — ${STANDING_LABEL[receipt.standing]}`,
    "",
    `**Claim:** ${receipt.claim}`,
    ...(receipt.finding ? [`**Finding:** ${receipt.finding}`] : []),
    `**Resilience:** Survived ${receipt.survivedKnockOuts} knock-out${receipt.survivedKnockOuts === 1 ? "" : "s"} · ${receipt.metrics.searches} Produck searches · ${receipt.metrics.liveCalls} live calls${receipt.metrics.upstreamErrors > 0 ? ` · ${receipt.metrics.upstreamErrors} upstream error${receipt.metrics.upstreamErrors === 1 ? "" : "s"} recovered` : ""}`,
  ];
  if (receipt.knockedOutServices.length > 0) {
    lines.push(`**Knocked out:** ${receipt.knockedOutServices.map((id) => serviceName(id)).join(", ")}`);
  }
  if (receipt.sources.length > 0) {
    lines.push("", "### Verified sources");
    for (const source of receipt.sources) {
      const kind = source.sourceType === "primary_api" ? "Primary API" : "Web page";
      const where = source.page ? ` (${source.page})` : ` (\`${source.method} ${source.path}\`)`;
      lines.push(`- **${source.name}** [${kind}]${where}: "${source.quote ?? ""}" — ${source.says ?? ""}`);
    }
  }
  lines.push("", `_Verified via Still Stands + Produck at ${receipt.generatedAt}_`);
  return lines.join("\n");
}

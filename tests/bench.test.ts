import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ADVERSARIAL_CASES, formatBenchTable, runAdversarialBench } from "../bench/adversarial";

describe("adversarial verifier benchmark", () => {
  it("passes all 25 adversarial cases with zero dangerous accepts and matches bench/results.md", () => {
    const summary = runAdversarialBench();
    expect(ADVERSARIAL_CASES).toHaveLength(25);
    expect(summary.failures).toEqual([]);
    expect(summary.judgeCorrect).toBe(25);
    expect(summary.judgeDangerousAccepts).toBe(0);
    expect(summary.naiveDangerousAccepts).toBe(20);

    const table = formatBenchTable(summary);
    const saved = readFileSync(new URL("../bench/results.md", import.meta.url), "utf8");
    expect(saved).toContain(table);
  });
});

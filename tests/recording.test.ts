import { expect, it } from "vitest";
import { type Evidence, rule } from "../agent/lib/judge";
import { courseAt, framesBetween, type Recording, waitBefore } from "../lib/recording";
import { RECORDINGS } from "../lib/recordings";
import { type Step, viewOf } from "../lib/view";

const find = (state: "running" | "done"): Step => ({ id: "a", kind: "find", state, service: null, ask: "price", output: null, problem: null });
const out: Step = { id: "b", kind: "switch", service: "osv", off: true };

it("keeps only what changed, and plays back to the same place", () => {
  const frames = [...framesBetween([], [find("running")], 0), ...framesBetween([find("running")], [find("done"), out], 900)];
  expect(frames).toHaveLength(3);
  const recording: Recording = { claim: "A claim", at: "2026-12-31T00:00:00Z", frames };
  expect(courseAt(recording, 1).steps).toEqual([find("running")]);
  expect(courseAt(recording, 3)).toEqual({ claim: "A claim", steps: [find("done"), out] });
});

it("plays each recorded run to a verdict that outlived a knock-out", () => {
  for (const recording of RECORDINGS) {
    const view = viewOf(courseAt(recording, recording.frames.length), false);
    expect(["stands", "falls", "split"]).toContain(view.standing);
    expect(view.survived).toBeGreaterThan(0);
    const seconds = recording.frames.reduce((sum, _, index) => sum + waitBefore(recording, index), 0) / 1000;
    expect(seconds).toBeLessThan(60);
  }
});

it("holds only verdicts that today's rules would still allow", () => {
  for (const recording of RECORDINGS) {
    const evidence: Evidence[] = [];
    const off = new Set<string>();
    for (const step of courseAt(recording, recording.frames.length).steps) {
      if (step.kind === "switch") off[step.off ? "add" : "delete"](step.service);
      if (step.kind === "call" && step.output?.evidenceId) evidence.push({ ...step.output, id: step.output.evidenceId });
      if (step.kind !== "verdict" || !step.output) continue;
      // Long replies in a recording are cut short, so the page of a quote is taken from the verdict that named it.
      for (const support of step.output.supports) {
        const at = evidence.findIndex((item) => item.id === support.evidenceId);
        const item = evidence[at];
        if (item && support.page) evidence[at] = { ...item, page: support.page };
      }
      const readings = step.output.supports.map(({ evidenceId, quote, says, reads }) => ({ evidence_id: evidenceId, quote, says, reads }));
      expect(rule(readings, evidence, off)).toMatchObject({ ok: true, verdict: step.output.verdict });
    }
  }
});

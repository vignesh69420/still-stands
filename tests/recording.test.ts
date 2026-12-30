import { expect, it } from "vitest";
import { courseAt, framesBetween, type Recording } from "../lib/recording";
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

it("bundled live recordings replay to settled verdicts that survived knock-outs", () => {
  expect(RECORDINGS.length).toBeGreaterThanOrEqual(2);
  for (const recording of RECORDINGS) {
    const view = viewOf(courseAt(recording, recording.frames.length), false);
    expect(["stands", "falls", "split"]).toContain(view.standing);
    expect(view.survived).toBeGreaterThanOrEqual(1);
    expect(view.metrics.searches).toBeGreaterThanOrEqual(2);
    expect(view.metrics.liveCalls).toBeGreaterThanOrEqual(3);
  }
});

import { expect, it } from "vitest";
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

import { expect, it } from "vitest";
import { courseAt, framesBetween, type Recording } from "../lib/recording";
import type { Step } from "../lib/view";

const find = (state: "running" | "done"): Step => ({ id: "a", kind: "find", state, service: null, ask: "price", output: null, problem: null });
const out: Step = { id: "b", kind: "switch", service: "osv", off: true };

it("keeps only what changed, and plays back to the same place", () => {
  const frames = [...framesBetween([], [find("running")], 0), ...framesBetween([find("running")], [find("done"), out], 900)];
  expect(frames).toHaveLength(3);
  const recording: Recording = { claim: "A claim", at: "2026-12-31T00:00:00Z", frames };
  expect(courseAt(recording, 1).steps).toEqual([find("running")]);
  expect(courseAt(recording, 3)).toEqual({ claim: "A claim", steps: [find("done"), out] });
});

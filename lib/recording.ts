import type { Course, Step } from "./view";

/** A finished check, kept with its timing. Only real checks from the live site are ever saved as recordings. */
export interface Recording {
  readonly claim: string;
  readonly at: string;
  readonly frames: readonly Frame[];
}

/** A step as it stood `t` milliseconds in. A later frame with the same step id replaces the earlier one. */
export interface Frame {
  readonly t: number;
  readonly step: Step;
}

/** The frames that turn `before` into `after`. */
export function framesBetween(before: readonly Step[], after: readonly Step[], t: number): Frame[] {
  const known = new Map(before.map((step) => [step.id, JSON.stringify(step)]));
  return after.filter((step) => known.get(step.id) !== JSON.stringify(step)).map((step) => ({ t, step }));
}

/** The check as it stood after the first `count` frames. */
export function courseAt(recording: Recording, count: number): Course {
  const steps = new Map<string, Step>();
  for (const { step } of recording.frames.slice(0, count)) steps.set(step.id, step);
  return { claim: recording.claim, steps: [...steps.values()] };
}

/** Long waits are cut short on playback, and a knock-out gets a beat of its own. */
export function waitBefore(recording: Recording, index: number): number {
  const frame = recording.frames[index];
  if (!frame) return 0;
  const gap = frame.t - (recording.frames[index - 1]?.t ?? 0);
  if (frame.step.kind === "switch") return 2_600;
  return Math.min(Math.max(gap, 60), 1_400);
}

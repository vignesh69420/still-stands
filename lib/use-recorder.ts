"use client";

import { useEffect, useRef, useState } from "react";
import { type Frame, framesBetween, type Recording } from "./recording";
import type { Course, Step } from "./view";

/** With `?record` in the address, keeps the running check as a recording that can be copied off the page. */
export function useRecorder(course: Course): Recording | null {
  const [on, setOn] = useState(false);
  const [recording, setRecording] = useState<Recording | null>(null);
  const last = useRef<{ claim: string | null; steps: readonly Step[]; start: number; frames: Frame[] }>({ claim: null, steps: [], start: 0, frames: [] });
  useEffect(() => setOn(new URLSearchParams(window.location.search).has("record")), []);
  useEffect(() => {
    if (!on || !course.claim) return;
    const now = Date.now();
    if (last.current.claim !== course.claim || course.steps.length < last.current.steps.length) {
      last.current = { claim: course.claim, steps: [], start: now, frames: [] };
    }
    const { start, steps, frames } = last.current;
    const added = framesBetween(steps, course.steps, now - start);
    if (added.length === 0) return;
    last.current = { ...last.current, steps: course.steps, frames: [...frames, ...added] };
    setRecording({ claim: course.claim, at: new Date(start).toISOString(), frames: last.current.frames });
  }, [on, course]);
  return on ? recording : null;
}

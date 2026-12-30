"use client";

import { Play } from "lucide-react";
import { courseAt, type Recording } from "@/lib/recording";
import { viewOf } from "@/lib/view";

/** Finished checks to watch, for when a visitor would rather not wait or today's live checks are used up. */
export function Recordings({ recordings, onPlay }: { recordings: readonly Recording[]; onPlay: (recording: Recording) => void }) {
  if (recordings.length === 0) return null;
  return (
    <section aria-labelledby="recorded" className="mt-14">
      <h2 id="recorded" className="text-sm font-medium">
        Recorded runs
      </h2>
      <ul className="mt-2 divide-y border-y">
        {recordings.map((recording) => {
          const { survived } = viewOf(courseAt(recording, recording.frames.length), false);
          return (
            <li key={recording.at}>
              <button
                type="button"
                onClick={() => onPlay(recording)}
                className="group flex w-full items-center gap-3 py-3 text-left text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <Play className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" aria-hidden="true" />
                <span className="min-w-0 flex-1">{recording.claim}</span>
                <span className="shrink-0 text-muted-foreground">{survived > 0 ? `${survived} ${survived === 1 ? "knock-out" : "knock-outs"}` : "Watch"}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

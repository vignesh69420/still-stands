"use client";

import { RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { courseAt, type Recording, waitBefore } from "@/lib/recording";
import { viewOf } from "@/lib/view";
import { Desk } from "./desk";

/** Plays a recorded check at close to its real pace, and says that it is one. */
export function Replay({ recording, onNew }: { recording: Recording; onNew: () => void }) {
  const [count, setCount] = useState(0);
  const done = count >= recording.frames.length;
  useEffect(() => {
    if (done) return;
    const timer = setTimeout(() => setCount((now) => now + 1), waitBefore(recording, count));
    return () => clearTimeout(timer);
  }, [recording, count, done]);
  const view = useMemo(() => viewOf(courseAt(recording, count), !done), [recording, count, done]);
  return (
    <Desk
      view={view}
      onNew={onNew}
      recorded
      notice={
        <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/40 px-4 py-2.5 text-sm">
          <p className="min-w-0 flex-1 text-pretty">
            Recorded run from <time dateTime={recording.at}>{when(recording.at)}</time>. The replies were real then, long ones are cut short, and nothing here is live.
          </p>
          <Button variant="ghost" size="sm" onClick={() => setCount(0)}>
            <RotateCcw /> Play again
          </Button>
        </div>
      }
    />
  );
}

const when = (at: string): string =>
  `${new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(at))} IST`;

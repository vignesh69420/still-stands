"use client";

import { Check, Copy, Download, Plus } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { isFinished, proofOf, proofText } from "@/lib/proof";
import type { CaseView } from "@/lib/view";
import { Activity } from "./activity";
import { Stage } from "./stage";
import { Switchboard } from "./switchboard";

/** One check on the page, live or recorded. A recording passes no `onSwitch`, so its switches only show. */
export function Desk({
  view,
  notice,
  recordedAt,
  onSwitch,
  onNew,
}: {
  view: CaseView;
  notice?: ReactNode;
  /** When a recorded run was made. A live check has none. */
  recordedAt?: string;
  onSwitch?: ((services: readonly string[], on: boolean) => void) | undefined;
  onNew: () => void;
}) {
  const holding = useMemo(() => new Set(view.places.flatMap((place) => (place && place.state !== "out" ? [place.service] : []))), [view.places]);
  // A check often starts from a list further down the page, and the claim is at the top.
  // The braces matter: newer browsers return a promise here, which React would take for a clean-up.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 pt-8 pb-24 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-14 lg:pt-12">
      <div className="min-w-0">
        {notice && <div className="mb-6">{notice}</div>}
        <Stage view={view} onKnockOut={onSwitch && ((service) => onSwitch([service], false))} />
        <div className="mt-12 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <h2 className="text-sm font-medium">What the agent did</h2>
          <div className="flex flex-wrap items-center gap-1 sm:gap-2">
            {isFinished(view.standing) && <KeepProof view={view} recordedAt={recordedAt ?? null} />}
            <Button variant="outline" size="sm" onClick={onNew}>
              <Plus /> New claim
            </Button>
          </div>
        </div>
        <div className="mt-3">
          <Activity steps={view.steps} />
        </div>
      </div>
      <Switchboard recorded={recordedAt !== undefined} off={view.off} holding={holding} onSwitch={onSwitch} />
    </div>
  );
}

/** Takes a finished check off the page: a short text to paste, or everything as a file. */
function KeepProof({ view, recordedAt }: { view: CaseView; recordedAt: string | null }) {
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), 2_000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(proofText(proofOf(view, recordedAt)));
      setCopied("yes");
    } catch {
      setCopied("no");
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(proofOf(view, recordedAt), null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "still-stands-proof.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => void copy()}>
        {copied === "yes" ? <Check /> : <Copy />} <span aria-live="polite">{copied === "yes" ? "Copied" : copied === "no" ? "Couldn't copy" : "Copy proof"}</span>
      </Button>
      <Button variant="ghost" size="sm" onClick={download} aria-label="Download the proof as JSON">
        <Download /> JSON
      </Button>
    </>
  );
}

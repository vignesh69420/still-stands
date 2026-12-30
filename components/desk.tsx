"use client";

import { Check, Copy, Download, Plus } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { buildReceipt, formatReceiptMarkdown } from "@/lib/receipt";
import type { CaseView } from "@/lib/view";
import { Activity } from "./activity";
import { Stage } from "./stage";
import { Switchboard } from "./switchboard";

/** One check on the page, live or recorded. A recording passes no `onSwitch`, so its switches only show. */
export function Desk({
  view,
  notice,
  onSwitch,
  onSwitchMany,
  onNew,
}: {
  view: CaseView;
  notice?: ReactNode;
  onSwitch?: ((service: string, on: boolean) => void) | undefined;
  onSwitchMany?: ((services: readonly string[], on: boolean) => void) | undefined;
  onNew: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const holding = useMemo(() => new Set(view.places.flatMap((place) => (place && place.state !== "out" ? [place.service] : []))), [view.places]);
  const exportable = view.standing === "stands" || view.standing === "falls" || view.standing === "split" || view.standing === "collapsed";

  async function copyProof() {
    try {
      await navigator.clipboard.writeText(formatReceiptMarkdown(view));
      setCopied(true);
      setTimeout(() => setCopied(false), 2_000);
    } catch {
      // Clipboard API may be unavailable on non-HTTPS origins.
    }
  }

  function downloadReceipt() {
    const receipt = buildReceipt(view);
    const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `still-stands-receipt-${receipt.standing}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 pt-8 pb-24 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-14 lg:pt-12">
      <div className="min-w-0">
        {notice && <div className="mb-6">{notice}</div>}
        <Stage view={view} onKnockOut={onSwitch && ((service) => onSwitch(service, false))} />
        <div className="mt-12 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-medium">What the agent did</h2>
          <div className="flex flex-wrap items-center gap-2">
            {exportable && (
              <>
                <Button variant="outline" size="sm" onClick={() => void copyProof()}>
                  {copied ? <Check /> : <Copy />} {copied ? "Copied proof" : "Copy proof"}
                </Button>
                <Button variant="outline" size="sm" onClick={downloadReceipt}>
                  <Download /> Export JSON
                </Button>
              </>
            )}
            <Button variant="outline" size="sm" onClick={onNew}>
              <Plus /> New claim
            </Button>
          </div>
        </div>
        <div className="mt-3">
          <Activity steps={view.steps} />
        </div>
      </div>
      <Switchboard off={view.off} holding={holding} onSwitch={onSwitch} onSwitchMany={onSwitchMany} />
    </div>
  );
}

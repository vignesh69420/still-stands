"use client";

import { Plus } from "lucide-react";
import { type ReactNode, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import type { CaseView } from "@/lib/view";
import { Activity } from "./activity";
import { Stage } from "./stage";
import { Switchboard } from "./switchboard";

/** One check on the page, live or recorded. A recording passes no `onSwitch`, so its switches only show. */
export function Desk({
  view,
  notice,
  recorded,
  onSwitch,
  onNew,
}: {
  view: CaseView;
  notice?: ReactNode;
  recorded?: boolean;
  onSwitch?: ((service: string, on: boolean) => void) | undefined;
  onNew: () => void;
}) {
  const holding = useMemo(() => new Set(view.places.flatMap((place) => (place && place.state !== "out" ? [place.service] : []))), [view.places]);
  // A check often starts from a list further down the page, and the claim is at the top.
  useEffect(() => window.scrollTo(0, 0), []);
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 pt-8 pb-24 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-14 lg:pt-12">
      <div className="min-w-0">
        {notice && <div className="mb-6">{notice}</div>}
        <Stage view={view} onKnockOut={onSwitch && ((service) => onSwitch(service, false))} />
        <div className="mt-12 flex items-center justify-between gap-4">
          <h2 className="text-sm font-medium">What the agent did</h2>
          <Button variant="outline" size="sm" onClick={onNew}>
            <Plus /> New claim
          </Button>
        </div>
        <div className="mt-3">
          <Activity steps={view.steps} />
        </div>
      </div>
      <Switchboard recorded={recorded ?? false} off={view.off} holding={holding} onSwitch={onSwitch} />
    </div>
  );
}

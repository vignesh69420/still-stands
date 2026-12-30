"use client";

import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { CATALOGUE, OPEN_SERVICES, WEB_SEARCH_IDS } from "@/lib/catalogue";
import { cn } from "@/lib/utils";

/** Every service with a route that answers on a Produck key alone, each with its own switch. */
export function Switchboard({
  off,
  holding,
  onSwitch,
  onSwitchMany,
}: {
  off: ReadonlySet<string>;
  holding: ReadonlySet<string>;
  onSwitch?: ((service: string, on: boolean) => void) | undefined;
  onSwitchMany?: ((services: readonly string[], on: boolean) => void) | undefined;
}) {
  const liveSearch = WEB_SEARCH_IDS.filter((id) => !off.has(id));
  const liveHolding = [...holding].filter((id) => !off.has(id));
  const knockedOut = [...off];
  return (
    <section aria-labelledby="switchboard">
      <h2 id="switchboard" className="text-sm font-medium">
        Services
      </h2>
      <p className="mt-1 text-sm leading-5 text-muted-foreground">Switch any of them off. The agent has to manage without it.</p>
      {onSwitchMany && (
        <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Quick stress tests">
          {liveSearch.length > 0 && (
            <Button variant="outline" size="sm" className="h-7 px-2.5 text-xs" onClick={() => onSwitchMany(liveSearch, false)}>
              No web search
            </Button>
          )}
          {liveHolding.length > 0 && (
            <Button variant="outline" size="sm" className="h-7 px-2.5 text-xs" onClick={() => onSwitchMany(liveHolding, false)}>
              Knock out active
            </Button>
          )}
          {knockedOut.length > 0 && (
            <Button variant="ghost" size="sm" className="h-7 px-2.5 text-xs" onClick={() => onSwitchMany(knockedOut, true)}>
              Restore all
            </Button>
          )}
        </div>
      )}
      <ul className="mt-3 divide-y">
        {OPEN_SERVICES.map((entry) => {
          const on = !off.has(entry.id);
          return (
            <li key={entry.id}>
              <label className={cn("flex items-center gap-3 py-1.5", onSwitch && "cursor-pointer")}>
                <span className="flex min-w-0 flex-1 items-baseline gap-2">
                  <span className={cn("flex min-w-0 items-center gap-2 text-sm", !on && "text-muted-foreground line-through")}>
                    <span className="truncate">{entry.name}</span>
                    {holding.has(entry.id) && (
                      <span className="size-1.5 shrink-0 rounded-full bg-stands" title="In use now">
                        <span className="sr-only">, in use now</span>
                      </span>
                    )}
                  </span>
                  <span className="ml-auto shrink-0 text-xs text-muted-foreground">{entry.category}</span>
                </span>
                <Switch checked={on} disabled={!onSwitch} onCheckedChange={(next) => onSwitch?.(entry.id, next)} />
              </label>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">
        Produck lists {CATALOGUE.length}. The other {CATALOGUE.length - OPEN_SERVICES.length} need an account of their own, so this agent leaves them alone.
      </p>
    </section>
  );
}

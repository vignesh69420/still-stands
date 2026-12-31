"use client";

import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { CATALOGUE, isWebSearch, OPEN_SERVICES } from "@/lib/catalogue";
import { cn } from "@/lib/utils";

/** Every service with a route that answers on a Produck key alone, each with its own switch. */
export function Switchboard({
  off,
  holding,
  recorded = false,
  onSwitch,
}: {
  off: ReadonlySet<string>;
  holding: ReadonlySet<string>;
  recorded?: boolean;
  onSwitch?: ((services: readonly string[], on: boolean) => void) | undefined;
}) {
  const inUse = [...holding].filter((id) => !off.has(id));
  const webSearch = OPEN_SERVICES.filter((entry) => isWebSearch(entry.id) && !off.has(entry.id)).map((entry) => entry.id);
  return (
    <section aria-labelledby="switchboard">
      <h2 id="switchboard" className="text-sm font-medium">
        Services
      </h2>
      <p className="mt-1 text-sm leading-5 text-pretty text-muted-foreground">
        {recorded ? "In a live check you can switch any of them off." : "Switch any of them off. The agent has to manage without it."}
      </p>
      {onSwitch && (
        <div role="group" aria-label="Several at once" className="mt-3 flex flex-wrap gap-2">
          <Button variant="outline" size="sm" disabled={inUse.length < 2} onClick={() => onSwitch(inUse, false)}>
            Knock out {inUse.length > 2 ? `all ${inUse.length}` : "both"}
          </Button>
          <Button variant="outline" size="sm" disabled={webSearch.length === 0} onClick={() => onSwitch(webSearch, false)}>
            No web search
          </Button>
          {off.size > 0 && (
            <Button variant="ghost" size="sm" onClick={() => onSwitch([...off], true)}>
              Switch all on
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
                <Switch checked={on} disabled={!onSwitch} onCheckedChange={(next) => onSwitch?.([entry.id], next)} />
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

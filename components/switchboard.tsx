"use client";

import { Switch } from "@/components/ui/switch";
import { CATALOGUE, OPEN_SERVICES } from "@/lib/catalogue";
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
  onSwitch?: ((service: string, on: boolean) => void) | undefined;
}) {
  return (
    <section aria-labelledby="switchboard">
      <h2 id="switchboard" className="text-sm font-medium">
        Services
      </h2>
      <p className="mt-1 text-sm leading-5 text-pretty text-muted-foreground">
        {recorded ? "In a live check you can switch any of them off." : "Switch any of them off. The agent has to manage without it."}
      </p>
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

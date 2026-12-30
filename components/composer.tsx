"use client";

import { ArrowUp, Loader2 } from "lucide-react";
import { type FormEvent, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { MAX_CLAIM } from "@/lib/limits";

const EXAMPLES = [
  "One Apple share costs more than $300",
  "One US dollar buys more than 90 Indian rupees today",
  "Bitcoin is worth more than $100,000 right now",
  "It is below freezing in Fairbanks, Alaska right now",
  "The Great Wall of China is visible from the Moon",
];

export function Composer({ busy, onClaim }: { busy: boolean; onClaim: (claim: string) => void }) {
  const [claim, setClaim] = useState("");
  const field = useId();
  const ready = claim.trim().length >= 4 && !busy;
  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (ready) onClaim(claim.trim());
  };
  return (
    <div>
      <form onSubmit={submit} className="rounded-2xl border bg-card shadow-sm transition-shadow focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
        <label htmlFor={field} className="sr-only">
          Claim to check
        </label>
        <textarea
          id={field}
          name="claim"
          autoComplete="off"
          value={claim}
          maxLength={MAX_CLAIM}
          rows={2}
          placeholder="Paste a claim…"
          onChange={(event) => setClaim(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              submit();
            }
          }}
          className="field-sizing-content max-h-48 min-h-18 w-full resize-none bg-transparent px-5 pt-4 text-base outline-none placeholder:text-muted-foreground"
        />
        <div className="flex items-center justify-between gap-3 px-3 pb-3 pl-5">
          <p className="text-xs text-muted-foreground">Something a public service could know</p>
          <Button type="submit" size="icon" className="rounded-full" disabled={!ready} aria-label="Check this claim">
            {busy ? <Loader2 className="animate-spin motion-reduce:animate-none" /> : <ArrowUp />}
          </Button>
        </div>
      </form>
      <ul className="mt-4 flex flex-wrap gap-2" aria-label="Examples">
        {EXAMPLES.map((example) => (
          <li key={example}>
            <Button variant="outline" size="sm" className="h-auto min-h-8 rounded-full py-1.5 text-left font-normal whitespace-normal" disabled={busy} onClick={() => onClaim(example)}>
              {example}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

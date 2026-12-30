"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { serviceName } from "@/lib/catalogue";
import type { Pillar } from "@/lib/view";

/** The reply itself, with the quote marked, so a visitor can check the checker. */
export function Evidence({ pillar }: { pillar: Pillar }) {
  const name = serviceName(pillar.service);
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="px-2.5 text-muted-foreground">
          See reply
        </Button>
      </DialogTrigger>
      <DialogContent className="grid-cols-1 sm:max-w-2xl">
        <DialogHeader className="min-w-0 pr-6 text-left">
          <DialogTitle>What {name} replied</DialogTitle>
          <DialogDescription className="font-mono text-xs break-all">
            {pillar.method} {pillar.path}
          </DialogDescription>
        </DialogHeader>
        <pre className="max-h-[55vh] min-w-0 overflow-auto overscroll-contain rounded-lg border bg-muted/40 p-4 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap">
          <Marked text={pillar.text} quote={pillar.quote} />
        </pre>
        <p className="text-xs text-muted-foreground">
          Read at <time dateTime={pillar.at}>{new Date(pillar.at).toLocaleString()}</time>. Long replies are shortened before the agent sees them, and this is
          exactly what it saw.
        </p>
      </DialogContent>
    </Dialog>
  );
}

function Marked({ text, quote }: { text: string; quote: string | null }) {
  const at = quote ? text.toLowerCase().indexOf(quote.toLowerCase()) : -1;
  if (!quote || at === -1) return text;
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded-xs bg-stands/20 px-0.5 font-semibold text-foreground">{text.slice(at, at + quote.length)}</mark>
      {text.slice(at + quote.length)}
    </>
  );
}

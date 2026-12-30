"use client";

import { Check, CircleDashed, PowerOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isWebSearch, service, serviceName } from "@/lib/catalogue";
import { cn } from "@/lib/utils";
import type { CaseView, Pillar, Standing } from "@/lib/view";
import { Evidence } from "./evidence";

const WORDS: Record<Standing, { label: string; tone: string }> = {
  idle: { label: "", tone: "" },
  checking: { label: "Checking", tone: "text-muted-foreground" },
  stands: { label: "Stands", tone: "text-stands" },
  falls: { label: "Falls", tone: "text-falls" },
  split: { label: "Sources disagree", tone: "text-split" },
  collapsed: { label: "Can't tell", tone: "text-muted-foreground" },
  stopped: { label: "Stopped", tone: "text-muted-foreground" },
};

/** The claim is a slab. Each source is a pillar under it, and any pillar can be knocked out. */
export function Stage({ view, onKnockOut }: { view: CaseView; onKnockOut?: (service: string) => void }) {
  const { label, tone } = WORDS[view.standing];
  const { searches, liveCalls, upstreamErrors, quirksRead, verdictsRefused } = view.metrics;
  const hasTelemetry = view.survived > 0 || searches > 0 || liveCalls > 0 || upstreamErrors > 0 || quirksRead > 0 || verdictsRefused > 0;
  return (
    <section aria-label="The claim and its sources">
      <div className="slab relative z-10 rounded-2xl border bg-card p-5 shadow-sm sm:p-7" data-lean={leanOf(view)}>
        <div className="flex items-start justify-between gap-6">
          <h1 className="min-w-0 text-xl leading-snug font-semibold tracking-tight text-balance break-words sm:text-2xl">{view.claim}</h1>
          <p className={cn("shrink-0 pt-0.5 font-pixel text-xl leading-snug sm:text-2xl", tone, view.standing === "checking" && "animate-pulse motion-reduce:animate-none")} role="status">
            {label}
          </p>
        </div>
        <p className="mt-3 min-h-10 text-sm leading-5 text-pretty text-muted-foreground" aria-live="polite">
          {view.finding ?? (view.doing ? `${view.doing}…` : view.standing === "stopped" ? "The check stopped before a verdict." : "")}
        </p>
        {hasTelemetry && (
          <ul aria-label="Produck telemetry" className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t pt-3 text-xs text-muted-foreground">
            {view.survived > 0 && (
              <li className="font-medium text-foreground">
                Survived <span className="font-mono tabular-nums">{view.survived}</span> {view.survived === 1 ? "knock-out" : "knock-outs"}
              </li>
            )}
            {upstreamErrors > 0 && (
              <li className="font-medium text-foreground">
                Recovered from <span className="font-mono tabular-nums">{upstreamErrors}</span> upstream {upstreamErrors === 1 ? "error" : "errors"}
              </li>
            )}
            {searches > 0 && (
              <li>
                <span className="font-mono tabular-nums">{searches}</span> Produck {searches === 1 ? "search" : "searches"}
              </li>
            )}
            {liveCalls > 0 && (
              <li>
                <span className="font-mono tabular-nums">{liveCalls}</span> live {liveCalls === 1 ? "call" : "calls"}
              </li>
            )}
            {quirksRead > 0 && (
              <li>
                <span className="font-mono tabular-nums">{quirksRead}</span> learned {quirksRead === 1 ? "quirk" : "quirks"} read
              </li>
            )}
            {verdictsRefused > 0 && (
              <li>
                <span className="font-mono tabular-nums">{verdictsRefused}</span> weak {verdictsRefused === 1 ? "verdict" : "verdicts"} refused by code
              </li>
            )}
          </ul>
        )}
      </div>
      <ol className={cn("grid gap-3 px-3 sm:gap-6 sm:px-10", view.places.length === 3 ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2")}>
        {view.places.map((pillar, index) => (
          <li key={pillar ? pillar.service : `empty-${index}`} className="min-w-0">
            {pillar ? <Column pillar={pillar} side={index === 0 ? "left" : "right"} waiting={view.standing === "checking"} onKnockOut={onKnockOut} /> : <Gap waiting={view.standing === "checking"} />}
          </li>
        ))}
      </ol>
    </section>
  );
}

function leanOf(view: CaseView): "left" | "right" | "down" | undefined {
  const [left, right] = view.places;
  const gone = (pillar: Pillar | null | undefined): boolean => pillar?.state === "out" || (!pillar && view.standing === "collapsed");
  if (gone(left) && gone(right)) return "down";
  if (gone(left)) return "left";
  if (gone(right)) return "right";
  return undefined;
}

interface ColumnProps {
  pillar: Pillar;
  side: "left" | "right";
  /** True while the agent is still at work, so a reply can still be weighed. */
  waiting: boolean;
  onKnockOut: ((service: string) => void) | undefined;
}

function Column({ pillar, side, waiting, onKnockOut }: ColumnProps) {
  const name = serviceName(pillar.service);
  const out = pillar.state === "out";
  const web = isWebSearch(pillar.service);
  return (
    <div className="pillar-in h-full">
      <div className="pillar flex h-full min-h-60 flex-col rounded-b-2xl border border-t-0 bg-card/60 p-4 sm:p-5" data-state={pillar.state} data-side={side}>
        <div className="flex items-center justify-between gap-2">
          <h2 className={cn("truncate text-sm font-medium", out && "line-through")}>{name}</h2>
          <span className="shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
            {web ? "Web page" : service(pillar.service)?.category ? `API · ${service(pillar.service)?.category}` : "Primary API"}
          </span>
        </div>
        <div className="mt-3 flex-1">
          {pillar.quote ? (
            <>
              <p className={cn("font-mono break-words tabular-nums", sizeFor(headline(pillar.quote)))}>{headline(pillar.quote)}</p>
              <p className="mt-2 text-sm leading-5 text-pretty text-muted-foreground">{pillar.says}</p>
              {pillar.page && (
                <a
                  href={pillar.page}
                  target="_blank"
                  rel="noreferrer nofollow"
                  className="mt-1 block truncate rounded-sm font-mono text-xs text-muted-foreground underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  {new URL(pillar.page).hostname.replace(/^www\./, "")}
                </a>
              )}
            </>
          ) : (
            <p className="line-clamp-5 font-mono text-xs leading-5 break-words text-muted-foreground">{glimpse(pillar.text)}</p>
          )}
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
          {out ? (
            <>
              <PowerOff className="size-3.5 text-falls" aria-hidden="true" /> Knocked out
            </>
          ) : pillar.reads === "for" ? (
            <>
              <Check className="size-3.5 text-stands" aria-hidden="true" /> Backs the claim
            </>
          ) : pillar.reads === "against" ? (
            <>
              <X className="size-3.5 text-falls" aria-hidden="true" /> Contradicts it
            </>
          ) : (
            <>
              <CircleDashed className="size-3.5" aria-hidden="true" /> {waiting ? "Replied, not weighed yet" : "Didn't settle it"}
            </>
          )}
        </p>
        <div className="-mx-1 mt-3 flex flex-wrap items-center gap-1">
          {onKnockOut && !out && (
            <Button variant="outline" size="sm" onClick={() => onKnockOut(pillar.service)} aria-label={`Knock out ${name}`}>
              Knock out
            </Button>
          )}
          <Evidence pillar={pillar} />
        </div>
      </div>
    </div>
  );
}

/** `price":"341.5` is a fair quote and a poor headline. The value alone reads better, and "See reply" marks the whole of it. */
const headline = (quote: string): string => /^"?[\w.]+"\s*:\s*"?([^"{}[\]]+)"?$/.exec(quote)?.[1]?.trim() ?? quote;

/** Before a reply is weighed, a web search shows the pages it found and anything else shows its first lines. */
function glimpse(text: string): string {
  const titles = [...text.matchAll(/"title":"((?:[^"\\]|\\.){4,})"/g)].map((match) => plain(match[1] ?? ""));
  if (titles.length > 1) return titles.slice(0, 3).join(" / ");
  const prose = /"(?:extract|summary|description|snippet)":"((?:[^"\\]|\\.){40,})"/.exec(text)?.[1];
  return prose ? plain(prose).slice(0, 220) : text.slice(0, 220);
}

/** Text from inside a JSON string, as a person would read it. */
const plain = (text: string): string =>
  text
    .replace(/\\(?:n|t|r)/g, " ")
    .replace(/\\(["\\/])/g, "$1")
    .replace(/<[^>]+>/g, "");

/** A figure is the headline of its pillar. A sentence reads better small. */
const sizeFor = (quote: string): string =>
  quote.length <= 14 ? "text-2xl leading-tight tracking-tight sm:text-3xl" : quote.length <= 44 ? "text-base leading-6 sm:text-lg" : "line-clamp-6 text-sm leading-6";

const Gap = ({ waiting }: { waiting: boolean }) => (
  <div className="flex h-full min-h-60 items-center justify-center rounded-b-2xl border border-t-0 border-dashed p-4">
    <p className="text-center text-sm text-muted-foreground">{waiting ? "Waiting for a source" : "No source"}</p>
  </div>
);

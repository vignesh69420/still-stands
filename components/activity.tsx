"use client";

import { ArrowUpRight, BookOpen, Gavel, Power, PowerOff, Scale, Search, Unplug } from "lucide-react";
import type { CallOutput, FindOutput } from "@/lib/case";
import { serviceName } from "@/lib/catalogue";
import type { Step } from "@/lib/view";
import { cn } from "@/lib/utils";
import { ToolRow } from "./tool-row";

/** Every search, call, failure and switch, in the order they happened. */
export function Activity({ steps }: { steps: readonly Step[] }) {
  return (
    <ol className="-mx-2 flex flex-col">
      {steps.map((step) => (
        <li key={step.id}>
          <Row step={step} />
        </li>
      ))}
    </ol>
  );
}

const size = "size-3.5";

function Row({ step }: { step: Step }) {
  if (step.kind === "switch") {
    const Icon = step.off ? PowerOff : Power;
    return (
      <ToolRow
        icon={<Icon className={cn(size, step.off ? "text-falls" : "text-stands")} />}
        name={step.off ? `You knocked out ${serviceName(step.service)}` : `You brought back ${serviceName(step.service)}`}
        state="done"
        tone="strong"
      />
    );
  }
  if (step.kind === "find") {
    return (
      <ToolRow
        icon={<Search className={size} />}
        name={step.state === "running" ? "Searching Produck" : "Searched Produck"}
        summary={step.ask}
        meta={step.output && (step.output.saved ? "saved today" : time(step.output.ms))}
        state={step.state}
      >
        {step.output ? <Found output={step.output} /> : step.problem && <Note text={step.problem} />}
      </ToolRow>
    );
  }
  if (step.kind === "route") {
    const quirks = step.output?.quirks ?? [];
    return (
      <ToolRow
        icon={<BookOpen className={size} />}
        name={`Read ${step.service ? serviceName(step.service) : "a route"}`}
        summary={step.output?.path ?? step.ask}
        meta={quirks.length > 0 ? `${quirks.length} known ${quirks.length === 1 ? "quirk" : "quirks"}` : step.output?.saved ? "saved today" : undefined}
        state={step.state}
      >
        {step.output ? (
          <div className="space-y-2">
            {quirks.length > 0 && (
              <ul className="list-disc space-y-1 pl-4 text-sm text-muted-foreground" aria-label="Quirks Produck learned">
                {quirks.map((quirk) => (
                  <li key={quirk}>{quirk}</li>
                ))}
              </ul>
            )}
            <Note text={step.output.details} />
          </div>
        ) : (
          step.problem && <Note text={step.problem} />
        )}
      </ToolRow>
    );
  }
  if (step.kind === "call") {
    const failed = step.state === "failed" || step.output?.ok === false;
    const name = step.service ? serviceName(step.service) : "a service";
    return (
      <ToolRow
        icon={step.output?.problem === "off" ? <Unplug className={size} /> : <ArrowUpRight className={size} />}
        name={step.state === "running" ? `Calling ${name}` : failed ? `${name} ${refusal(step.output)}` : `Called ${name}`}
        summary={step.output ? `${step.output.method} ${step.output.path}` : step.ask}
        meta={step.output && step.output.status > 0 ? `${step.output.status} · ${time(step.output.ms)}` : undefined}
        state={failed ? "failed" : step.state}
      >
        {step.output ? <Note text={step.output.text} /> : step.problem && <Note text={step.problem} />}
      </ToolRow>
    );
  }
  if (step.kind === "verdict") {
    return (
      <ToolRow
        icon={<Scale className={size} />}
        name={step.state === "failed" ? "Verdict refused" : step.state === "running" ? "Testing the verdict" : "Verdict passed"}
        summary={step.problem ?? (step.output ? `${step.output.supports.length} independent sources, every quote found` : undefined)}
        state={step.state}
      >
        {step.problem && <Note text={step.problem} />}
      </ToolRow>
    );
  }
  return (
    <ToolRow
      icon={<Gavel className={size} />}
      name={step.state === "failed" ? "Not giving up yet" : "No verdict"}
      summary={step.problem ?? step.output?.reason}
      state={step.state === "failed" ? "done" : step.state}
    />
  );
}

const refusal = (output: CallOutput | null): string =>
  output?.problem === "off" ? "is switched off" : output?.problem === "needs-key" ? "wants its own key" : output?.problem === "refused" ? "refused the call" : output?.problem === "empty" ? "found nothing" : "didn't answer";

const time = (ms: number): string => (ms < 1_000 ? `${ms} ms` : `${(ms / 1_000).toFixed(1)} s`);

const STATE_WORDS = { ready: "", off: "switched off", idle: "nothing open for this", closed: "needs an account of its own" } as const;

function Found({ output }: { output: FindOutput }) {
  if (output.services.length === 0) return <p className="text-sm text-muted-foreground">No service came back.</p>;
  return (
    <ol className="space-y-1.5 text-sm">
      {output.services.map((service, index) => (
        <li key={service.id} className="flex min-w-0 gap-2">
          <span className="w-4 shrink-0 text-right font-mono text-xs leading-5 text-muted-foreground tabular-nums">{index + 1}</span>
          <span className="min-w-0">
            <span className={cn(service.state !== "ready" && "text-muted-foreground")}>{service.name}</span>
            {service.state !== "ready" && <span className="text-muted-foreground"> · {STATE_WORDS[service.state]}</span>}
            {service.routes.map((route) => (
              <span key={route.routeId} className="block truncate font-mono text-xs leading-5 text-muted-foreground">
                {route.method} {route.path}
                {route.proven > 0 && <span className="text-foreground/70"> · {route.proven} good on record</span>}
              </span>
            ))}
          </span>
        </li>
      ))}
    </ol>
  );
}

const Note = ({ text }: { text: string }) => (
  <pre className="max-h-52 overflow-auto rounded-md border bg-muted/40 px-3 py-2 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-muted-foreground">
    {text}
  </pre>
);

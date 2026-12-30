"use client";

// Adapted from Open Agents' ToolLayout (https://github.com/vercel-labs/open-agents, MIT, Vercel, Inc.).
import { CircleX, Loader2, Minus, Plus } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { cn } from "@/lib/utils";

export function ToolRow({
  icon,
  name,
  summary,
  meta,
  state,
  tone = "plain",
  children,
}: {
  icon: ReactNode;
  name: string;
  summary?: ReactNode;
  meta?: ReactNode;
  state: "running" | "done" | "failed";
  tone?: "plain" | "strong";
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(false);
  const panel = useId();
  const expandable = Boolean(children);
  const Toggle = open ? Minus : Plus;
  const mark =
    state === "running" ? (
      <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" />
    ) : state === "failed" ? (
      <CircleX className="size-3.5 text-falls" />
    ) : (
      icon
    );
  const row = (
    <>
      <span className="flex size-4 shrink-0 items-center justify-center text-muted-foreground" aria-hidden="true">
        <span className={cn(expandable && "group-hover:hidden group-focus-visible:hidden")}>{mark}</span>
        {expandable && <Toggle className="hidden size-3.5 group-hover:block group-focus-visible:block" />}
      </span>
      <span className={cn("shrink-0 text-sm font-medium", state === "failed" && "text-falls", tone === "strong" && "font-semibold")}>{name}</span>
      {summary && <span className="min-w-0 flex-1 truncate font-mono text-[13px] text-muted-foreground">{summary}</span>}
      {meta && <span className="ml-auto shrink-0 pl-2 font-mono text-xs text-muted-foreground tabular-nums">{meta}</span>}
    </>
  );
  const shape = "group flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left";
  if (!expandable) return <div className={shape}>{row}</div>;
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => {
          setSeen(true);
          setOpen(!open);
        }}
        className={cn(shape, "outline-none transition-colors hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/50")}
      >
        {row}
      </button>
      <div
        id={panel}
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          {seen && <div className="pt-1 pr-2 pb-2 pl-8">{children}</div>}
        </div>
      </div>
    </div>
  );
}

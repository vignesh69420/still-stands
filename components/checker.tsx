"use client";

import { useEveAgent } from "eve/react";
import { useMemo, useRef, useState } from "react";
import { serviceName } from "@/lib/catalogue";
import type { Recording } from "@/lib/recording";
import { RECORDINGS } from "@/lib/recordings";
import { bringBackMessage, knockOutMessage } from "@/lib/switches";
import { useRecorder } from "@/lib/use-recorder";
import { courseOf, viewOf } from "@/lib/view";
import { Composer } from "./composer";
import { Desk } from "./desk";
import { Recordings } from "./recordings";
import { Replay } from "./replay";

export function Checker() {
  const pass = useRef("");
  const [opening, setOpening] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [replaying, setReplaying] = useState<Recording | null>(null);
  const agent = useEveAgent({
    headers: () => ({ authorization: `Bearer ${pass.current}` }),
    onError: () => setNotice("The agent lost its connection. Start the check again."),
  });
  const working = opening || agent.status !== "idle";
  const course = useMemo(() => courseOf(agent.messages), [agent.messages]);
  const view = useMemo(() => viewOf(course, working), [course, working]);
  const kept = useRecorder(course);

  async function check(claim: string) {
    setNotice(null);
    setOpening(true);
    try {
      const response = await fetch("/api/pass", { method: "POST" });
      const body = (await response.json()) as { pass?: string; message?: string };
      if (!response.ok || !body.pass) {
        setNotice(body.message ?? "The check couldn't start. Try again.");
        return;
      }
      pass.current = body.pass;
      agent.newSession();
      await agent.send(claim);
    } catch {
      setNotice("The check couldn't start. Try again.");
    } finally {
      setOpening(false);
    }
  }

  function move(service: string, on: boolean) {
    const name = serviceName(service);
    agent.send(on ? bringBackMessage(service, name) : knockOutMessage(service, name)).catch(() => {
      setNotice(`${name} couldn't be switched. Try again.`);
    });
  }

  if (replaying) return <Replay key={replaying.at} recording={replaying} onNew={() => setReplaying(null)} />;

  const alert = notice && (
    <p role="alert" className="rounded-lg border bg-muted/40 px-4 py-3 text-sm">
      {notice}
      {!view.claim && RECORDINGS.length > 0 && " You can still watch a recorded run below."}
    </p>
  );

  if (!view.claim) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 pt-20 pb-24 sm:pt-28">
        <h1 className="font-pixel text-4xl leading-tight tracking-tight sm:text-5xl">Does it still stand?</h1>
        <p className="mt-4 max-w-xl text-lg leading-7 text-pretty text-muted-foreground">
          Paste a claim. An agent finds live services to check it, and needs two that agree. Then knock its sources out and see if it still stands.
        </p>
        <div className="mt-8 space-y-4">
          <Composer busy={working} onClaim={check} />
          {alert}
        </div>
        <Recordings recordings={RECORDINGS} onPlay={setReplaying} />
      </div>
    );
  }

  return (
    <>
      <Desk
        view={view}
        notice={alert}
        onSwitch={agent.session?.sessionId ? move : undefined}
        onNew={() => {
          setNotice(null);
          agent.newSession();
        }}
      />
      {kept && (
        <details className="mx-auto mb-10 w-full max-w-6xl px-4 text-sm">
          <summary>Recording</summary>
          <textarea readOnly aria-label="Recording" className="mt-2 h-40 w-full border p-3 font-mono text-xs" value={JSON.stringify(kept)} />
        </details>
      )}
    </>
  );
}

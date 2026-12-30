"use client";

import { Download } from "lucide-react";
import { useEveAgent } from "eve/react";
import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { serviceName } from "@/lib/catalogue";
import type { Recording } from "@/lib/recording";
import { RECORDINGS } from "@/lib/recordings";
import { bringBackManyMessage, bringBackMessage, knockOutManyMessage, knockOutMessage } from "@/lib/switches";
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

  function moveMany(services: readonly string[], on: boolean) {
    if (services.length === 0) return;
    if (services.length === 1 && services[0]) {
      move(services[0], on);
      return;
    }
    const entries = services.map((id) => ({ id, name: serviceName(id) }));
    agent.send(on ? bringBackManyMessage(entries) : knockOutManyMessage(entries)).catch(() => {
      setNotice("Those services couldn't be switched. Try again.");
    });
  }

  function downloadRecording(recording: Recording) {
    const blob = new Blob([JSON.stringify(recording, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `recording-${recording.at.slice(0, 19).replace(/[:T]/g, "-")}.json`;
    link.click();
    URL.revokeObjectURL(url);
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
        onSwitchMany={agent.session?.sessionId ? moveMany : undefined}
        onNew={() => {
          setNotice(null);
          agent.newSession();
        }}
      />
      {kept && (
        <div className="mx-auto mb-10 flex justify-center">
          <Button variant="outline" size="sm" onClick={() => downloadRecording(kept)}>
            <Download /> Download recording JSON
          </Button>
        </div>
      )}
    </>
  );
}

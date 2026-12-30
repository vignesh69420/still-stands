"use client";

import { useState } from "react";
import type { Recording } from "@/lib/recording";

/** Temporary: draws a recording as black and white blocks, so a screenshot can carry it off the page unchanged. */
export function RecordingPicture({ recording }: { recording: Recording }) {
  const [open, setOpen] = useState(false);
  const draw = async (canvas: HTMLCanvasElement | null) => {
    if (!canvas) return;
    const packed = new Response(new Blob([JSON.stringify(recording)]).stream().pipeThrough(new CompressionStream("gzip")));
    const body = new Uint8Array(await packed.arrayBuffer());
    const bytes = new Uint8Array(4 + body.length);
    new DataView(bytes.buffer).setUint32(0, body.length);
    bytes.set(body, 4);
    const block = 4;
    const across = Math.floor(document.documentElement.clientWidth / block);
    canvas.width = document.documentElement.clientWidth;
    canvas.height = window.innerHeight;
    const pen = canvas.getContext("2d");
    if (!pen) return;
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.fillStyle = "#000";
    for (let bit = 0; bit < bytes.length * 8; bit += 1) {
      if (((bytes[bit >> 3] ?? 0) >> (7 - (bit & 7))) & 1) pen.fillRect((bit % across) * block, Math.floor(bit / across) * block, block, block);
    }
    document.title = `${bytes.length} bytes, ${across} across, room for ${Math.floor((across * Math.floor(canvas.height / block)) / 8)}`;
  };
  if (!open) {
    return (
      <button type="button" className="mx-auto mb-10 block text-sm underline" onClick={() => setOpen(true)}>
        Recording picture
      </button>
    );
  }
  return <canvas ref={(canvas) => void draw(canvas)} className="fixed inset-0 z-50" />;
}

import { createHash, randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { checksPerDay, checksPerVisitor, PASS_MINUTES } from "@/lib/limits";
import { writePass } from "@/lib/pass";
import { addOne, countOf, today } from "@/lib/tally";

const COOKIE = "visitor";

/** Hands out a pass for one check, while there are checks left today. */
export async function POST(): Promise<Response> {
  const [jar, head] = await Promise.all([cookies(), headers()]);
  const known = jar.get(COOKIE)?.value;
  const visitor = known && /^[0-9a-f-]{36}$/.test(known) ? known : randomUUID();
  const address = head.get("x-real-ip") ?? head.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const place = createHash("sha256").update(`${today()}:${address}`).digest("base64url").slice(0, 22);

  const all = `day:${today()}`;
  const mine = `visitor:${today()}:${visitor}`;
  const here = `place:${today()}:${place}`;
  const [allUsed, mineUsed, hereUsed] = await Promise.all([countOf(all), countOf(mine), countOf(here)]);
  const dayLimit = checksPerDay();
  const visitorLimit = checksPerVisitor();
  if (allUsed >= dayLimit) return refuse("day", "Today's live checks are used up. They start again at 5:30 AM IST.");
  if (mineUsed >= visitorLimit || hereUsed >= visitorLimit * 2) {
    return refuse("visitor", `That's your ${visitorLimit} live checks for today.`);
  }
  await Promise.all([addOne(all), addOne(mine), addOne(here)]);

  jar.set(COOKIE, visitor, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 7 });
  const pass = writePass({ id: randomUUID(), visitor, until: Date.now() + PASS_MINUTES * 60_000 });
  return Response.json({ pass, left: Math.min(dayLimit - allUsed, visitorLimit - mineUsed) - 1 });
}

const refuse = (limit: "day" | "visitor", message: string): Response => Response.json({ limit, message }, { status: 429 });

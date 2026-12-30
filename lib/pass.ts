import { createHmac, timingSafeEqual } from "node:crypto";

/** A signed slip that lets one visitor open one conversation. The site hands them out, the agent checks them. */
export interface Pass {
  readonly id: string;
  readonly visitor: string;
  readonly until: number;
}

function secret(): string {
  const value = process.env.SITE_SECRET;
  if (value) return value;
  if (process.env.VERCEL) throw new Error("SITE_SECRET is not set.");
  return "local-only";
}

const seal = (body: string): string => createHmac("sha256", secret()).update(body).digest("base64url");

export function writePass(pass: Pass): string {
  const body = Buffer.from(JSON.stringify(pass)).toString("base64url");
  return `${body}.${seal(body)}`;
}

export function readPass(slip: string | null | undefined, now = Date.now()): Pass | null {
  const [body, mark, extra] = (slip ?? "").split(".");
  if (!body || !mark || extra !== undefined) return null;
  const expected = Buffer.from(seal(body));
  const given = Buffer.from(mark);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const pass = JSON.parse(Buffer.from(body, "base64url").toString()) as Partial<Pass>;
    if (typeof pass.id !== "string" || typeof pass.visitor !== "string" || typeof pass.until !== "number") return null;
    return pass.until > now ? { id: pass.id, visitor: pass.visitor, until: pass.until } : null;
  } catch {
    return null;
  }
}

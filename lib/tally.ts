import { getCache } from "@vercel/functions";

/**
 * Counts checks in Vercel's Runtime Cache, which needs no database. A count can be lost when the
 * cache drops it, so this is the first of three stops: the AI credit doesn't refill by itself,
 * and each conversation has its own limits.
 */
interface Store {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown, options: { ttl: number }): Promise<void>;
}

const DAY = 60 * 60 * 24;
const local = new Map<string, unknown>();
const store = (): Store =>
  process.env.VERCEL
    ? getCache({ namespace: "still-stands" })
    : {
        get: async (key) => local.get(key),
        set: async (key, value) => void local.set(key, value),
      };

export const recall = (key: string): Promise<unknown> => store().get(key);
export const remember = (key: string, value: unknown): Promise<void> => store().set(key, value, { ttl: DAY });

export async function countOf(key: string): Promise<number> {
  const value = await store().get(key);
  return typeof value === "number" ? value : 0;
}

export async function addOne(key: string): Promise<number> {
  const next = (await countOf(key)) + 1;
  await store().set(key, next, { ttl: DAY });
  return next;
}

export const today = (now = new Date()): string => now.toISOString().slice(0, 10);

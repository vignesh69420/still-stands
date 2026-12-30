import type { Recording } from "../recording";
import greatWall from "./great-wall.json";
import usdInr from "./usd-inr.json";

/** Real checks, recorded on the live site on 30 December 2026. */
export const RECORDINGS: readonly Recording[] = [usdInr as Recording, greatWall as Recording];

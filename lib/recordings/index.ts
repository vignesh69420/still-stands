import type { Recording } from "../recording";
import appleShare from "./apple-share.json";
import greatWall from "./great-wall.json";

/** Real checks from the live site, step by step as they happened. Only long replies were shortened, around the quote. */
export const RECORDINGS = [appleShare, greatWall] as unknown as readonly Recording[];

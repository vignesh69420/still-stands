/** What a public page may cost its owner. The two daily numbers can be raised in the project's settings. */
const setting = (name: string, fallback: number): number => {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value >= 0 && process.env[name]?.trim() ? value : fallback;
};

export const MODEL = "deepseek/deepseek-v4.1-flash-1214";
/** Live checks a day, shared by every visitor. */
export const checksPerDay = (): number => setting("CHECKS_PER_DAY", 20);
export const checksPerVisitor = (): number => setting("CHECKS_PER_VISITOR", 5);
export const MAX_CLAIM = 240;
/** Presses of a switch in one check. Each one sets the agent to work again. */
export const MAX_MOVES = 30;
/** Long enough for a check and an hour of knocking its sources out. */
export const PASS_MINUTES = 60;

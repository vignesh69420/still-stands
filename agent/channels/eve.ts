import { type AuthFn, extractBearerToken, ForbiddenError, localDev, TooManyRequestsError, vercelOidc } from "eve/channels/auth";
import { defaultEveAuth, eveChannel } from "eve/channels/eve";
import { MAX_CLAIM, MAX_MOVES } from "../../lib/limits";
import { readPass } from "../../lib/pass";
import { isSwitchMessage, movesIn } from "../../lib/switches";
import { addOne } from "../../lib/tally";

const withPass: AuthFn<Request> = (request) => {
  const pass = readPass(extractBearerToken(request.headers.get("authorization")));
  if (!pass) return null;
  return { authenticator: "pass", principalId: pass.id, principalType: "user", attributes: {} };
};

/** One pass opens one conversation, which holds one claim. After that, only the switches can speak. */
export default eveChannel({
  auth: [withPass, vercelOidc(), localDev()],
  uploadPolicy: "disabled",
  async onMessage(ctx, message) {
    const auth = defaultEveAuth(ctx);
    if (auth?.authenticator !== "pass") return { auth };
    const text = typeof message === "string" ? message : message.map((part) => (part.type === "text" ? part.text : "")).join("");
    if (ctx.eve.sessionId) {
      if (!isSwitchMessage(text)) throw new ForbiddenError({ message: "Start a new check for another claim." });
      if ((await addOne(`moves:${auth.principalId}`)) > MAX_MOVES) throw new TooManyRequestsError({ retryAfter: 60 });
    } else {
      if (movesIn(text).length > 0 || text.trim().length < 4 || text.length > MAX_CLAIM) {
        throw new ForbiddenError({ message: `A claim is 4 to ${MAX_CLAIM} characters.` });
      }
      if ((await addOne(`pass:${auth.principalId}`)) > 1) throw new TooManyRequestsError({ retryAfter: 60 });
    }
    return { auth };
  },
});

import { describe, expect, it } from "vitest";
import { readPass, writePass } from "../lib/pass";
import { bringBackMessage, isSwitchMessage, knockOutMessage, switchedOff } from "../lib/switches";

describe("a pass", () => {
  const pass = { id: "a", visitor: "b", until: Date.now() + 1_000 };
  it("opens the door it was written for", () => expect(readPass(writePass(pass))).toEqual(pass));
  it("is refused once changed, expired or made up", () => {
    const [body, mark] = writePass(pass).split(".");
    const other = Buffer.from(JSON.stringify({ ...pass, id: "z" })).toString("base64url");
    expect(readPass(`${other}.${mark}`)).toBeNull();
    expect(readPass(`${body}.${mark}x`)).toBeNull();
    expect(readPass(writePass({ ...pass, until: Date.now() - 1 }))).toBeNull();
    expect(readPass("")).toBeNull();
  });
});

describe("the switches", () => {
  it("remember the last move for each service", () => {
    const said = ["Bitcoin is up", knockOutMessage("osv", "OSV"), knockOutMessage("nws", "US Weather Service"), bringBackMessage("osv", "OSV")];
    expect([...switchedOff(said)]).toEqual(["nws"]);
  });
  it("can tell a switch from a claim", () => {
    expect(isSwitchMessage(knockOutMessage("open-meteo", "Open-Meteo"))).toBe(true);
    expect(isSwitchMessage("The [out:osv] tag is in the middle")).toBe(false);
  });
});

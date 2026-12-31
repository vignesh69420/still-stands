import { describe, expect, it } from "vitest";
import { searchesLeft } from "../agent/lib/effort";

const found = ["finnhub", "tavily", "exa", "firecrawl", "parallel", "twelve-data", "exa"];

describe("giving up", () => {
  it("waits for a web search that was found, is on and wasn't called", () => {
    const off = new Set(["finnhub", "twelve-data", "tavily"]);
    expect(searchesLeft(found, ["finnhub", "tavily", "twelve-data", "exa"], off)).toEqual(["firecrawl"]);
  });
  it("asks for two when none that is on was tried", () => expect(searchesLeft(found, ["tavily"], new Set(["tavily"]))).toEqual(["exa", "firecrawl"]));
  it("is allowed after two real tries, whatever they answered", () => expect(searchesLeft(found, ["exa", "parallel"], new Set())).toEqual([]));
  it("is allowed when every web search is off, or none was found", () => {
    expect(searchesLeft(found, [], new Set(["tavily", "exa", "firecrawl", "parallel"]))).toEqual([]);
    expect(searchesLeft(["finnhub", "wikipedia"], [], new Set())).toEqual([]);
  });
});

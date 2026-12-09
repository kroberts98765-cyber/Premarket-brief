import { describe, expect, it } from "vitest";
import { cleanList } from "@/lib/lists";

describe("Saved lists", () => {
  it("cleans a list before saving: upper case, tickers only, no repeats, capped", () => {
    expect(cleanList(["aapl", " msft ", "AAPL", "brk.b", "not a ticker", 42, "$TSLA"], 15)).toEqual(["AAPL", "MSFT", "BRK.B"]);
    expect(cleanList(["A", "B", "C"], 2)).toEqual(["A", "B"]);
    expect(cleanList("AAPL", 15)).toEqual([]);
    expect(cleanList(null, 15)).toEqual([]);
  });
});

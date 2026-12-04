import { describe, expect, it } from "vitest";

import { changeSentence, describeChange } from "./change";

describe("describeChange", () => {
  it.each([
    [112, 100, "up", "12%"],
    [88, 100, "down", "12%"],
    [100, 100, "flat", ""],
    [0, 0, "flat", ""],
    [5, 0, "up", "from 0"],
    [1004, 1000, "up", "<1%"],
    [-50, -100, "up", "50%"],
    [25_000, 100, "up", "24,900%"],
  ] as const)("%d against %d is %s %s", (current, previous, direction, amount) => {
    expect(describeChange(current, previous)).toEqual({ direction, amount });
  });

  it("accepts bigint money", () => {
    expect(describeChange(1_500_000n, 1_000_000n)).toEqual({ direction: "up", amount: "50%" });
  });

  it("refuses values that aren't numbers", () => {
    expect(() => describeChange(Number.NaN, 1)).toThrow(RangeError);
  });
});

describe("changeSentence", () => {
  it("reads naturally", () => {
    expect(changeSentence(describeChange(112, 100), "vs previous 30 days")).toBe(
      "Up 12% vs previous 30 days",
    );
    expect(changeSentence(describeChange(3, 0), "vs yesterday")).toBe("Up from 0 vs yesterday");
    expect(changeSentence(describeChange(7, 7), "vs yesterday")).toBe("No change vs yesterday");
  });
});

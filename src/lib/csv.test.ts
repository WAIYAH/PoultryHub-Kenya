import { describe, expect, it } from "vitest";

import { csvFileName, toCsv } from "./csv";

const BOM = "\uFEFF";

describe("toCsv", () => {
  it("starts with a BOM and ends every row with CRLF", () => {
    expect(toCsv(["Order", "Total"], [["PH010001", 2450]])).toBe(
      `${BOM}Order,Total\r\nPH010001,2450\r\n`,
    );
  });

  it("keeps numbers, bigints and booleans as plain values", () => {
    expect(toCsv(["a", "b", "c", "d"], [[-120, 3_500_000n, true, 0.5]])).toBe(
      `${BOM}a,b,c,d\r\n-120,3500000,true,0.5\r\n`,
    );
  });

  it("leaves empty cells for null and undefined", () => {
    expect(toCsv(["a", "b", "c"], [[null, undefined, ""]])).toBe(`${BOM}a,b,c\r\n,,\r\n`);
  });

  it("quotes commas, quotes and line breaks", () => {
    expect(toCsv(["note"], [['Gate "B", near\nthe shop']])).toBe(
      `${BOM}note\r\n"Gate ""B"", near\nthe shop"\r\n`,
    );
  });

  it.each(['=HYPERLINK("http://x")', "+254712345678", "-2+3", "@SUM(A1)", "\tcmd", "\rcmd"])(
    "neutralises the formula-like text %j",
    (text) => {
      const line = toCsv(["x"], [[text]]).split("\r\n")[1] ?? "";
      expect(line.replace(/^"/, "").startsWith("'")).toBe(true);
    },
  );

  it("doesn't prefix text that only contains formula characters later on", () => {
    expect(toCsv(["x"], [["Kienyeji + layers"]])).toBe(`${BOM}x\r\nKienyeji + layers\r\n`);
  });

  it("neutralises formula-like headers too", () => {
    expect(toCsv(["=cmd"], [])).toBe(`${BOM}'=cmd\r\n`);
  });

  it("refuses numbers a spreadsheet can't read", () => {
    expect(() => toCsv(["x"], [[Number.NaN]])).toThrow(RangeError);
  });
});

describe("csvFileName", () => {
  it("builds a safe, dated file name", () => {
    expect(csvFileName("Today's deliveries", "2026-12-04")).toBe(
      "today-s-deliveries-2026-12-04.csv",
    );
    expect(csvFileName("***", "2026-12-04")).toBe("export-2026-12-04.csv");
  });
});

import { describe, expect, it } from "vitest";

import {
  addDays,
  comparisonLabel,
  comparisonRange,
  eatDayKey,
  formatDate,
  formatDateTime,
  formatDayRange,
  formatShortDate,
  formatTime,
  isDayKey,
  presetRange,
  rangeBounds,
  rangeDays,
  type DateRangePreset,
} from "./dates";

// 2026-10-13 11:30 UTC = 14:30 EAT (UTC+3)
const instant = "2026-10-13T11:30:00Z";

describe("EAT date formatting (KM-12)", () => {
  it("formats dates as 13 Oct 2026", () => {
    expect(formatDate(instant)).toBe("13 Oct 2026");
  });

  it("formats short dates with the weekday", () => {
    expect(formatShortDate(instant)).toBe("Tue, 13 Oct");
  });

  it("formats times in EAT with lowercase am/pm", () => {
    expect(formatTime(instant)).toBe("2:30 pm");
    expect(formatTime("2026-10-13T06:05:00Z")).toBe("9:05 am");
  });

  it("combines date and time", () => {
    expect(formatDateTime(instant)).toBe("13 Oct 2026, 2:30 pm");
  });

  it("rejects invalid dates", () => {
    expect(() => formatDate("not a date")).toThrow(RangeError);
  });
});

describe("eatDayKey", () => {
  it("rolls over to the next day at 21:00 UTC (midnight EAT)", () => {
    expect(eatDayKey("2026-10-13T20:59:59Z")).toBe("2026-10-13");
    expect(eatDayKey("2026-10-13T21:00:00Z")).toBe("2026-10-14");
  });
});

describe("day keys", () => {
  it("accepts only real calendar days", () => {
    expect(isDayKey("2028-02-29")).toBe(true);
    expect(isDayKey("2026-02-29")).toBe(false);
    expect(isDayKey("2026-13-01")).toBe(false);
    expect(isDayKey("2026-1-01")).toBe(false);
    expect(isDayKey("")).toBe(false);
  });

  it("adds days across months and years", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("counts both ends of a range", () => {
    expect(rangeDays({ from: "2026-12-04", to: "2026-12-04" })).toBe(1);
    expect(rangeDays({ from: "2026-11-05", to: "2026-12-04" })).toBe(30);
  });
});

describe("presetRange", () => {
  // 4 Dec 2026, 22:30 EAT: still the 4th in Nairobi, already late in the day.
  const now = new Date("2026-12-04T19:30:00Z");

  it.each<[DateRangePreset, string, string]>([
    ["today", "2026-12-04", "2026-12-04"],
    ["7d", "2026-11-28", "2026-12-04"],
    ["30d", "2026-11-05", "2026-12-04"],
    ["this_month", "2026-12-01", "2026-12-04"],
    ["last_month", "2026-11-01", "2026-11-30"],
    ["this_quarter", "2026-10-01", "2026-12-04"],
    ["ytd", "2026-01-01", "2026-12-04"],
  ])("%s covers %s to %s", (preset, from, to) => {
    expect(presetRange(preset, now)).toEqual({ from, to });
  });

  it("uses the EAT date, not the UTC one", () => {
    // 31 Dec 2026 22:00 UTC is already 1 Jan 2027 in Nairobi.
    const newYear = new Date("2026-12-31T22:00:00Z");
    expect(presetRange("today", newYear)).toEqual({ from: "2027-01-01", to: "2027-01-01" });
    expect(presetRange("last_month", newYear)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(presetRange("this_quarter", newYear).from).toBe("2027-01-01");
  });
});

describe("comparisonRange", () => {
  it("compares rolling and custom ranges with the same number of days before", () => {
    expect(comparisonRange({ from: "2026-11-05", to: "2026-12-04" }, "30d")).toEqual({
      from: "2026-10-06",
      to: "2026-11-04",
    });
    expect(comparisonRange({ from: "2026-12-04", to: "2026-12-04" }, "today")).toEqual({
      from: "2026-12-03",
      to: "2026-12-03",
    });
    expect(comparisonRange({ from: "2026-12-01", to: "2026-12-10" }, "custom")).toEqual({
      from: "2026-11-21",
      to: "2026-11-30",
    });
  });

  it("compares calendar presets with the same days one month, quarter or year back", () => {
    expect(comparisonRange({ from: "2026-12-01", to: "2026-12-04" }, "this_month")).toEqual({
      from: "2026-11-01",
      to: "2026-11-04",
    });
    expect(comparisonRange({ from: "2026-11-01", to: "2026-11-30" }, "last_month")).toEqual({
      from: "2026-10-01",
      to: "2026-10-31",
    });
    expect(comparisonRange({ from: "2026-10-01", to: "2026-12-04" }, "this_quarter")).toEqual({
      from: "2026-07-01",
      to: "2026-09-04",
    });
    expect(comparisonRange({ from: "2028-01-01", to: "2028-02-29" }, "ytd")).toEqual({
      from: "2027-01-01",
      to: "2027-02-28",
    });
  });

  it("clamps to shorter months", () => {
    expect(comparisonRange({ from: "2026-03-01", to: "2026-03-30" }, "this_month")).toEqual({
      from: "2026-02-01",
      to: "2026-02-28",
    });
  });

  it("labels the comparison", () => {
    const month = { from: "2026-11-05", to: "2026-12-04" };
    expect(comparisonLabel(month, "30d")).toBe("vs previous 30 days");
    expect(comparisonLabel(month, "custom")).toBe("vs previous 30 days");
    expect(comparisonLabel({ from: "2026-12-04", to: "2026-12-04" }, "custom")).toBe(
      "vs the day before",
    );
    expect(comparisonLabel(month, "ytd")).toBe("vs same period last year");
  });
});

describe("rangeBounds", () => {
  it("starts and ends at midnight EAT (21:00 UTC the day before)", () => {
    expect(rangeBounds({ from: "2026-12-01", to: "2026-12-04" })).toEqual({
      start: "2026-11-30T21:00:00.000Z",
      end: "2026-12-04T21:00:00.000Z",
    });
  });

  it("agrees with eatDayKey at both edges", () => {
    const { start, end } = rangeBounds({ from: "2026-12-01", to: "2026-12-04" });
    expect(eatDayKey(start)).toBe("2026-12-01");
    expect(eatDayKey(new Date(Date.parse(end) - 1))).toBe("2026-12-04");
    expect(eatDayKey(end)).toBe("2026-12-05");
  });
});

describe("formatDayRange", () => {
  it.each([
    ["2026-12-04", "2026-12-04", "4 Dec 2026"],
    ["2026-12-01", "2026-12-04", "1–4 Dec 2026"],
    ["2026-11-28", "2026-12-04", "28 Nov – 4 Dec 2026"],
    ["2025-12-28", "2026-01-04", "28 Dec 2025 – 4 Jan 2026"],
  ])("%s to %s reads %s", (from, to, text) => {
    expect(formatDayRange({ from, to })).toBe(text);
  });
});

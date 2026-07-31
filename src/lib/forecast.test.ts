import { describe, expect, it } from "vitest";
import { findWindows, isSuitable, type HourPoint, type Thresholds } from "./forecast";

const thresholds: Thresholds = { wind: 20, gust: 30, precipitation: 30, minTemp: 0 };
const point = (hour: number, overrides: Partial<HourPoint> = {}): HourPoint => ({ time: `2026-08-01T${String(hour).padStart(2, "0")}:00`, temperature: 15, wind: 10, gust: 18, precipitation: 10, weatherCode: 1, daylight: true, ...overrides });

describe("Shoremetric window analysis", () => {
  it("checks every operational threshold", () => {
    expect(isSuitable(point(9), thresholds)).toBe(true);
    expect(isSuitable(point(10, { gust: 31 }), thresholds)).toBe(false);
    expect(isSuitable(point(11, { daylight: false }), thresholds)).toBe(false);
  });
  it("groups only consecutive suitable hours", () => {
    const windows = findWindows([point(8), point(9), point(10, { wind: 24 }), point(11), point(12), point(13)], thresholds);
    expect(windows).toHaveLength(2);
    expect(windows[0].hours).toBe(3);
  });
});

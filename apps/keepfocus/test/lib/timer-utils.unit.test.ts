import { describe, it, expect } from "vitest";
import {
  formatTime,
  getTimerDurations,
  toLocalDate,
} from "../../lib/timer-utils";

describe("formatTime", () => {
  it("formats 0 seconds as 00:00", () => {
    expect(formatTime(0)).toBe("00:00");
  });

  it("formats 60 seconds as 01:00", () => {
    expect(formatTime(60)).toBe("01:00");
  });

  it("formats 1500 seconds (25 min) as 25:00", () => {
    expect(formatTime(1500)).toBe("25:00");
  });

  it("formats 90 seconds as 01:30", () => {
    expect(formatTime(90)).toBe("01:30");
  });

  it("formats 599 seconds as 09:59", () => {
    expect(formatTime(599)).toBe("09:59");
  });

  it("formats 3599 seconds as 59:59", () => {
    expect(formatTime(3599)).toBe("59:59");
  });

  it("pads single digit minutes and seconds", () => {
    expect(formatTime(5)).toBe("00:05");
    expect(formatTime(65)).toBe("01:05");
  });
});

describe("getTimerDurations", () => {
  it("converts default settings from minutes to seconds", () => {
    const result = getTimerDurations({
      workDuration: 25,
      shortBreakDuration: 5,
      longBreakDuration: 15,
    });
    expect(result).toEqual({
      work: 1500,
      shortBreak: 300,
      longBreak: 900,
    });
  });

  it("converts custom settings from minutes to seconds", () => {
    const result = getTimerDurations({
      workDuration: 50,
      shortBreakDuration: 10,
      longBreakDuration: 30,
    });
    expect(result).toEqual({
      work: 3000,
      shortBreak: 600,
      longBreak: 1800,
    });
  });

  it("handles 1-minute durations", () => {
    const result = getTimerDurations({
      workDuration: 1,
      shortBreakDuration: 1,
      longBreakDuration: 1,
    });
    expect(result).toEqual({
      work: 60,
      shortBreak: 60,
      longBreak: 60,
    });
  });
});

describe("toLocalDate", () => {
  it("uses the time zone of the visitor and not UTC", () => {
    const justBeforeMidnight = new Date(2026, 0, 5, 23, 59, 59).getTime();

    expect(toLocalDate(justBeforeMidnight)).toBe("2026-01-05");
    expect(toLocalDate(justBeforeMidnight + 1000)).toBe("2026-01-06");
  });
});

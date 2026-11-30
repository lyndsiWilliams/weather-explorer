import { describe, expect, it, vi } from "vitest";
import {
  formatCityClockTime,
  formatCityDateTime,
  formatObservationTimes,
} from "./observationTime";

function expectedTime(instant: string, timeZone: string): string {
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(instant));
}

function expectedClockTime(instant: string, timeZone: string): string {
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(instant));
}

function expectedCityDateTime(instant: string, timeZone: string) {
  const date = new Intl.DateTimeFormat(undefined, {
    timeZone,
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(instant));
  const monthDay = new Intl.DateTimeFormat(undefined, {
    timeZone,
    month: "short",
    day: "numeric",
  }).format(new Date(instant));
  const weekday = new Intl.DateTimeFormat(undefined, {
    timeZone,
    weekday: "short",
  }).format(new Date(instant));
  const time = expectedClockTime(instant, timeZone);
  return { date, monthDay, weekday, time };
}

describe("formatCityDateTime", () => {
  it("formats the city-local date, weekday, and DST-aware time", () => {
    // arrange
    const observations = [
      ["2024-11-03T01:00", -14400, "2024-11-03T05:00:00Z"],
      ["2024-11-03T01:00", -18000, "2024-11-03T06:00:00Z"],
    ] as const;
    //act
    const results = observations.map(([time, offset]) =>
      formatCityDateTime(time, offset, "America/New_York"),
    );
    //assert
    expect(results).toEqual(
      observations.map(([, , instant]) =>
        expectedCityDateTime(instant, "America/New_York"),
      ),
    );
  });
  it("returns null for invalid timestamps, offsets, or timezones", () => {
    //arrange
    const inputs = [
      ["invalid", 0, "UTC"],
      ["2024-07-12T05:30", NaN, "UTC"],
      ["2024-07-12T05:30", 0, ""],
      ["2024-07-12T05:30", 0, "invalid"],
    ] as const;
    //act
    const results = inputs.map(([time, offset, timezone]) =>
      formatCityDateTime(time, offset, timezone),
    );
    //assert
    expect(results).toEqual([null, null, null, null]);
  });
  it("does not hide unexpected formatting errors", () => {
    //arrange
    const format = vi
      .spyOn(Intl, "DateTimeFormat")
      .mockImplementation(function () {
        throw new Error("Unexpected formatting failure");
      });
    //act
    expect(() => formatCityDateTime("2024-07-12T05:30", 0, "UTC")).toThrow(
      "Unexpected formatting failure",
    );
    //assert
    expect(format).toHaveBeenCalledOnce();
    format.mockRestore();
  });
});

describe("formatCityClockTime", () => {
  it("formats city-local clock times with DST-aware timezone names", () => {
    //arrange
    const observations = [
      ["2024-07-12T05:30", "2024-07-12T09:30:00Z"],
      ["2024-12-12T05:30", "2024-12-12T09:30:00Z"],
    ] as const;
    //act
    const times = observations.map(([time]) =>
      formatCityClockTime(time, -14400, "America/New_York"),
    );
    //assert
    expect(times).toEqual(
      observations.map(([, instant]) =>
        expectedClockTime(instant, "America/New_York"),
      ),
    );
  });
  describe("error paths", () => {
    it("reports invalid timestamps, offsets, and timezones", () => {
      //arrange
      const inputs = [
        ["invalid", 0, "UTC"],
        ["2024-07-12T05:30", NaN, "UTC"],
        ["2024-07-12T05:30", 0, ""],
        ["2024-07-12T05:30", 0, "invalid"],
      ] as const;
      //act
      const results = inputs.map(([time, offset, timezone]) =>
        formatCityClockTime(time, offset, timezone),
      );
      //assert
      expect(results).toEqual([null, null, null, null]);
    });
    it("does not hide unexpected formatting errors", () => {
      //arrange
      const format = vi
        .spyOn(Intl, "DateTimeFormat")
        .mockImplementation(function () {
          throw new Error("Unexpected formatting failure");
        });
      //act
      expect(() => formatCityClockTime("2024-07-12T05:30", 0, "UTC")).toThrow(
        "Unexpected formatting failure",
      );
      //assert
      expect(format).toHaveBeenCalledOnce();
      format.mockRestore();
    });
  });
});

describe("formatObservationTimes", () => {
  it("shows one observation in the city and user's timezones", () => {
    //arrange
    const instant = "2024-07-12T12:00:00Z";
    //act
    const result = formatObservationTimes(
      "2024-07-12T08:00",
      -14400,
      "America/New_York",
      "Asia/Tokyo",
    );
    //assert
    expect(result).toEqual({
      cityTime: expectedTime(instant, "America/New_York"),
      userTime: expectedTime(instant, "Asia/Tokyo"),
    });
  });
  it("distinguishes the repeated hour when daylight saving time ends", () => {
    // arrange & act
    const first = formatObservationTimes(
      "2024-11-03T01:30",
      -14400,
      "America/New_York",
      "America/Los_Angeles",
    );
    const second = formatObservationTimes(
      "2024-11-03T01:30",
      -18000,
      "America/New_York",
      "America/Los_Angeles",
    );
    //assert
    expect(first?.userTime).toBe(
      expectedTime("2024-11-03T05:30:00Z", "America/Los_Angeles"),
    );
    expect(second?.userTime).toBe(
      expectedTime("2024-11-03T06:30:00Z", "America/Los_Angeles"),
    );
    expect(first?.cityTime).not.toBe(second?.cityTime);
  });
  describe("error paths", () => {
    it("reports invalid timestamps, offsets, and timezones", () => {
      //arrange
      const inputs = [
        ["invalid", 0, "UTC", "UTC"],
        ["2024-07-12T08:00", NaN, "UTC", "UTC"],
        ["2024-07-12T08:00", 0, "invalid", "UTC"],
        ["2024-07-12T08:00", 0, "", "UTC"],
        ["2024-07-12T08:00", 0, "UTC", ""],
      ] as const;
      //act
      const results = inputs.map(([time, offset, cityZone, userZone]) =>
        formatObservationTimes(time, offset, cityZone, userZone),
      );
      //assert
      expect(results).toEqual([null, null, null, null, null]);
    });
    it("does not hide unexpected formatting errors", () => {
      //arrange
      const format = vi
        .spyOn(Intl, "DateTimeFormat")
        .mockImplementation(function () {
          throw new Error("Unexpected formatting failure");
        });
      //act
      expect(() =>
        formatObservationTimes("2024-07-12T08:00", 0, "UTC", "UTC"),
      ).toThrow("Unexpected formatting failure");
      //assert
      expect(format).toHaveBeenCalledOnce();
      format.mockRestore();
    });
  });
});

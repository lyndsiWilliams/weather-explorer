import { describe, expect, it } from "vitest";
import {
  createSyntheticArchive,
  createSyntheticForecast,
} from "./syntheticWeather";

const metric = {
  latitude: 42.36,
  longitude: -71.06,
  units: { temperature: "celsius", windSpeed: "kmh", precipitation: "mm" },
} as const;
const imperial = {
  ...metric,
  units: { temperature: "fahrenheit", windSpeed: "mph", precipitation: "inch" },
} as const;

function numbers(values: (number | null)[]): number[] {
  return values.filter((value): value is number => value !== null);
}

function average(values: number[]): number {
  return values.reduce((total, value) => total + value, 0) / values.length;
}

describe("synthetic weather", () => {
  it("varies by season and hemisphere with irregular temperatures and precipitation", () => {
    // arrange
    const range = { startDate: "2024-01-01", endDate: "2024-12-31" };

    // act
    const north = createSyntheticArchive({ ...metric, ...range });
    const south = createSyntheticArchive({
      ...metric,
      latitude: -42.36,
      ...range,
    });
    const highs = numbers(north.daily.temperature_2m_max);
    const southernHighs = numbers(south.daily.temperature_2m_max);
    const precipitation = numbers(north.daily.precipitation_sum);
    const wetDays = precipitation.filter((amount) => amount > 0);

    // assert
    expect(average(highs.slice(182, 213))).toBeGreaterThan(
      average(highs.slice(0, 31)) + 10,
    );
    expect(average(southernHighs.slice(0, 31))).toBeGreaterThan(
      average(southernHighs.slice(182, 213)) + 10,
    );
    expect(new Set(highs).size).toBeGreaterThan(100);
    expect(Math.max(...highs)).toBeLessThan(50);
    expect(
      Math.min(...numbers(north.daily.temperature_2m_min)),
    ).toBeGreaterThan(-50);
    expect(wetDays.length).toBeGreaterThan(50);
    expect(wetDays.length).toBeLessThan(220);
    expect(new Set(wetDays).size).toBeGreaterThan(20);
    expect(Math.max(...wetDays)).toBeLessThan(20);
  });

  it("is deterministic across overlapping ranges and independent of units", () => {
    // arrange
    const range = { startDate: "2024-03-01", endDate: "2024-03-31" };

    // act
    const whole = createSyntheticArchive({ ...metric, ...range });
    const subset = createSyntheticArchive({
      ...metric,
      startDate: "2024-03-10",
      endDate: "2024-03-15",
    });
    const converted = createSyntheticArchive({ ...imperial, ...range });

    // assert
    expect(subset.daily.time).toEqual(whole.daily.time.slice(9, 15));
    expect(subset.daily.temperature_2m_max).toEqual(
      whole.daily.temperature_2m_max.slice(9, 15),
    );
    expect(subset.daily.precipitation_sum).toEqual(
      whole.daily.precipitation_sum.slice(9, 15),
    );
    whole.daily.temperature_2m_max.forEach((value, index) => {
      expect(converted.daily.temperature_2m_max[index]).toBeCloseTo(
        value! * 1.8 + 32,
        0,
      );
      expect(converted.daily.precipitation_sum[index]).toBeCloseTo(
        whole.daily.precipitation_sum[index]! / 25.4,
        2,
      );
    });
  });

  it("keeps daily, hourly, current and archive demo values consistent", () => {
    // arrange
    const now = new Date("2024-01-03T15:30:00Z");

    // act
    const forecast = createSyntheticForecast(metric, now);
    const otherUnits = createSyntheticForecast(imperial, now);
    const archive = createSyntheticArchive({
      ...metric,
      startDate: "2024-01-03",
      endDate: "2024-01-03",
    });
    const currentHour = forecast.hourly.time.indexOf("2024-01-03T15:00");
    const midnight = forecast.hourly.time.indexOf("2024-01-03T00:00");
    const dailyIndex = forecast.daily.time.indexOf("2024-01-03");
    const hourTemperatures = numbers(
      forecast.hourly.temperature_2m.slice(midnight, midnight + 24),
    );
    const hourPrecipitation = numbers(
      forecast.hourly.precipitation.slice(midnight, midnight + 24),
    );
    const hourProbabilities = numbers(
      forecast.hourly.precipitation_probability.slice(midnight, midnight + 24),
    );

    // assert
    expect(forecast.current.temperature_2m).toBe(
      forecast.hourly.temperature_2m[currentHour],
    );
    expect(forecast.current.weather_code).toBe(
      forecast.hourly.weather_code[currentHour],
    );
    expect(forecast.current.precipitation).toBe(
      forecast.hourly.precipitation[currentHour],
    );
    expect(forecast.current.wind_speed_10m).toBe(
      forecast.hourly.wind_speed_10m[currentHour],
    );
    expect(forecast.current.relative_humidity_2m).toBe(
      forecast.hourly.relative_humidity_2m[currentHour],
    );
    expect(forecast.daily.temperature_2m_max[dailyIndex]).toBe(
      Math.max(...hourTemperatures),
    );
    expect(forecast.daily.temperature_2m_min[dailyIndex]).toBe(
      Math.min(...hourTemperatures),
    );
    expect(forecast.daily.precipitation_sum[dailyIndex]).toBeCloseTo(
      hourPrecipitation.reduce((a, b) => a + b, 0),
      2,
    );
    expect(forecast.daily.precipitation_probability_max[dailyIndex]).toBe(
      Math.max(...hourProbabilities),
    );
    expect(forecast.daily.temperature_2m_max[dailyIndex]).toBe(
      archive.daily.temperature_2m_max[0],
    );
    expect(forecast.daily.precipitation_sum[dailyIndex]).toBe(
      archive.daily.precipitation_sum[0],
    );
    expect(otherUnits.current.temperature_2m).toBeCloseTo(
      forecast.current.temperature_2m! * 1.8 + 32,
      0,
    );
    expect(otherUnits.current.wind_speed_10m).toBeCloseTo(
      forecast.current.wind_speed_10m! / 1.609344,
      0,
    );
    expect(forecast.current.is_day).toBe(1);
    expect(
      createSyntheticForecast(metric, new Date("2024-01-03T04:30:00Z")).current
        .is_day,
    ).toBe(0);
    expect(new Set(forecast.hourly.weather_code).size).toBeGreaterThan(2);
    expect(forecast.hourly.precipitation.some((value) => value! > 0)).toBe(
      true,
    );
  });

  it("handles UTC sunrise and sunset crossing the date line", () => {
    // arrange
    const now = new Date("2024-06-01T22:00:00Z");

    // act
    const east = createSyntheticForecast({ ...metric, longitude: 179 }, now);
    const west = createSyntheticForecast({ ...metric, longitude: -179 }, now);

    // assert
    expect(east.current.is_day).toBe(1);
    expect(west.current.is_day).toBe(1);
    expect(east.daily.sunrise[30] < `${east.daily.time[30]}T00:00`).toBe(true);
    expect(west.daily.sunset[30] > `${west.daily.time[30]}T23:59`).toBe(true);
  });

  it("uses snow conditions for cold precipitation", () => {
    // arrange
    const coldLocation = { ...metric, latitude: 70 };

    // act
    const forecast = createSyntheticForecast(
      coldLocation,
      new Date("2024-01-03T12:00:00Z"),
    );

    // assert
    expect(forecast.daily.weather_code).toContain(71);
    expect(forecast.hourly.weather_code).toContain(71);
  });
});

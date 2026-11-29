import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { server } from "../test/server";
import { createArchiveLoader, createForecastLoader } from "./cachedWeather";
import {
  createSyntheticArchive,
  createSyntheticForecast,
} from "./syntheticWeather";
import { readWeatherCache, writeWeatherCache } from "./weatherCache";
import { isArchiveResponse, isForecastResponse } from "./weatherDataValidation";

const request = {
  latitude: 42.36,
  longitude: -71.06,
  units: { temperature: "celsius", windSpeed: "kmh", precipitation: "mm" },
} as const;
const archiveRequest = {
  ...request,
  startDate: "2024-01-01",
  endDate: "2024-01-03",
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("cached weather", () => {
  it("reuses a saved real archive across loaders and falls back to it after expiry", async () => {
    // arrange
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    const archive = createSyntheticArchive(archiveRequest);
    let calls = 0;
    server.use(
      http.get("https://archive-api.open-meteo.com/v1/archive", () => {
        calls += 1;
        return HttpResponse.json(archive);
      }),
    );

    // act
    const first = await createArchiveLoader(archiveRequest).load(
      new AbortController().signal,
    );
    const fresh = await createArchiveLoader(archiveRequest).load(
      new AbortController().signal,
    );
    clock.mockReturnValue(now + 25 * 60 * 60 * 1000);
    const stale = createArchiveLoader(archiveRequest).fallback();

    // assert
    expect(first.source).toBe("open-meteo");
    expect(fresh).toMatchObject({
      data: archive,
      source: "cache",
      savedAt: now,
    });
    expect(stale).toMatchObject({
      data: archive,
      source: "cache",
      savedAt: now,
    });
    expect(calls).toBe(1);
  });

  it("uses synthetic data only when no real cache exists, without storing it", async () => {
    // arrange
    const loader = createForecastLoader(request);
    server.use(
      http.get("https://api.open-meteo.com/v1/forecast", () =>
        HttpResponse.error(),
      ),
    );

    // act
    await expect(loader.load(new AbortController().signal)).rejects.toThrow();
    const fallback = loader.fallback();

    // assert
    expect(fallback.source).toBe("synthetic");
    expect(fallback.data.timezone).toBe("UTC");
    expect(localStorage.length).toBe(0);
  });

  it("keeps forecast cache separate by units and expires it after thirty minutes", async () => {
    // arrange
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    const forecast = createSyntheticForecast(
      request,
      new Date("2024-01-03T12:00:00Z"),
    );
    let calls = 0;
    server.use(
      http.get("https://api.open-meteo.com/v1/forecast", () => {
        calls += 1;
        return HttpResponse.json(forecast);
      }),
    );

    // act
    await createForecastLoader(request).load(new AbortController().signal);
    const cached = await createForecastLoader(request).load(
      new AbortController().signal,
    );
    const differentUnits = createForecastLoader({
      ...request,
      units: {
        temperature: "fahrenheit",
        windSpeed: "mph",
        precipitation: "inch",
      },
    }).fallback();
    clock.mockReturnValue(now + 31 * 60 * 1000);
    const updated = await createForecastLoader(request).load(
      new AbortController().signal,
    );

    // assert
    expect(cached.source).toBe("cache");
    expect(differentUnits.source).toBe("synthetic");
    expect(updated.source).toBe("open-meteo");
    expect(calls).toBe(2);
  });

  it("does not save a response after cancellation", async () => {
    // arrange
    const controller = new AbortController();
    const loader = createForecastLoader(request);
    server.use(
      http.get("https://api.open-meteo.com/v1/forecast", () => {
        controller.abort();
        return HttpResponse.json(createSyntheticForecast(request));
      }),
    );

    // act
    const result = loader.load(controller.signal);

    // assert
    await expect(result).rejects.toThrow();
    expect(localStorage.length).toBe(0);
  });

  it("does not persist malformed real responses", async () => {
    // arrange
    vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(
      http.get("https://api.open-meteo.com/v1/forecast", () =>
        HttpResponse.json({
          ...createSyntheticForecast(request),
          utc_offset_seconds: null,
        }),
      ),
    );

    // act
    const result = await createForecastLoader(request).load(
      new AbortController().signal,
    );

    // assert
    expect(result.warning).toContain("could not be saved");
    expect(localStorage.length).toBe(0);
  });
});

describe("weather storage", () => {
  it("limits the number of saved responses", () => {
    // arrange
    const value = createSyntheticArchive(archiveRequest);

    // act
    for (let index = 0; index < 11; index += 1) {
      writeWeatherCache(String(index), value);
    }

    // assert
    expect(localStorage.length).toBe(10);
    expect(readWeatherCache("0", isArchiveResponse).entry).toBeNull();
    expect(readWeatherCache("10", isArchiveResponse).entry?.data).toEqual(
      value,
    );
  });

  it("reports corrupted cache data and storage failures", () => {
    // arrange
    vi.spyOn(console, "error").mockImplementation(() => {});
    localStorage.setItem("weather-explorer-cache-v1:invalid", "{");
    localStorage.setItem(
      "weather-explorer-cache-v1:wrong-shape",
      JSON.stringify({ savedAt: Date.now(), data: {} }),
    );

    // act
    const corrupted = readWeatherCache("invalid", isArchiveResponse);
    const invalid = readWeatherCache("wrong-shape", isForecastResponse);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Storage full", "QuotaExceededError");
    });
    const writeWarning = writeWeatherCache("new", {});

    // assert
    expect(corrupted.warning).toBeTruthy();
    expect(invalid.warning).toBeTruthy();
    expect(writeWarning).toBeTruthy();
    expect(console.error).toHaveBeenCalledTimes(3);
  });
});

describe("synthetic weather", () => {
  it("covers the requested range and converts values for imperial units", () => {
    // arrange
    const imperial = {
      ...archiveRequest,
      units: {
        temperature: "fahrenheit",
        windSpeed: "mph",
        precipitation: "inch",
      },
    } as const;

    // act
    const metric = createSyntheticArchive(archiveRequest);
    const converted = createSyntheticArchive(imperial);
    const otherCity = createSyntheticArchive({
      ...archiveRequest,
      latitude: -30,
    });
    const forecast = createSyntheticForecast(
      imperial,
      new Date("2024-01-03T12:00:00Z"),
    );

    // assert
    expect(metric.daily.time).toEqual([
      "2024-01-01",
      "2024-01-02",
      "2024-01-03",
    ]);
    expect(converted.daily.temperature_2m_max[0]).toBeCloseTo(
      metric.daily.temperature_2m_max[0]! * 1.8 + 32,
      0,
    );
    expect(otherCity.daily.temperature_2m_max).not.toEqual(
      metric.daily.temperature_2m_max,
    );
    expect(forecast.current.wind_speed_10m).toBeGreaterThan(0);
    expect(isForecastResponse(forecast)).toBe(true);
    expect(isArchiveResponse(converted)).toBe(true);
  });
});

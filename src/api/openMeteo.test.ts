import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import {
  fetchArchive,
  fetchForecast,
  OpenMeteoApiError,
  searchCities,
} from "./openMeteo";
import type { ArchiveRequest, ForecastRequest, WeatherUnits } from "./types";
import { server } from "../test/server";

const units: WeatherUnits = {
  temperature: "fahrenheit",
  windSpeed: "mph",
  precipitation: "inch",
};

const signal = new AbortController().signal;

describe("searchCities", () => {
  it("requests eight English-language matches and accepts an empty result", async () => {
    //arrange
    let requestUrl: URL | undefined;
    server.use(
      http.get(
        "https://geocoding-api.open-meteo.com/v1/search",
        ({ request }) => {
          requestUrl = new URL(request.url);

          return HttpResponse.json({});
        },
      ),
    );

    //act
    const result = await searchCities("Springfield", signal);
    //assert
    expect(result).toEqual({});
    expect(requestUrl?.searchParams.get("name")).toBe("Springfield");
    expect(requestUrl?.searchParams.get("count")).toBe("8");
    expect(requestUrl?.searchParams.get("language")).toBe("en");
  });
});

describe("fetchForecast", () => {
  it("requests the configured current, hourly, daily, and unit values", async () => {
    //arrange
    let requestUrl: URL | undefined;
    const request: ForecastRequest = {
      latitude: 42.36,
      longitude: -71.06,
      units,
    };

    server.use(
      http.get("https://api.open-meteo.com/v1/forecast", ({ request }) => {
        requestUrl = new URL(request.url);

        return HttpResponse.json({
          timezone: "America/New_York",
          utc_offset_seconds: -14400,
          current: {},
          hourly: {},
          daily: {},
        });
      }),
    );

    //act
    const result = await fetchForecast(request, signal);

    //assert
    expect(result.timezone).toBe("America/New_York");
    expect(result.utc_offset_seconds).toBe(-14400);
    expect(requestUrl?.searchParams.get("latitude")).toBe("42.36");
    expect(requestUrl?.searchParams.get("longitude")).toBe("-71.06");
    expect(requestUrl?.searchParams.get("current")).toBe(
      "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,is_day",
    );
    expect(requestUrl?.searchParams.get("hourly")).toBe(
      "temperature_2m,relative_humidity_2m,precipitation,precipitation_probability,weather_code,wind_speed_10m",
    );
    expect(requestUrl?.searchParams.get("daily")).toBe(
      "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,sunrise,sunset",
    );
    expect(requestUrl?.searchParams.get("past_days")).toBe("30");
    expect(requestUrl?.searchParams.get("forecast_days")).toBe("16");
    expect(requestUrl?.searchParams.get("timezone")).toBe("auto");
    expect(requestUrl?.searchParams.get("temperature_unit")).toBe("fahrenheit");
    expect(requestUrl?.searchParams.get("wind_speed_unit")).toBe("mph");
    expect(requestUrl?.searchParams.get("precipitation_unit")).toBe("inch");
  });
  describe("error paths", () => {
    it("rejects unsuccessful responses with a typed API error", async () => {
      //arrange
      server.use(
        http.get("https://api.open-meteo.com/v1/forecast", () =>
          HttpResponse.json(
            { error: true, reason: "Invalid request" },
            { status: 400, statusText: "Bad Request" },
          ),
        ),
      );

      //act
      const request = fetchForecast(
        { latitude: 0, longitude: 0, units },
        signal,
      );
      //assert
      await expect(request).rejects.toMatchObject<Partial<OpenMeteoApiError>>({
        name: "OpenMeteoApiError",
        status: 400,
        message: "Invalid request",
      });
    });
    it("preserves the API reason for rate-limit errors", async () => {
      //arrange
      server.use(
        http.get("https://api.open-meteo.com/v1/forecast", () =>
          HttpResponse.json(
            {
              error: true,
              reason:
                "Minutely API request limit exceeded. Please try again in one minute.",
            },
            { status: 429 },
          ),
        ),
      );

      //act
      const request = fetchForecast(
        { latitude: 0, longitude: 0, units },
        signal,
      );

      //assert
      await expect(request).rejects.toMatchObject({
        status: 429,
        message:
          "Minutely API request limit exceeded. Please try again in one minute.",
      });
    });
    it.each([
      ["malformed JSON", "not-json"],
      ["a JSON string", JSON.stringify("failure")],
      ["a JSON null", "null"],
      ["a response without a reason", JSON.stringify({ error: true })],
      ["a non-string reason", JSON.stringify({ reason: 429 })],
      ["an empty reason", JSON.stringify({ reason: "" })],
    ])("uses the status fallback for %s", async (_, body) => {
      //arrange
      server.use(
        http.get(
          "https://api.open-meteo.com/v1/forecast",
          () => new Response(body, { status: 500, statusText: "" }),
        ),
      );

      //act
      const request = fetchForecast(
        { latitude: 0, longitude: 0, units },
        signal,
      );

      //assert
      await expect(request).rejects.toMatchObject({
        status: 500,
        message: "Internal Server Error",
      });
    });
    it("uses the status code when an error response has no status text", async () => {
      //arrange
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            new Response(null, { status: 500, statusText: "" }),
          ),
      );

      //act
      const request = fetchForecast(
        { latitude: 0, longitude: 0, units },
        signal,
      );
      //assert
      await expect(request).rejects.toMatchObject({
        status: 500,
        message: "Request failed with status 500",
      });
    });
  });
});

describe("fetchArchive", () => {
  it("requests daily historical data for the requested date range and units", async () => {
    //arrange
    let requestUrl: URL | undefined;
    const request: ArchiveRequest = {
      latitude: 42.36,
      longitude: -71.06,
      startDate: "2020-01-01",
      endDate: "2020-12-31",
      units,
    };

    server.use(
      http.get(
        "https://archive-api.open-meteo.com/v1/archive",
        ({ request }) => {
          requestUrl = new URL(request.url);

          return HttpResponse.json({
            timezone: "America/New_York",
            daily: {
              time: ["2020-01-01"],
              temperature_2m_max: [32],
              temperature_2m_min: [21],
              precipitation_sum: [0.2],
            },
          });
        },
      ),
    );

    //act
    const result = await fetchArchive(request, signal);

    //assert
    expect(result.daily.time).toEqual(["2020-01-01"]);
    expect(requestUrl?.searchParams.get("latitude")).toBe("42.36");
    expect(requestUrl?.searchParams.get("longitude")).toBe("-71.06");
    expect(requestUrl?.searchParams.get("start_date")).toBe("2020-01-01");
    expect(requestUrl?.searchParams.get("end_date")).toBe("2020-12-31");
    expect(requestUrl?.searchParams.get("daily")).toBe(
      "temperature_2m_max,temperature_2m_min,precipitation_sum",
    );
    expect(requestUrl?.searchParams.get("timezone")).toBe("auto");
    expect(requestUrl?.searchParams.get("temperature_unit")).toBe("fahrenheit");
    expect(requestUrl?.searchParams.get("wind_speed_unit")).toBe("mph");
    expect(requestUrl?.searchParams.get("precipitation_unit")).toBe("inch");
  });
});

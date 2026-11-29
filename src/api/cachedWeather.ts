import { fetchArchive, fetchForecast } from "./openMeteo";
import {
  createSyntheticArchive,
  createSyntheticForecast,
} from "./syntheticWeather";
import type {
  ArchiveRequest,
  ArchiveResponse,
  ForecastRequest,
  ForecastResponse,
} from "./types";
import { readWeatherCache, writeWeatherCache } from "./weatherCache";
import { isArchiveResponse, isForecastResponse } from "./weatherDataValidation";

type WeatherSource = "open-meteo" | "cache" | "synthetic";

export interface WeatherResult<T> {
  data: T;
  source: WeatherSource;
  savedAt: number | null;
  warning: string | null;
}

export interface WeatherLoader<T> {
  load: (signal: AbortSignal) => Promise<WeatherResult<T>>;
  fallback: () => WeatherResult<T>;
}

function createLoader<T>(
  key: string,
  freshnessMs: number,
  isData: (value: unknown) => value is T,
  fetchData: (signal: AbortSignal) => Promise<T>,
  synthetic: () => T,
): WeatherLoader<T> {
  const cached = readWeatherCache(key, isData);
  return {
    async load(signal) {
      signal.throwIfAborted();
      // Reuse fresh data without making another API request.
      if (cached.entry && Date.now() - cached.entry.savedAt < freshnessMs) {
        return {
          data: cached.entry.data,
          source: "cache",
          savedAt: cached.entry.savedAt,
          warning: cached.warning,
        };
      }
      const data = await fetchData(signal);
      // A canceled request must not populate the cache.
      signal.throwIfAborted();
      if (!isData(data)) {
        console.error("Open-Meteo returned data that could not be cached.");
        return {
          data,
          source: "open-meteo",
          savedAt: null,
          warning:
            "The Open-Meteo response could not be saved for offline use.",
        };
      }
      return {
        data,
        source: "open-meteo",
        savedAt: null,
        warning: writeWeatherCache(key, data) ?? cached.warning,
      };
    },
    fallback() {
      // Prefer saved real data, even if stale, over generated demo data.
      return cached.entry
        ? {
            data: cached.entry.data,
            source: "cache",
            savedAt: cached.entry.savedAt,
            warning: cached.warning,
          }
        : {
            data: synthetic(),
            source: "synthetic",
            savedAt: null,
            warning: cached.warning,
          };
    },
  };
}

export function createForecastLoader(
  request: ForecastRequest,
): WeatherLoader<ForecastResponse> {
  const key = JSON.stringify([
    "forecast",
    request.latitude,
    request.longitude,
    request.units,
  ]);
  return createLoader(
    key,
    30 * 60 * 1000,
    isForecastResponse,
    (signal) => fetchForecast(request, signal),
    () => createSyntheticForecast(request),
  );
}

export function createArchiveLoader(
  request: ArchiveRequest,
): WeatherLoader<ArchiveResponse> {
  const key = JSON.stringify([
    "archive",
    request.latitude,
    request.longitude,
    request.startDate,
    request.endDate,
    request.units,
  ]);
  return createLoader(
    key,
    24 * 60 * 60 * 1000,
    isArchiveResponse,
    (signal) => fetchArchive(request, signal),
    () => createSyntheticArchive(request),
  );
}

import type { ArchiveResponse, ForecastResponse } from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNumberOrNull(value: unknown): boolean {
  return (
    value === null || (typeof value === "number" && Number.isFinite(value))
  );
}

function hasArrays(
  value: Record<string, unknown>,
  numericKeys: string[],
  stringKeys: string[],
): boolean {
  const times = value.time;
  // Every weather series must align with the same timestamps.
  return (
    Array.isArray(times) &&
    times.every((time) => typeof time === "string") &&
    numericKeys.every((key) => {
      const values = value[key];
      return (
        Array.isArray(values) &&
        values.length === times.length &&
        values.every(isNumberOrNull)
      );
    }) &&
    stringKeys.every((key) => {
      const values = value[key];
      return (
        Array.isArray(values) &&
        values.length === times.length &&
        values.every((item) => typeof item === "string")
      );
    })
  );
}

const DAILY_ARCHIVE_KEYS = [
  "temperature_2m_max",
  "temperature_2m_min",
  "precipitation_sum",
];

export function isArchiveResponse(value: unknown): value is ArchiveResponse {
  return (
    isRecord(value) &&
    typeof value.timezone === "string" &&
    isRecord(value.daily) &&
    hasArrays(value.daily, DAILY_ARCHIVE_KEYS, [])
  );
}

export function isForecastResponse(value: unknown): value is ForecastResponse {
  if (
    // Check the shared metadata and sections before inspecting their contents.
    !isRecord(value) ||
    typeof value.timezone !== "string" ||
    typeof value.utc_offset_seconds !== "number" ||
    !Number.isFinite(value.utc_offset_seconds) ||
    !isRecord(value.current) ||
    typeof value.current.time !== "string" ||
    !isRecord(value.hourly) ||
    !isRecord(value.daily)
  ) {
    return false;
  }
  const current = value.current;
  return (
    // Current values are scalars; hourly and daily values are parallel arrays.
    [
      "temperature_2m",
      "apparent_temperature",
      "relative_humidity_2m",
      "precipitation",
      "weather_code",
      "wind_speed_10m",
      "is_day",
    ].every((key) => isNumberOrNull(current[key])) &&
    hasArrays(
      value.hourly,
      [
        "temperature_2m",
        "relative_humidity_2m",
        "precipitation",
        "precipitation_probability",
        "weather_code",
        "wind_speed_10m",
      ],
      [],
    ) &&
    hasArrays(
      value.daily,
      [...DAILY_ARCHIVE_KEYS, "weather_code", "precipitation_probability_max"],
      ["sunrise", "sunset"],
    )
  );
}

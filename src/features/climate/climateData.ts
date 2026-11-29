import type {
  ArchiveResponse,
  NullableNumber,
  WeatherUnits,
} from "../../api/types";
import type { GeocodingResult } from "../../api/types";

export type ClimateRangePreset = "1" | "5" | "10" | "20" | "custom";
export type ClimateYearPreset = Exclude<ClimateRangePreset, "custom">;

export interface ClimateDateRange {
  startDate: string;
  endDate: string;
}

export interface ClimateDatePickerBounds {
  startMin: string;
  startMax: string;
  endMin: string;
  endMax: string;
}

export interface ClimateRow {
  cityId: number;
  cityName: string;
  date: string;
  high: NullableNumber;
  low: NullableNumber;
  precipitation: NullableNumber;
}

export const CLIMATE_MIN_DATE = "1940-01-01";
export const MAX_COMPARISON_CITIES = 5;

const US_STATE_ABBREVIATIONS = new Map([
  ["Alabama", "AL"],
  ["Alaska", "AK"],
  ["Arizona", "AZ"],
  ["Arkansas", "AR"],
  ["California", "CA"],
  ["Colorado", "CO"],
  ["Connecticut", "CT"],
  ["Delaware", "DE"],
  ["District of Columbia", "DC"],
  ["Florida", "FL"],
  ["Georgia", "GA"],
  ["Hawaii", "HI"],
  ["Idaho", "ID"],
  ["Illinois", "IL"],
  ["Indiana", "IN"],
  ["Iowa", "IA"],
  ["Kansas", "KS"],
  ["Kentucky", "KY"],
  ["Louisiana", "LA"],
  ["Maine", "ME"],
  ["Maryland", "MD"],
  ["Massachusetts", "MA"],
  ["Michigan", "MI"],
  ["Minnesota", "MN"],
  ["Mississippi", "MS"],
  ["Missouri", "MO"],
  ["Montana", "MT"],
  ["Nebraska", "NE"],
  ["Nevada", "NV"],
  ["New Hampshire", "NH"],
  ["New Jersey", "NJ"],
  ["New Mexico", "NM"],
  ["New York", "NY"],
  ["North Carolina", "NC"],
  ["North Dakota", "ND"],
  ["Ohio", "OH"],
  ["Oklahoma", "OK"],
  ["Oregon", "OR"],
  ["Pennsylvania", "PA"],
  ["Rhode Island", "RI"],
  ["South Carolina", "SC"],
  ["South Dakota", "SD"],
  ["Tennessee", "TN"],
  ["Texas", "TX"],
  ["Utah", "UT"],
  ["Vermont", "VT"],
  ["Virginia", "VA"],
  ["Washington", "WA"],
  ["West Virginia", "WV"],
  ["Wisconsin", "WI"],
  ["Wyoming", "WY"],
]);

export function getCityLabel(city: GeocodingResult): string {
  return [city.name, city.admin1, city.country].filter(Boolean).join(", ");
}

export function getCompactCityLabel(city: GeocodingResult): string {
  const countryCode = city.country_code?.toUpperCase();
  const isUnitedStates =
    countryCode === "US" || city.country === "United States";
  const region = city.admin1
    ? isUnitedStates
      ? (US_STATE_ABBREVIATIONS.get(city.admin1) ?? city.admin1)
      : city.admin1
    : undefined;
  const country =
    countryCode && /^[A-Z]{2}$/.test(countryCode)
      ? countryCode
      : city.country === "United States"
        ? "US"
        : city.country;

  return [city.name, region, country].filter(Boolean).join(", ");
}

export function areSameCity(
  first: GeocodingResult,
  second: GeocodingResult,
): boolean {
  return (
    first.id === second.id ||
    (first.latitude === second.latitude && first.longitude === second.longitude)
  );
}

export function getYesterdayDate(now = new Date()): string {
  const yesterday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - 1,
  );
  const year = yesterday.getFullYear().toString().padStart(4, "0");
  const month = (yesterday.getMonth() + 1).toString().padStart(2, "0");
  const day = yesterday.getDate().toString().padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function shiftDateByYears(value: string, yearOffset: number): string {
  const [yearText, monthText, dayText] = value.split("-");
  const year = Number(yearText) + yearOffset;
  const month = Number(monthText);
  const day = Number(dayText);
  const lastDayOfMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year.toString().padStart(4, "0")}-${monthText}-${Math.min(day, lastDayOfMonth).toString().padStart(2, "0")}`;
}

export function getClimateDateRange(
  years: ClimateYearPreset,
  endDate = getYesterdayDate(),
): ClimateDateRange {
  if (!isValidDate(endDate)) {
    throw new RangeError("Climate range end date must be a valid ISO date.");
  }

  // Clamp leap-day ranges to the last valid day in the target month.
  return {
    startDate: shiftDateByYears(endDate, -Number(years)),
    endDate,
  };
}

export function getClimateDatePickerBounds(
  range: ClimateDateRange,
  latestDate: string,
): ClimateDatePickerBounds {
  const hasValidEndDate = isValidDate(range.endDate);
  const hasValidStartDate = isValidDate(range.startDate);
  const endDate =
    hasValidEndDate && range.endDate < latestDate ? range.endDate : latestDate;
  const startDate =
    hasValidStartDate && range.startDate > CLIMATE_MIN_DATE
      ? range.startDate
      : CLIMATE_MIN_DATE;
  const earliestStartDate = hasValidEndDate
    ? shiftDateByYears(endDate, -20)
    : CLIMATE_MIN_DATE;
  const latestEndDate = hasValidStartDate
    ? shiftDateByYears(startDate, 20)
    : latestDate;

  return {
    startMin:
      earliestStartDate > CLIMATE_MIN_DATE
        ? earliestStartDate
        : CLIMATE_MIN_DATE,
    startMax: endDate,
    endMin: startDate,
    endMax: latestEndDate < latestDate ? latestEndDate : latestDate,
  };
}

export function validateClimateDateRange(
  range: ClimateDateRange,
  latestDate = getYesterdayDate(),
): string | null {
  if (!range.startDate || !range.endDate) {
    return "Choose both a start date and an end date.";
  }
  if (!isValidDate(range.startDate) || !isValidDate(range.endDate)) {
    return "Enter valid calendar dates.";
  }
  if (range.startDate < CLIMATE_MIN_DATE) {
    return `Start date must be ${CLIMATE_MIN_DATE} or later.`;
  }
  if (!isValidDate(latestDate) || range.endDate > latestDate) {
    return "End date must be yesterday or earlier.";
  }
  if (range.startDate > range.endDate) {
    return "Start date must be on or before the end date.";
  }
  if (range.startDate < getClimateDateRange("20", range.endDate).startDate) {
    return "Date range cannot exceed 20 years.";
  }
  return null;
}

export function toClimateRows(
  city: GeocodingResult,
  archive: ArchiveResponse,
): ClimateRow[] {
  const cityName = getCompactCityLabel(city);
  return archive.daily.time.map((date, index) => ({
    cityId: city.id,
    cityName,
    date,
    high: archive.daily.temperature_2m_max[index] ?? null,
    low: archive.daily.temperature_2m_min[index] ?? null,
    precipitation: archive.daily.precipitation_sum[index] ?? null,
  }));
}

export function getClimateUnits(units: WeatherUnits) {
  return {
    temperature: units.temperature === "fahrenheit" ? "°F" : "°C",
    precipitation: units.precipitation === "inch" ? "in" : "mm",
  };
}

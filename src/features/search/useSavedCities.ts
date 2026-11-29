import { useState } from "react";
import type { GeocodingResult } from "../../api/types";
import { areSameCity } from "../../lib/city";

const STORAGE_KEY = "weather-explorer-saved-cities";
export const MAX_SAVED_CITIES = 10;
const STORAGE_ERROR = "Saved cities could not be saved or restored.";

function isSavedCity(value: unknown): value is GeocodingResult {
  if (typeof value !== "object" || value === null) return false;
  const city = value as Record<string, unknown>;
  return (
    // Require a valid ID and a nonempty name.
    typeof city.id === "number" &&
    Number.isSafeInteger(city.id) &&
    city.id >= 0 &&
    typeof city.name === "string" &&
    city.name.trim().length > 0 &&
    // Keep coordinates finite and within geographic bounds.
    typeof city.latitude === "number" &&
    Number.isFinite(city.latitude) &&
    Math.abs(city.latitude) <= 90 &&
    typeof city.longitude === "number" &&
    Number.isFinite(city.longitude) &&
    Math.abs(city.longitude) <= 180 &&
    // Optional location details must be strings when present.
    (city.admin1 === undefined || typeof city.admin1 === "string") &&
    (city.country === undefined || typeof city.country === "string") &&
    (city.country_code === undefined || typeof city.country_code === "string")
  );
}

function readSavedCities(): {
  cities: GeocodingResult[];
  error: string | null;
} {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === null) return { cities: [], error: null };
    const cities: unknown = JSON.parse(stored);
    // Reject invalid or duplicate entries rather than restoring a partial list.
    if (
      !Array.isArray(cities) ||
      cities.length > MAX_SAVED_CITIES ||
      !cities.every(isSavedCity) ||
      cities.some((city, index) =>
        cities.slice(0, index).some((other) => areSameCity(city, other)),
      )
    ) {
      throw new Error("Invalid saved cities");
    }
    return { cities, error: null };
  } catch (error) {
    console.error("Could not restore saved cities:", error);
    return { cities: [], error: STORAGE_ERROR };
  }
}

export function useSavedCities() {
  const [saved, setSaved] = useState(readSavedCities);

  function updateCities(cities: GeocodingResult[]) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cities));
      setSaved({ cities, error: null });
    } catch (error) {
      console.error("Could not save cities:", error);
      setSaved({ cities, error: STORAGE_ERROR });
    }
  }

  return { ...saved, updateCities };
}

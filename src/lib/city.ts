import type { GeocodingResult } from "../api/types";

export function getCityLabel(city: GeocodingResult): string {
  return [city.name, city.admin1, city.country].filter(Boolean).join(", ");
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

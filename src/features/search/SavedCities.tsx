import { useRef } from "react";
import type { GeocodingResult } from "../../api/types";
import { areSameCity, getCityLabel } from "../../lib/city";
import { MAX_SAVED_CITIES } from "./useSavedCities";

interface SavedCitiesProps {
  selectedCity: GeocodingResult | null;
  onSelect: (city: GeocodingResult) => void;
  cities: GeocodingResult[];
  error: string | null;
  updateCities: (cities: GeocodingResult[]) => void;
}

export function SavedCities({
  selectedCity,
  onSelect,
  cities,
  error,
  updateCities,
}: SavedCitiesProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isSaved =
    selectedCity !== null &&
    cities.some((city) => areSameCity(city, selectedCity));

  return (
    <section aria-labelledby="saved-cities-heading" className="mt-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2
          className="text-sm font-semibold text-slate-700 focus-visible:outline-2 focus-visible:outline-sky-700"
          id="saved-cities-heading"
          ref={headingRef}
          tabIndex={-1}
        >
          Saved cities ({cities.length}/{MAX_SAVED_CITIES})
        </h2>
        {selectedCity && (
          <button
            className="cursor-pointer rounded border border-sky-700 px-3 py-1 text-sm font-medium text-sky-800 hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isSaved || cities.length >= MAX_SAVED_CITIES}
            onClick={() => {
              headingRef.current?.focus();
              updateCities([...cities, selectedCity]);
            }}
            type="button"
          >
            {isSaved ? "City saved" : "Save current city"}
          </button>
        )}
      </div>
      {cities.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-sm font-medium text-sky-800 focus-visible:outline-2 focus-visible:outline-sky-700">
            Show saved cities
          </summary>
          <ul aria-label="Saved cities" className="mt-2 flex flex-wrap gap-2">
            {cities.map((city) => (
              <li
                className="flex max-w-full items-center rounded-md border border-slate-200 bg-white"
                key={city.id}
              >
                <button
                  className="min-w-0 cursor-pointer rounded px-3 py-2 text-left text-sm wrap-anywhere text-sky-800 hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-sky-700"
                  onClick={() => onSelect(city)}
                  type="button"
                >
                  {getCityLabel(city)}
                </button>
                <button
                  aria-label={`Remove ${getCityLabel(city)} from saved cities`}
                  className="shrink-0 cursor-pointer rounded px-2 py-2 text-sm text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-sky-700"
                  onClick={() => {
                    headingRef.current?.focus();
                    updateCities(cities.filter((item) => item.id !== city.id));
                  }}
                  type="button"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {error && (
        <p className="mt-2 text-sm text-red-700" role="alert">
          {error} Changes will only last until you reload.
        </p>
      )}
    </section>
  );
}

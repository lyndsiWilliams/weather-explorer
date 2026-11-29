import type { UnitSystem } from "../settings/unitSettingsStore";

export const weatherTabs = [
  { id: "today", label: "Today" },
  { id: "forecast", label: "Forecast" },
  { id: "past", label: "Past Month" },
  { id: "details", label: "Details" },
  { id: "climate", label: "Climate Explorer" },
] as const;

export type WeatherTab = (typeof weatherTabs)[number]["id"];

interface WeatherView {
  tab: WeatherTab;
  units: UnitSystem;
  error: string | null;
}

export function readWeatherView(url: URL, savedUnits: UnitSystem): WeatherView {
  const tabs = url.searchParams.getAll("tab");
  const units = url.searchParams.getAll("units");
  const tab = weatherTabs.find((item) => item.id === tabs[0])?.id;
  const unit = units[0];
  const invalidTab = tabs.length > 1 || (tabs.length === 1 && !tab);
  const invalidUnits =
    units.length > 1 ||
    (units.length === 1 && unit !== "imperial" && unit !== "metric");

  // Keep valid settings from the link even if a different setting is invalid.
  return {
    tab: tab && !invalidTab ? tab : "today",
    units:
      !invalidUnits && (unit === "imperial" || unit === "metric")
        ? unit
        : savedUnits,
    error:
      invalidTab || invalidUnits
        ? "The weather view in this link is invalid. Invalid settings were ignored."
        : null,
  };
}

export function urlWithWeatherView(
  url: URL,
  tab: WeatherTab,
  units: UnitSystem,
): URL {
  const nextUrl = new URL(url);
  nextUrl.searchParams.set("tab", tab);
  nextUrl.searchParams.set("units", units);
  return nextUrl;
}

import { useEffect, useState } from "react";
import type { GeocodingResult } from "./api/types";
import { CitySearch } from "./features/search/CitySearch";
import { SavedCities } from "./features/search/SavedCities";
import { useSavedCities } from "./features/search/useSavedCities";
import { readCityFromUrl, urlWithCity } from "./features/search/cityUrl";
import { UnitSettings } from "./features/settings/UnitSettings";
import {
  useUnitSettings,
  type UnitSystem,
} from "./features/settings/unitSettingsStore";
import { TodayWeather } from "./features/weather/TodayWeather";
import {
  readWeatherView,
  urlWithWeatherView,
  type WeatherTab,
} from "./features/weather/weatherView";

function App() {
  const [location, setLocation] = useState(() =>
    readCityFromUrl(new URL(window.location.href)),
  );
  const [initialView] = useState(() =>
    readWeatherView(
      new URL(window.location.href),
      useUnitSettings.getState().unitSystem,
    ),
  );
  const [view, setView] = useState(initialView);
  const [urlError, setUrlError] = useState<string | null>(null);
  const savedCities = useSavedCities();

  useEffect(() => {
    if (initialView.error) return;
    const url = urlWithWeatherView(
      new URL(window.location.href),
      initialView.tab,
      initialView.units,
    );
    try {
      if (url.href !== window.location.href) {
        window.history.replaceState(window.history.state, "", url);
      }
    } catch (error) {
      console.error("Could not update the weather URL:", error);
      // Report a failure from the external History API to the user.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUrlError("The weather view could not be saved in the address bar.");
    }
  }, [initialView]);

  useEffect(() => {
    // pushState doesn't fire popstate; back and forward do.
    function handleNavigation() {
      const url = new URL(window.location.href);
      setLocation(readCityFromUrl(url));
      setView(readWeatherView(url, useUnitSettings.getState().unitSystem));
      setUrlError(null);
    }
    window.addEventListener("popstate", handleNavigation);
    return () => window.removeEventListener("popstate", handleNavigation);
  }, []);

  function saveUrl(url: URL, message: string) {
    try {
      // Fill missing view parameters on the current entry before adding another,
      // so Back restores the view that was actually shown.
      const currentUrl = urlWithWeatherView(
        new URL(window.location.href),
        view.tab,
        view.units,
      );
      if (currentUrl.href !== window.location.href) {
        window.history.replaceState(window.history.state, "", currentUrl);
      }
      if (url.href !== window.location.href) {
        window.history.pushState(null, "", url);
      }
      setUrlError(null);
    } catch (error) {
      console.error("Could not update the address bar:", error);
      setUrlError(message);
    }
  }

  function selectCity(city: GeocodingResult) {
    const url = urlWithCity(
      urlWithWeatherView(new URL(window.location.href), view.tab, view.units),
      city,
    );
    saveUrl(url, "The city could not be saved in the address bar.");
    setLocation({ city, error: null });
  }

  function changeView(tab: WeatherTab, units: UnitSystem) {
    const url = urlWithWeatherView(new URL(window.location.href), tab, units);
    saveUrl(url, "The weather view could not be saved in the address bar.");
    setView({ tab, units, error: null });
  }

  function changeUnits(units: UnitSystem) {
    useUnitSettings.getState().setUnitSystem(units);
    changeView(view.tab, units);
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-semibold">Weather Explorer</h1>
          </div>
          <div className="w-full sm:max-w-sm">
            <CitySearch onSelect={selectCity} selectedCity={location.city} />
          </div>
        </header>
        <SavedCities
          selectedCity={location.city}
          onSelect={selectCity}
          {...savedCities}
        />
        <UnitSettings
          unitSystem={view.units}
          onUnitSystemChange={changeUnits}
        />
        {location.error && (
          <p className="mt-4 text-sm text-red-700" role="alert">
            {location.error}
          </p>
        )}
        {view.error && (
          <p className="mt-4 text-sm text-red-700" role="alert">
            {view.error}
          </p>
        )}
        {urlError && (
          <p className="mt-4 text-sm text-red-700" role="alert">
            {urlError}
          </p>
        )}
        {location.city && (
          <TodayWeather
            city={location.city}
            savedCities={savedCities.cities}
            unitSystem={view.units}
            activeTab={view.tab}
            onTabChange={(tab) => changeView(tab, view.units)}
          />
        )}
      </div>
    </main>
  );
}

export default App;

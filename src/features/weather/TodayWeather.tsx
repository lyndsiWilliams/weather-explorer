import { useQuery } from "@tanstack/react-query";
import {
  lazy,
  Suspense,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { createForecastLoader } from "../../api/cachedWeather";
import { OpenMeteoApiError } from "../../api/openMeteo";
import { retryDelay, shouldRetryRequest } from "../../api/queryRetry";
import type { GeocodingResult } from "../../api/types";
import { getWeatherCondition } from "../../api/weatherCodes";
import { RateLimitNotice } from "../../components/RateLimitNotice";
import { formatObservationTimes } from "../../lib/observationTime";
import { unitSystems, type UnitSystem } from "../settings/unitSettingsStore";
import { DailyForecast } from "./DailyForecast";
import { formatWeatherValue } from "./formatWeatherValue";
import { HourlyForecast } from "./HourlyForecast";
import { PastWeather } from "./PastWeather";
import { WeatherIcon } from "./WeatherIcon";
import { weatherTabs, type WeatherTab } from "./weatherView";

// Keep the grid library out of the initial dashboard bundle.
const WeatherDetails = lazy(() =>
  import("./WeatherDetails").then((module) => ({
    default: module.WeatherDetails,
  })),
);

const ClimateExplorer = lazy(() =>
  import("../climate/ClimateExplorer").then((module) => ({
    default: module.ClimateExplorer,
  })),
);

interface TodayWeatherProps {
  city: GeocodingResult;
  savedCities: GeocodingResult[];
  unitSystem: UnitSystem;
  activeTab: WeatherTab;
  onTabChange: (tab: WeatherTab) => void;
}

export function TodayWeather({
  city,
  savedCities,
  unitSystem,
  activeTab,
  onTabChange,
}: TodayWeatherProps) {
  const tabId = useId();
  const climateTabRef = useRef<HTMLButtonElement>(null);
  const [climateVisited, setClimateVisited] = useState(
    () => activeTab === "climate",
  );
  const units = unitSystems[unitSystem];
  const loader = useMemo(
    () =>
      createForecastLoader({
        latitude: city.latitude,
        longitude: city.longitude,
        units,
      }),
    [city.latitude, city.longitude, units],
  );
  const {
    data: result,
    error,
    isError,
    refetch,
  } = useQuery({
    // Location and units are part of the cache key so changing either refetches.
    queryKey: ["forecast", city.latitude, city.longitude, units],
    queryFn: ({ signal }) => loader.load(signal),
    retry: shouldRetryRequest,
    retryDelay,
  });
  const fallback = useMemo(
    () => (isError ? loader.fallback() : null),
    [isError, loader],
  );
  const weather = result ?? fallback;
  const data = weather?.data;

  const cityLabel = [city.name, city.admin1, city.country]
    .filter(Boolean)
    .join(", ");
  const observationTimes = data
    ? formatObservationTimes(
        data.current.time,
        data.utc_offset_seconds,
        data.timezone,
        Intl.DateTimeFormat().resolvedOptions().timeZone,
      )
    : null;
  const weatherStatus = weather && (
    <div className="mt-2 text-sm text-slate-600" role="status">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p>
          {weather.source === "synthetic"
            ? "Synthetic demo data, not actual weather. Times are UTC."
            : weather.source === "cache"
              ? `Cached Open-Meteo data saved ${new Date(weather.savedAt!).toLocaleString()}${isError ? " (possibly outdated)" : ""}.`
              : "Source: Open-Meteo."}
        </p>
        {isError && (
          <div className="flex flex-wrap items-center gap-1">
            {error instanceof OpenMeteoApiError && error.status === 429 ? (
              <RateLimitNotice
                label="Weather rate limit details"
                message={error.message}
              />
            ) : (
              <span role="alert">
                Live weather unavailable: {error.message}
              </span>
            )}
            <button
              className="cursor-pointer font-medium text-sky-800 underline"
              onClick={() => void refetch()}
              type="button"
            >
              Retry
            </button>
          </div>
        )}
      </div>
      {weather.warning && <p>{weather.warning}</p>}
    </div>
  );

  useEffect(() => {
    if (activeTab === "climate" && !climateVisited) {
      // Preserve Climate Explorer state when browser history opens the tab.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setClimateVisited(true);
    }
  }, [activeTab, climateVisited]);

  function selectTab(tab: WeatherTab) {
    if (tab === "climate") {
      setClimateVisited(true);
    }
    onTabChange(tab);
  }

  function navigateTabs(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    let nextIndex: number;
    switch (event.key) {
      case "ArrowRight":
        nextIndex = (index + 1) % weatherTabs.length;
        break;
      case "ArrowLeft":
        nextIndex = (index - 1 + weatherTabs.length) % weatherTabs.length;
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = weatherTabs.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    selectTab(weatherTabs[nextIndex].id);
    // The buttons share this tablist, so moving focus follows the selected tab.
    const buttons =
      event.currentTarget.parentElement!.querySelectorAll<HTMLButtonElement>(
        '[role="tab"]',
      );
    buttons[nextIndex].focus();
    buttons[nextIndex].scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  return (
    <>
      <div
        aria-label="Weather views"
        className="mt-6 flex gap-2 overflow-x-auto border-b border-slate-200"
        role="tablist"
      >
        {weatherTabs.map((tab, index) => (
          <button
            aria-controls={`${tabId}-${tab.id}-panel`}
            aria-selected={activeTab === tab.id}
            className="scroll-mx-1 shrink-0 cursor-pointer rounded-t px-3 py-2 font-medium text-sky-800 aria-selected:border-b-2 aria-selected:border-sky-700 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-700"
            id={`${tabId}-${tab.id}-tab`}
            key={tab.id}
            onClick={() => selectTab(tab.id)}
            onKeyDown={(event) => navigateTabs(event, index)}
            ref={tab.id === "climate" ? climateTabRef : undefined}
            role="tab"
            tabIndex={activeTab === tab.id ? 0 : -1}
            type="button"
          >
            {tab.label}
          </button>
        ))}
      </div>
      {weatherTabs.map((tab) => (
        <div
          aria-labelledby={`${tabId}-${tab.id}-tab`}
          hidden={activeTab !== tab.id}
          id={`${tabId}-${tab.id}-panel`}
          key={tab.id}
          role="tabpanel"
          tabIndex={0}
        >
          {tab.id === "climate" ? (
            (activeTab === "climate" || climateVisited) && (
              <Suspense
                fallback={
                  <p className="mt-6 text-slate-600" role="status">
                    Loading Climate Explorer...
                  </p>
                }
              >
                <ClimateExplorer
                  city={city}
                  units={units}
                  savedCities={savedCities}
                  isActive={activeTab === "climate"}
                />
              </Suspense>
            )
          ) : activeTab === tab.id ? (
            !data ? (
              <p className="mt-6 text-slate-600" role="status">
                Loading weather...
              </p>
            ) : tab.id === "today" ? (
              <>
                <section
                  aria-labelledby="today-weather-heading"
                  className="mt-6 rounded-md border border-slate-200 bg-white p-5"
                >
                  <h2
                    className="text-xl font-semibold wrap-anywhere text-slate-900"
                    id="today-weather-heading"
                  >
                    Current weather in {cityLabel}
                  </h2>
                  {weatherStatus}
                  <div className="mt-3 flex items-center gap-3 text-slate-600">
                    <p>
                      {getWeatherCondition(data.current.weather_code).label}
                    </p>
                    <WeatherIcon
                      icon={getWeatherCondition(data.current.weather_code).icon}
                      isDay={data.current.is_day}
                    />
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
                    <div>
                      <dt className="text-sm text-slate-600">Temperature</dt>
                      <dd className="font-semibold">
                        {formatWeatherValue(
                          data.current.temperature_2m,
                          unitSystem === "imperial" ? "°F" : "°C",
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-sm text-slate-600">Feels like</dt>
                      <dd className="font-semibold">
                        {formatWeatherValue(
                          data.current.apparent_temperature,
                          unitSystem === "imperial" ? "°F" : "°C",
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-sm text-slate-600">Humidity</dt>
                      <dd className="font-semibold">
                        {formatWeatherValue(
                          data.current.relative_humidity_2m,
                          "%",
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-sm text-slate-600">Wind speed</dt>
                      <dd className="font-semibold">
                        {formatWeatherValue(
                          data.current.wind_speed_10m,
                          unitSystem === "imperial" ? "mph" : "km/h",
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-sm text-slate-600">Precipitation</dt>
                      <dd className="font-semibold">
                        {formatWeatherValue(
                          data.current.precipitation,
                          unitSystem === "imperial" ? "in" : "mm",
                        )}
                      </dd>
                    </div>
                  </dl>
                  {observationTimes ? (
                    <div className="mt-4 text-sm text-slate-600">
                      <p>
                        {weather?.source === "synthetic"
                          ? "Demo time (UTC)"
                          : "Observed (city time)"}
                        : {observationTimes.cityTime}
                      </p>
                      <p>
                        {weather?.source === "synthetic"
                          ? "Demo time (your time)"
                          : "Observed (your time)"}
                        : {observationTimes.userTime}
                      </p>
                    </div>
                  ) : (
                    <p className="mt-4 text-sm text-red-700" role="status">
                      Observation time unavailable.
                    </p>
                  )}
                </section>
                <HourlyForecast forecast={data} units={units} />
              </>
            ) : tab.id === "forecast" ? (
              <DailyForecast
                dataStatus={weatherStatus}
                forecast={data}
                temperatureUnit={units.temperature}
              />
            ) : tab.id === "past" ? (
              <PastWeather
                dataStatus={weatherStatus}
                forecast={data}
                units={units}
                isSynthetic={weather?.source === "synthetic"}
              />
            ) : (
              <Suspense
                fallback={<p role="status">Loading weather details...</p>}
              >
                <WeatherDetails
                  dataStatus={weatherStatus}
                  forecast={data}
                  units={units}
                  isSynthetic={weather?.source === "synthetic"}
                  onNavigateToClimate={() => {
                    selectTab("climate");
                    climateTabRef.current?.focus();
                  }}
                />
              </Suspense>
            )
          ) : null}
        </div>
      ))}
    </>
  );
}

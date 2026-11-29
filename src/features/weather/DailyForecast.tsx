import type { ReactNode } from "react";
import type { ForecastResponse, TemperatureUnit } from "../../api/types";
import { formatCityClockTime } from "../../lib/observationTime";
import { toDailyRows } from "../../lib/transform";
import { formatWeatherValue } from "./formatWeatherValue";
import { WeatherConditionIcon } from "./WeatherIcon";

interface DailyForecastProps {
  dataStatus?: ReactNode;
  forecast: ForecastResponse;
  temperatureUnit: TemperatureUnit;
}

export function DailyForecast({
  dataStatus,
  forecast,
  temperatureUnit,
}: DailyForecastProps) {
  // The API includes past days, so start at the observation's city-local date.
  const today = forecast.current.time.slice(0, 10);
  const days = toDailyRows(forecast.daily).filter((day) => day.time >= today);

  return (
    <section
      aria-labelledby="daily-forecast-heading"
      className="mt-6 rounded-md border border-slate-200 bg-white p-5"
    >
      <h2
        className="text-xl font-semibold text-slate-900"
        id="daily-forecast-heading"
      >
        Daily forecast
      </h2>
      {dataStatus}
      {days.length === 0 ? (
        <p className="mt-3 text-slate-600">No daily forecast available.</p>
      ) : (
        <ul
          aria-label="Daily forecast"
          className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4"
        >
          {days.map((day) => {
            // Noon UTC keeps each city-local date stable when formatting it.
            const date = new Date(`${day.time}T12:00:00Z`);
            const weekday = new Intl.DateTimeFormat(undefined, {
              timeZone: "UTC",
              weekday: "short",
            }).format(date);
            const dateLabel = new Intl.DateTimeFormat(undefined, {
              timeZone: "UTC",
              month: "short",
              day: "numeric",
            }).format(date);
            // Convert fixed-offset API timestamps to DST-aware city times.
            const sunrise = formatCityClockTime(
              day.sunrise,
              forecast.utc_offset_seconds,
              forecast.timezone,
            );
            const sunset = formatCityClockTime(
              day.sunset,
              forecast.utc_offset_seconds,
              forecast.timezone,
            );
            return (
              <li
                className="rounded-md border border-slate-200 bg-slate-50 p-3"
                key={day.time}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-slate-900">
                      {day.time === today ? "Today" : weekday}
                    </h3>
                    <time
                      className="text-sm text-slate-600"
                      dateTime={day.time}
                    >
                      {dateLabel}
                    </time>
                  </div>
                  <WeatherConditionIcon code={day.weatherCode} />
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                  <div>
                    <dt className="text-slate-600">High</dt>
                    <dd className="font-semibold">
                      {formatWeatherValue(
                        day.high,
                        temperatureUnit === "fahrenheit" ? "°F" : "°C",
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-600">Low</dt>
                    <dd className="font-semibold">
                      {formatWeatherValue(
                        day.low,
                        temperatureUnit === "fahrenheit" ? "°F" : "°C",
                      )}
                    </dd>
                  </div>
                  <div className="col-span-2 flex items-center justify-between gap-2">
                    <dt className="text-slate-600">Precipitation chance</dt>
                    <dd className="whitespace-nowrap">
                      {day.precipitationProbability === null
                        ? "Unavailable"
                        : `${day.precipitationProbability} %`}
                    </dd>
                  </div>
                </dl>
                <dl className="mt-3 space-y-2 border-t border-slate-200 pt-3 text-sm">
                  <div>
                    <dt className="text-slate-600">Sunrise</dt>
                    <dd>{sunrise ?? "Unavailable"}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-600">Sunset</dt>
                    <dd>{sunset ?? "Unavailable"}</dd>
                  </div>
                </dl>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

import type { ForecastResponse, WeatherUnits } from "../../api/types";
import { getWeatherCondition } from "../../api/weatherCodes";
import { formatCityDateTime } from "../../lib/observationTime";
import { toHourlyRows } from "../../lib/transform";
import { formatWeatherValue } from "./formatWeatherValue";

interface HourlyForecastProps {
  forecast: ForecastResponse;
  units: WeatherUnits;
}

export function HourlyForecast({ forecast, units }: HourlyForecastProps) {
  // Both timestamps use the API's fixed offset, so comparison selects upcoming hours.
  const hours = toHourlyRows(forecast.hourly)
    .filter((hour) => hour.time >= forecast.current.time)
    .slice(0, 24);
  const currentCityDate = formatCityDateTime(
    forecast.current.time,
    forecast.utc_offset_seconds,
    forecast.timezone,
  )?.date;
  const temperatureUnit = units.temperature === "fahrenheit" ? "°F" : "°C";
  const windUnit = units.windSpeed === "mph" ? "mph" : "km/h";

  return (
    <section
      aria-labelledby="hourly-forecast-heading"
      className="mt-6 rounded-md border border-slate-200 bg-white p-5"
    >
      <h2
        className="text-xl font-semibold text-slate-900"
        id="hourly-forecast-heading"
      >
        Next 24 hours
      </h2>
      <p className="mt-2 text-sm text-slate-600">
        Forecast times are shown in the selected city's timezone.
      </p>
      {hours.length === 0 ? (
        <p className="mt-3 text-slate-600">No hourly forecast available.</p>
      ) : (
        <>
          <p className="mt-3 text-sm text-slate-600">
            Scroll horizontally to see more hours.
          </p>
          <div
            aria-label="Hourly forecast"
            className="mt-3 overflow-x-auto rounded-md focus-visible:outline-2 focus-visible:outline-sky-700"
            role="region"
            tabIndex={0}
          >
            <ul className="flex w-max gap-3 pb-3" role="list">
              {hours.map((hour) => {
                // Convert the API's fixed-offset timestamp to the city's DST-aware time.
                const cityDateTime = formatCityDateTime(
                  hour.time,
                  forecast.utc_offset_seconds,
                  forecast.timezone,
                );
                return (
                  <li
                    className="w-48 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm"
                    key={hour.time}
                  >
                    <p className="font-medium">
                      {cityDateTime ? (
                        <time dateTime={hour.time}>
                          <span className="block whitespace-nowrap">
                            {cityDateTime.time}
                          </span>
                          <span className="block whitespace-nowrap">
                            {cityDateTime.date === currentCityDate
                              ? `Today, ${cityDateTime.monthDay}`
                              : `${cityDateTime.weekday}, ${cityDateTime.monthDay}`}
                          </span>
                        </time>
                      ) : (
                        "Time unavailable"
                      )}
                    </p>
                    <p className="mt-2 text-slate-600">
                      {getWeatherCondition(hour.weatherCode).label}
                    </p>
                    <dl className="mt-3 space-y-1">
                      <div>
                        <dt className="text-slate-600">Temperature</dt>
                        <dd className="font-semibold">
                          {formatWeatherValue(
                            hour.temperature,
                            temperatureUnit,
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-600">Humidity</dt>
                        <dd>{formatWeatherValue(hour.humidity, "%")}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-600">Wind speed</dt>
                        <dd>{formatWeatherValue(hour.windSpeed, windUnit)}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-600">Precipitation chance</dt>
                        <dd>
                          {formatWeatherValue(
                            hour.precipitationProbability,
                            "%",
                          )}
                        </dd>
                      </div>
                    </dl>
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}

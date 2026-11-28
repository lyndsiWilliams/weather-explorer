import type { ForecastResponse, WeatherUnits } from "../../api/types";
import { getWeatherCondition } from "../../api/weatherCodes";
import { formatObservationTimes } from "../../lib/observationTime";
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
        <details className="mt-4">
          <summary className="cursor-pointer font-medium text-sky-800 focus-visible:outline-2 focus-visible:outline-sky-700">
            Show hourly forecast
          </summary>
          <div
            aria-label="Hourly forecast table"
            className="mt-3 overflow-x-auto"
            role="region"
            tabIndex={0}
          >
            <table className="w-full min-w-[42rem] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600">
                  <th scope="col" className="px-2 py-2">
                    Time
                  </th>
                  <th scope="col" className="px-2 py-2">
                    Conditions
                  </th>
                  <th scope="col" className="px-2 py-2">
                    Temperature
                  </th>
                  <th scope="col" className="px-2 py-2">
                    Humidity
                  </th>
                  <th scope="col" className="px-2 py-2">
                    Wind speed
                  </th>
                  <th scope="col" className="px-2 py-2">
                    Precipitation chance
                  </th>
                </tr>
              </thead>
              <tbody>
                {hours.map((hour) => {
                  // Convert the API's fixed-offset timestamp to the city's DST-aware time.
                  const cityTime = formatObservationTimes(
                    hour.time,
                    forecast.utc_offset_seconds,
                    forecast.timezone,
                    forecast.timezone,
                  )?.cityTime;
                  return (
                    <tr className="border-b border-slate-100" key={hour.time}>
                      <th scope="row" className="px-2 py-2 font-medium">
                        {cityTime ?? "Time unavailable"}
                      </th>
                      <td className="px-2 py-2">
                        {getWeatherCondition(hour.weatherCode).label}
                      </td>
                      <td className="px-2 py-2">
                        {formatWeatherValue(hour.temperature, temperatureUnit)}
                      </td>
                      <td className="px-2 py-2">
                        {formatWeatherValue(hour.humidity, "%")}
                      </td>
                      <td className="px-2 py-2">
                        {formatWeatherValue(hour.windSpeed, windUnit)}
                      </td>
                      <td className="px-2 py-2">
                        {formatWeatherValue(hour.precipitationProbability, "%")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  );
}

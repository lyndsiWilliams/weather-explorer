import type { ForecastResponse, TemperatureUnit } from "../../api/types";
import { formatCityClockTime } from "../../lib/observationTime";
import { toDailyRows } from "../../lib/transform";
import { formatWeatherValue } from "./formatWeatherValue";
import { WeatherConditionIcon } from "./WeatherIcon";

interface DailyForecastProps {
  forecast: ForecastResponse;
  temperatureUnit: TemperatureUnit;
}

export function DailyForecast({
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
      {days.length === 0 ? (
        <p className="mt-3 text-slate-600">No daily forecast available.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[48rem] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600">
                <th scope="col" className="px-2 py-2">
                  Date
                </th>
                <th scope="col" className="px-2 py-2 text-center">
                  Conditions
                </th>
                <th scope="col" className="px-2 py-2">
                  High
                </th>
                <th scope="col" className="px-2 py-2">
                  Low
                </th>
                <th scope="col" className="px-2 py-2">
                  Precipitation chance
                </th>
                <th scope="col" className="px-2 py-2">
                  Sunrise
                </th>
                <th scope="col" className="px-2 py-2">
                  Sunset
                </th>
              </tr>
            </thead>
            <tbody>
              {days.map((day) => {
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
                  <tr className="border-b border-slate-100" key={day.time}>
                    <th scope="row" className="px-2 py-2 font-medium">
                      <time dateTime={day.time}>{day.time}</time>
                    </th>
                    <td className="px-2 py-2 text-center">
                      <WeatherConditionIcon code={day.weatherCode} />
                    </td>
                    <td className="px-2 py-2">
                      {formatWeatherValue(
                        day.high,
                        temperatureUnit === "fahrenheit" ? "°F" : "°C",
                      )}
                    </td>
                    <td className="px-2 py-2">
                      {formatWeatherValue(
                        day.low,
                        temperatureUnit === "fahrenheit" ? "°F" : "°C",
                      )}
                    </td>
                    <td className="px-2 py-2">
                      {day.precipitationProbability === null
                        ? "Unavailable"
                        : `${day.precipitationProbability} %`}
                    </td>
                    <td className="px-2 py-2">{sunrise ?? "Unavailable"}</td>
                    <td className="px-2 py-2">{sunset ?? "Unavailable"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

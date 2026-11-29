import { lazy, Suspense, type ReactNode } from "react";
import type {
  ForecastResponse,
  NullableNumber,
  WeatherUnits,
} from "../../api/types";
import { toDailyRows } from "../../lib/transform";
import { formatWeatherValue } from "./formatWeatherValue";
import { WeatherConditionIcon } from "./WeatherIcon";

const PastWeatherCharts = lazy(() =>
  import("./PastWeatherCharts").then(({ PastWeatherCharts }) => ({
    default: PastWeatherCharts,
  })),
);

interface PastWeatherProps {
  dataStatus?: ReactNode;
  forecast: ForecastResponse;
  units: WeatherUnits;
  isSynthetic?: boolean;
}

function average(values: NullableNumber[]): NullableNumber {
  const available = values.filter((value): value is number => value !== null);
  if (available.length === 0) {
    return null;
  }

  return (
    Math.round(
      (available.reduce((sum, value) => sum + value, 0) / available.length) *
        10,
    ) / 10
  );
}

function total(values: NullableNumber[]): NullableNumber {
  const available = values.filter((value): value is number => value !== null);
  if (available.length === 0) {
    return null;
  }

  return available.reduce((sum, value) => sum + value, 0);
}

export function PastWeather({
  dataStatus,
  forecast,
  units,
  isSynthetic = false,
}: PastWeatherProps) {
  const today = forecast.current.time.slice(0, 10);
  // Exclude the incomplete current day and show the most recent dates first.
  const days = toDailyRows(forecast.daily)
    .filter((day) => day.time < today)
    .slice(-30)
    .reverse();
  const temperatureUnit = units.temperature === "fahrenheit" ? "°F" : "°C";
  const precipitationUnit = units.precipitation === "inch" ? "in" : "mm";
  const averageHigh = average(days.map((day) => day.high));
  const averageLow = average(days.map((day) => day.low));
  const totalPrecipitation = total(days.map((day) => day.precipitation));

  return (
    <section
      aria-labelledby="past-weather-heading"
      className="mt-6 rounded-md border border-slate-200 bg-white p-5"
    >
      <h2
        className="text-xl font-semibold text-slate-900"
        id="past-weather-heading"
      >
        Past 30 days
      </h2>
      {dataStatus}
      {(!isSynthetic || !dataStatus) && (
        <p className="mt-2 text-sm text-slate-600">
          {isSynthetic
            ? "Synthetic demo data, not historical weather."
            : "Past weather is based on forecast models, not direct measurements."}
        </p>
      )}
      {days.length === 0 ? (
        <p className="mt-3 text-slate-600">No past weather data available.</p>
      ) : (
        <>
          <section
            aria-labelledby="past-weather-summary-heading"
            className="mt-4"
          >
            <h3
              className="text-lg font-semibold text-slate-900"
              id="past-weather-summary-heading"
            >
              30-day summary
            </h3>
            <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-md bg-slate-50 p-3">
                <dt className="text-sm text-slate-600">Average daily high</dt>
                <dd className="mt-1 text-lg font-semibold text-slate-900">
                  {formatWeatherValue(averageHigh, temperatureUnit)}
                </dd>
              </div>
              <div className="rounded-md bg-slate-50 p-3">
                <dt className="text-sm text-slate-600">Average daily low</dt>
                <dd className="mt-1 text-lg font-semibold text-slate-900">
                  {formatWeatherValue(averageLow, temperatureUnit)}
                </dd>
              </div>
              <div className="rounded-md bg-slate-50 p-3">
                <dt className="text-sm text-slate-600">Total precipitation</dt>
                <dd className="mt-1 text-lg font-semibold text-slate-900">
                  {formatWeatherValue(totalPrecipitation, precipitationUnit)}
                </dd>
              </div>
            </dl>
            <p className="mt-2 text-sm text-slate-600">
              Averages and totals use available daily values.
            </p>
          </section>
          <Suspense
            fallback={
              <p className="mt-4 text-sm text-slate-600" role="status">
                Loading past month charts...
              </p>
            }
          >
            <PastWeatherCharts
              days={days.slice().reverse()}
              temperatureUnit={units.temperature}
              precipitationUnit={units.precipitation}
              isSynthetic={isSynthetic}
            />
          </Suspense>
          <details className="mt-4">
            <summary className="cursor-pointer font-medium text-sky-800 focus-visible:outline-2 focus-visible:outline-sky-700">
              Show past daily weather
            </summary>
            <div
              aria-label="Past daily weather table"
              className="mt-3 overflow-x-auto"
              role="region"
              tabIndex={0}
            >
              <table className="w-full min-w-[36rem] text-left text-sm">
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
                      Precipitation
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {days.map((day) => (
                    <tr className="border-b border-slate-100" key={day.time}>
                      <th scope="row" className="px-2 py-2 font-medium">
                        <time dateTime={day.time}>{day.time}</time>
                      </th>
                      <td className="px-2 py-2 text-center">
                        <WeatherConditionIcon code={day.weatherCode} />
                      </td>
                      <td className="px-2 py-2">
                        {formatWeatherValue(day.high, temperatureUnit)}
                      </td>
                      <td className="px-2 py-2">
                        {formatWeatherValue(day.low, temperatureUnit)}
                      </td>
                      <td className="px-2 py-2">
                        {formatWeatherValue(
                          day.precipitation,
                          precipitationUnit,
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
}

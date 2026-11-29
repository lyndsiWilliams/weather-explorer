import { lazy, Suspense, useMemo, useState, type ReactNode } from "react";
import {
  CellApiModule,
  CellStyleModule,
  ClientSideRowModelApiModule,
  ClientSideRowModelModule,
  ColumnApiModule,
  NumberFilterModule,
  RenderApiModule,
  RowApiModule,
  TextFilterModule,
  type ColDef,
  type ICellRendererParams,
  type ValueFormatterParams,
} from "ag-grid-community";
import { AgGridProvider, AgGridReact } from "ag-grid-react";
import type {
  ForecastResponse,
  NullableNumber,
  WeatherUnits,
} from "../../api/types";
import { getWeatherCondition } from "../../api/weatherCodes";
import { formatObservationTimes } from "../../lib/observationTime";
import { toHourlyRows } from "../../lib/transform";
import { formatWeatherValue } from "./formatWeatherValue";
import { WeatherConditionIcon } from "./WeatherIcon";

const TemperatureTimeline = lazy(() =>
  import("./TemperatureTimeline").then(({ TemperatureTimeline }) => ({
    default: TemperatureTimeline,
  })),
);

interface WeatherDetailsProps {
  dataStatus?: ReactNode;
  forecast: ForecastResponse;
  units: WeatherUnits;
  isSynthetic?: boolean;
  onNavigateToClimate: () => void;
}

interface DetailsRow {
  time: string;
  period: string;
  temperature: NullableNumber;
  humidity: NullableNumber;
  precipitation: NullableNumber;
  windSpeed: NullableNumber;
  condition: string;
  weatherCode: NullableNumber;
}

type ColumnKey = Exclude<keyof DetailsRow, "weatherCode">;
const modules = [
  ClientSideRowModelModule,
  TextFilterModule,
  NumberFilterModule,
  CellApiModule,
  CellStyleModule,
  ColumnApiModule,
  RenderApiModule,
  RowApiModule,
  ClientSideRowModelApiModule,
];
const columns: { key: ColumnKey; label: string }[] = [
  { key: "time", label: "Time" },
  { key: "period", label: "Past / Forecast" },
  { key: "temperature", label: "Temperature" },
  { key: "humidity", label: "Humidity" },
  { key: "precipitation", label: "Precipitation" },
  { key: "windSpeed", label: "Wind speed" },
  { key: "condition", label: "Conditions" },
];

function ConditionCell({
  data,
  value,
}: ICellRendererParams<DetailsRow, string>) {
  return data ? <WeatherConditionIcon code={data.weatherCode} inGrid /> : value;
}

export function WeatherDetails({
  dataStatus,
  forecast,
  units,
  isSynthetic = false,
  onNavigateToClimate,
}: WeatherDetailsProps) {
  const [open, setOpen] = useState(false);
  const [hiddenColumns, setHiddenColumns] = useState<ColumnKey[]>([]);
  const { hourly } = forecast;
  const currentTime = forecast.current.time;
  const rows: DetailsRow[] = useMemo(
    () =>
      toHourlyRows(hourly).map((hour) => ({
        // Both timestamps use the same fixed offset, so they sort chronologically.
        time: hour.time,
        period: hour.time < currentTime ? "Past" : "Forecast",
        temperature: hour.temperature,
        humidity: hour.humidity,
        precipitation: hour.precipitation,
        windSpeed: hour.windSpeed,
        condition: getWeatherCondition(hour.weatherCode).label,
        weatherCode: hour.weatherCode,
      })),
    [hourly, currentTime],
  );
  const formatTime = (time: string) =>
    formatObservationTimes(
      time,
      forecast.utc_offset_seconds,
      forecast.timezone,
      forecast.timezone,
    )?.cityTime ?? "Time unavailable";
  const numberColumn = (
    field: "temperature" | "humidity" | "precipitation" | "windSpeed",
    headerName: string,
    unit: string,
  ): ColDef<DetailsRow> => ({
    field,
    headerName,
    filter: "agNumberColumnFilter",
    valueFormatter: (
      params: ValueFormatterParams<DetailsRow, NullableNumber>,
    ) => formatWeatherValue(params.value ?? null, unit),
    hide: hiddenColumns.includes(field),
  });
  const columnDefs: ColDef<DetailsRow>[] = [
    {
      field: "time",
      headerName: "Time",
      minWidth: 220,
      filter: "agTextColumnFilter",
      hide: hiddenColumns.includes("time"),
      valueFormatter: (params) => formatTime(params.value),
      filterValueGetter: (params) => formatTime(params.data?.time ?? ""),
    },
    {
      field: "period",
      headerName: "Past / Forecast",
      filter: "agTextColumnFilter",
      hide: hiddenColumns.includes("period"),
    },
    numberColumn(
      "temperature",
      "Temperature",
      units.temperature === "fahrenheit" ? "°F" : "°C",
    ),
    numberColumn("humidity", "Humidity", "%"),
    numberColumn(
      "precipitation",
      "Precipitation",
      units.precipitation === "inch" ? "in" : "mm",
    ),
    numberColumn(
      "windSpeed",
      "Wind speed",
      units.windSpeed === "mph" ? "mph" : "km/h",
    ),
    {
      field: "condition",
      headerName: "Conditions",
      filter: "agTextColumnFilter",
      cellRenderer: ConditionCell,
      cellStyle: { textAlign: "center" },
      headerClass: "[&_.ag-header-cell-label]:justify-center",
      suppressKeyboardEvent: ({ event }) => {
        if (
          event.key !== "Enter" ||
          !(event.target instanceof HTMLElement) ||
          event.target.getAttribute("role") !== "gridcell"
        ) {
          return false;
        }
        const button = event.target.querySelector("button");
        if (!button) return false;
        event.preventDefault();
        button.focus();
        return true;
      },
      hide: hiddenColumns.includes("condition"),
    },
  ];

  return (
    <section
      aria-labelledby="weather-details-heading"
      className="mt-6 rounded-md border border-slate-200 bg-white p-5"
    >
      <h2
        className="text-xl font-semibold text-slate-900"
        id="weather-details-heading"
      >
        Hourly weather details
      </h2>
      {dataStatus}
      <p className="mt-2 mb-4 text-sm text-slate-600">
        Hourly data covers the past 30 days plus up to 16 forecast days (about
        46 days in total).{" "}
        {isSynthetic
          ? !dataStatus &&
            "These values are synthetic demo data, not weather measurements. "
          : "Earlier values are historical forecasts, not observed measurements. "}
        Data older than this will be covered by the{" "}
        <button
          className="cursor-pointer font-medium text-sky-800 underline underline-offset-2 hover:text-sky-900 focus-visible:outline-2 focus-visible:outline-sky-700"
          onClick={onNavigateToClimate}
          type="button"
        >
          Climate Explorer
        </button>{" "}
        tab. Times are shown in {forecast.timezone}.
      </p>
      <Suspense
        fallback={
          <p className="mt-4 text-sm text-slate-600" role="status">
            Loading temperature chart...
          </p>
        }
      >
        <TemperatureTimeline
          forecast={forecast}
          temperatureUnit={units.temperature}
          isSynthetic={isSynthetic}
        />
      </Suspense>
      <details
        className="mt-4"
        onToggle={(event) => setOpen(event.currentTarget.open)}
      >
        <summary className="cursor-pointer font-medium text-sky-800 focus-visible:outline-2 focus-visible:outline-sky-700">
          Show hourly details
        </summary>
        {open &&
          (rows.length === 0 ? (
            <p className="mt-3 text-slate-600">No hourly details available.</p>
          ) : (
            <>
              <fieldset className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
                <legend className="mb-2 text-sm font-medium">
                  Visible columns
                </legend>
                {columns.map((column) => (
                  <label
                    className="flex items-center gap-1 text-sm"
                    key={column.key}
                  >
                    <input
                      checked={!hiddenColumns.includes(column.key)}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        setHiddenColumns((previous) =>
                          checked
                            ? previous.filter((key) => key !== column.key)
                            : [...previous, column.key],
                        );
                      }}
                      type="checkbox"
                    />
                    {column.label}
                  </label>
                ))}
              </fieldset>
              <p className="mt-3 text-sm text-slate-600">
                Sort or filter columns. Hover, tap, or press Enter on a
                condition for details.
              </p>
              <div className="mt-3 h-[30rem] w-full">
                <AgGridProvider modules={modules}>
                  <AgGridReact<DetailsRow>
                    animateRows={false}
                    rowData={rows}
                    columnDefs={columnDefs}
                    ensureDomOrder
                    defaultColDef={{
                      sortable: true,
                      floatingFilter: true,
                      minWidth: 125,
                      flex: 1,
                    }}
                    onGridReady={(event) => {
                      event.api.setGridAriaProperty(
                        "label",
                        "Hourly weather details",
                      );
                    }}
                  />
                </AgGridProvider>
              </div>
            </>
          ))}
      </details>
    </section>
  );
}

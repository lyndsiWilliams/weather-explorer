import { useQueries, type UseQueryResult } from "@tanstack/react-query";
import {
  CellApiModule,
  CellStyleModule,
  ClientSideRowModelApiModule,
  ClientSideRowModelModule,
  ColumnApiModule,
  NumberFilterModule,
  QuickFilterModule,
  RenderApiModule,
  RowApiModule,
  TextFilterModule,
  type ColDef,
  type GridApi,
} from "ag-grid-community";
import { AgGridProvider, AgGridReact } from "ag-grid-react";
import { lazy, Suspense, useMemo, useRef, useState } from "react";
import { fetchArchive, OpenMeteoApiError } from "../../api/openMeteo";
import type { GeocodingResult, WeatherUnits } from "../../api/types";
import { retryDelay, shouldRetryRequest } from "../../api/queryRetry";
import { areSameCity, getCityLabel } from "../../lib/city";
import { CitySearch } from "../search/CitySearch";
import { formatWeatherValue } from "../weather/formatWeatherValue";
import {
  CLIMATE_MIN_DATE,
  getClimateDatePickerBounds,
  getClimateDateRange,
  getClimateUnits,
  getYesterdayDate,
  MAX_COMPARISON_CITIES,
  toClimateRows,
  validateClimateDateRange,
  type ClimateDateRange,
  type ClimateRangePreset,
  type ClimateRow,
} from "./climateData";
import { getVisibleClimateRows, setClimateDateFilter } from "./climateGrid";

const ClimateCharts = lazy(() =>
  import("./ClimateCharts").then(({ ClimateCharts }) => ({
    default: ClimateCharts,
  })),
);

const ARCHIVE_STALE_TIME_MS = 24 * 60 * 60 * 1000;
const modules = [
  ClientSideRowModelModule,
  TextFilterModule,
  NumberFilterModule,
  QuickFilterModule,
  CellApiModule,
  CellStyleModule,
  ColumnApiModule,
  RenderApiModule,
  RowApiModule,
  ClientSideRowModelApiModule,
];

interface ClimateExplorerProps {
  city: GeocodingResult;
  units: WeatherUnits;
  savedCities: GeocodingResult[];
}

interface ClimateQueryData {
  rows: ClimateRow[];
  processingTimeMs: number;
}

function combineClimateQueries(
  queries: readonly UseQueryResult<ClimateQueryData>[],
) {
  return {
    queries,
    rows: queries.flatMap((query) => query.data?.rows ?? []),
  };
}

const numberColumn = (
  field: "high" | "low" | "precipitation",
  headerName: string,
  unit: string,
): ColDef<ClimateRow> => ({
  field,
  headerName,
  filter: "agNumberColumnFilter",
  valueFormatter: (params) => formatWeatherValue(params.value ?? null, unit),
});

export function ClimateExplorer({
  city,
  units,
  savedCities,
}: ClimateExplorerProps) {
  const [additionalCities, setAdditionalCities] = useState<GeocodingResult[]>(
    [],
  );
  const [searchKey, setSearchKey] = useState(0);
  const [selectionMessage, setSelectionMessage] = useState<string | null>(null);
  const [rangePreset, setRangePreset] = useState<ClimateRangePreset>("1");
  const [dateRange, setDateRange] = useState<ClimateDateRange>(() =>
    getClimateDateRange("1"),
  );
  const [quickFilter, setQuickFilter] = useState("");
  const [filteredRows, setFilteredRows] = useState<ClimateRow[] | null>(null);
  const [chartDate, setChartDate] = useState<string | null>(null);
  const gridApiRef = useRef<GridApi<ClimateRow> | null>(null);
  const savedCitiesSummaryRef = useRef<HTMLElement>(null);
  const latestDate = getYesterdayDate();
  const datePickerBounds = getClimateDatePickerBounds(dateRange, latestDate);
  const rangeError = validateClimateDateRange(dateRange, latestDate);
  const cities = useMemo(
    () =>
      [
        city,
        ...additionalCities.filter(
          (otherCity) => !areSameCity(otherCity, city),
        ),
      ].slice(0, MAX_COMPARISON_CITIES),
    [additionalCities, city],
  );
  const availableSavedCities = savedCities.filter(
    (savedCity) =>
      !cities.some((comparedCity) => areSameCity(comparedCity, savedCity)),
  );
  const { queries, rows } = useQueries({
    queries: cities.map((comparisonCity) => ({
      queryKey: [
        "climate-archive",
        comparisonCity.id,
        comparisonCity.latitude,
        comparisonCity.longitude,
        dateRange.startDate,
        dateRange.endDate,
        units,
      ],
      queryFn: async ({ signal }): Promise<ClimateQueryData> => {
        const archive = await fetchArchive(
          {
            latitude: comparisonCity.latitude,
            longitude: comparisonCity.longitude,
            startDate: dateRange.startDate,
            endDate: dateRange.endDate,
            units,
          },
          signal,
        );
        const startedAt = performance.now();
        const rows = toClimateRows(comparisonCity, archive);
        return { rows, processingTimeMs: performance.now() - startedAt };
      },
      enabled: rangeError === null,
      staleTime: ARCHIVE_STALE_TIME_MS,
      retry: shouldRetryRequest,
      retryDelay,
    })),
    combine: combineClimateQueries,
  });
  const chartRows = useMemo(
    () =>
      (filteredRows ?? rows).filter(
        (row) => chartDate === null || row.date === chartDate,
      ),
    [chartDate, filteredRows, rows],
  );
  const errors = queries.filter((query) => query.isError);
  const totalRows = rows.length;
  const visibleRowCount = filteredRows?.length ?? totalRows;
  const processingTimeMs = queries.reduce(
    (total, query) => total + (query.data?.processingTimeMs ?? 0),
    0,
  );
  const { temperature, precipitation } = getClimateUnits(units);
  const columnDefs = useMemo<ColDef<ClimateRow>[]>(
    () => [
      {
        field: "cityName",
        headerName: "City",
        pinned: "left",
        filter: "agTextColumnFilter",
        minWidth: 180,
      },
      {
        field: "date",
        headerName: "Date",
        filter: "agTextColumnFilter",
        sort: "desc",
        minWidth: 140,
      },
      numberColumn("high", "High", temperature),
      numberColumn("low", "Low", temperature),
      numberColumn("precipitation", "Precipitation", precipitation),
    ],
    [precipitation, temperature],
  );

  function updateVisibleRows(api: GridApi<ClimateRow>) {
    const filteredNodes: { data?: ClimateRow }[] = [];
    api.forEachNodeAfterFilter((node) => filteredNodes.push(node));
    const visibleRows = getVisibleClimateRows(filteredNodes);
    setFilteredRows((previous) => {
      if (
        previous !== null &&
        previous.length === visibleRows.length &&
        previous.every((row, index) => row === visibleRows[index])
      ) {
        return previous;
      }

      return visibleRows;
    });
  }

  function selectComparisonCity(comparisonCity: GeocodingResult) {
    setSelectionMessage(null);
    if (cities.some((selected) => areSameCity(selected, comparisonCity))) {
      setSelectionMessage(
        `${getCityLabel(comparisonCity)} is already in the comparison.`,
      );
    } else {
      setAdditionalCities((previous) => [...previous, comparisonCity]);
    }
    setSearchKey((previous) => previous + 1);
  }

  function removeComparisonCity(cityId: number) {
    setAdditionalCities((previous) =>
      previous.filter((selected) => selected.id !== cityId),
    );
    setSelectionMessage(null);
  }

  function updateRangePreset(value: string) {
    if (value === "1" || value === "5" || value === "10" || value === "20") {
      setRangePreset(value);
      setDateRange(getClimateDateRange(value));
    } else if (value === "custom") {
      setRangePreset(value);
    }
  }

  function updateCustomDate(field: keyof ClimateDateRange, value: string) {
    setRangePreset("custom");
    setDateRange((previous) => ({ ...previous, [field]: value }));
  }

  function filterGridByDate(date: string) {
    if (!rows.some((row) => row.date === date)) {
      return;
    }

    setChartDate(date);
    setClimateDateFilter(gridApiRef.current, date);
  }

  function clearChartDate() {
    setChartDate(null);
    setClimateDateFilter(gridApiRef.current, null);
  }

  return (
    <section
      aria-labelledby="climate-explorer-heading"
      className="mt-6 rounded-md border border-slate-200 bg-white p-5"
    >
      <h2
        className="text-xl font-semibold text-slate-900"
        id="climate-explorer-heading"
      >
        Climate Explorer
      </h2>
      <p className="mt-2 text-sm text-slate-600">
        Compare daily historical weather for up to five cities. The selected
        city is pinned in the comparison.
      </p>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="climate-cities-heading">
          <h3
            className="text-base font-semibold text-slate-900"
            id="climate-cities-heading"
          >
            Compared cities ({cities.length}/{MAX_COMPARISON_CITIES})
          </h3>
          <ul aria-label="Compared cities" className="mt-2 space-y-2">
            {cities.map((comparisonCity, index) => (
              <li
                className="flex items-center justify-between gap-3 rounded-md bg-slate-50 px-3 py-2"
                key={`${comparisonCity.id}-${comparisonCity.latitude}-${comparisonCity.longitude}`}
              >
                <span>
                  {getCityLabel(comparisonCity)}
                  {index === 0 && (
                    <span className="ml-2 text-sm text-slate-600">
                      (pinned)
                    </span>
                  )}
                </span>
                {index > 0 && (
                  <button
                    className="cursor-pointer rounded px-2 py-1 text-sm font-medium text-sky-800 hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-sky-700"
                    onClick={() => removeComparisonCity(comparisonCity.id)}
                    type="button"
                  >
                    Remove {comparisonCity.name}
                  </button>
                )}
              </li>
            ))}
          </ul>
          {savedCities.length > 0 && (
            <details className="mt-4">
              <summary
                className="cursor-pointer text-sm font-medium text-sky-800 focus-visible:outline-2 focus-visible:outline-sky-700"
                ref={savedCitiesSummaryRef}
              >
                Add saved cities to comparison
              </summary>
              {availableSavedCities.length === 0 ? (
                <p className="mt-2 text-sm text-slate-600">
                  All saved cities are already in the comparison.
                </p>
              ) : (
                <>
                  {cities.length >= MAX_COMPARISON_CITIES && (
                    <p className="mt-2 text-sm text-slate-600">
                      Remove a compared city to add another.
                    </p>
                  )}
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {availableSavedCities.map((savedCity) => (
                      <li key={savedCity.id}>
                        <button
                          aria-label={`Add ${getCityLabel(savedCity)} to comparison`}
                          className="cursor-pointer rounded border border-slate-300 px-2 py-1 text-sm text-sky-800 hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
                          disabled={cities.length >= MAX_COMPARISON_CITIES}
                          onClick={() => {
                            savedCitiesSummaryRef.current?.focus();
                            selectComparisonCity(savedCity);
                          }}
                          type="button"
                        >
                          {getCityLabel(savedCity)}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </details>
          )}
          {cities.length < MAX_COMPARISON_CITIES && (
            <div className="mt-4">
              <CitySearch
                key={searchKey}
                onSelect={selectComparisonCity}
                selectedCity={null}
              />
            </div>
          )}
          {selectionMessage && (
            <p className="mt-2 text-sm text-slate-700" role="status">
              {selectionMessage}
            </p>
          )}
        </section>

        <section aria-labelledby="climate-range-heading">
          <h3
            className="text-base font-semibold text-slate-900"
            id="climate-range-heading"
          >
            Date range
          </h3>
          <label
            className="mt-2 block text-sm font-medium text-slate-700"
            htmlFor="climate-range-preset"
          >
            Preset
          </label>
          <select
            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2"
            id="climate-range-preset"
            onChange={(event) => updateRangePreset(event.currentTarget.value)}
            value={rangePreset}
          >
            <option value="1">Past year</option>
            <option value="5">Past 5 years</option>
            <option value="10">Past 10 years</option>
            <option value="20">Past 20 years</option>
            <option value="custom">Custom range</option>
          </select>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <label
                className="block text-sm font-medium text-slate-700"
                htmlFor="climate-start-date"
              >
                Start date
              </label>
              <input
                className="mt-1 w-full rounded-md border border-slate-300 px-2 py-2"
                id="climate-start-date"
                max={datePickerBounds.startMax}
                min={datePickerBounds.startMin}
                onChange={(event) =>
                  updateCustomDate("startDate", event.currentTarget.value)
                }
                type="date"
                value={dateRange.startDate}
              />
            </div>
            <div>
              <label
                className="block text-sm font-medium text-slate-700"
                htmlFor="climate-end-date"
              >
                End date
              </label>
              <input
                className="mt-1 w-full rounded-md border border-slate-300 px-2 py-2"
                id="climate-end-date"
                max={datePickerBounds.endMax}
                min={datePickerBounds.endMin}
                onChange={(event) =>
                  updateCustomDate("endDate", event.currentTarget.value)
                }
                type="date"
                value={dateRange.endDate}
              />
            </div>
          </div>
          {rangeError ? (
            <p className="mt-2 text-sm text-red-700" role="alert">
              {rangeError}
            </p>
          ) : (
            <p className="mt-2 text-sm text-slate-600">
              Archive data is available from {CLIMATE_MIN_DATE} through{" "}
              {latestDate}. Custom ranges can span up to 20 years.
            </p>
          )}
        </section>
      </div>

      <section aria-labelledby="climate-status-heading" className="mt-5">
        <h3
          className="text-base font-semibold text-slate-900"
          id="climate-status-heading"
        >
          Archive requests
        </h3>
        <ul aria-label="Archive request status" className="mt-2 space-y-2">
          {cities.map((comparisonCity, index) => {
            const query = queries[index];
            return (
              <li
                className="flex flex-wrap items-center justify-between gap-2 text-sm"
                key={`${comparisonCity.id}-${comparisonCity.latitude}-${comparisonCity.longitude}`}
              >
                <span>{getCityLabel(comparisonCity)}</span>
                {rangeError ? (
                  <span className="text-slate-600">
                    Waiting for a valid date range.
                  </span>
                ) : query.status === "pending" ? (
                  <span role="status">Loading archive data...</span>
                ) : query.status === "error" ? (
                  <span className="flex items-center gap-2">
                    <span className="text-red-700" role="alert">
                      {query.error instanceof OpenMeteoApiError &&
                      query.error.status === 429
                        ? query.error.message
                        : "Historical data could not be loaded."}
                    </span>
                    <button
                      className="cursor-pointer rounded px-2 py-1 font-medium text-sky-800 hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-sky-700"
                      onClick={() => {
                        void query.refetch();
                      }}
                      type="button"
                    >
                      Retry
                    </button>
                  </span>
                ) : (
                  <span>
                    {query.data.rows.length.toLocaleString()} daily records
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {errors.length > 0 && totalRows > 0 && (
        <p className="mt-3 text-sm text-amber-800" role="status">
          Some city archives could not be loaded; successful results remain
          available.
        </p>
      )}
      {!rangeError &&
        !queries.some((query) => query.isPending) &&
        errors.length === 0 &&
        totalRows === 0 && (
          <p className="mt-4 text-slate-600" role="status">
            No archived daily data was returned for this date range.
          </p>
        )}

      {totalRows > 0 && (
        <>
          <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <label
                className="block text-sm font-medium text-slate-700"
                htmlFor="climate-quick-filter"
              >
                Filter climate records
              </label>
              <input
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 sm:w-80"
                id="climate-quick-filter"
                onChange={(event) => setQuickFilter(event.currentTarget.value)}
                type="search"
                value={quickFilter}
              />
            </div>
            <p className="text-sm text-slate-600" aria-live="polite">
              Showing {visibleRowCount.toLocaleString()} of{" "}
              {totalRows.toLocaleString()} daily records. Prepared in{" "}
              {processingTimeMs.toFixed(1)} ms.
            </p>
          </div>
          {chartDate && (
            <div className="mt-3 flex items-center gap-3">
              <p className="text-sm text-slate-600">
                Charts filtered to {chartDate}.
              </p>
              <button
                className="cursor-pointer text-sm font-medium text-sky-800 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-sky-700"
                onClick={clearChartDate}
                type="button"
              >
                Clear chart date filter
              </button>
            </div>
          )}
          <Suspense
            fallback={
              <p className="mt-3 text-sm text-slate-600" role="status">
                Loading climate charts...
              </p>
            }
          >
            <ClimateCharts
              onDateSelect={filterGridByDate}
              rows={chartRows}
              units={units}
            />
          </Suspense>
          <div className="mt-4 h-[32rem] w-full">
            <AgGridProvider modules={modules}>
              <AgGridReact<ClimateRow>
                animateRows={false}
                columnDefs={columnDefs}
                defaultColDef={{
                  sortable: true,
                  floatingFilter: true,
                  minWidth: 125,
                  flex: 1,
                }}
                ensureDomOrder
                onFilterChanged={(event) => updateVisibleRows(event.api)}
                onGridReady={(event) => {
                  gridApiRef.current = event.api;
                  event.api.setGridAriaProperty(
                    "label",
                    "Historical climate records",
                  );
                  updateVisibleRows(event.api);
                }}
                onRowDataUpdated={(event) => updateVisibleRows(event.api)}
                quickFilterText={quickFilter}
                rowData={rows}
              />
            </AgGridProvider>
          </div>
          <a
            className="mt-3 inline-block text-sm text-sky-800 underline underline-offset-2 hover:text-sky-900 focus-visible:outline-2 focus-visible:outline-sky-700"
            href="https://open-meteo.com/"
            rel="noreferrer"
            target="_blank"
          >
            Historical weather data by Open-Meteo
          </a>
        </>
      )}
    </section>
  );
}

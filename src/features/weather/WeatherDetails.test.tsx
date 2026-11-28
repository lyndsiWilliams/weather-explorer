import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { getGridApi } from "ag-grid-community";
import { describe, expect, it } from "vitest";
import type { ForecastResponse } from "../../api/types";
import { unitSystems } from "../settings/unitSettingsStore";
import { WeatherDetails } from "./WeatherDetails";

const forecast: ForecastResponse = {
  timezone: "UTC",
  utc_offset_seconds: 0,
  current: {
    time: "2024-07-12T08:30",
    temperature_2m: 72,
    apparent_temperature: 74,
    relative_humidity_2m: 50,
    precipitation: 0,
    weather_code: 0,
    wind_speed_10m: 5,
    is_day: 1,
  },
  hourly: {
    time: ["2024-07-12T08:00", "2024-07-12T09:00"],
    temperature_2m: [72, null],
    relative_humidity_2m: [50, 0],
    precipitation: [0.1, null],
    precipitation_probability: [0, 0],
    weather_code: [0, 61],
    wind_speed_10m: [5, null],
  },
  daily: {
    time: [],
    weather_code: [],
    temperature_2m_max: [],
    temperature_2m_min: [],
    precipitation_sum: [],
    precipitation_probability_max: [],
    sunrise: [],
    sunset: [],
  },
};

describe("WeatherDetails", () => {
  it("shows past and future rows, missing values, units, and column visibility", async () => {
    const { rerender } = render(
      <WeatherDetails forecast={forecast} units={unitSystems.imperial} />,
    );
    const toggle = screen.getByText("Show hourly details");
    const details = toggle.closest("details");
    expect(details).not.toHaveAttribute("open");
    fireEvent.click(toggle);
    expect(details).toHaveAttribute("open");
    const grid = await screen.findByRole("grid", {
      name: "Hourly weather details",
    });
    // jsdom has no layout, so inspect the grid's row model instead of virtualized cells.
    const api = getGridApi(grid.closest(".ag-root-wrapper"));
    if (!api) throw new Error("Grid API not found");
    const first = api.getDisplayedRowAtIndex(0);
    const second = api.getDisplayedRowAtIndex(1);
    if (!first || !second) throw new Error("Expected hourly rows");
    const value = (rowNode: typeof first, colKey: string) =>
      api.getCellValue({ rowNode, colKey, useFormatter: true });
    expect(value(first, "period")).toBe("Past");
    expect(value(second, "period")).toBe("Forecast");
    expect(value(first, "temperature")).toBe("72 °F");
    expect(value(first, "precipitation")).toBe("0.1 in");
    expect(value(first, "windSpeed")).toBe("5 mph");
    expect(value(second, "temperature")).toBe("Unavailable");
    expect(value(first, "condition")).toBe("Clear sky");
    expect(value(second, "condition")).toBe("Rain");
    expect(value(first, "time")).toContain("(UTC)");

    await act(async () => {
      await api.setColumnFilterModel("period", {
        filterType: "text",
        type: "equals",
        filter: "Forecast",
      });
      api.onFilterChanged();
    });
    expect(api.getDisplayedRowCount()).toBe(1);
    expect(api.getDisplayedRowAtIndex(0)?.data.period).toBe("Forecast");
    await act(async () => {
      await api.setColumnFilterModel("period", null);
      api.onFilterChanged();
      api.applyColumnState({
        state: [{ colId: "time", sort: "desc" }],
      });
    });
    expect(api.getDisplayedRowAtIndex(0)?.data.period).toBe("Forecast");
    await act(async () => {
      await api.setColumnFilterModel("time", {
        filterType: "text",
        type: "contains",
        filter: "(UTC)",
      });
      api.onFilterChanged();
    });
    expect(api.getDisplayedRowCount()).toBe(2);

    fireEvent.click(screen.getByRole("checkbox", { name: "Humidity" }));
    await waitFor(() =>
      expect(api.getColumn("humidity")?.isVisible()).toBe(false),
    );
    fireEvent.click(screen.getByRole("checkbox", { name: "Humidity" }));
    await waitFor(() =>
      expect(api.getColumn("humidity")?.isVisible()).toBe(true),
    );

    rerender(<WeatherDetails forecast={forecast} units={unitSystems.metric} />);
    await waitFor(() => expect(value(first, "temperature")).toBe("72 °C"));
    expect(value(first, "precipitation")).toBe("0.1 mm");
    expect(value(first, "windSpeed")).toBe("5 km/h");
    fireEvent.click(toggle);
    expect(details).not.toHaveAttribute("open");
    await waitFor(() =>
      expect(screen.queryByRole("grid")).not.toBeInTheDocument(),
    );
  });

  it("shows an empty state when the API returns no hourly rows", async () => {
    render(
      <WeatherDetails
        forecast={{
          ...forecast,
          hourly: { ...forecast.hourly, time: [] },
        }}
        units={unitSystems.imperial}
      />,
    );
    fireEvent.click(screen.getByText("Show hourly details"));
    expect(
      await screen.findByText("No hourly details available."),
    ).toBeVisible();
  });

  it("reports unavailable times if the timezone is invalid", async () => {
    render(
      <WeatherDetails
        forecast={{ ...forecast, timezone: "invalid" }}
        units={unitSystems.imperial}
      />,
    );
    fireEvent.click(screen.getByText("Show hourly details"));
    const grid = await screen.findByRole("grid");
    const api = getGridApi(grid.closest(".ag-root-wrapper"));
    if (!api) throw new Error("Grid API not found");
    const rowNode = api.getDisplayedRowAtIndex(0);
    if (!rowNode) throw new Error("Expected an hourly row");
    expect(
      api.getCellValue({ rowNode, colKey: "time", useFormatter: true }),
    ).toBe("Time unavailable");
  });

  it("uses an unavailable time when the grid requests a filter value without row data", async () => {
    render(<WeatherDetails forecast={forecast} units={unitSystems.imperial} />);
    fireEvent.click(screen.getByText("Show hourly details"));
    const grid = await screen.findByRole("grid");
    const api = getGridApi(grid.closest(".ag-root-wrapper"));
    if (!api) throw new Error("Grid API not found");
    const column = api.getColumn("time");
    if (!column) throw new Error("Time column not found");
    const colDef = column.getColDef();
    const filterValueGetter = colDef.filterValueGetter;
    if (typeof filterValueGetter !== "function") {
      throw new Error("Time filter value getter not found");
    }

    expect(
      filterValueGetter({
        api,
        context: undefined,
        column,
        colDef,
        node: null,
        data: undefined,
        getValue: () => undefined,
      }),
    ).toBe("Time unavailable");
  });
});

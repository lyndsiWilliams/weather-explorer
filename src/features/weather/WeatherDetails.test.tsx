import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { getGridApi } from "ag-grid-community";
import { describe, expect, it, vi } from "vitest";
import type { ForecastResponse } from "../../api/types";
import { unitSystems } from "../settings/unitSettingsStore";
import { WeatherDetails } from "./WeatherDetails";

vi.mock("./TemperatureTimeline", () => ({
  TemperatureTimeline: ({
    forecast: chartForecast,
    temperatureUnit,
  }: {
    forecast: ForecastResponse;
    temperatureUnit: string;
  }) => (
    <div
      data-current-time={chartForecast.current.time}
      data-temperature-unit={temperatureUnit}
      data-testid="temperature-timeline"
    />
  ),
}));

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

const navigateToClimate = () => undefined;

describe("WeatherDetails", () => {
  it("labels synthetic data when no shared status is provided", () => {
    // arrange & act
    render(
      <WeatherDetails
        forecast={forecast}
        units={unitSystems.metric}
        isSynthetic
        onNavigateToClimate={navigateToClimate}
      />,
    );

    // assert
    expect(
      screen.getByText(/These values are synthetic demo data/),
    ).toBeVisible();
  });

  it("explains the history and forecast coverage", () => {
    // arrange & act
    render(
      <WeatherDetails
        forecast={forecast}
        units={unitSystems.metric}
        onNavigateToClimate={navigateToClimate}
      />,
    );

    // assert
    expect(
      screen.getByText(
        /past 30 days plus up to 16 forecast days \(about 46 days in total\)/,
      ),
    ).toBeVisible();
  });

  it("loads the hourly chart with the selected temperature unit", async () => {
    // arrange & act
    render(
      <WeatherDetails
        forecast={forecast}
        units={unitSystems.metric}
        onNavigateToClimate={navigateToClimate}
      />,
    );
    const chart = await screen.findByTestId("temperature-timeline");

    // assert
    expect(chart).toHaveAttribute("data-current-time", forecast.current.time);
    expect(chart).toHaveAttribute("data-temperature-unit", "celsius");
  });

  it("requests navigation to the Climate Explorer tab", () => {
    // arrange
    const onNavigateToClimate = vi.fn();
    render(
      <WeatherDetails
        forecast={forecast}
        units={unitSystems.metric}
        onNavigateToClimate={onNavigateToClimate}
      />,
    );

    // act
    fireEvent.click(screen.getByRole("button", { name: "Climate Explorer" }));

    // assert
    expect(onNavigateToClimate).toHaveBeenCalledTimes(1);
  });

  it("shows past and future rows, missing values, units, and column visibility", async () => {
    //arrange
    const { rerender } = render(
      <WeatherDetails
        forecast={forecast}
        units={unitSystems.imperial}
        onNavigateToClimate={navigateToClimate}
      />,
    );
    const toggle = screen.getByText("Show hourly details");
    const details = toggle.closest("details");

    //act
    const initiallyClosed = details?.open === false;
    fireEvent.click(toggle);
    const isOpen = details?.open === true;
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
    const initialValues = {
      firstPeriod: value(first, "period"),
      secondPeriod: value(second, "period"),
      temperature: value(first, "temperature"),
      precipitation: value(first, "precipitation"),
      windSpeed: value(first, "windSpeed"),
      missingTemperature: value(second, "temperature"),
      clearCondition: value(first, "condition"),
      rainCondition: value(second, "condition"),
      time: value(first, "time"),
    };

    const conditionColumn = api.getColumn("condition");
    if (!conditionColumn) throw new Error("Condition column not found");
    const ConditionRenderer = conditionColumn.getColDef().cellRenderer;
    if (typeof ConditionRenderer !== "function") {
      throw new Error("Condition renderer not found");
    }
    const { container, rerender: rerenderCondition } = render(
      <ConditionRenderer data={first.data} value="Clear sky" />,
    );
    const clearButtonTabIndex = within(container)
      .getByRole("button", { name: "Clear sky" })
      .getAttribute("tabindex");
    const clearIconHidden = container
      .querySelector(".lucide-circle")
      ?.getAttribute("aria-hidden");
    rerenderCondition(<ConditionRenderer data={second.data} value="Rain" />);
    const rainButtonVisible = within(container).getByRole("button", {
      name: "Rain",
    }).isConnected;
    const rainIconHidden = container
      .querySelector(".lucide-cloud-rain")
      ?.getAttribute("aria-hidden");
    rerenderCondition(<ConditionRenderer data={undefined} value="Rain" />);
    const fallbackText = container.textContent;
    const fallbackHasIcon = container.querySelector("svg") !== null;

    await act(async () => {
      await api.setColumnFilterModel("condition", {
        filterType: "text",
        type: "equals",
        filter: "Rain",
      });
      api.onFilterChanged();
    });
    const conditionFilter = {
      count: api.getDisplayedRowCount(),
      condition: api.getDisplayedRowAtIndex(0)?.data.condition,
    };
    await act(async () => {
      await api.setColumnFilterModel("condition", null);
      api.onFilterChanged();
      api.applyColumnState({
        state: [{ colId: "condition", sort: "asc" }],
      });
    });
    const sortedConditions = [
      api.getDisplayedRowAtIndex(0)?.data.condition,
      api.getDisplayedRowAtIndex(1)?.data.condition,
    ];

    await act(async () => {
      await api.setColumnFilterModel("period", {
        filterType: "text",
        type: "equals",
        filter: "Forecast",
      });
      api.onFilterChanged();
    });
    const periodFilter = {
      count: api.getDisplayedRowCount(),
      period: api.getDisplayedRowAtIndex(0)?.data.period,
    };
    await act(async () => {
      await api.setColumnFilterModel("period", null);
      api.onFilterChanged();
      api.applyColumnState({
        state: [{ colId: "time", sort: "desc" }],
      });
    });
    await act(async () => {
      await api.setColumnFilterModel("time", {
        filterType: "text",
        type: "contains",
        filter: "UTC",
      });
      api.onFilterChanged();
    });
    const timeFilterCount = api.getDisplayedRowCount();

    fireEvent.click(screen.getByRole("checkbox", { name: "Humidity" }));
    await waitFor(() => {
      if (api.getColumn("humidity")?.isVisible() !== false) {
        throw new Error("Humidity column should be hidden");
      }
    });
    const humidityHidden = api.getColumn("humidity")?.isVisible() === false;
    fireEvent.click(screen.getByRole("checkbox", { name: "Humidity" }));
    await waitFor(() => {
      if (api.getColumn("humidity")?.isVisible() !== true) {
        throw new Error("Humidity column should be visible");
      }
    });
    const humidityVisible = api.getColumn("humidity")?.isVisible() === true;

    rerender(
      <WeatherDetails
        forecast={forecast}
        units={unitSystems.metric}
        onNavigateToClimate={navigateToClimate}
      />,
    );
    await waitFor(() => {
      if (value(first, "temperature") !== "72 °C") {
        throw new Error("Metric temperature should be rendered");
      }
    });
    const metricValues = {
      temperature: value(first, "temperature"),
      precipitation: value(first, "precipitation"),
      windSpeed: value(first, "windSpeed"),
    };
    fireEvent.click(toggle);
    await waitFor(() => {
      if (screen.queryByRole("grid") !== null) {
        throw new Error("Grid should be unmounted when closed");
      }
    });
    const isClosed = details?.open === false;

    //assert
    expect(initiallyClosed).toBe(true);
    expect(isOpen).toBe(true);
    expect(initialValues).toEqual({
      firstPeriod: "Past",
      secondPeriod: "Forecast",
      temperature: "72 °F",
      precipitation: "0.1 in",
      windSpeed: "5 mph",
      missingTemperature: "Unavailable",
      clearCondition: "Clear sky",
      rainCondition: "Rain",
      time: expect.stringContaining("UTC"),
    });
    expect(clearButtonTabIndex).toBe("-1");
    expect(clearIconHidden).toBe("true");
    expect(rainButtonVisible).toBe(true);
    expect(rainIconHidden).toBe("true");
    expect(fallbackText).toBe("Rain");
    expect(fallbackHasIcon).toBe(false);
    expect(conditionFilter).toEqual({ count: 1, condition: "Rain" });
    expect(sortedConditions).toEqual(["Clear sky", "Rain"]);
    expect(periodFilter).toEqual({ count: 1, period: "Forecast" });
    expect(timeFilterCount).toBe(2);
    expect(humidityHidden).toBe(true);
    expect(humidityVisible).toBe(true);
    expect(metricValues).toEqual({
      temperature: "72 °C",
      precipitation: "0.1 mm",
      windSpeed: "5 km/h",
    });
    expect(isClosed).toBe(true);
  });

  it("shows an empty state when the API returns no hourly rows", async () => {
    //arrange
    render(
      <WeatherDetails
        forecast={{
          ...forecast,
          hourly: { ...forecast.hourly, time: [] },
        }}
        units={unitSystems.imperial}
        onNavigateToClimate={navigateToClimate}
      />,
    );

    //act
    fireEvent.click(screen.getByText("Show hourly details"));

    //assert
    expect(
      await screen.findByText("No hourly details available."),
    ).toBeVisible();
  });

  it("reports unavailable times if the timezone is invalid", async () => {
    //arrange
    render(
      <WeatherDetails
        forecast={{ ...forecast, timezone: "invalid" }}
        units={unitSystems.imperial}
        onNavigateToClimate={navigateToClimate}
      />,
    );

    //act
    fireEvent.click(screen.getByText("Show hourly details"));
    const grid = await screen.findByRole("grid");
    const api = getGridApi(grid.closest(".ag-root-wrapper"));
    if (!api) throw new Error("Grid API not found");
    const rowNode = api.getDisplayedRowAtIndex(0);
    if (!rowNode) throw new Error("Expected an hourly row");

    //assert
    expect(
      api.getCellValue({ rowNode, colKey: "time", useFormatter: true }),
    ).toBe("Time unavailable");
  });

  it("lets keyboard users open a condition from a grid cell", async () => {
    //arrange
    render(
      <WeatherDetails
        forecast={forecast}
        units={unitSystems.imperial}
        onNavigateToClimate={navigateToClimate}
      />,
    );

    //act
    fireEvent.click(screen.getByText("Show hourly details"));
    const grid = await screen.findByRole("grid");
    const api = getGridApi(grid.closest(".ag-root-wrapper"));
    if (!api) throw new Error("Grid API not found");
    const node = api.getDisplayedRowAtIndex(0);
    const column = api.getColumn("condition");
    if (!node || !column) throw new Error("Condition cell not found");
    const colDef = column.getColDef();
    const suppress = colDef.suppressKeyboardEvent;
    const ConditionRenderer = colDef.cellRenderer;
    if (!suppress || typeof ConditionRenderer !== "function") {
      throw new Error("Condition keyboard handler or renderer not found");
    }

    const { container, rerender } = render(
      <div role="gridcell">
        <ConditionRenderer data={node.data} value="Clear sky" />
      </div>,
    );
    const cell = within(container).getByRole("gridcell");
    const button = within(cell).getByRole("button", { name: "Clear sky" });
    const dispatch = (target: HTMLElement | Document, key: string) => {
      let result: boolean | undefined;
      const handleKey = (event: Event) => {
        if (!(event instanceof KeyboardEvent))
          throw new Error("Expected key event");
        result = suppress({
          event,
          api,
          context: undefined,
          node,
          data: node.data,
          column,
          colDef,
          editing: false,
        });
      };
      target.addEventListener("keydown", handleKey);
      fireEvent.keyDown(target, { key });
      target.removeEventListener("keydown", handleKey);
      return result;
    };

    const arrowHandled = dispatch(cell, "ArrowRight");
    const documentHandled = dispatch(document, "Enter");
    const buttonHandled = dispatch(button, "Enter");
    const cellHandled = dispatch(cell, "Enter");
    const buttonFocused = button === document.activeElement;
    const tooltipText = await screen
      .findByRole("tooltip")
      .then((tooltip) => tooltip.textContent?.trim());

    rerender(<div role="gridcell">No condition</div>);
    const emptyCellHandled = dispatch(
      within(container).getByRole("gridcell"),
      "Enter",
    );

    //assert
    expect(arrowHandled).toBe(false);
    expect(documentHandled).toBe(false);
    expect(buttonHandled).toBe(false);
    expect(cellHandled).toBe(true);
    expect(buttonFocused).toBe(true);
    expect(tooltipText).toBe("Clear sky");
    expect(emptyCellHandled).toBe(false);
  });

  it("uses an unavailable time when the grid requests a filter value without row data", async () => {
    //arrange
    render(
      <WeatherDetails
        forecast={forecast}
        units={unitSystems.imperial}
        onNavigateToClimate={navigateToClimate}
      />,
    );

    //act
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

    const filterValue = filterValueGetter({
      api,
      context: undefined,
      column,
      colDef,
      node: null,
      data: undefined,
      getValue: () => undefined,
    });

    //assert
    expect(filterValue).toBe("Time unavailable");
  });
});

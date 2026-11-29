import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ClimateRow } from "./climateData";
import { ClimateCharts } from "./ClimateCharts";

const dispatchAction = vi.hoisted(() => vi.fn());

vi.mock("echarts-for-react/lib/core", () => ({
  default: (props: {
    option: { series?: unknown };
    role?: string;
    "aria-label"?: string;
    style?: { height?: number | string };
    onEvents?: {
      click?: (event: { name?: unknown }) => void;
    };
    onChartReady?: (chart: {
      dispatchAction: (action: {
        type: string;
        start?: number;
        end?: number;
      }) => void;
    }) => void;
  }) => {
    props.onChartReady?.({ dispatchAction });
    return (
      <div
        aria-label={props["aria-label"]}
        data-series-count={
          Array.isArray(props.option.series) ? props.option.series.length : 0
        }
        data-height={props.style?.height}
        role={props.role}
      >
        <button
          data-testid="select-chart-date"
          onClick={() => props.onEvents?.click?.({ name: "2024-01-01" })}
          type="button"
        />
        <button
          data-testid="select-non-date"
          onClick={() => props.onEvents?.click?.({ name: 7 })}
          type="button"
        />
      </div>
    );
  },
}));

const rows: ClimateRow[] = [
  {
    cityId: 1,
    cityName: "Boston",
    date: "2024-01-01",
    high: 50,
    low: 30,
    precipitation: 0.1,
  },
];

describe("ClimateCharts", () => {
  it("resets zoom and series visibility for only the selected chart", () => {
    // arrange
    dispatchAction.mockClear();
    render(
      <ClimateCharts
        onDateSelect={vi.fn()}
        rows={rows}
        units={{
          temperature: "fahrenheit",
          windSpeed: "mph",
          precipitation: "inch",
        }}
      />,
    );

    // act
    fireEvent.click(
      screen.getByRole("button", {
        name: "Reset Temperature comparison chart",
      }),
    );
    const actionsAfterTemperatureReset = dispatchAction.mock.calls.length;
    fireEvent.click(
      screen.getByRole("button", {
        name: "Reset Precipitation comparison chart",
      }),
    );

    // assert
    expect(actionsAfterTemperatureReset).toBe(2);
    expect(dispatchAction).toHaveBeenCalledTimes(4);
    expect(dispatchAction).toHaveBeenNthCalledWith(1, {
      type: "dataZoom",
      start: 0,
      end: 100,
    });
    expect(dispatchAction).toHaveBeenNthCalledWith(2, {
      type: "legendAllSelect",
    });
    expect(dispatchAction).toHaveBeenNthCalledWith(3, {
      type: "dataZoom",
      start: 0,
      end: 100,
    });
    expect(dispatchAction).toHaveBeenNthCalledWith(4, {
      type: "legendAllSelect",
    });
  });

  it("renders accessible comparison charts and selects chart dates", () => {
    // arrange
    const onDateSelect = vi.fn();
    render(
      <ClimateCharts
        onDateSelect={onDateSelect}
        rows={rows}
        units={{
          temperature: "fahrenheit",
          windSpeed: "mph",
          precipitation: "inch",
        }}
      />,
    );

    // act
    fireEvent.click(screen.getAllByTestId("select-chart-date")[0]);
    fireEvent.click(screen.getAllByTestId("select-non-date")[0]);

    // assert
    expect(
      screen.getByRole("heading", { name: "Temperature comparison" }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Precipitation comparison" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Maximize Temperature comparison" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", {
        name: "Maximize Precipitation comparison",
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("img", {
        name: /daily high and low temperatures for the selected cities/i,
      }),
    ).toHaveAttribute("data-series-count", "2");
    expect(
      screen.getByRole("img", {
        name: /daily precipitation for the selected cities/i,
      }),
    ).toHaveAttribute("data-series-count", "1");
    expect(onDateSelect).toHaveBeenCalledTimes(1);
    expect(onDateSelect).toHaveBeenCalledWith("2024-01-01");
  });

  it("shows empty states when the filtered rows contain no measurements", () => {
    // arrange & act
    render(
      <ClimateCharts
        onDateSelect={vi.fn()}
        rows={[
          {
            ...rows[0],
            high: null,
            low: null,
            precipitation: null,
          },
        ]}
        units={{
          temperature: "celsius",
          windSpeed: "kmh",
          precipitation: "mm",
        }}
      />,
    );

    // assert
    expect(
      screen.getByText(
        "No temperature data is available for the current filters.",
      ),
    ).toHaveAttribute("role", "status");
    expect(
      screen.getByText(
        "No precipitation data is available for the current filters.",
      ),
    ).toHaveAttribute("role", "status");
  });

  it("expands a comparison chart to a larger dialog view", () => {
    // arrange
    render(
      <ClimateCharts
        onDateSelect={vi.fn()}
        rows={rows}
        units={{
          temperature: "fahrenheit",
          windSpeed: "mph",
          precipitation: "inch",
        }}
      />,
    );
    const inlineChart = screen.getByRole("img", {
      name: /daily high and low temperatures for the selected cities/i,
    });

    // act
    fireEvent.click(
      screen.getByRole("button", { name: "Maximize Temperature comparison" }),
    );
    const expandedChart = within(
      screen.getByRole("dialog", { name: "Temperature comparison" }),
    ).getByRole("img", {
      name: /daily high and low temperatures for the selected cities/i,
    });

    // assert
    expect(inlineChart).toHaveAttribute("data-height", "320");
    expect(expandedChart).toHaveAttribute("data-height", "min(65vh, 42rem)");
  });

  it("expands a precipitation comparison to a larger dialog view", () => {
    // arrange
    render(
      <ClimateCharts
        onDateSelect={vi.fn()}
        rows={rows}
        units={{
          temperature: "fahrenheit",
          windSpeed: "mph",
          precipitation: "inch",
        }}
      />,
    );

    // act
    fireEvent.click(
      screen.getByRole("button", {
        name: "Maximize Precipitation comparison",
      }),
    );
    const expandedChart = within(
      screen.getByRole("dialog", { name: "Precipitation comparison" }),
    ).getByRole("img", {
      name: /daily precipitation for the selected cities/i,
    });

    // assert
    expect(expandedChart).toHaveAttribute("data-height", "min(65vh, 42rem)");
  });
});

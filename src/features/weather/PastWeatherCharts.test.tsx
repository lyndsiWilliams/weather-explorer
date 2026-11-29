import { fireEvent, render, screen, within } from "@testing-library/react";
import type { EChartsOption } from "echarts";
import { describe, expect, it, vi } from "vitest";
import type { DailyRow } from "../../lib/transform";
import { PastWeatherCharts } from "./PastWeatherCharts";
import { createPastWeatherChartOptions } from "./pastWeatherChartOptions";

vi.mock("echarts-for-react/lib/core", () => ({
  default: (props: {
    option: { series?: unknown };
    role?: string;
    "aria-label"?: string;
    style?: { height?: number | string };
  }) => (
    <div
      aria-label={props["aria-label"]}
      data-series-count={
        Array.isArray(props.option.series) ? props.option.series.length : 0
      }
      data-height={props.style?.height}
      data-testid="echarts-chart"
      role={props.role}
    />
  ),
}));

const days: DailyRow[] = [
  {
    time: "2024-07-10",
    weatherCode: 0,
    high: 70,
    low: 55,
    precipitation: 0.1,
    precipitationProbability: 0,
    sunrise: "",
    sunset: "",
  },
  {
    time: "2024-07-11",
    weatherCode: null,
    high: null,
    low: 0,
    precipitation: null,
    precipitationProbability: null,
    sunrise: "",
    sunset: "",
  },
];

function getTooltipValueFormatter(option: EChartsOption) {
  const tooltip = Array.isArray(option.tooltip)
    ? option.tooltip[0]
    : option.tooltip;
  if (typeof tooltip?.valueFormatter !== "function") {
    throw new Error("Chart tooltip value formatter not found");
  }
  return tooltip.valueFormatter;
}

function getAxisLabelFormatter(option: EChartsOption) {
  const axis = Array.isArray(option.yAxis) ? option.yAxis[0] : option.yAxis;
  if (typeof axis?.axisLabel?.formatter !== "function") {
    throw new Error("Chart axis label formatter not found");
  }
  return axis.axisLabel.formatter as (
    value: number,
    index: number,
    extra: undefined,
  ) => string;
}

describe("PastWeatherCharts", () => {
  it("labels synthetic data in the maximized chart", () => {
    // arrange
    render(
      <PastWeatherCharts
        days={days}
        temperatureUnit="fahrenheit"
        precipitationUnit="inch"
        isSynthetic
      />,
    );

    // act
    fireEvent.click(
      screen.getByRole("button", { name: "Maximize Daily temperatures" }),
    );

    // assert
    expect(
      within(screen.getByRole("dialog")).getByText(
        "Synthetic demo data, not actual weather.",
      ),
    ).toBeVisible();
  });

  it("builds temperature and precipitation series with selected units", () => {
    // arrange
    const imperial = createPastWeatherChartOptions(days, "fahrenheit", "inch");
    const metric = createPastWeatherChartOptions(days, "celsius", "mm");
    const temperatureTooltip = getTooltipValueFormatter(imperial.temperature);
    const precipitationTooltip = getTooltipValueFormatter(
      imperial.precipitation,
    );
    const temperatureAxisLabel = getAxisLabelFormatter(imperial.temperature);
    const precipitationAxisLabel = getAxisLabelFormatter(
      imperial.precipitation,
    );

    // act
    const temperatureTooltipValue = temperatureTooltip(70, 0);
    const missingTemperatureTooltipValue = temperatureTooltip(null, 1);
    const precipitationTooltipValue = precipitationTooltip(0.1, 0);
    const missingPrecipitationTooltipValue = precipitationTooltip(null, 1);
    const temperatureAxisLabelValue = temperatureAxisLabel(70, 0, undefined);
    const precipitationAxisLabelValue = precipitationAxisLabel(
      0.1,
      0,
      undefined,
    );

    // assert
    expect(imperial.temperature.xAxis).toMatchObject({
      data: expect.any(Array),
      type: "category",
    });
    expect(imperial.temperature.series).toMatchObject([
      { name: "High", data: [70, null] },
      { name: "Low", data: [55, 0] },
    ]);
    expect(imperial.temperature.yAxis).toMatchObject({
      name: "°F",
      type: "value",
    });
    expect(imperial.precipitation.series).toMatchObject([
      { name: "Precipitation", data: [0.1, null], type: "bar" },
    ]);
    expect(imperial.precipitation.yAxis).toMatchObject({ name: "in" });
    expect(metric.temperature.yAxis).toMatchObject({ name: "°C" });
    expect(metric.precipitation.yAxis).toMatchObject({ name: "mm" });
    expect(temperatureTooltipValue).toBe("70 °F");
    expect(missingTemperatureTooltipValue).toBe("Unavailable");
    expect(precipitationTooltipValue).toBe("0.1 in");
    expect(missingPrecipitationTooltipValue).toBe("Unavailable");
    expect(temperatureAxisLabelValue).toBe("70 °F");
    expect(precipitationAxisLabelValue).toBe("0.1 in");
  });

  it("renders accessible charts when values are available", () => {
    // arrange & act
    const { rerender } = render(
      <PastWeatherCharts
        days={days}
        temperatureUnit="fahrenheit"
        precipitationUnit="inch"
      />,
    );

    // assert
    expect(
      screen.getByRole("heading", { name: "Daily temperatures" }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Daily precipitation" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Maximize Daily temperatures" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Maximize Daily precipitation" }),
    ).toBeVisible();
    expect(
      screen.getByRole("img", {
        name: "Daily high and low temperatures over the past 30 days, in °F.",
      }),
    ).toHaveAttribute("data-series-count", "2");
    expect(
      screen.getByRole("img", {
        name: "Daily precipitation over the past 30 days, measured in inches.",
      }),
    ).toHaveAttribute("data-series-count", "1");

    rerender(
      <PastWeatherCharts
        days={days}
        temperatureUnit="celsius"
        precipitationUnit="mm"
      />,
    );
    expect(
      screen.getByRole("img", {
        name: "Daily high and low temperatures over the past 30 days, in °C.",
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("img", {
        name: "Daily precipitation over the past 30 days, measured in millimeters.",
      }),
    ).toBeVisible();
  });

  it("shows unavailable states if all chart values are missing", () => {
    // arrange & act
    render(
      <PastWeatherCharts
        days={days.map((day) => ({
          ...day,
          high: null,
          low: null,
          precipitation: null,
        }))}
        temperatureUnit="celsius"
        precipitationUnit="mm"
      />,
    );

    // assert
    expect(
      screen.getByText("No temperature chart data available."),
    ).toHaveAttribute("role", "status");
    expect(
      screen.getByText("No precipitation chart data available."),
    ).toHaveAttribute("role", "status");
  });

  it("expands a chart to a larger dialog view", () => {
    // arrange
    render(
      <PastWeatherCharts
        days={days}
        temperatureUnit="fahrenheit"
        precipitationUnit="inch"
      />,
    );
    const inlineChart = screen.getByRole("img", {
      name: "Daily high and low temperatures over the past 30 days, in °F.",
    });

    // act
    fireEvent.click(
      screen.getByRole("button", { name: "Maximize Daily temperatures" }),
    );
    const expandedChart = within(
      screen.getByRole("dialog", { name: "Daily temperatures" }),
    ).getByRole("img", {
      name: "Daily high and low temperatures over the past 30 days, in °F.",
    });

    // assert
    expect(inlineChart).toHaveAttribute("data-height", "300");
    expect(expandedChart).toHaveAttribute("data-height", "min(65vh, 42rem)");
  });

  it("expands the precipitation chart to a larger dialog view", () => {
    // arrange
    render(
      <PastWeatherCharts
        days={days}
        temperatureUnit="fahrenheit"
        precipitationUnit="inch"
      />,
    );

    // act
    fireEvent.click(
      screen.getByRole("button", { name: "Maximize Daily precipitation" }),
    );
    const expandedChart = within(
      screen.getByRole("dialog", { name: "Daily precipitation" }),
    ).getByRole("img", {
      name: "Daily precipitation over the past 30 days, measured in inches.",
    });

    // assert
    expect(expandedChart).toHaveAttribute("data-height", "min(65vh, 42rem)");
  });
});

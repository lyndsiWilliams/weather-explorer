import { fireEvent, render, screen, within } from "@testing-library/react";
import type { EChartsOption } from "echarts";
import { describe, expect, it, vi } from "vitest";
import type { ForecastResponse } from "../../api/types";
import { TemperatureTimeline } from "./TemperatureTimeline";
import { createTemperatureChartOption } from "./temperatureChart";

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
      data-testid="temperature-chart"
      role={props.role}
    />
  ),
}));

const forecast: ForecastResponse = {
  timezone: "America/Los_Angeles",
  utc_offset_seconds: -25200,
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
    time: ["2024-07-12T08:00", "not-a-time", "2024-07-12T09:00"],
    temperature_2m: [72, 99, null],
    relative_humidity_2m: [50, 50, 50],
    precipitation: [0, 0, 0],
    precipitation_probability: [0, 0, 0],
    weather_code: [0, 0, 0],
    wind_speed_10m: [5, 5, 5],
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

function getLineSeries(option: EChartsOption | null) {
  if (!option) {
    throw new Error("Temperature chart option not found");
  }
  const series = Array.isArray(option.series)
    ? option.series[0]
    : option.series;
  if (!series || series.type !== "line") {
    throw new Error("Temperature line series not found");
  }
  return series;
}

function getTooltipFormatter(option: EChartsOption) {
  const tooltip = Array.isArray(option.tooltip)
    ? option.tooltip[0]
    : option.tooltip;
  if (typeof tooltip?.formatter !== "function") {
    throw new Error("Temperature tooltip formatter not found");
  }
  return tooltip.formatter;
}

describe("TemperatureTimeline", () => {
  it("labels synthetic data in the maximized chart", () => {
    // arrange
    render(
      <TemperatureTimeline
        forecast={forecast}
        temperatureUnit="fahrenheit"
        isSynthetic
      />,
    );

    // act
    fireEvent.click(
      screen.getByRole("button", {
        name: "Maximize Past and forecast temperature",
      }),
    );

    // assert
    expect(
      within(screen.getByRole("dialog")).getByText(
        /Synthetic demo data, not actual weather/,
      ),
    ).toBeVisible();
  });

  it("builds a timezone-aware temperature line with a Now marker", () => {
    // arrange
    const option = createTemperatureChartOption(forecast, "fahrenheit");
    const series = getLineSeries(option);
    const time = Date.parse("2024-07-12T15:00:00Z");
    const now = Date.parse("2024-07-12T15:30:00Z");
    const formatCityTime = new Intl.DateTimeFormat(undefined, {
      timeZone: forecast.timezone,
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
    const xAxis = Array.isArray(option?.xAxis)
      ? option.xAxis[0]
      : option?.xAxis;
    const yAxis = Array.isArray(option?.yAxis)
      ? option.yAxis[0]
      : option?.yAxis;
    const tooltipFormatter = option ? getTooltipFormatter(option) : undefined;
    if (
      typeof xAxis?.axisLabel?.formatter !== "function" ||
      typeof yAxis?.axisLabel?.formatter !== "function" ||
      !tooltipFormatter
    ) {
      throw new Error("Temperature chart formatters not found");
    }

    // act
    const chartData = series.data;
    const marker = series.markLine?.data;
    const tooltip = tooltipFormatter(
      [
        {
          componentType: "series",
          componentSubType: "line",
          componentIndex: 0,
          seriesType: "line",
          seriesIndex: 0,
          seriesName: "Temperature",
          name: "",
          dataIndex: 0,
          data: [time, 72],
          value: [time, 72],
          $vars: [],
        },
      ],
      "",
      () => "",
    );
    const unavailableTooltip = tooltipFormatter(
      {
        componentType: "series",
        componentSubType: "line",
        componentIndex: 0,
        seriesType: "line",
        seriesIndex: 0,
        seriesName: "Temperature",
        name: "",
        dataIndex: 1,
        data: [time, null],
        value: [time, null],
        $vars: [],
      },
      "",
      () => "",
    );
    const emptyTooltip = tooltipFormatter([], "", () => "");
    const invalidValueTooltip = tooltipFormatter(
      {
        componentType: "series",
        componentSubType: "line",
        componentIndex: 0,
        seriesType: "line",
        seriesIndex: 0,
        seriesName: "Temperature",
        name: "",
        dataIndex: 1,
        data: 72,
        value: 72,
        $vars: [],
      },
      "",
      () => "",
    );
    const invalidTimestampTooltip = tooltipFormatter(
      {
        componentType: "series",
        componentSubType: "line",
        componentIndex: 0,
        seriesType: "line",
        seriesIndex: 0,
        seriesName: "Temperature",
        name: "",
        dataIndex: 1,
        data: ["invalid", 72],
        value: ["invalid", 72],
        $vars: [],
      },
      "",
      () => "",
    );

    // assert
    expect(chartData).toEqual([
      [time, 72],
      [Date.parse("2024-07-12T16:00:00Z"), null],
    ]);
    expect(marker).toEqual([{ name: "Now", xAxis: now }]);
    expect(series.markLine?.label?.formatter).toBe("Now");
    expect(series.markLine?.lineStyle?.type).toBe("dashed");
    expect(
      Reflect.apply(xAxis.axisLabel.formatter, undefined, [time, 0, {}]),
    ).toBe(formatCityTime.format(time));
    expect(
      Reflect.apply(yAxis.axisLabel.formatter, undefined, [72, 0, {}]),
    ).toBe("72 °F");
    expect(tooltip).toContain(formatCityTime.format(time));
    expect(tooltip).toContain("72 °F");
    expect(unavailableTooltip).toContain("Unavailable");
    expect(emptyTooltip).toBe("");
    expect(invalidValueTooltip).toBe("");
    expect(invalidTimestampTooltip).toBe("");
  });

  it("uses Celsius when formatting metric temperatures", () => {
    // arrange
    const option = createTemperatureChartOption(forecast, "celsius");
    const series = getLineSeries(option);
    const yAxis = Array.isArray(option?.yAxis)
      ? option.yAxis[0]
      : option?.yAxis;
    if (typeof yAxis?.axisLabel?.formatter !== "function" || !option) {
      throw new Error("Metric temperature chart formatter not found");
    }

    // act
    const tooltip = getTooltipFormatter(option)(
      {
        componentType: "series",
        componentSubType: "line",
        componentIndex: 0,
        seriesType: "line",
        seriesIndex: 0,
        seriesName: "Temperature",
        name: "",
        dataIndex: 0,
        data: [Date.parse("2024-07-12T15:00:00Z"), null],
        value: [Date.parse("2024-07-12T15:00:00Z"), null],
        $vars: [],
      },
      "",
      () => "",
    );

    // assert
    expect(series.name).toBe("Temperature");
    expect(
      Reflect.apply(yAxis.axisLabel.formatter, undefined, [20, 0, {}]),
    ).toBe("20 °C");
    expect(tooltip).toContain("Unavailable");
  });

  it("returns no chart option when the timezone, current time, or hourly data is invalid", () => {
    // arrange & act
    const invalidTimezone = createTemperatureChartOption(
      { ...forecast, timezone: "invalid" },
      "fahrenheit",
    );
    const invalidCurrentTime = createTemperatureChartOption(
      {
        ...forecast,
        current: { ...forecast.current, time: "not-a-time" },
      },
      "fahrenheit",
    );
    const noHourlyData = createTemperatureChartOption(
      { ...forecast, hourly: { ...forecast.hourly, time: [] } },
      "fahrenheit",
    );

    // assert
    expect(invalidTimezone).toBeNull();
    expect(invalidCurrentTime).toBeNull();
    expect(noHourlyData).toBeNull();
  });

  it("renders the chart accessibly in the selected temperature unit", () => {
    // arrange & act
    render(
      <TemperatureTimeline forecast={forecast} temperatureUnit="fahrenheit" />,
    );

    // assert
    expect(
      screen.getByRole("heading", { name: "Past and forecast temperature" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", {
        name: "Maximize Past and forecast temperature",
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("img", {
        name: "Hourly temperature history and forecast with a dashed line marking now.",
      }),
    ).toHaveAttribute("data-series-count", "1");
    expect(screen.getAllByText(/The dashed line marks now/)[0]).toBeVisible();
  });

  it("shows an unavailable state if a chart cannot be built", () => {
    // arrange & act
    render(
      <TemperatureTimeline
        forecast={{ ...forecast, timezone: "invalid" }}
        temperatureUnit="fahrenheit"
      />,
    );

    // assert
    expect(
      screen.getByText("Temperature chart is unavailable for this forecast."),
    ).toBeVisible();
    expect(
      screen.getByText("Temperature chart is unavailable for this forecast."),
    ).toHaveAttribute("role", "status");
  });

  it("expands the timeline chart to a larger dialog view", () => {
    // arrange
    render(
      <TemperatureTimeline forecast={forecast} temperatureUnit="fahrenheit" />,
    );
    const inlineChart = screen.getByRole("img", {
      name: "Hourly temperature history and forecast with a dashed line marking now.",
    });

    // act
    fireEvent.click(
      screen.getByRole("button", {
        name: "Maximize Past and forecast temperature",
      }),
    );
    const expandedChart = within(
      screen.getByRole("dialog", {
        name: "Past and forecast temperature",
      }),
    ).getByRole("img", {
      name: "Hourly temperature history and forecast with a dashed line marking now.",
    });

    // assert
    expect(inlineChart).toHaveAttribute("data-height", "320");
    expect(expandedChart).toHaveAttribute("data-height", "min(65vh, 42rem)");
  });
});

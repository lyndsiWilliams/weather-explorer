import type { EChartsOption } from "echarts";
import { describe, expect, it } from "vitest";
import { unitSystems } from "../settings/unitSettingsStore";
import type { ClimateRow } from "./climateData";
import { createClimateChartOptions } from "./climateChartOptions";

const rows: ClimateRow[] = [
  {
    cityId: 1,
    cityName: "Boston",
    date: "2024-01-01",
    high: 50,
    low: 30,
    precipitation: 0.1,
  },
  {
    cityId: 1,
    cityName: "Boston",
    date: "2024-01-02",
    high: null,
    low: null,
    precipitation: null,
  },
  {
    cityId: 2,
    cityName: "Los Angeles",
    date: "2024-01-01",
    high: 80,
    low: 60,
    precipitation: 0,
  },
  {
    cityId: 2,
    cityName: "Los Angeles",
    date: "2024-01-02",
    high: 82,
    low: 62,
    precipitation: 0.2,
  },
];

function getTooltipValueFormatter(option: EChartsOption) {
  const tooltip = Array.isArray(option.tooltip)
    ? option.tooltip[0]
    : option.tooltip;
  if (typeof tooltip?.valueFormatter !== "function") {
    throw new Error("Climate chart tooltip formatter not found");
  }
  return tooltip.valueFormatter;
}

function getAxisLabelFormatter(option: EChartsOption) {
  const axis = Array.isArray(option.yAxis) ? option.yAxis[0] : option.yAxis;
  if (typeof axis?.axisLabel?.formatter !== "function") {
    throw new Error("Climate chart axis formatter not found");
  }
  return axis.axisLabel.formatter as (
    value: number,
    index: number,
    extra: undefined,
  ) => string;
}

describe("createClimateChartOptions", () => {
  it("builds chronological multi-city series and formats values in both unit systems", () => {
    // arrange
    const imperial = createClimateChartOptions(rows, unitSystems.imperial);
    const metric = createClimateChartOptions(rows, unitSystems.metric);
    const temperatureTooltip = getTooltipValueFormatter(imperial.temperature);
    const precipitationTooltip = getTooltipValueFormatter(
      imperial.precipitation,
    );
    const temperatureAxisLabel = getAxisLabelFormatter(imperial.temperature);
    const precipitationAxisLabel = getAxisLabelFormatter(
      imperial.precipitation,
    );

    // act
    const tooltipValues = [
      temperatureTooltip(50, 0),
      temperatureTooltip(null, 1),
      precipitationTooltip(0.1, 0),
      precipitationTooltip(null, 1),
    ];
    const axisLabels = [
      temperatureAxisLabel(50, 0, undefined),
      precipitationAxisLabel(0.1, 0, undefined),
    ];

    // assert
    expect(imperial.temperature.xAxis).toMatchObject({
      type: "category",
      data: ["2024-01-01", "2024-01-02"],
    });
    expect(imperial.temperature.series).toMatchObject([
      { name: "Boston (High)", data: [50, null] },
      { name: "Boston (Low)", data: [30, null] },
      { name: "Los Angeles (High)", data: [80, 82] },
      { name: "Los Angeles (Low)", data: [60, 62] },
    ]);
    expect(imperial.precipitation.series).toMatchObject([
      { name: "Boston", data: [0.1, null], type: "bar" },
      { name: "Los Angeles", data: [0, 0.2], type: "bar" },
    ]);
    expect(imperial.temperature.tooltip).toMatchObject({ order: "valueDesc" });
    expect(imperial.temperature.yAxis).toMatchObject({ name: "°F" });
    expect(imperial.precipitation.yAxis).toMatchObject({ name: "in" });
    expect(metric.temperature.yAxis).toMatchObject({ name: "°C" });
    expect(metric.precipitation.yAxis).toMatchObject({ name: "mm" });
    expect(tooltipValues).toEqual([
      "50 °F",
      "Unavailable",
      "0.1 in",
      "Unavailable",
    ]);
    expect(axisLabels).toEqual(["50 °F", "0.1 in"]);
    expect(imperial.temperature.aria).toMatchObject({ enabled: true });
    expect(imperial.precipitation.aria).toMatchObject({ enabled: true });
  });

  it("returns empty series for an empty filtered result set", () => {
    // arrange & act
    const options = createClimateChartOptions([], unitSystems.metric);

    // assert
    expect(options.temperature.series).toEqual([]);
    expect(options.precipitation.series).toEqual([]);
  });
});

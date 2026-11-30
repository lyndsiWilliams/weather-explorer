import type { EChartsOption } from "echarts";
import type { PrecipitationUnit, TemperatureUnit } from "../../api/types";
import type { DailyRow } from "../../lib/transform";
import { formatWeatherValue } from "./formatWeatherValue";

type PastWeatherChartDay = Pick<
  DailyRow,
  "time" | "high" | "low" | "precipitation"
>;

interface PastWeatherChartOptions {
  temperature: EChartsOption;
  precipitation: EChartsOption;
}

export function createPastWeatherChartOptions(
  days: PastWeatherChartDay[],
  temperatureUnit: TemperatureUnit,
  precipitationUnit: PrecipitationUnit,
): PastWeatherChartOptions {
  const temperatureLabel = temperatureUnit === "fahrenheit" ? "°F" : "°C";
  const precipitationLabel = precipitationUnit === "inch" ? "in" : "mm";
  const precipitationDescriptionUnit =
    precipitationUnit === "inch" ? "inches" : "millimeters";
  const formatDate = new Intl.DateTimeFormat(undefined, {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
  });
  const dates = days.map((day) =>
    formatDate.format(new Date(`${day.time}T00:00:00Z`)),
  );

  return {
    temperature: {
      aria: {
        enabled: true,
        description: `Daily high and low temperatures over the past 30 days, in ${temperatureLabel}.`,
      },
      grid: {
        left: 16,
        right: 16,
        top: 24,
        bottom: 56,
        outerBoundsMode: "same",
        outerBoundsContain: "axisLabel",
      },
      legend: { bottom: 0 },
      tooltip: {
        trigger: "axis",
        valueFormatter: (value) =>
          formatWeatherValue(
            typeof value === "number" ? value : null,
            temperatureLabel,
          ),
      },
      xAxis: {
        type: "category",
        data: dates,
        axisLabel: { hideOverlap: true, rotate: 45 },
      },
      yAxis: {
        type: "value",
        name: temperatureLabel,
        scale: true,
        axisLabel: {
          formatter: (value) => `${value} ${temperatureLabel}`,
        },
      },
      series: [
        {
          type: "line",
          name: "High",
          data: days.map((day) => day.high),
          showSymbol: false,
          connectNulls: false,
          lineStyle: { color: "#c2410c", width: 2 },
        },
        {
          type: "line",
          name: "Low",
          data: days.map((day) => day.low),
          showSymbol: false,
          connectNulls: false,
          lineStyle: { color: "#0284c7", width: 2 },
        },
      ],
    },
    precipitation: {
      aria: {
        enabled: true,
        description: `Daily precipitation over the past 30 days, measured in ${precipitationDescriptionUnit}.`,
      },
      grid: {
        left: 16,
        right: 16,
        top: 24,
        bottom: 40,
        outerBoundsMode: "same",
        outerBoundsContain: "axisLabel",
      },
      tooltip: {
        trigger: "axis",
        valueFormatter: (value) =>
          formatWeatherValue(
            typeof value === "number" ? value : null,
            precipitationLabel,
          ),
      },
      xAxis: {
        type: "category",
        data: dates,
        axisLabel: { hideOverlap: true, rotate: 45 },
      },
      yAxis: {
        type: "value",
        name: precipitationLabel,
        min: 0,
        axisLabel: {
          formatter: (value) => `${value} ${precipitationLabel}`,
        },
      },
      series: [
        {
          type: "bar",
          name: "Precipitation",
          data: days.map((day) => day.precipitation),
          itemStyle: { color: "#0284c7" },
          barMaxWidth: 18,
        },
      ],
    },
  };
}

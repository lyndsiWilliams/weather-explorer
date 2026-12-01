import type { EChartsOption } from "echarts";
import type { WeatherUnits } from "../../api/types";
import { formatWeatherValue } from "../weather/formatWeatherValue";
import { getClimateUnits, type ClimateRow } from "./climateData";

export const temperatureChartDescription =
  "Daily high and low temperatures for the selected cities. Select a chart point or use the Date Filter Input in the climate records grid to filter by date.";
export const precipitationChartDescription =
  "Daily precipitation for the selected cities. Select a chart point or use the Date Filter Input in the climate records grid to filter by date.";

interface ClimateChartOptions {
  temperature: EChartsOption;
  precipitation: EChartsOption;
}

export function createClimateChartOptions(
  rows: ClimateRow[],
  units: WeatherUnits,
): ClimateChartOptions {
  const { temperature, precipitation } = getClimateUnits(units);
  const dates = [...new Set(rows.map((row) => row.date))].sort();
  const cities = [
    ...new Map(rows.map((row) => [row.cityId, row.cityName])).entries(),
  ];
  // Align each city's values to the shared date axis, including missing dates.
  const rowsByCityAndDate = new Map(
    rows.map((row) => [`${row.cityId}:${row.date}`, row]),
  );
  const getRow = (cityId: number, date: string) =>
    rowsByCityAndDate.get(`${cityId}:${date}`);

  return {
    temperature: {
      aria: {
        enabled: true,
        description: temperatureChartDescription,
      },
      grid: {
        left: 16,
        right: 16,
        top: 44,
        bottom: 76,
        outerBoundsMode: "same",
        outerBoundsContain: "axisLabel",
      },
      legend: { top: 0, type: "scroll" },
      tooltip: {
        trigger: "axis",
        // List entries top to bottom, matching the lines' vertical positions.
        order: "valueDesc",
        valueFormatter: (value) =>
          formatWeatherValue(
            typeof value === "number" ? value : null,
            temperature,
          ),
      },
      dataZoom: [{ type: "inside" }, { type: "slider", height: 18 }],
      xAxis: {
        type: "category",
        data: dates,
        axisLabel: { hideOverlap: true, rotate: 45 },
      },
      yAxis: {
        type: "value",
        name: temperature,
        scale: true,
        axisLabel: { formatter: (value) => `${value} ${temperature}` },
      },
      series: cities.flatMap(([cityId, cityName]) => [
        {
          type: "line",
          name: `${cityName} (High)`,
          data: dates.map((date) => getRow(cityId, date)?.high ?? null),
          showSymbol: false,
          connectNulls: false,
        },
        {
          type: "line",
          name: `${cityName} (Low)`,
          data: dates.map((date) => getRow(cityId, date)?.low ?? null),
          showSymbol: false,
          connectNulls: false,
          lineStyle: { type: "dashed" },
        },
      ]),
    },
    precipitation: {
      aria: {
        enabled: true,
        description: precipitationChartDescription,
      },
      grid: {
        left: 16,
        right: 16,
        top: 44,
        bottom: 76,
        outerBoundsMode: "same",
        outerBoundsContain: "axisLabel",
      },
      legend: { top: 0, type: "scroll" },
      tooltip: {
        trigger: "axis",
        valueFormatter: (value) =>
          formatWeatherValue(
            typeof value === "number" ? value : null,
            precipitation,
          ),
      },
      dataZoom: [{ type: "inside" }, { type: "slider", height: 18 }],
      xAxis: {
        type: "category",
        data: dates,
        axisLabel: { hideOverlap: true, rotate: 45 },
      },
      yAxis: {
        type: "value",
        name: precipitation,
        min: 0,
        axisLabel: { formatter: (value) => `${value} ${precipitation}` },
      },
      series: cities.map(([cityId, cityName]) => ({
        type: "bar",
        name: cityName,
        data: dates.map((date) => getRow(cityId, date)?.precipitation ?? null),
        barMaxWidth: 18,
      })),
    },
  };
}

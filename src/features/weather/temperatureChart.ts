import type { EChartsOption } from "echarts";
import type {
  ForecastResponse,
  NullableNumber,
  TemperatureUnit,
} from "../../api/types";
import {
  formatCityDateTime,
  parseLocalTimeWithUtcOffset,
} from "../../lib/observationTime";
import { toHourlyRows } from "../../lib/transform";
import { formatWeatherValue } from "./formatWeatherValue";

export function createTemperatureChartOption(
  forecast: ForecastResponse,
  temperatureUnit: TemperatureUnit,
): EChartsOption | null {
  const currentInstant = parseLocalTimeWithUtcOffset(
    forecast.current.time,
    forecast.utc_offset_seconds,
  );
  const currentCityTime = formatCityDateTime(
    forecast.current.time,
    forecast.utc_offset_seconds,
    forecast.timezone,
  );
  if (!currentInstant || !currentCityTime) {
    return null;
  }

  const data: [number, NullableNumber][] = [];
  for (const hour of toHourlyRows(forecast.hourly)) {
    const instant = parseLocalTimeWithUtcOffset(
      hour.time,
      forecast.utc_offset_seconds,
    );
    if (instant) {
      data.push([instant.getTime(), hour.temperature]);
    }
  }
  if (data.length === 0) {
    return null;
  }

  const unit = temperatureUnit === "fahrenheit" ? "°F" : "°C";
  const formatCityTime = new Intl.DateTimeFormat(undefined, {
    timeZone: forecast.timezone,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  return {
    aria: {
      enabled: true,
      description: `Hourly temperatures from the past 30 days through the forecast, in ${unit}. The dashed vertical line marks now.`,
    },
    grid: {
      left: 16,
      right: 16,
      top: 24,
      bottom: 36,
      outerBoundsMode: "same",
      outerBoundsContain: "axisLabel",
    },
    tooltip: {
      trigger: "axis",
      formatter: (params) => {
        const point = Array.isArray(params) ? params[0] : params;
        if (!point || !Array.isArray(point.value)) {
          return "";
        }

        const [timestamp, value] = point.value;
        if (typeof timestamp !== "number") {
          return "";
        }

        return `${formatCityTime.format(timestamp)}<br/>${formatWeatherValue(
          typeof value === "number" ? value : null,
          unit,
        )}`;
      },
    },
    xAxis: {
      type: "time",
      axisLabel: {
        hideOverlap: true,
        formatter: (value) => formatCityTime.format(Number(value)),
      },
    },
    yAxis: {
      type: "value",
      name: unit,
      scale: true,
      axisLabel: {
        formatter: (value) => `${value} ${unit}`,
      },
    },
    series: [
      {
        type: "line",
        name: "Temperature",
        data,
        showSymbol: false,
        connectNulls: false,
        lineStyle: { color: "#0284c7", width: 2 },
        markLine: {
          symbol: "none",
          silent: true,
          lineStyle: { color: "#c2410c", type: "dashed", width: 2 },
          label: { formatter: "Now", color: "#9a3412" },
          data: [{ name: "Now", xAxis: currentInstant.getTime() }],
        },
      },
    ],
  };
}

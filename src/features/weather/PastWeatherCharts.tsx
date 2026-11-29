import { BarChart, LineChart } from "echarts/charts";
import {
  AriaComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent,
} from "echarts/components";
import * as echarts from "echarts/core";
import { SVGRenderer } from "echarts/renderers";
import ReactEChartsCore from "echarts-for-react/lib/core";
import { useMemo } from "react";
import { ExpandableChart } from "../../components/ExpandableChart";
import type { PrecipitationUnit, TemperatureUnit } from "../../api/types";
import type { DailyRow } from "../../lib/transform";
import { createPastWeatherChartOptions } from "./pastWeatherChartOptions";

echarts.use([
  AriaComponent,
  BarChart,
  GridComponent,
  LegendComponent,
  LineChart,
  TooltipComponent,
  SVGRenderer,
]);

interface PastWeatherChartsProps {
  days: DailyRow[];
  temperatureUnit: TemperatureUnit;
  precipitationUnit: PrecipitationUnit;
  isSynthetic?: boolean;
}

export function PastWeatherCharts({
  days,
  temperatureUnit,
  precipitationUnit,
  isSynthetic = false,
}: PastWeatherChartsProps) {
  const options = useMemo(
    () =>
      createPastWeatherChartOptions(days, temperatureUnit, precipitationUnit),
    [days, temperatureUnit, precipitationUnit],
  );
  const hasTemperatureData = days.some(
    (day) => day.high !== null || day.low !== null,
  );
  const hasPrecipitationData = days.some((day) => day.precipitation !== null);
  const temperatureLabel = temperatureUnit === "fahrenheit" ? "°F" : "°C";
  const precipitationDescriptionUnit =
    precipitationUnit === "inch" ? "inches" : "millimeters";

  return (
    <div className="mt-5 grid gap-5 lg:grid-cols-2">
      <ExpandableChart
        canExpand={hasTemperatureData}
        description={
          isSynthetic ? "Synthetic demo data, not actual weather." : undefined
        }
        renderChart={(expanded) =>
          hasTemperatureData ? (
            <ReactEChartsCore
              aria-label={`Daily high and low temperatures over the past 30 days, in ${temperatureLabel}.`}
              echarts={echarts}
              lazyUpdate
              notMerge
              option={options.temperature}
              opts={{ renderer: "svg" }}
              role="img"
              style={{
                height: expanded ? "min(65vh, 42rem)" : 300,
                width: "100%",
              }}
            />
          ) : (
            <p className="mt-3 text-sm text-slate-600" role="status">
              No temperature chart data available.
            </p>
          )
        }
        title="Daily temperatures"
      />
      <ExpandableChart
        canExpand={hasPrecipitationData}
        description={
          isSynthetic ? "Synthetic demo data, not actual weather." : undefined
        }
        renderChart={(expanded) =>
          hasPrecipitationData ? (
            <ReactEChartsCore
              aria-label={`Daily precipitation over the past 30 days, measured in ${precipitationDescriptionUnit}.`}
              echarts={echarts}
              lazyUpdate
              notMerge
              option={options.precipitation}
              opts={{ renderer: "svg" }}
              role="img"
              style={{
                height: expanded ? "min(65vh, 42rem)" : 300,
                width: "100%",
              }}
            />
          ) : (
            <p className="mt-3 text-sm text-slate-600" role="status">
              No precipitation chart data available.
            </p>
          )
        }
        title="Daily precipitation"
      />
    </div>
  );
}

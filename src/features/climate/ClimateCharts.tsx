import { BarChart, LineChart } from "echarts/charts";
import {
  AriaComponent,
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent,
} from "echarts/components";
import type { EChartsOption } from "echarts";
import * as echarts from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import ReactEChartsCore from "echarts-for-react/lib/core";
import { RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ExpandableChart } from "../../components/ExpandableChart";
import type { WeatherUnits } from "../../api/types";
import type { ClimateRow } from "./climateData";
import { createClimateChartOptions } from "./climateChartOptions";

echarts.use([
  AriaComponent,
  BarChart,
  CanvasRenderer,
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  LineChart,
  TooltipComponent,
]);

interface ClimateChartsProps {
  rows: ClimateRow[];
  units: WeatherUnits;
  onDateSelect: (date: string) => void;
}

interface ClimateChartEvent {
  name?: unknown;
}

interface ResettableClimateChartProps {
  ariaLabel: string;
  events: { click: (event: ClimateChartEvent) => void };
  height: number | string;
  option: EChartsOption;
  resetKey: number;
}

function ResettableClimateChart({
  ariaLabel,
  events,
  height,
  option,
  resetKey,
}: ResettableClimateChartProps) {
  const chartRef = useRef<ReturnType<typeof echarts.init> | null>(null);

  useEffect(() => {
    if (resetKey === 0 || !chartRef.current) {
      return;
    }

    chartRef.current.dispatchAction({
      type: "dataZoom",
      start: 0,
      end: 100,
    });
    chartRef.current.dispatchAction({ type: "legendAllSelect" });
  }, [resetKey]);

  // Replace obsolete series without resetting the chart's zoom or legend state.
  return (
    <ReactEChartsCore
      aria-label={ariaLabel}
      echarts={echarts}
      lazyUpdate
      onChartReady={(chart) => {
        chartRef.current = chart;
      }}
      onEvents={events}
      option={option}
      opts={{ renderer: "canvas" }}
      replaceMerge={["series"]}
      role="img"
      style={{ height, width: "100%" }}
    />
  );
}

export function ClimateCharts({
  rows,
  units,
  onDateSelect,
}: ClimateChartsProps) {
  const [temperatureResetKey, setTemperatureResetKey] = useState(0);
  const [precipitationResetKey, setPrecipitationResetKey] = useState(0);
  const options = useMemo(
    () => createClimateChartOptions(rows, units),
    [rows, units],
  );
  const events = useMemo(
    () => ({
      click: (event: ClimateChartEvent) => {
        if (typeof event.name === "string") {
          onDateSelect(event.name);
        }
      },
    }),
    [onDateSelect],
  );
  const hasTemperatureData = rows.some(
    (row) => row.high !== null || row.low !== null,
  );
  const hasPrecipitationData = rows.some((row) => row.precipitation !== null);

  return (
    <div className="mt-5 grid gap-5 lg:grid-cols-2">
      <ExpandableChart
        canExpand={hasTemperatureData}
        headerActions={
          hasTemperatureData && (
            <button
              aria-label="Reset Temperature comparison chart"
              className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded px-3 text-sm text-sky-800 hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-sky-700"
              onClick={() => setTemperatureResetKey((current) => current + 1)}
              type="button"
            >
              <RotateCcw aria-hidden="true" size={16} />
              Reset
            </button>
          )
        }
        renderChart={(expanded) =>
          hasTemperatureData ? (
            <ResettableClimateChart
              ariaLabel="Daily high and low temperatures for the selected cities. Select a chart point to filter the climate records."
              events={events}
              height={expanded ? "min(65vh, 42rem)" : 320}
              option={options.temperature}
              resetKey={temperatureResetKey}
            />
          ) : (
            <p className="mt-3 text-sm text-slate-600" role="status">
              No temperature data is available for the current filters.
            </p>
          )
        }
        title="Temperature comparison"
      />
      <ExpandableChart
        canExpand={hasPrecipitationData}
        headerActions={
          hasPrecipitationData && (
            <button
              aria-label="Reset Precipitation comparison chart"
              className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded px-3 text-sm text-sky-800 hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-sky-700"
              onClick={() => setPrecipitationResetKey((current) => current + 1)}
              type="button"
            >
              <RotateCcw aria-hidden="true" size={16} />
              Reset
            </button>
          )
        }
        renderChart={(expanded) =>
          hasPrecipitationData ? (
            <ResettableClimateChart
              ariaLabel="Daily precipitation for the selected cities. Select a chart point to filter the climate records."
              events={events}
              height={expanded ? "min(65vh, 42rem)" : 320}
              option={options.precipitation}
              resetKey={precipitationResetKey}
            />
          ) : (
            <p className="mt-3 text-sm text-slate-600" role="status">
              No precipitation data is available for the current filters.
            </p>
          )
        }
        title="Precipitation comparison"
      />
    </div>
  );
}

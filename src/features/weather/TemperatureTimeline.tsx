import { LineChart } from "echarts/charts";
import {
  AriaComponent,
  GridComponent,
  MarkLineComponent,
  TooltipComponent,
} from "echarts/components";
import * as echarts from "echarts/core";
import { SVGRenderer } from "echarts/renderers";
import ReactEChartsCore from "echarts-for-react/lib/core";
import { useMemo } from "react";
import type { ForecastResponse, TemperatureUnit } from "../../api/types";
import { createTemperatureChartOption } from "./temperatureChart";

echarts.use([
  AriaComponent,
  GridComponent,
  LineChart,
  MarkLineComponent,
  TooltipComponent,
  SVGRenderer,
]);

interface TemperatureTimelineProps {
  forecast: ForecastResponse;
  temperatureUnit: TemperatureUnit;
}

export function TemperatureTimeline({
  forecast,
  temperatureUnit,
}: TemperatureTimelineProps) {
  const option = useMemo(
    () => createTemperatureChartOption(forecast, temperatureUnit),
    [forecast, temperatureUnit],
  );

  return (
    <section
      aria-labelledby="temperature-timeline-heading"
      className="mt-5 rounded-md bg-slate-50 p-4"
    >
      <h3
        className="text-lg font-semibold text-slate-900"
        id="temperature-timeline-heading"
      >
        Past and forecast temperature
      </h3>
      <p className="mt-1 text-sm text-slate-600">
        Hourly temperatures are shown in the selected city&apos;s timezone. The
        dashed line marks now.
      </p>
      {option ? (
        <ReactEChartsCore
          aria-label="Hourly temperature history and forecast with a dashed line marking now."
          echarts={echarts}
          lazyUpdate
          notMerge
          option={option}
          opts={{ renderer: "svg" }}
          role="img"
          style={{ height: 320, width: "100%" }}
        />
      ) : (
        <p className="mt-3 text-sm text-slate-600" role="status">
          Temperature chart is unavailable for this forecast.
        </p>
      )}
    </section>
  );
}

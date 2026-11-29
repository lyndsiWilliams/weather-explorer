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
import { ExpandableChart } from "../../components/ExpandableChart";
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
  isSynthetic?: boolean;
}

export function TemperatureTimeline({
  forecast,
  temperatureUnit,
  isSynthetic = false,
}: TemperatureTimelineProps) {
  const option = useMemo(
    () => createTemperatureChartOption(forecast, temperatureUnit),
    [forecast, temperatureUnit],
  );

  return (
    <ExpandableChart
      canExpand={option !== null}
      description={`${isSynthetic ? "Synthetic demo data, not actual weather. " : ""}Hourly temperatures are shown in ${forecast.timezone}. The dashed line marks now.`}
      renderChart={(expanded) =>
        option ? (
          <ReactEChartsCore
            aria-label="Hourly temperature history and forecast with a dashed line marking now."
            echarts={echarts}
            lazyUpdate
            notMerge
            option={option}
            opts={{ renderer: "svg" }}
            role="img"
            style={{
              height: expanded ? "min(65vh, 42rem)" : 320,
              width: "100%",
            }}
          />
        ) : (
          <p className="mt-3 text-sm text-slate-600" role="status">
            Temperature chart is unavailable for this forecast.
          </p>
        )
      }
      title="Past and forecast temperature"
    />
  );
}

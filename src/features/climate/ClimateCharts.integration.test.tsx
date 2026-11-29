import { act, render } from "@testing-library/react";
import type { EChartsOption, EChartsType } from "echarts";
import type { SetOptionOpts } from "echarts/core";
import { describe, expect, it, vi } from "vitest";
import type { ClimateRow } from "./climateData";
import { ClimateCharts } from "./ClimateCharts";

const charts = vi.hoisted(() => [] as EChartsType[]);

vi.mock("echarts-for-react/lib/core", async () => {
  const React = await import("react");
  const echarts = await import("echarts/core");
  const { SVGRenderer } = await import("echarts/renderers");
  echarts.use([SVGRenderer]);
  // Use ECharts' server renderer so merge behavior can be tested without canvas.
  echarts.setPlatformAPI({
    measureText: (text) => ({ width: text.length * 8 }),
  });

  return {
    default: function TestChart({
      option,
      replaceMerge,
    }: {
      option: EChartsOption;
      replaceMerge?: SetOptionOpts["replaceMerge"];
    }) {
      const chart = React.useMemo(
        () =>
          echarts.init(null, undefined, {
            renderer: "svg",
            ssr: true,
            width: 800,
            height: 320,
          }),
        [],
      );
      React.useEffect(() => {
        charts.push(chart);
        return () => chart.dispose();
      }, [chart]);
      React.useEffect(() => {
        chart.setOption(option, { replaceMerge });
      }, [chart, option, replaceMerge]);
      return null;
    },
  };
});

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
    cityId: 2,
    cityName: "Chicago",
    date: "2024-01-01",
    high: 40,
    low: 20,
    precipitation: 0.2,
  },
];

const units = {
  temperature: "fahrenheit",
  windSpeed: "mph",
  precipitation: "inch",
} as const;

function seriesNames(chart: EChartsType) {
  const series = chart.getOption().series;
  return Array.isArray(series) ? series.map((item) => item?.name) : [];
}

describe("ClimateCharts with ECharts", () => {
  it("removes filtered-out cities and restores them while keeping chart controls", () => {
    // arrange
    charts.length = 0;
    const onDateSelect = vi.fn();
    const { rerender } = render(
      <ClimateCharts onDateSelect={onDateSelect} rows={rows} units={units} />,
    );
    const [temperature, precipitation] = charts;
    act(() => {
      temperature.dispatchAction({ type: "dataZoom", start: 20, end: 80 });
      temperature.dispatchAction({
        type: "legendUnSelect",
        name: "Chicago (High)",
      });
    });

    // act
    rerender(
      <ClimateCharts
        onDateSelect={onDateSelect}
        rows={[rows[1]]}
        units={units}
      />,
    );

    // assert
    expect(seriesNames(temperature)).toEqual([
      "Chicago (High)",
      "Chicago (Low)",
    ]);
    expect(seriesNames(precipitation)).toEqual(["Chicago"]);
    expect(temperature.getOption()).toMatchObject({
      dataZoom: expect.arrayContaining([
        expect.objectContaining({ start: 20, end: 80 }),
      ]),
      legend: expect.arrayContaining([
        expect.objectContaining({
          selected: expect.objectContaining({ "Chicago (High)": false }),
        }),
      ]),
    });

    // act
    rerender(
      <ClimateCharts onDateSelect={onDateSelect} rows={rows} units={units} />,
    );

    // assert
    expect(seriesNames(temperature)).toEqual([
      "Boston (High)",
      "Boston (Low)",
      "Chicago (High)",
      "Chicago (Low)",
    ]);
    expect(seriesNames(precipitation)).toEqual(["Boston", "Chicago"]);
  });
});

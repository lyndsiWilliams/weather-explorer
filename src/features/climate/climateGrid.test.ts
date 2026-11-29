import { describe, expect, it, vi } from "vitest";
import type { ClimateRow } from "./climateData";
import { getVisibleClimateRows, setClimateDateFilter } from "./climateGrid";

const row: ClimateRow = {
  cityId: 1,
  cityName: "Boston",
  date: "2024-01-01",
  high: 50,
  low: 30,
  precipitation: 0.1,
};

describe("climateGrid", () => {
  it("collects filtered rows while ignoring group nodes", () => {
    // arrange & act
    const visibleRows = getVisibleClimateRows([
      { data: row },
      { data: undefined },
    ]);

    // assert
    expect(visibleRows).toEqual([row]);
  });

  it("handles absent grid APIs and applies or clears a date filter", async () => {
    // arrange
    const setColumnFilterModel = vi.fn().mockResolvedValue(undefined);
    const onFilterChanged = vi.fn();
    const api = {
      setColumnFilterModel,
      onFilterChanged,
    };

    // act
    const noGrid = setClimateDateFilter(null, "2024-01-01");
    const applied = setClimateDateFilter(api, "2024-01-01");
    const cleared = setClimateDateFilter(api, null);
    await Promise.resolve();

    // assert
    expect(noGrid).toBeUndefined();
    expect(applied).toBeUndefined();
    expect(cleared).toBeUndefined();
    expect(setColumnFilterModel).toHaveBeenNthCalledWith(1, "date", {
      filterType: "text",
      type: "equals",
      filter: "2024-01-01",
    });
    expect(setColumnFilterModel).toHaveBeenNthCalledWith(2, "date", null);
    expect(onFilterChanged).toHaveBeenCalledTimes(2);
  });
});

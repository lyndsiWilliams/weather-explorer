import type { GridApi } from "ag-grid-community";
import type { ClimateRow } from "./climateData";

export function getVisibleClimateRows(
  nodes: readonly { data?: ClimateRow }[],
): ClimateRow[] {
  return nodes.flatMap((node) => (node.data ? [node.data] : []));
}

export function setClimateDateFilter(
  api: Pick<
    GridApi<ClimateRow>,
    "setColumnFilterModel" | "onFilterChanged"
  > | null,
  date: string | null,
): void {
  if (!api) {
    return;
  }

  const filterModel =
    date === null ? null : { filterType: "text", type: "equals", filter: date };
  // AG Grid applies the model asynchronously before filters can be refreshed.
  void api
    .setColumnFilterModel("date", filterModel)
    .then(() => api.onFilterChanged());
}

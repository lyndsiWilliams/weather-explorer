import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { getGridApi } from "ag-grid-community";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import type { GeocodingResult } from "../../api/types";
import { createQueryWrapper } from "../../test/queryWrapper";
import { server } from "../../test/server";
import { unitSystems } from "../settings/unitSettingsStore";
import { getClimateDateRange } from "./climateData";
import { ClimateExplorer } from "./ClimateExplorer";

const chartRowsByRender = vi.hoisted(
  () => [] as { date: string; cityName: string }[][],
);

vi.mock("../search/CitySearch", () => ({
  CitySearch: ({ onSelect }: { onSelect: (city: GeocodingResult) => void }) => {
    const options: GeocodingResult[] = [
      {
        id: 1,
        name: "Boston",
        admin1: "Massachusetts",
        country: "United States",
        latitude: 42.36,
        longitude: -71.06,
      },
      {
        id: 2,
        name: "Los Angeles",
        admin1: "California",
        country: "United States",
        latitude: 34.05,
        longitude: -118.24,
      },
      {
        id: 3,
        name: "Chicago",
        admin1: "Illinois",
        country: "United States",
        latitude: 41.88,
        longitude: -87.63,
      },
      {
        id: 4,
        name: "Denver",
        admin1: "Colorado",
        country: "United States",
        latitude: 39.74,
        longitude: -104.99,
      },
      {
        id: 5,
        name: "Phoenix",
        admin1: "Arizona",
        country: "United States",
        latitude: 33.45,
        longitude: -112.07,
      },
    ];

    return (
      <div>
        {options.map((city) => (
          <button key={city.id} onClick={() => onSelect(city)} type="button">
            Add {city.name}
          </button>
        ))}
      </div>
    );
  },
}));

vi.mock("./ClimateCharts", () => ({
  ClimateCharts: ({
    rows,
    onDateSelect,
  }: {
    rows: { date: string; cityName: string }[];
    onDateSelect: (date: string) => void;
  }) => {
    chartRowsByRender.push(rows);
    return (
      <div>
        <button
          onClick={() => onDateSelect(rows[0]?.date ?? "1900-01-01")}
          type="button"
        >
          Select chart date
        </button>
        <button onClick={() => onDateSelect("1900-01-01")} type="button">
          Select unavailable chart date
        </button>
      </div>
    );
  },
}));

const city: GeocodingResult = {
  id: 1,
  name: "Boston",
  admin1: "Massachusetts",
  country: "United States",
  latitude: 42.36,
  longitude: -71.06,
};

function renderExplorer(savedCities: GeocodingResult[] = []) {
  return render(
    <ClimateExplorer
      city={city}
      units={unitSystems.imperial}
      savedCities={savedCities}
      isActive
    />,
    {
      wrapper: createQueryWrapper(),
    },
  );
}

function respondWithArchive(request: Request) {
  const url = new URL(request.url);
  const startDate = url.searchParams.get("start_date") ?? "2024-01-01";
  const endDate = url.searchParams.get("end_date") ?? "2024-01-02";
  return HttpResponse.json({
    timezone: "UTC",
    daily: {
      time: [startDate, endDate],
      temperature_2m_max: [72, null],
      temperature_2m_min: [55, 50],
      precipitation_sum: [0.1, 0],
    },
  });
}

describe("ClimateExplorer", () => {
  it("does not fetch an archive while the climate tab is hidden", async () => {
    // arrange
    let requests = 0;
    server.use(
      http.get(
        "https://archive-api.open-meteo.com/v1/archive",
        ({ request }) => {
          requests += 1;
          return respondWithArchive(request);
        },
      ),
    );
    const { rerender } = render(
      <ClimateExplorer
        city={city}
        units={unitSystems.imperial}
        savedCities={[]}
        isActive={false}
      />,
      { wrapper: createQueryWrapper() },
    );

    // act
    expect(requests).toBe(0);
    rerender(
      <ClimateExplorer
        city={city}
        units={unitSystems.imperial}
        savedCities={[]}
        isActive
      />,
    );
    await screen.findByText(/Showing 2 of 2 daily records/);

    // assert
    expect(requests).toBe(1);
  });

  it("adds multiple saved cities without replacing the pinned city or exceeding the limit", async () => {
    // arrange
    const savedCities: GeocodingResult[] = [
      city,
      ...["London", "Paris", "Rome", "Tokyo", "Sydney"].map((name, index) => ({
        id: index + 10,
        name,
        latitude: index + 10,
        longitude: index + 20,
      })),
    ];
    server.use(
      http.get("https://archive-api.open-meteo.com/v1/archive", ({ request }) =>
        respondWithArchive(request),
      ),
    );
    renderExplorer(savedCities);
    await screen.findByText(/Showing 2 of 2 daily records/);

    // act
    const picker = screen.getByText("Add saved cities to comparison");
    const initiallyClosed = picker.closest("details")?.open === false;
    fireEvent.click(picker);
    const pinnedButton = screen.queryByRole("button", {
      name: "Add Boston, Massachusetts, United States to comparison",
    });
    for (const name of ["London", "Paris", "Rome", "Tokyo"]) {
      fireEvent.click(
        screen.getByRole("button", { name: `Add ${name} to comparison` }),
      );
    }
    await screen.findByText(/Showing 10 of 10 daily records/);
    const atCapacity = screen
      .getByRole("button", {
        name: "Add Sydney to comparison",
      })
      .hasAttribute("disabled");
    const pickerFocusedAfterAdd = picker === document.activeElement;
    const removeLondon = screen.getByRole("button", { name: "Remove London" });
    removeLondon.focus();
    fireEvent.click(removeLondon);

    // assert
    expect(initiallyClosed).toBe(true);
    expect(pinnedButton).not.toBeInTheDocument();
    expect(pickerFocusedAfterAdd).toBe(true);
    expect(
      screen.getByRole("heading", { name: "Compared cities (4/5)" }),
    ).toHaveFocus();
    expect(screen.getByText("(pinned)").closest("li")).toHaveTextContent(
      "Boston, Massachusetts, United States",
    );
    expect(atCapacity).toBe(true);
    expect(
      screen.getByRole("button", { name: "Add London to comparison" }),
    ).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "Add Sydney to comparison" }),
    ).toBeEnabled();
    expect(
      screen.queryByRole("button", { name: "Add Paris to comparison" }),
    ).not.toBeInTheDocument();
  });

  it("explains when all saved cities are already compared", async () => {
    // arrange
    server.use(
      http.get("https://archive-api.open-meteo.com/v1/archive", ({ request }) =>
        respondWithArchive(request),
      ),
    );
    renderExplorer([city]);
    await screen.findByText(/Showing 2 of 2 daily records/);

    // act
    fireEvent.click(screen.getByText("Add saved cities to comparison"));

    // assert
    expect(
      screen.getByText("All saved cities are already in the comparison."),
    ).toBeVisible();
  });

  it("keeps chart rows stable across unrelated explorer updates", async () => {
    // arrange
    chartRowsByRender.length = 0;
    server.use(
      http.get("https://archive-api.open-meteo.com/v1/archive", ({ request }) =>
        respondWithArchive(request),
      ),
    );
    renderExplorer();
    await screen.findByText(/Showing 2 of 2 daily records/);

    // act
    fireEvent.click(screen.getByRole("button", { name: "Add Boston" }));
    await screen.findByText(
      "Boston, Massachusetts, United States is already in the comparison.",
    );
    const renderCount = chartRowsByRender.length;
    fireEvent.click(screen.getByRole("button", { name: "Add Boston" }));
    await waitFor(() =>
      expect(chartRowsByRender.length).toBeGreaterThan(renderCount),
    );
    const stableRows = chartRowsByRender.at(-1);
    if (!stableRows) throw new Error("Climate chart rows were not rendered");
    const stableRenderCount = chartRowsByRender.length;
    fireEvent.click(screen.getByRole("button", { name: "Add Boston" }));
    await waitFor(() =>
      expect(chartRowsByRender.length).toBeGreaterThan(stableRenderCount),
    );

    // assert
    expect(chartRowsByRender.at(-1)).toBe(stableRows);
  });

  it("compares cities and links chart and grid filtering", async () => {
    // arrange
    server.use(
      http.get("https://archive-api.open-meteo.com/v1/archive", ({ request }) =>
        respondWithArchive(request),
      ),
    );
    renderExplorer();

    // act
    await screen.findByText(/Showing 2 of 2 daily records/);
    const addLosAngeles = screen.getByRole("button", {
      name: "Add Los Angeles",
    });
    addLosAngeles.focus();
    fireEvent.click(addLosAngeles);
    expect(
      screen.getByRole("heading", { name: "Compared cities (2/5)" }),
    ).toHaveFocus();
    await screen.findByText(/Showing 4 of 4 daily records/);
    const grid = screen.getByRole("grid", {
      name: "Historical climate records",
    });
    const api = getGridApi(grid.closest(".ag-root-wrapper"));
    if (!api) throw new Error("Climate grid API not found");
    let missingTemperature = "";
    api.forEachNode((node) => {
      if (node.data?.high === null) {
        missingTemperature = String(
          api.getCellValue({
            rowNode: node,
            colKey: "high",
            useFormatter: true,
          }),
        );
      }
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Select unavailable chart date" }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Select chart date" }),
    );
    await screen.findByText(/Showing 2 of 4 daily records/);
    fireEvent.click(
      screen.getByRole("button", { name: "Clear chart date filter" }),
    );
    await screen.findByText(/Showing 4 of 4 daily records/);
    fireEvent.change(screen.getByLabelText("Filter climate records"), {
      target: { value: "Boston" },
    });
    await screen.findByText(/Showing 2 of 4 daily records/);
    fireEvent.click(screen.getByRole("button", { name: "Add Boston" }));
    const duplicateMessage = await screen.findByRole("status");
    fireEvent.click(screen.getByRole("button", { name: "Remove Los Angeles" }));
    await screen.findByText(/Showing 2 of 2 daily records/);

    // assert
    expect(api.getDisplayedRowCount()).toBe(2);
    expect(missingTemperature).toBe("Unavailable");
    expect(duplicateMessage).toHaveTextContent(
      "Boston, Massachusetts, United States is already in the comparison.",
    );
    expect(
      screen.getByRole("heading", {
        name: "Compared cities (1/5)",
      }),
    ).toBeVisible();
    expect(screen.queryByText("Charts filtered to")).not.toBeInTheDocument();
  });

  it("limits the comparison to five cities and keeps the selected city pinned", async () => {
    // arrange
    server.use(
      http.get("https://archive-api.open-meteo.com/v1/archive", ({ request }) =>
        respondWithArchive(request),
      ),
    );
    renderExplorer();

    // act
    fireEvent.click(screen.getByRole("button", { name: "Add Los Angeles" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Chicago" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Denver" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Phoenix" }));
    await screen.findByRole("heading", { name: "Compared cities (5/5)" });

    // assert
    const pinnedLabel = screen.getByText("(pinned)");
    expect(pinnedLabel.closest("li")).toHaveTextContent(
      "Boston, Massachusetts, United States",
    );
    expect(
      screen.queryByRole("button", { name: "Add Los Angeles" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Remove Phoenix" }),
    ).toBeVisible();
  });

  it("validates custom dates and requests the selected preset and range", async () => {
    // arrange
    const requestUrls: URL[] = [];
    server.use(
      http.get(
        "https://archive-api.open-meteo.com/v1/archive",
        ({ request }) => {
          requestUrls.push(new URL(request.url));
          return respondWithArchive(request);
        },
      ),
    );
    renderExplorer();
    await screen.findByText(/Showing 2 of 2 daily records/);

    // act
    const preset = screen.getByLabelText("Preset");
    const startDate = screen.getByLabelText("Start date");
    const endDate = screen.getByLabelText("End date");
    expect(startDate).toHaveAccessibleDescription(/Archive data is available/);
    expect(endDate).toHaveAccessibleDescription(/Custom ranges can span/);
    expect(startDate).toHaveAttribute("aria-invalid", "false");
    fireEvent.change(preset, { target: { value: "5" } });
    expect(requestUrls.length).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: "Apply date range" }));
    await waitFor(() => expect(requestUrls.length).toBe(2));
    const fiveYearRange = getClimateDateRange("5");
    const fiveYearRequest = requestUrls[1];
    if (!fiveYearRequest) throw new Error("Five-year request not found");
    fireEvent.change(preset, { target: { value: "20" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply date range" }));
    await waitFor(() => expect(requestUrls.length).toBe(3));
    const twentyYearRequest = requestUrls[2];
    if (!twentyYearRequest) throw new Error("Twenty-year request not found");
    const twentyYearRange = getClimateDateRange("20");
    expect(screen.getByLabelText("Start date")).toHaveAttribute(
      "min",
      twentyYearRange.startDate,
    );
    expect(screen.getByLabelText("Start date")).toHaveAttribute(
      "max",
      twentyYearRange.endDate,
    );
    expect(screen.getByLabelText("End date")).toHaveAttribute(
      "min",
      twentyYearRange.startDate,
    );
    expect(screen.getByLabelText("End date")).toHaveAttribute(
      "max",
      twentyYearRange.endDate,
    );
    fireEvent.change(preset, { target: { value: "custom" } });
    expect(preset).toHaveValue("custom");

    fireEvent.change(screen.getByLabelText("Start date"), {
      target: { value: "2026-12-01" },
    });
    fireEvent.change(screen.getByLabelText("End date"), {
      target: { value: "2024-04-01" },
    });
    const invalidRangeMessage = screen.getByRole("alert").textContent;
    expect(startDate).toHaveAttribute("aria-invalid", "true");
    expect(endDate).toHaveAttribute("aria-invalid", "true");
    expect(startDate).toHaveAccessibleDescription(
      "Start date must be on or before the end date.",
    );
    expect(endDate).toHaveAccessibleDescription(
      "Start date must be on or before the end date.",
    );
    const requestCountAfterInvalidRange = requestUrls.length;
    fireEvent.change(screen.getByLabelText("Start date"), {
      target: { value: "2024-04-02" },
    });
    fireEvent.change(screen.getByLabelText("End date"), {
      target: { value: "2024-04-03" },
    });
    expect(startDate).toHaveAttribute("aria-invalid", "false");
    expect(endDate).toHaveAccessibleDescription(/Archive data is available/);
    fireEvent.change(preset, { target: { value: "unexpected" } });
    expect(requestUrls.length).toBe(requestCountAfterInvalidRange);
    fireEvent.click(screen.getByRole("button", { name: "Apply date range" }));
    await waitFor(() =>
      expect(requestUrls.length).toBe(requestCountAfterInvalidRange + 1),
    );

    // assert
    expect(fiveYearRequest.searchParams.get("start_date")).toBe(
      fiveYearRange.startDate,
    );
    expect(fiveYearRequest.searchParams.get("end_date")).toBe(
      fiveYearRange.endDate,
    );
    expect(twentyYearRequest.searchParams.get("start_date")).toBe(
      twentyYearRange.startDate,
    );
    expect(twentyYearRequest.searchParams.get("end_date")).toBe(
      twentyYearRange.endDate,
    );
    expect(preset).toHaveValue("custom");
    expect(invalidRangeMessage).toContain(
      "Start date must be on or before the end date.",
    );
    expect(requestUrls.at(-1)?.searchParams.get("start_date")).toBe(
      "2024-04-02",
    );
    expect(requestUrls.at(-1)?.searchParams.get("end_date")).toBe("2024-04-03");
  });

  it("retains successful cities when another archive request fails and can retry", async () => {
    // arrange
    let failLosAngeles = true;
    let losAngelesRequests = 0;
    server.use(
      http.get(
        "https://archive-api.open-meteo.com/v1/archive",
        ({ request }) => {
          const url = new URL(request.url);
          if (url.searchParams.get("latitude") === "34.05") {
            losAngelesRequests += 1;
            if (failLosAngeles) {
              return HttpResponse.json(
                { reason: "Invalid request" },
                { status: 400 },
              );
            }
          }
          return respondWithArchive(request);
        },
      ),
    );
    renderExplorer();
    await screen.findByText(/Showing 2 of 2 daily records/);

    // act
    fireEvent.click(screen.getByRole("button", { name: "Add Los Angeles" }));
    await screen.findByText("Historical data could not be loaded.");
    const statusItems = within(
      screen.getByRole("list", { name: "Archive request status" }),
    ).getAllByRole("listitem");
    expect(statusItems[0]).toHaveTextContent(
      "Boston, Massachusetts, United States",
    );
    expect(statusItems[0]).toHaveTextContent("2 records · Open-Meteo");
    expect(statusItems[1]).toHaveTextContent(
      "Los Angeles, California, United States",
    );
    expect(statusItems[1]).toHaveTextContent(
      "Synthetic demo, not actual weather (UTC)",
    );
    expect(within(statusItems[1]).getByRole("alert")).toHaveTextContent(
      "Historical data could not be loaded.",
    );
    await waitFor(() => {
      expect(chartRowsByRender.at(-1)?.map((row) => row.cityName)).toContain(
        "Los Angeles, CA, US (Synthetic demo)",
      );
    });
    const chartCityNames = chartRowsByRender.at(-1)?.map((row) => row.cityName);
    const retry = screen.getByRole("button", {
      name: "Retry archive for Los Angeles, California, United States",
    });
    failLosAngeles = false;
    fireEvent.click(retry);
    await screen.findByText(/Showing 4 of 4 daily records/);

    // assert
    expect(
      screen.queryByText(/Synthetic demo, not actual weather/),
    ).not.toBeInTheDocument();
    expect(chartCityNames).toContain("Los Angeles, CA, US (Synthetic demo)");
    expect(chartCityNames).toContain("Boston, MA, US");
    expect(losAngelesRequests).toBe(2);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("explains when an archive request reaches the API rate limit", async () => {
    // arrange
    server.use(
      http.get(
        "https://archive-api.open-meteo.com/v1/archive",
        ({ request }) => {
          const url = new URL(request.url);
          if (url.searchParams.get("latitude") === "34.05") {
            return HttpResponse.json(
              {
                reason:
                  "Minutely API request limit exceeded. Please try again in one minute.",
              },
              { status: 429 },
            );
          }
          return respondWithArchive(request);
        },
      ),
    );
    renderExplorer();
    await screen.findByText(/Showing 2 of 2 daily records/);

    // act
    fireEvent.click(screen.getByRole("button", { name: "Add Los Angeles" }));

    // assert
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Rate limit reached.",
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "Historical rate limit details for Los Angeles, California, United States",
      }),
    );
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Minutely API request limit exceeded. Please try again in one minute.",
    );
    expect(
      screen.getByRole("button", {
        name: "Retry archive for Los Angeles, California, United States",
      }),
    ).toBeVisible();
  });

  it("retries the selected city when several archives fail", async () => {
    // arrange
    let chicagoFails = true;
    server.use(
      http.get(
        "https://archive-api.open-meteo.com/v1/archive",
        ({ request }) => {
          const latitude = new URL(request.url).searchParams.get("latitude");
          if (latitude === "34.05" || (latitude === "41.88" && chicagoFails)) {
            return HttpResponse.json(
              { reason: "Daily limit reached" },
              { status: 429 },
            );
          }
          return respondWithArchive(request);
        },
      ),
    );
    renderExplorer();
    await screen.findByText(/Showing 2 of 2 daily records/);

    // act
    fireEvent.click(screen.getByRole("button", { name: "Add Los Angeles" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Chicago" }));
    await screen.findByRole("button", {
      name: "Retry archive for Chicago, Illinois, United States",
    });
    chicagoFails = false;
    fireEvent.click(
      screen.getByRole("button", {
        name: "Retry archive for Chicago, Illinois, United States",
      }),
    );

    // assert
    await waitFor(() => {
      const cities = within(
        screen.getByRole("list", { name: "Archive request status" }),
      ).getAllByRole("listitem");
      expect(cities[1]).toHaveTextContent(
        "Synthetic demo, not actual weather (UTC)",
      );
      expect(cities[2]).toHaveTextContent("2 records · Open-Meteo");
    });
    expect(
      screen.getByRole("button", {
        name: "Retry archive for Los Angeles, California, United States",
      }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", {
        name: "Retry archive for Chicago, Illinois, United States",
      }),
    ).not.toBeInTheDocument();
  });

  it("reuses a saved archive and shows it when a later request fails", async () => {
    // arrange
    let fail = false;
    let calls = 0;
    server.use(
      http.get(
        "https://archive-api.open-meteo.com/v1/archive",
        ({ request }) => {
          calls += 1;
          return fail
            ? HttpResponse.json(
                { reason: "Daily limit reached" },
                { status: 429 },
              )
            : respondWithArchive(request);
        },
      ),
    );
    const first = renderExplorer();
    await screen.findByText(/Showing 2 of 2 daily records/);
    first.unmount();
    fail = true;

    // act
    const fresh = renderExplorer();
    await screen.findByText(/Cached Open-Meteo data saved/);
    fresh.unmount();
    const key = Object.keys(localStorage).find((item) =>
      item.startsWith("weather-explorer-cache-v1:"),
    )!;
    const entry = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(
      key,
      JSON.stringify({ ...entry, savedAt: Date.now() - 25 * 60 * 60 * 1000 }),
    );
    renderExplorer();

    // assert
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Rate limit reached.",
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "Historical rate limit details for Boston, Massachusetts, United States",
      }),
    );
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Daily limit reached",
    );
    expect(screen.getByText(/Cached Open-Meteo data saved/)).toBeVisible();
    expect(screen.queryByText(/Synthetic demo/)).not.toBeInTheDocument();
    expect(calls).toBe(2);
  });

  it("reports when archive data cannot be saved", async () => {
    // arrange
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const storage = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new DOMException("Storage full", "QuotaExceededError");
      });
    server.use(
      http.get("https://archive-api.open-meteo.com/v1/archive", ({ request }) =>
        respondWithArchive(request),
      ),
    );

    // act
    renderExplorer();
    const warning = await screen.findByText(/Weather data could not be cached/);

    // assert
    expect(warning).toBeVisible();
    expect(log).toHaveBeenCalled();
    storage.mockRestore();
    log.mockRestore();
  });

  it("reports an empty archive result without rendering the grid", async () => {
    // arrange
    server.use(
      http.get("https://archive-api.open-meteo.com/v1/archive", () =>
        HttpResponse.json({
          timezone: "UTC",
          daily: {
            time: [],
            temperature_2m_max: [],
            temperature_2m_min: [],
            precipitation_sum: [],
          },
        }),
      ),
    );

    // act
    renderExplorer();

    // assert
    expect(
      await screen.findByText(
        "No archived daily data was returned for this date range.",
      ),
    ).toHaveAttribute("role", "status");
    expect(
      screen.queryByRole("grid", { name: "Historical climate records" }),
    ).not.toBeInTheDocument();
  });
});

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import type { ForecastResponse } from "./api/types";
import { useUnitSettings } from "./features/settings/unitSettingsStore";
import { createQueryWrapper } from "./test/queryWrapper";
import { server } from "./test/server";

const forecast: ForecastResponse = {
  timezone: "UTC",
  utc_offset_seconds: 0,
  current: {
    time: "2024-07-12T08:00",
    temperature_2m: 72,
    apparent_temperature: 74,
    relative_humidity_2m: 50,
    precipitation: 0,
    weather_code: 0,
    wind_speed_10m: 5,
    is_day: 1,
  },
  hourly: {
    time: [],
    temperature_2m: [],
    relative_humidity_2m: [],
    precipitation: [],
    precipitation_probability: [],
    weather_code: [],
    wind_speed_10m: [],
  },
  daily: {
    time: [],
    weather_code: [],
    temperature_2m_max: [],
    temperature_2m_min: [],
    precipitation_sum: [],
    precipitation_probability_max: [],
    sunrise: [],
    sunset: [],
  },
};

describe("App", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
    localStorage.clear();
    useUnitSettings.setState({ unitSystem: "imperial", storageError: null });
  });
  describe("successful navigation", () => {
    it("shares saved cities with Climate Explorer as the list changes", async () => {
      // arrange
      localStorage.setItem(
        "weather-explorer-saved-cities",
        JSON.stringify([
          { id: 2, name: "London", latitude: 51.5, longitude: -0.12 },
          { id: 3, name: "Paris", latitude: 48.86, longitude: 2.35 },
        ]),
      );
      window.history.replaceState(
        null,
        "",
        "/?city=Boston&cityId=1&latitude=42&longitude=-71&tab=climate",
      );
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
        http.get("https://api.open-meteo.com/v1/forecast", () =>
          HttpResponse.json(forecast),
        ),
      );
      render(<App />, { wrapper: createQueryWrapper() });
      fireEvent.click(
        await screen.findByText("Add saved cities to comparison"),
      );
      const addLondon = await screen.findByRole("button", {
        name: "Add London to comparison",
      });

      // act
      fireEvent.click(addLondon);
      fireEvent.click(
        screen.getByRole("button", { name: "Add Paris to comparison" }),
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Save current city" }),
      );
      fireEvent.click(screen.getByText("Show saved cities"));
      fireEvent.click(
        screen.getByRole("button", { name: "Remove London from saved cities" }),
      );

      // assert
      expect(
        screen.getByRole("heading", { name: "Compared cities (3/5)" }),
      ).toBeVisible();
      expect(
        screen.getByRole("button", { name: "Remove London" }),
      ).toBeVisible();
      expect(
        screen.queryByRole("button", { name: "Add London to comparison" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Add Boston to comparison" }),
      ).not.toBeInTheDocument();
      expect(new URL(window.location.href).searchParams.get("city")).toBe(
        "Boston",
      );
    });

    it("opens a saved city using the existing shareable navigation", () => {
      // arrange
      localStorage.setItem(
        "weather-explorer-saved-cities",
        JSON.stringify([
          {
            id: 2,
            name: "London",
            latitude: 51.5,
            longitude: -0.12,
            country: "United Kingdom",
            country_code: "GB",
          },
        ]),
      );
      window.history.replaceState(
        null,
        "",
        "/?tab=forecast&units=metric#weather",
      );
      server.use(
        http.get("https://api.open-meteo.com/v1/forecast", () =>
          HttpResponse.json(forecast),
        ),
      );
      render(<App />, { wrapper: createQueryWrapper() });

      // act
      fireEvent.click(screen.getByText("Show saved cities"));
      fireEvent.click(
        screen.getByRole("button", { name: "London, United Kingdom" }),
      );
      const url = new URL(window.location.href);

      // assert
      expect(url.searchParams.get("city")).toBe("London");
      expect(url.searchParams.get("countryCode")).toBe("GB");
      expect(url.searchParams.get("tab")).toBe("forecast");
      expect(url.searchParams.get("units")).toBe("metric");
      expect(url.hash).toBe("#weather");
      expect(screen.getByRole("combobox", { name: "Search city" })).toHaveValue(
        "London, United Kingdom",
      );
    });

    it("renders the dashboard heading and city search", () => {
      // arrange & act
      render(<App />, { wrapper: createQueryWrapper() });
      //assert
      expect(
        screen.getByRole("heading", { level: 1, name: "Weather Explorer" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("combobox", { name: "Search city" }),
      ).toBeVisible();
    });
    it("shows the selected city after a search result is chosen", async () => {
      //arrange
      server.use(
        http.get("https://geocoding-api.open-meteo.com/v1/search", () =>
          HttpResponse.json({
            results: [
              {
                id: 1,
                name: "Boston",
                latitude: 42.36,
                longitude: -71.06,
                country: "United States",
              },
            ],
          }),
        ),
        http.get("https://api.open-meteo.com/v1/forecast", () =>
          HttpResponse.json({
            ...forecast,
            timezone: "America/New_York",
            utc_offset_seconds: -14400,
            current: {
              time: "2024-07-12T08:00",
              temperature_2m: 72,
              apparent_temperature: 74,
              relative_humidity_2m: 50,
              precipitation: 0,
              weather_code: 0,
              wind_speed_10m: 5,
              is_day: 1,
            },
          }),
        ),
      );

      //act
      render(<App />, { wrapper: createQueryWrapper() });

      const input = screen.getByRole("combobox", { name: "Search city" });
      fireEvent.change(input, { target: { value: "Boston" } });
      await screen.findByRole("option", {
        name: "Boston, United States",
      });
      fireEvent.keyDown(input, { key: "ArrowDown" });
      fireEvent.keyDown(input, { key: "Enter" });

      const selectedHeading = await screen.findByRole("heading", {
        name: "Current weather in Boston, United States",
      });
      await screen.findByText("Clear sky");
      const clearSkyVisible = screen.queryByText("Clear sky") !== null;
      const selectedCity = new URL(window.location.href).searchParams.get(
        "city",
      );

      // Choosing the same city again shouldn't add a duplicate history entry.
      const pushState = vi.spyOn(window.history, "pushState");
      fireEvent.change(input, { target: { value: "Boston" } });
      fireEvent.click(
        await screen.findByRole("option", { name: "Boston, United States" }),
      );
      const duplicateHistoryCalls = pushState.mock.calls.length;
      pushState.mockRestore();

      //assert
      expect(selectedHeading).toBeInTheDocument();
      expect(clearSkyVisible).toBe(true);
      expect(selectedCity).toBe("Boston");
      expect(duplicateHistoryCalls).toBe(0);
    });
    it("restores a shared city and follows browser back and forward", async () => {
      //arrange
      const cityUrl =
        "/?city=Boston&cityId=1&latitude=42.36&longitude=-71.06&country=United+States";
      window.history.replaceState(null, "", "/?view=today#weather");
      window.history.pushState(null, "", cityUrl);
      server.use(
        http.get("https://api.open-meteo.com/v1/forecast", () =>
          HttpResponse.json({
            ...forecast,
            timezone: "America/New_York",
            utc_offset_seconds: -14400,
            current: {
              time: "2024-07-12T08:00",
              temperature_2m: 72,
              apparent_temperature: 74,
              relative_humidity_2m: 50,
              precipitation: 0,
              weather_code: 0,
              wind_speed_10m: 5,
              is_day: 1,
            },
          }),
        ),
      );

      //act
      render(<App />, { wrapper: createQueryWrapper() });
      const input = screen.getByRole("combobox", { name: "Search city" });
      if (!(input instanceof HTMLInputElement)) {
        throw new Error("City search control should be an input");
      }
      const initialCity = input.value;
      await screen.findByText("Clear sky");
      const initialWeatherVisible = screen.queryByText("Clear sky") !== null;

      fireEvent.change(input, { target: { value: "New" } });
      window.history.back();
      await waitFor(() => {
        if (input.value !== "")
          throw new Error("Expected empty city selection");
      });
      const cityAfterBack = input.value;
      const weatherVisibleAfterBack = screen.queryByText("Clear sky") !== null;
      const hashAfterBack = window.location.hash;

      window.history.forward();
      await waitFor(() => {
        if (input.value !== "Boston, United States") {
          throw new Error("Expected shared city selection");
        }
      });
      const cityAfterForward = input.value;
      await screen.findByText("Clear sky");
      const weatherVisibleAfterForward =
        screen.queryByText("Clear sky") !== null;

      //assert
      expect(initialCity).toBe("Boston, United States");
      expect(initialWeatherVisible).toBe(true);
      expect(cityAfterBack).toBe("");
      expect(weatherVisibleAfterBack).toBe(false);
      expect(hashAfterBack).toBe("#weather");
      expect(cityAfterForward).toBe("Boston, United States");
      expect(weatherVisibleAfterForward).toBe(true);
    });

    it("restores shared units and tabs and navigates their history without changing saved units", async () => {
      //arrange
      localStorage.setItem("weather-explorer-units", "imperial");
      window.history.replaceState(
        null,
        "",
        "/?city=Boston&cityId=1&latitude=42&longitude=-71&tab=forecast&units=metric&other=keep#weather",
      );
      const requestedUnits: string[] = [];
      server.use(
        http.get("https://api.open-meteo.com/v1/forecast", ({ request }) => {
          requestedUnits.push(
            new URL(request.url).searchParams.get("temperature_unit") ?? "",
          );
          return HttpResponse.json({
            ...forecast,
            timezone: "UTC",
            utc_offset_seconds: 0,
            current: {
              time: "2024-07-12T08:00",
              temperature_2m: 22,
              apparent_temperature: 22,
              relative_humidity_2m: 50,
              precipitation: 0,
              weather_code: 0,
              wind_speed_10m: 5,
              is_day: 1,
            },
          });
        }),
      );

      //act
      render(<App />, { wrapper: createQueryWrapper() });
      const initialTab = screen
        .getByRole("tab", { name: "Forecast" })
        .getAttribute("aria-selected");
      const initialMetricSelection = screen
        .getByRole("radio", { name: /metric/i })
        .matches(":checked");
      await screen.findByText("No daily forecast available.");
      const emptyForecastVisible =
        screen.queryByText("No daily forecast available.") !== null;
      const initialRequestedUnits = [...requestedUnits];
      const initialSavedUnits = localStorage.getItem("weather-explorer-units");

      fireEvent.click(screen.getByRole("tab", { name: "Today" }));
      fireEvent.click(screen.getByRole("radio", { name: /imperial/i }));
      const urlAfterSelection = new URL(window.location.href);

      window.history.back();
      await waitFor(() => {
        if (
          !screen.getByRole("radio", { name: /metric/i }).matches(":checked")
        ) {
          throw new Error("Expected metric units after going back");
        }
      });
      const viewAfterFirstBack = {
        units: screen
          .getByRole("radio", { name: /metric/i })
          .matches(":checked"),
        tab: screen
          .getByRole("tab", { name: "Today" })
          .getAttribute("aria-selected"),
      };

      window.history.back();
      await waitFor(() => {
        if (
          screen
            .getByRole("tab", { name: "Forecast" })
            .getAttribute("aria-selected") !== "true"
        ) {
          throw new Error("Expected forecast tab after going back");
        }
      });
      const tabAfterSecondBack = screen
        .getByRole("tab", { name: "Forecast" })
        .getAttribute("aria-selected");

      window.history.forward();
      await waitFor(() => {
        if (
          screen
            .getByRole("tab", { name: "Today" })
            .getAttribute("aria-selected") !== "true"
        ) {
          throw new Error("Expected today tab after going forward");
        }
      });
      const tabAfterFirstForward = screen
        .getByRole("tab", { name: "Today" })
        .getAttribute("aria-selected");

      window.history.forward();
      await waitFor(() => {
        if (
          !screen.getByRole("radio", { name: /imperial/i }).matches(":checked")
        ) {
          throw new Error("Expected imperial units after going forward");
        }
      });
      const finalImperialSelection = screen
        .getByRole("radio", { name: /imperial/i })
        .matches(":checked");
      const finalSavedUnits = localStorage.getItem("weather-explorer-units");

      //assert
      expect(initialTab).toBe("true");
      expect(initialMetricSelection).toBe(true);
      expect(emptyForecastVisible).toBe(true);
      expect(initialRequestedUnits).toEqual(["celsius"]);
      expect(initialSavedUnits).toBe("imperial");
      expect(urlAfterSelection.searchParams.get("tab")).toBe("today");
      expect(urlAfterSelection.searchParams.get("units")).toBe("imperial");
      expect(urlAfterSelection.searchParams.get("other")).toBe("keep");
      expect(urlAfterSelection.hash).toBe("#weather");
      expect(viewAfterFirstBack).toEqual({ units: true, tab: "true" });
      expect(tabAfterSecondBack).toBe("true");
      expect(tabAfterFirstForward).toBe("true");
      expect(finalImperialSelection).toBe(true);
      expect(finalSavedUnits).toBe("imperial");
    });

    it("preserves the displayed units when navigating back to a legacy URL", async () => {
      //arrange
      window.history.replaceState(null, "", "/?other=legacy");
      window.history.pushState(null, "", "/?tab=forecast&units=metric");
      //act
      render(<App />, { wrapper: createQueryWrapper() });
      const initialUnits = screen
        .getByRole("radio", { name: /metric/i })
        .matches(":checked");

      window.history.back();
      await waitFor(() => {
        if (
          !screen.getByRole("radio", { name: /imperial/i }).matches(":checked")
        ) {
          throw new Error("Expected saved units for legacy link");
        }
      });
      const unitsAfterBack = screen
        .getByRole("radio", { name: /imperial/i })
        .matches(":checked");

      fireEvent.click(screen.getByRole("radio", { name: /metric/i }));
      window.history.back();
      await waitFor(() => {
        if (
          !screen.getByRole("radio", { name: /imperial/i }).matches(":checked")
        ) {
          throw new Error("Expected saved units after the second back action");
        }
      });
      const finalUrl = new URL(window.location.href);
      const finalUnits = screen
        .getByRole("radio", { name: /imperial/i })
        .matches(":checked");

      //assert
      expect(initialUnits).toBe(true);
      expect(unitsAfterBack).toBe(true);
      expect(finalUnits).toBe(true);
      expect(finalUrl.searchParams.get("other")).toBe("legacy");
      expect(finalUrl.searchParams.get("units")).toBe("imperial");
    });
  });

  describe("error paths", () => {
    it("reports invalid view settings while keeping valid settings usable", () => {
      //arrange
      window.history.replaceState(null, "", "/?tab=bad&units=metric");
      //act
      render(<App />, { wrapper: createQueryWrapper() });
      const alertText = screen.queryByRole("alert")?.textContent;
      const metricSelected = screen
        .getByRole("radio", { name: /metric/i })
        .matches(":checked");
      fireEvent.click(screen.getByRole("radio", { name: /imperial/i }));
      const alertCleared = screen.queryByRole("alert") === null;
      const tab = new URL(window.location.href).searchParams.get("tab");

      //assert
      expect(alertText).toContain("The weather view in this link is invalid.");
      expect(metricSelected).toBe(true);
      expect(alertCleared).toBe(true);
      expect(tab).toBe("today");
    });

    it("reports failure to add the initial settings to the address bar", () => {
      //arrange
      const logError = vi.spyOn(console, "error").mockImplementation(() => {});
      const replaceState = vi
        .spyOn(window.history, "replaceState")
        .mockImplementation(() => {
          throw new Error("History unavailable");
        });
      //act
      render(<App />, { wrapper: createQueryWrapper() });
      //assert
      expect(screen.getByRole("alert")).toHaveTextContent(
        "The weather view could not be saved in the address bar.",
      );
      expect(logError).toHaveBeenCalled();
      replaceState.mockRestore();
      logError.mockRestore();
    });

    it("keeps unit selection usable if updating its URL fails", () => {
      //arrange
      const logError = vi.spyOn(console, "error").mockImplementation(() => {});
      //act
      render(<App />, { wrapper: createQueryWrapper() });
      const pushState = vi
        .spyOn(window.history, "pushState")
        .mockImplementation(() => {
          throw new Error("History unavailable");
        });
      fireEvent.click(screen.getByRole("radio", { name: /metric/i }));
      //assert
      expect(screen.getByRole("radio", { name: /metric/i })).toBeChecked();
      expect(screen.getByRole("alert")).toHaveTextContent(
        "The weather view could not be saved in the address bar.",
      );
      expect(localStorage.getItem("weather-explorer-units")).toBe("metric");
      pushState.mockRestore();
      logError.mockRestore();
    });

    it("reports invalid city links without requesting weather", () => {
      //arrange
      window.history.replaceState(null, "", "/?city=Boston");
      //act
      render(<App />, { wrapper: createQueryWrapper() });
      //assert
      expect(screen.getByRole("alert")).toHaveTextContent(
        "The city in this link is invalid.",
      );
      expect(screen.getByRole("combobox", { name: "Search city" })).toHaveValue(
        "",
      );
      expect(
        screen.queryByRole("region", { name: /current weather/i }),
      ).toBeNull();
    });
    it("keeps the selection usable if updating the address bar fails", async () => {
      //arrange
      const logError = vi.spyOn(console, "error").mockImplementation(() => {});
      const pushState = vi
        .spyOn(window.history, "pushState")
        .mockImplementation(() => {
          throw new Error("History unavailable");
        });
      server.use(
        http.get("https://geocoding-api.open-meteo.com/v1/search", () =>
          HttpResponse.json({
            results: [{ id: 1, name: "Boston", latitude: 42, longitude: -71 }],
          }),
        ),
        http.get("https://api.open-meteo.com/v1/forecast", () =>
          HttpResponse.json({
            ...forecast,
            timezone: "UTC",
            utc_offset_seconds: 0,
            current: {
              time: "2024-07-12T08:00",
              temperature_2m: 72,
              apparent_temperature: 74,
              relative_humidity_2m: 50,
              precipitation: 0,
              weather_code: 0,
              wind_speed_10m: 5,
              is_day: 1,
            },
          }),
        ),
      );
      //act
      render(<App />, { wrapper: createQueryWrapper() });
      fireEvent.change(screen.getByRole("combobox"), {
        target: { value: "Boston" },
      });
      fireEvent.click(await screen.findByRole("option", { name: "Boston" }));

      //assert
      expect(screen.getByRole("alert")).toHaveTextContent(
        "The city could not be saved in the address bar.",
      );
      expect(await screen.findByText("Clear sky")).toBeInTheDocument();
      expect(logError).toHaveBeenCalled();
      pushState.mockRestore();
      logError.mockRestore();
    });
  });
});

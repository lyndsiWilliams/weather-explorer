import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ForecastResponse, GeocodingResult } from "../../api/types";
import { createQueryWrapper } from "../../test/queryWrapper";
import { server } from "../../test/server";
import { UnitSettings as UnitSettingsControl } from "../settings/UnitSettings";
import { useUnitSettings } from "../settings/unitSettingsStore";
import { TodayWeather as WeatherView } from "./TodayWeather";
import type { WeatherTab } from "./weatherView";

vi.mock("./TemperatureTimeline", () => ({
  TemperatureTimeline: () => <div data-testid="temperature-timeline" />,
}));

vi.mock("./PastWeatherCharts", () => ({
  PastWeatherCharts: () => <div data-testid="past-weather-charts" />,
}));

vi.mock("../climate/ClimateExplorer", () => ({
  ClimateExplorer: ({ city }: { city: GeocodingResult }) => (
    <div data-testid="climate-explorer">Climate Explorer for {city.name}</div>
  ),
}));

function UnitSettings() {
  const unitSystem = useUnitSettings((state) => state.unitSystem);
  const setUnitSystem = useUnitSettings((state) => state.setUnitSystem);
  return (
    <UnitSettingsControl
      unitSystem={unitSystem}
      onUnitSystemChange={setUnitSystem}
    />
  );
}

function TodayWeather({ city }: { city: GeocodingResult }) {
  const [activeTab, setActiveTab] = useState<WeatherTab>("today");
  const unitSystem = useUnitSettings((state) => state.unitSystem);
  return (
    <WeatherView
      city={city}
      savedCities={[]}
      unitSystem={unitSystem}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    />
  );
}

const city: GeocodingResult = {
  id: 1,
  name: "Boston",
  admin1: "Massachusetts",
  country: "United States",
  latitude: 42.36,
  longitude: -71.06,
};

const forecast: ForecastResponse = {
  timezone: "America/New_York",
  utc_offset_seconds: -14400,
  current: {
    time: "2024-07-12T08:00",
    temperature_2m: 72,
    apparent_temperature: 74,
    relative_humidity_2m: 50,
    precipitation: 0.1,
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

describe("TodayWeather", () => {
  beforeEach(() => {
    localStorage.clear();
    useUnitSettings.setState({ unitSystem: "imperial", storageError: null });
  });
  it("navigates between accessible weather views without refetching", async () => {
    //arrange
    let requestCount = 0;
    server.use(
      http.get("https://api.open-meteo.com/v1/forecast", () => {
        requestCount += 1;
        return HttpResponse.json(forecast);
      }),
    );
    //act
    render(<TodayWeather city={city} />, { wrapper: createQueryWrapper() });

    await screen.findByText("72 °F");
    const today = screen.getByRole("tab", { name: "Today" });
    const daily = screen.getByRole("tab", { name: "Forecast" });
    const past = screen.getByRole("tab", { name: "Past Month" });
    const details = screen.getByRole("tab", { name: "Details" });
    const climate = screen.getByRole("tab", { name: "Climate Explorer" });
    [today, daily, past, details, climate].forEach((tab) => {
      tab.scrollIntoView = vi.fn();
    });
    const panel = screen.getByRole("tabpanel", { name: "Today" });
    const initialTabState = {
      selected: today.getAttribute("aria-selected"),
      tabIndex: today.getAttribute("tabindex"),
      otherTabIndex: daily.getAttribute("tabindex"),
      controlsPanel: today.getAttribute("aria-controls") === panel.id,
      panelLabelsTab: panel.getAttribute("aria-labelledby") === today.id,
    };

    today.focus();
    fireEvent.keyDown(today, { key: "ArrowRight" });
    const forecastNavigation = {
      focused: daily === document.activeElement,
      selected: daily.getAttribute("aria-selected"),
      panelText: screen.getByRole("tabpanel", { name: "Forecast" }).textContent,
      currentTemperatureVisible: screen.queryByText("72 °F") !== null,
    };

    fireEvent.keyDown(daily, { key: "ArrowLeft" });
    const returnedToToday = today === document.activeElement;
    fireEvent.keyDown(today, { key: "ArrowLeft" });
    const previousWrapsToClimate = {
      focused: climate === document.activeElement,
      message: (await screen.findByTestId("climate-explorer")).textContent,
    };
    fireEvent.keyDown(climate, { key: "ArrowRight" });
    const nextWrapsToToday = today === document.activeElement;
    fireEvent.keyDown(today, { key: "End" });
    const endFocusesLastTab = climate === document.activeElement;
    fireEvent.keyDown(climate, { key: "Home" });
    const homeFocusesFirstTab = today === document.activeElement;
    fireEvent.keyDown(today, { key: "Tab" });
    const selectionAfterTab = today.getAttribute("aria-selected");

    fireEvent.click(past);
    const pastPanelText = screen.getByRole("tabpanel", {
      name: "Past Month",
    }).textContent;
    fireEvent.click(details);
    await screen.findByRole("heading", { name: "Hourly weather details" });
    const detailsHeadingVisible =
      screen.queryByRole("heading", { name: "Hourly weather details" }) !==
      null;
    const climateLink = screen.getByRole("button", {
      name: "Climate Explorer",
    });
    climateLink.focus();
    fireEvent.click(climateLink);
    const climateLinkNavigation = {
      selected: climate.getAttribute("aria-selected"),
      focused: climate === document.activeElement,
      message: (await screen.findByTestId("climate-explorer")).textContent,
    };
    fireEvent.click(today);
    const todayTemperatureVisible = screen.queryByText("72 °F") !== null;

    //assert
    expect(initialTabState).toEqual({
      selected: "true",
      tabIndex: "0",
      otherTabIndex: "-1",
      controlsPanel: true,
      panelLabelsTab: true,
    });
    [today, daily, past, details, climate].forEach((tab) => {
      expect(tab).toHaveClass("cursor-pointer");
    });
    expect(forecastNavigation).toEqual({
      focused: true,
      selected: "true",
      panelText: expect.stringContaining("Daily forecast"),
      currentTemperatureVisible: false,
    });
    expect(returnedToToday).toBe(true);
    expect(previousWrapsToClimate).toEqual({
      focused: true,
      message: "Climate Explorer for Boston",
    });
    expect(nextWrapsToToday).toBe(true);
    expect(endFocusesLastTab).toBe(true);
    expect(homeFocusesFirstTab).toBe(true);
    expect(daily.scrollIntoView).toHaveBeenCalledWith({
      block: "nearest",
      inline: "nearest",
    });
    expect(climate.scrollIntoView).toHaveBeenCalledTimes(2);
    expect(today.scrollIntoView).toHaveBeenCalledTimes(3);
    expect(selectionAfterTab).toBe("true");
    expect(pastPanelText).toContain("Past 30 days");
    expect(detailsHeadingVisible).toBe(true);
    expect(climateLinkNavigation).toEqual({
      selected: "true",
      focused: true,
      message: "Climate Explorer for Boston",
    });
    expect(todayTemperatureVisible).toBe(true);
    expect(requestCount).toBe(1);
  });

  it("keeps the Climate Explorer mounted when browser history opens its tab", async () => {
    // arrange
    server.use(
      http.get("https://api.open-meteo.com/v1/forecast", () =>
        HttpResponse.json(forecast),
      ),
    );
    const onTabChange = vi.fn();
    const weatherView = (activeTab: WeatherTab) => (
      <WeatherView
        city={city}
        savedCities={[]}
        unitSystem="imperial"
        activeTab={activeTab}
        onTabChange={onTabChange}
      />
    );
    const { rerender } = render(weatherView("today"), {
      wrapper: createQueryWrapper(),
    });

    // act
    rerender(weatherView("climate"));
    const climate = await screen.findByTestId("climate-explorer");
    rerender(weatherView("today"));

    // assert
    expect(climate).toBeInTheDocument();
    expect(screen.getByTestId("climate-explorer")).toBeInTheDocument();
  });

  it("requests and displays the selected city's weather in the chosen units", async () => {
    //arrange
    const requests: URL[] = [];
    server.use(
      http.get("https://api.open-meteo.com/v1/forecast", ({ request }) => {
        const url = new URL(request.url);
        requests.push(url);
        const metric = url.searchParams.get("temperature_unit") === "celsius";
        return HttpResponse.json({
          ...forecast,
          current: {
            ...forecast.current,
            temperature_2m: metric ? 22.2 : 72,
            apparent_temperature: metric ? 23.3 : 74,
            wind_speed_10m: metric ? 8 : 5,
            precipitation: metric ? 2.5 : 0.1,
          },
        });
      }),
    );

    //act
    const { rerender } = render(
      <>
        <UnitSettings />
        <TodayWeather city={city} />
      </>,
      { wrapper: createQueryWrapper() },
    );

    const loadingMessage = screen.getByRole("status").textContent;
    await screen.findByText("72 °F");
    const imperialValues = {
      temperature: screen.queryByText("72 °F") !== null,
      feelsLike: screen.queryByText("74 °F") !== null,
      humidity: screen.queryByText("50 %") !== null,
      windSpeed: screen.queryByText("5 mph") !== null,
      precipitation: screen.queryByText("0.1 in") !== null,
      condition: screen.queryByText("Clear sky") !== null,
    };
    const currentIconHidden = screen
      .getByRole("region", { name: /current weather/i })
      .querySelector("svg")
      ?.getAttribute("aria-hidden");
    const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const observed = new Date("2024-07-12T12:00:00Z");
    const format = (timeZone: string) =>
      new Intl.DateTimeFormat(undefined, {
        timeZone,
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZoneName: "short",
      }).format(observed);
    const observationTimes = {
      city: screen.getByText(/Observed \(city time\):/).textContent,
      user: screen.getByText(/Observed \(your time\):/).textContent,
    };
    const imperialCoordinates = {
      latitude: requests[0]?.searchParams.get("latitude"),
      longitude: requests[0]?.searchParams.get("longitude"),
    };

    fireEvent.click(screen.getByRole("radio", { name: /metric/i }));
    await screen.findByText("22.2 °C");
    const metricValues = {
      temperature: screen.queryByText("22.2 °C") !== null,
      feelsLike: screen.queryByText("23.3 °C") !== null,
      windSpeed: screen.queryByText("8 km/h") !== null,
      precipitation: screen.queryByText("2.5 mm") !== null,
      windUnit: requests[1]?.searchParams.get("wind_speed_unit"),
      precipitationUnit: requests[1]?.searchParams.get("precipitation_unit"),
    };

    rerender(
      <>
        <UnitSettings />
        <TodayWeather city={{ ...city, name: "London", latitude: 51.5 }} />
      </>,
    );
    await waitFor(() => {
      if (requests[2]?.searchParams.get("latitude") !== "51.5") {
        throw new Error("Expected the London forecast request");
      }
    });
    const londonHeading = screen.getByRole("heading", {
      name: /current weather in london/i,
    }).textContent;

    //assert
    expect(loadingMessage).toContain("Loading weather...");
    expect(imperialValues).toEqual({
      temperature: true,
      feelsLike: true,
      humidity: true,
      windSpeed: true,
      precipitation: true,
      condition: true,
    });
    expect(currentIconHidden).toBe("true");
    expect(observationTimes).toEqual({
      city: expect.stringContaining(format("America/New_York")),
      user: expect.stringContaining(format(userTimezone)),
    });
    expect(imperialCoordinates).toEqual({
      latitude: "42.36",
      longitude: "-71.06",
    });
    expect(metricValues).toEqual({
      temperature: true,
      feelsLike: true,
      windSpeed: true,
      precipitation: true,
      windUnit: "kmh",
      precipitationUnit: "mm",
    });
    expect(londonHeading).toContain("Current weather in London");
  });
  it("shows unavailable measurements and unknown conditions", async () => {
    //arrange
    server.use(
      http.get("https://api.open-meteo.com/v1/forecast", () =>
        HttpResponse.json({
          ...forecast,
          current: {
            ...forecast.current,
            temperature_2m: null,
            apparent_temperature: null,
            relative_humidity_2m: null,
            precipitation: null,
            weather_code: null,
            wind_speed_10m: null,
          },
        }),
      ),
    );
    //act
    render(<TodayWeather city={city} />, { wrapper: createQueryWrapper() });
    //assert
    expect(await screen.findByText("Unknown conditions")).toBeInTheDocument();
    expect(screen.getAllByText("Unavailable")).toHaveLength(5);
  });
  it("reports when the observation time cannot be displayed", async () => {
    //arrange
    const logError = vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(
      http.get("https://api.open-meteo.com/v1/forecast", () =>
        HttpResponse.json({ ...forecast, utc_offset_seconds: null }),
      ),
    );
    //act
    render(<TodayWeather city={city} />, { wrapper: createQueryWrapper() });
    //assert
    expect(
      await screen.findByText("Observation time unavailable."),
    ).toBeVisible();
    expect(logError).toHaveBeenCalledWith(
      "Open-Meteo returned data that could not be cached.",
    );
    logError.mockRestore();
  });
  it("updates the daily forecast along with current weather when units change", async () => {
    //arrange
    let requestCount = 0;
    server.use(
      http.get("https://api.open-meteo.com/v1/forecast", ({ request }) => {
        requestCount += 1;
        const metric =
          new URL(request.url).searchParams.get("temperature_unit") ===
          "celsius";
        return HttpResponse.json({
          ...forecast,
          daily: {
            time: ["2024-07-12"],
            weather_code: [61],
            temperature_2m_max: [metric ? 24 : 75],
            temperature_2m_min: [metric ? 15 : 59],
            precipitation_sum: [0],
            precipitation_probability_max: [40],
            sunrise: [""],
            sunset: [""],
          },
        });
      }),
    );
    //act
    render(
      <>
        <UnitSettings />
        <TodayWeather city={city} />
      </>,
      { wrapper: createQueryWrapper() },
    );

    fireEvent.click(screen.getByRole("tab", { name: "Forecast" }));
    await screen.findByText("75 °F");
    const imperialForecastVisible = screen.queryByText("75 °F") !== null;
    const requestsBeforeUnitChange = requestCount;
    fireEvent.click(screen.getByRole("radio", { name: /metric/i }));
    await screen.findByText("24 °C");
    const metricForecastVisible = screen.queryByText("24 °C") !== null;

    //assert
    expect(imperialForecastVisible).toBe(true);
    expect(requestsBeforeUnitChange).toBe(1);
    expect(metricForecastVisible).toBe(true);
    expect(requestCount).toBe(2);
  });
  it("updates past weather in the same request when units change", async () => {
    //arrange
    let requestCount = 0;
    server.use(
      http.get("https://api.open-meteo.com/v1/forecast", ({ request }) => {
        requestCount += 1;
        const metric =
          new URL(request.url).searchParams.get("temperature_unit") ===
          "celsius";
        return HttpResponse.json({
          ...forecast,
          daily: {
            time: ["2024-07-11"],
            weather_code: [61],
            temperature_2m_max: [metric ? 24 : 75],
            temperature_2m_min: [metric ? 15 : 59],
            precipitation_sum: [metric ? 2.5 : 0.1],
            precipitation_probability_max: [null],
            sunrise: [""],
            sunset: [""],
          },
        });
      }),
    );
    //act
    render(
      <>
        <UnitSettings />
        <TodayWeather city={city} />
      </>,
      { wrapper: createQueryWrapper() },
    );

    fireEvent.click(screen.getByRole("tab", { name: "Past Month" }));
    fireEvent.click(await screen.findByText("Show past daily weather"));
    const imperialTable = screen.getByRole("table");
    const imperialValueVisible =
      within(imperialTable).getByText("75 °F").closest("details")?.open ===
      true;
    const requestsBeforeUnitChange = requestCount;
    fireEvent.click(screen.getByRole("radio", { name: /metric/i }));
    fireEvent.click(await screen.findByText("Show past daily weather"));
    const metricTable = screen.getByRole("table");
    const metricValueVisible =
      within(metricTable).getByText("24 °C").closest("details")?.open === true;
    const metricPrecipitationVisible =
      within(metricTable).getByText("2.5 mm").closest("details")?.open === true;

    //assert
    expect(imperialValueVisible).toBe(true);
    expect(requestsBeforeUnitChange).toBe(1);
    expect(metricValueVisible).toBe(true);
    expect(metricPrecipitationVisible).toBe(true);
    expect(requestCount).toBe(2);
  });
  it("updates hourly weather in the same request when units change", async () => {
    //arrange
    let requestCount = 0;
    server.use(
      http.get("https://api.open-meteo.com/v1/forecast", ({ request }) => {
        requestCount += 1;
        const metric =
          new URL(request.url).searchParams.get("temperature_unit") ===
          "celsius";
        return HttpResponse.json({
          ...forecast,
          hourly: {
            time: ["2024-07-12T09:00"],
            temperature_2m: [metric ? 24 : 75],
            relative_humidity_2m: [50],
            precipitation: [0],
            precipitation_probability: [0],
            weather_code: [61],
            wind_speed_10m: [metric ? 8 : 5],
          },
        });
      }),
    );
    //act
    render(
      <>
        <UnitSettings />
        <TodayWeather city={city} />
      </>,
      { wrapper: createQueryWrapper() },
    );

    await screen.findByText("75 °F");
    const imperialValueVisible = screen.queryByText("75 °F") !== null;
    const requestsBeforeUnitChange = requestCount;
    fireEvent.click(screen.getByRole("radio", { name: /metric/i }));
    await screen.findByText("24 °C");
    const metricValueVisible = screen.queryByText("24 °C") !== null;

    //assert
    expect(imperialValueVisible).toBe(true);
    expect(requestsBeforeUnitChange).toBe(1);
    expect(metricValueVisible).toBe(true);
    expect(requestCount).toBe(2);
  });
  it("shows a request error and lets the user retry", async () => {
    //arrange
    let requestCount = 0;
    server.use(
      http.get("https://api.open-meteo.com/v1/forecast", () => {
        requestCount += 1;
        return requestCount === 1
          ? HttpResponse.json({ error: true }, { status: 400 })
          : HttpResponse.json(forecast);
      }),
    );
    //act
    render(<TodayWeather city={city} />, { wrapper: createQueryWrapper() });
    const errorMessage = await screen
      .findByRole("alert")
      .then((alert) => alert.textContent?.trim());
    expect(
      screen.getByText(
        "Synthetic demo data, not actual weather. Times are UTC.",
      ),
    ).toBeVisible();
    expect(screen.getByText(/Demo time \(UTC\):/)).toBeVisible();
    expect(screen.getByText(/Demo time \(your time\):/)).toBeVisible();
    expect(screen.getByText("Forecast times are shown in UTC.")).toBeVisible();
    fireEvent.click(screen.getByRole("tab", { name: "Past Month" }));
    expect(
      screen.getByText(
        "Synthetic demo data, not actual weather. Times are UTC.",
      ),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("tab", { name: "Details" }));
    expect(
      await screen.findByText(
        "Synthetic demo data, not actual weather. Times are UTC.",
      ),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("tab", { name: "Today" }));
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    await screen.findByText("72 °F");
    const loadedTemperatureVisible = screen.queryByText("72 °F") !== null;

    //assert
    expect(errorMessage).toContain("Live weather unavailable:");
    expect(screen.queryByText(/Synthetic demo data/)).not.toBeInTheDocument();
    expect(loadedTemperatureVisible).toBe(true);
    expect(requestCount).toBe(2);
  });

  it("places fallback status and retry inside each weather tab's main card", async () => {
    // arrange
    let requestCount = 0;
    server.use(
      http.get("https://api.open-meteo.com/v1/forecast", () => {
        requestCount += 1;
        return requestCount === 1
          ? HttpResponse.json(
              { reason: "Daily limit reached" },
              { status: 429 },
            )
          : HttpResponse.json(forecast);
      }),
    );
    render(<TodayWeather city={city} />, { wrapper: createQueryWrapper() });

    // act & assert
    for (const [tab, heading] of [
      ["Today", "Current weather in Boston, Massachusetts, United States"],
      ["Forecast", "Daily forecast"],
      ["Past Month", "Past 30 days"],
      ["Details", "Hourly weather details"],
    ]) {
      fireEvent.click(screen.getByRole("tab", { name: tab }));
      const card = await screen.findByRole("region", { name: heading });
      expect(
        await within(card).findByText(
          "Synthetic demo data, not actual weather. Times are UTC.",
        ),
      ).toBeVisible();
      expect(within(card).getByRole("alert")).toHaveTextContent(
        "Rate limit reached.",
      );
      expect(within(card).getByRole("button", { name: "Retry" })).toBeVisible();
    }

    fireEvent.click(screen.getByRole("tab", { name: "Climate Explorer" }));
    await screen.findByTestId("climate-explorer");
    expect(screen.queryByText("Rate limit reached.")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Details" }));
    fireEvent.click(
      within(
        await screen.findByRole("region", { name: "Hourly weather details" }),
      ).getByRole("button", { name: "Retry" }),
    );
    expect(await screen.findByText("Source: Open-Meteo.")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(requestCount).toBe(2);
  });

  it("uses a stale saved forecast when a later request is rate limited", async () => {
    // arrange
    let fail = false;
    server.use(
      http.get("https://api.open-meteo.com/v1/forecast", () =>
        fail
          ? HttpResponse.json(
              { reason: "Daily limit reached" },
              { status: 429 },
            )
          : HttpResponse.json(forecast),
      ),
    );
    const view = render(<TodayWeather city={city} />, {
      wrapper: createQueryWrapper(),
    });
    await screen.findByText("72 °F");
    view.unmount();
    fail = true;
    const fresh = render(<TodayWeather city={city} />, {
      wrapper: createQueryWrapper(),
    });
    expect(
      await screen.findByText(/Cached Open-Meteo data saved/),
    ).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    fresh.unmount();
    const key = Object.keys(localStorage).find((item) =>
      item.startsWith("weather-explorer-cache-v1:"),
    )!;
    const entry = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(
      key,
      JSON.stringify({ ...entry, savedAt: Date.now() - 31 * 60 * 1000 }),
    );

    // act
    render(<TodayWeather city={city} />, { wrapper: createQueryWrapper() });

    // assert
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Rate limit reached.",
    );
    fireEvent.keyDown(document, { key: "Tab" });
    fireEvent.focus(
      screen.getByRole("button", { name: "Weather rate limit details" }),
    );
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Daily limit reached",
    );
    expect(screen.getByRole("button", { name: "Retry" })).toBeVisible();
    expect(screen.getByText(/Cached Open-Meteo data saved/)).toBeVisible();
    expect(screen.getByText("72 °F")).toBeVisible();
    expect(screen.queryByText(/Synthetic demo data/)).not.toBeInTheDocument();
  });
});

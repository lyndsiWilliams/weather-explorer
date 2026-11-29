import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ForecastResponse } from "../../api/types";
import { unitSystems } from "../settings/unitSettingsStore";
import { HourlyForecast } from "./HourlyForecast";

// When clocks fall back, 1:00 AM occurs twice: once in daylight time and once in standard time.
// The API's fixed offset keeps their timestamps distinct.
const times = Array.from({ length: 28 }, (_, index) =>
  new Date(Date.UTC(2024, 10, 3, index)).toISOString().slice(0, 16),
);
const forecast: ForecastResponse = {
  timezone: "America/New_York",
  utc_offset_seconds: -14400,
  current: {
    time: "2024-11-03T00:30",
    temperature_2m: 72,
    apparent_temperature: 74,
    relative_humidity_2m: 50,
    precipitation: 0,
    weather_code: 0,
    wind_speed_10m: 5,
    is_day: 1,
  },
  hourly: {
    time: times,
    temperature_2m: times.map((_, index) => (index === 1 ? null : 70)),
    relative_humidity_2m: times.map(() => 50),
    precipitation: times.map(() => 0),
    precipitation_probability: times.map((_, index) =>
      index === 1 ? null : 0,
    ),
    weather_code: times.map((_, index) => (index === 1 ? null : 61)),
    wind_speed_10m: times.map(() => 5),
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

function cityTime(instant: string) {
  return `${new Intl.DateTimeFormat(undefined, {
    timeZone: "America/New_York",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(instant))} (America/New_York)`;
}

describe("HourlyForecast", () => {
  describe("forecast display", () => {
    it("shows only the next 24 hours with city-local times and missing values", () => {
      // arrange & act
      render(
        <HourlyForecast forecast={forecast} units={unitSystems.imperial} />,
      );
      //assert
      const strip = screen.getByRole("region", { name: "Hourly forecast" });
      expect(strip).toHaveAttribute("tabindex", "0");
      const rows = within(strip).getAllByRole("listitem");
      expect(rows).toHaveLength(24);
      expect(
        within(rows[0]).getByText(cityTime("2024-11-03T05:00:00Z")),
      ).toBeVisible();
      expect(
        within(rows[1]).getByText(cityTime("2024-11-03T06:00:00Z")),
      ).toBeVisible();
      expect(within(rows[0]).getByText("Unknown conditions")).toBeVisible();
      expect(within(rows[0]).getAllByText("Unavailable")).toHaveLength(2);
      expect(within(rows[1]).getByText("70 °F")).toBeVisible();
      expect(within(rows[1]).getByText("5 mph")).toBeVisible();
      expect(within(rows[1]).getByText("0 %")).toBeVisible();
      expect(
        screen.queryByText(cityTime("2024-11-03T04:00:00Z")),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText(cityTime("2024-11-04T05:00:00Z")),
      ).not.toBeInTheDocument();
    });

    it("shows the chosen metric units and reports an invalid timezone", () => {
      // arrange & act
      render(
        <HourlyForecast
          forecast={{ ...forecast, timezone: "invalid" }}
          units={unitSystems.metric}
        />,
      );
      //assert
      expect(screen.getAllByText("Time unavailable")).toHaveLength(24);
      expect(screen.getAllByText("70 °C")).toHaveLength(23);
      expect(screen.getAllByText("5 km/h")).toHaveLength(24);
    });
  });

  it("explains when no upcoming hours are available", () => {
    // arrange & act
    render(
      <HourlyForecast
        forecast={{ ...forecast, hourly: { ...forecast.hourly, time: [] } }}
        units={unitSystems.imperial}
      />,
    );
    //assert
    expect(screen.getByText("No hourly forecast available.")).toBeVisible();
  });
});

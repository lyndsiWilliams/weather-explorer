import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ForecastResponse } from "../../api/types";
import { DailyForecast } from "./DailyForecast";

function expectedCityClockTime(instant: string) {
  const timezone = "America/New_York";
  return new Intl.DateTimeFormat(undefined, {
    timeZone: timezone,
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(instant));
}

function expectedDate(date: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: "UTC",
    ...options,
  }).format(new Date(`${date}T12:00:00Z`));
}

const forecast: ForecastResponse = {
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
    time: ["2024-07-11", "2024-07-12", "2024-07-13"],
    weather_code: [0, 61, null],
    temperature_2m_max: [70, 75, null],
    temperature_2m_min: [55, 60, 0],
    precipitation_sum: [0, 0.1, null],
    precipitation_probability_max: [0, 80, null],
    sunrise: ["", "2024-07-12T05:30", "2024-07-13T05:31"],
    sunset: ["", "2024-07-12T20:20", "2024-07-13T20:19"],
  },
};

describe("DailyForecast", () => {
  describe("forecast display", () => {
    it("shows future daily data without including past days", () => {
      // arrange & act
      render(
        <DailyForecast forecast={forecast} temperatureUnit="fahrenheit" />,
      );

      //assert
      const cards = within(
        screen.getByRole("list", { name: "Daily forecast" }),
      ).getAllByRole("listitem");
      expect(cards).toHaveLength(2);
      expect(screen.queryByText("Jul 11")).not.toBeInTheDocument();
      const today = cards[0];
      expect(
        within(today).getByRole("heading", { name: "Today" }),
      ).toBeVisible();
      expect(
        within(today).getByText(
          expectedDate("2024-07-12", { month: "short", day: "numeric" }),
        ),
      ).toBeVisible();
      expect(within(today).getByRole("button", { name: "Rain" })).toBeVisible();
      expect(today.querySelector(".lucide-cloud-rain")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
      expect(within(today).getByText("75 °F")).toBeInTheDocument();
      expect(within(today).getByText("60 °F")).toBeInTheDocument();
      expect(within(today).getByText("80 %")).toBeInTheDocument();
      expect(within(today).getByText("Precipitation chance")).toBeVisible();
      expect(
        within(today).getByText(expectedCityClockTime("2024-07-12T09:30:00Z")),
      ).toBeInTheDocument();
      expect(
        within(today).getByText(expectedCityClockTime("2024-07-13T00:20:00Z")),
      ).toBeInTheDocument();

      const tomorrow = cards[1];
      expect(
        within(tomorrow).getByRole("heading", {
          name: expectedDate("2024-07-13", { weekday: "short" }),
        }),
      ).toBeVisible();
      expect(
        within(tomorrow).getByText(
          expectedDate("2024-07-13", { month: "short", day: "numeric" }),
        ),
      ).toBeVisible();
      expect(
        within(tomorrow).getByRole("button", { name: "Unknown conditions" }),
      ).toBeInTheDocument();
      expect(tomorrow.querySelector(".lucide-circle-help")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
      expect(within(tomorrow).getByText("0 °F")).toBeInTheDocument();
      expect(
        within(tomorrow).getByText(
          expectedCityClockTime("2024-07-13T09:31:00Z"),
        ),
      ).toBeInTheDocument();
      expect(within(tomorrow).getAllByText("Unavailable")).toHaveLength(2);
    });
    it("uses the chosen temperature unit", () => {
      // arrange & act
      render(<DailyForecast forecast={forecast} temperatureUnit="celsius" />);

      //assert
      expect(screen.getByText("75 °C")).toBeInTheDocument();
    });
  });

  it("explains when there are no forecast days", () => {
    // arrange & act
    render(
      <DailyForecast
        forecast={{
          ...forecast,
          current: { ...forecast.current, time: "2024-07-14T08:00" },
        }}
        temperatureUnit="fahrenheit"
      />,
    );

    //assert
    expect(screen.getByText("No daily forecast available.")).toBeVisible();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("marks sun times unavailable when the timezone or time is invalid", () => {
    // arrange & act
    render(
      <DailyForecast
        forecast={{
          ...forecast,
          timezone: "invalid",
          daily: {
            ...forecast.daily,
            sunrise: ["", "2024-07-12T05:30", ""],
            sunset: ["", "2024-07-12T20:20", ""],
          },
        }}
        temperatureUnit="fahrenheit"
      />,
    );

    //assert
    const today = within(
      screen.getByRole("list", { name: "Daily forecast" }),
    ).getAllByRole("listitem")[0];
    expect(within(today).getAllByText("Unavailable")).toHaveLength(2);
  });
});

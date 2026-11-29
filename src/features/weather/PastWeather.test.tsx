import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ForecastResponse } from "../../api/types";
import { unitSystems } from "../settings/unitSettingsStore";
import { PastWeather } from "./PastWeather";

vi.mock("./PastWeatherCharts", () => ({
  PastWeatherCharts: () => <div data-testid="past-weather-charts" />,
}));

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
    time: ["2024-07-10", "2024-07-11", "2024-07-12", "2024-07-13"],
    weather_code: [0, null, 61, 61],
    temperature_2m_max: [70, null, 75, 75],
    temperature_2m_min: [55, 0, 60, 60],
    precipitation_sum: [0.1, null, 0.1, 0.1],
    precipitation_probability_max: [0, null, 80, 80],
    sunrise: ["", "", "", ""],
    sunset: ["", "", "", ""],
  },
};

describe("PastWeather", () => {
  it("labels synthetic data when no shared status is provided", () => {
    // arrange & act
    render(
      <PastWeather
        forecast={forecast}
        units={unitSystems.imperial}
        isSynthetic
      />,
    );

    // assert
    expect(
      screen.getByText("Synthetic demo data, not historical weather."),
    ).toBeVisible();
  });

  describe("past weather display", () => {
    it("shows previous days newest first, with missing values and units", () => {
      //arrange
      render(<PastWeather forecast={forecast} units={unitSystems.imperial} />);

      //act
      fireEvent.click(screen.getByText("Show past daily weather"));

      //assert
      expect(
        screen.getByText(
          "Past weather is based on forecast models, not direct measurements.",
        ),
      ).toBeVisible();
      const summary = screen.getByRole("region", { name: "30-day summary" });
      expect(within(summary).getByText("70 °F")).toBeVisible();
      expect(within(summary).getByText("27.5 °F")).toBeVisible();
      expect(within(summary).getByText("0.1 in")).toBeVisible();
      const rows = screen.getAllByRole("row");
      expect(rows).toHaveLength(3);
      expect(rows[1]).toHaveTextContent("2024-07-11");
      expect(rows[2]).toHaveTextContent("2024-07-10");
      expect(screen.queryByText("2024-07-12")).not.toBeInTheDocument();
      expect(screen.queryByText("2024-07-13")).not.toBeInTheDocument();
      expect(
        within(rows[1]).getByRole("button", { name: "Unknown conditions" }),
      ).toBeVisible();
      expect(rows[1].querySelector(".lucide-circle-help")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
      expect(rows[2].querySelector(".lucide-circle")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
      expect(within(rows[1]).getByText("0 °F")).toBeVisible();
      expect(within(rows[1]).getAllByText("Unavailable")).toHaveLength(2);
      expect(within(rows[2]).getByText("0.1 in")).toBeVisible();
    });

    it("shows unavailable summaries when all daily values are missing", () => {
      // arrange & act
      render(
        <PastWeather
          forecast={{
            ...forecast,
            daily: {
              ...forecast.daily,
              temperature_2m_max: [null, null, null, null],
              temperature_2m_min: [null, null, null, null],
              precipitation_sum: [null, null, null, null],
            },
          }}
          units={unitSystems.imperial}
        />,
      );
      const summary = screen.getByRole("region", {
        name: "30-day summary",
      });

      // assert
      expect(within(summary).getAllByText("Unavailable")).toHaveLength(3);
    });

    it("limits the history to the most recent 30 days", () => {
      //arrange
      // Include more than 30 past dates to check the boundary, not just the label.
      const dates = Array.from({ length: 46 }, (_, index) =>
        new Date(Date.UTC(2024, 0, 1 + index)).toISOString().slice(0, 10),
      );
      const manyDays: ForecastResponse = {
        ...forecast,
        current: { ...forecast.current, time: "2024-02-15T08:00" },
        daily: {
          time: dates,
          weather_code: dates.map(() => 0),
          temperature_2m_max: dates.map(() => 10),
          temperature_2m_min: dates.map(() => 0),
          precipitation_sum: dates.map(() => 0),
          precipitation_probability_max: dates.map(() => 0),
          sunrise: dates.map(() => ""),
          sunset: dates.map(() => ""),
        },
      };
      render(<PastWeather forecast={manyDays} units={unitSystems.metric} />);

      //act
      fireEvent.click(screen.getByText("Show past daily weather"));
      //assert
      expect(screen.getAllByRole("row")).toHaveLength(31);
      expect(screen.getByText("2024-02-14")).toBeVisible();
      expect(screen.getByText("2024-01-16")).toBeVisible();
      expect(screen.queryByText("2024-01-15")).not.toBeInTheDocument();
      const table = screen.getByRole("table");
      expect(within(table).getAllByText("10 °C")).toHaveLength(30);
      expect(within(table).getAllByText("0 mm")).toHaveLength(30);
    });
  });

  it("explains when no past data is available", () => {
    // arrange & act
    render(
      <PastWeather
        forecast={{
          ...forecast,
          current: { ...forecast.current, time: "2024-07-10T08:00" },
        }}
        units={unitSystems.imperial}
      />,
    );

    //assert
    expect(screen.getByText("No past weather data available.")).toBeVisible();
    expect(
      screen.queryByText("Show past daily weather"),
    ).not.toBeInTheDocument();
  });
});

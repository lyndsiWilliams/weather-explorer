import { describe, expect, it } from "vitest";
import type { ArchiveResponse, GeocodingResult } from "../../api/types";
import { areSameCity, getCityLabel } from "../../lib/city";
import { unitSystems } from "../settings/unitSettingsStore";
import {
  getClimateDatePickerBounds,
  getCompactCityLabel,
  getClimateDateRange,
  getClimateUnits,
  getYesterdayDate,
  toClimateRows,
  validateClimateDateRange,
} from "./climateData";

const city: GeocodingResult = {
  id: 1,
  name: "Boston",
  admin1: "Massachusetts",
  country: "United States",
  latitude: 42.36,
  longitude: -71.06,
};

const archive: ArchiveResponse = {
  timezone: "America/New_York",
  daily: {
    time: ["2024-02-28", "2024-02-29", "2024-03-01"],
    temperature_2m_max: [42, null],
    temperature_2m_min: [30],
    precipitation_sum: [0.1, 0],
  },
};

describe("climateData", () => {
  it("builds city labels and recognizes duplicate locations", () => {
    // arrange
    const sameCoordinates = { ...city, id: 2 };
    const differentCity = { ...city, id: 3, longitude: -70 };
    const unnamedRegion: GeocodingResult = {
      id: 4,
      name: "Paris",
      latitude: 48.86,
      longitude: 2.35,
    };

    // act
    const fullLabel = getCityLabel(city);
    const shortLabel = getCityLabel(unnamedRegion);
    const sameById = areSameCity(city, { ...city });
    const sameByCoordinates = areSameCity(city, sameCoordinates);
    const different = areSameCity(city, differentCity);

    // assert
    expect(fullLabel).toBe("Boston, Massachusetts, United States");
    expect(shortLabel).toBe("Paris");
    expect(sameById).toBe(true);
    expect(sameByCoordinates).toBe(true);
    expect(different).toBe(false);
  });

  it("uses compact region and country labels when available", () => {
    // arrange
    const internationalCity: GeocodingResult = {
      ...city,
      name: "Toronto",
      admin1: "Ontario",
      country: "Canada",
      country_code: "CA",
    };
    const unknownRegion = { ...city, admin1: "Unknown region" };
    const unnamedRegion: GeocodingResult = {
      id: 5,
      name: "Paris",
      latitude: 48.86,
      longitude: 2.35,
    };

    // act
    const compactUsLabel = getCompactCityLabel(city);
    const compactInternationalLabel = getCompactCityLabel(internationalCity);
    const compactUnknownRegion = getCompactCityLabel(unknownRegion);
    const compactCityOnly = getCompactCityLabel(unnamedRegion);

    // assert
    expect(compactUsLabel).toBe("Boston, MA, US");
    expect(compactInternationalLabel).toBe("Toronto, Ontario, CA");
    expect(compactUnknownRegion).toBe("Boston, Unknown region, US");
    expect(compactCityOnly).toBe("Paris");
  });

  it("uses yesterday in UTC and clamps year presets at leap days", () => {
    // arrange & act
    const yesterday = getYesterdayDate(new Date("2024-03-01T12:15:00Z"));
    const oneYear = getClimateDateRange("1", "2024-02-29");
    const fiveYears = getClimateDateRange("5", "2024-02-29");
    const tenYears = getClimateDateRange("10", "2024-02-29");
    const twentyYears = getClimateDateRange("20", "2024-02-29");

    // assert
    expect(yesterday).toBe("2024-02-29");
    expect(oneYear).toEqual({
      startDate: "2023-02-28",
      endDate: "2024-02-29",
    });
    expect(fiveYears.startDate).toBe("2019-02-28");
    expect(tenYears.startDate).toBe("2014-02-28");
    expect(twentyYears.startDate).toBe("2004-02-29");
  });

  it("bounds both date inputs to the maximum range and available archive dates", () => {
    // arrange
    const latestDate = "2024-03-01";
    const twentyYearRange = {
      startDate: "2000-03-01",
      endDate: "2020-03-01",
    };
    const archiveBoundaryRange = {
      startDate: "1940-01-01",
      endDate: "1950-01-01",
    };
    const missingStartRange = {
      startDate: "",
      endDate: "2024-03-01",
    };
    const missingEndRange = {
      startDate: "2000-01-01",
      endDate: "",
    };

    // act
    const twentyYearBounds = getClimateDatePickerBounds(
      twentyYearRange,
      latestDate,
    );
    const archiveBoundaryBounds = getClimateDatePickerBounds(
      archiveBoundaryRange,
      latestDate,
    );
    const missingStartBounds = getClimateDatePickerBounds(
      missingStartRange,
      latestDate,
    );
    const missingEndBounds = getClimateDatePickerBounds(
      missingEndRange,
      latestDate,
    );

    // assert
    expect(twentyYearBounds).toEqual({
      startMin: "2000-03-01",
      startMax: "2020-03-01",
      endMin: "2000-03-01",
      endMax: "2020-03-01",
    });
    expect(archiveBoundaryBounds).toEqual({
      startMin: "1940-01-01",
      startMax: "1950-01-01",
      endMin: "1940-01-01",
      endMax: "1960-01-01",
    });
    expect(missingStartBounds).toEqual({
      startMin: "2004-03-01",
      startMax: latestDate,
      endMin: "1940-01-01",
      endMax: latestDate,
    });
    expect(missingEndBounds).toEqual({
      startMin: "1940-01-01",
      startMax: latestDate,
      endMin: "2000-01-01",
      endMax: "2020-01-01",
    });
  });

  it("rejects an invalid preset end date", () => {
    // arrange & act
    const getInvalidRange = () => getClimateDateRange("1", "2024-02-30");

    // assert
    expect(getInvalidRange).toThrow(
      "Climate range end date must be a valid ISO date.",
    );
  });

  it("validates custom date ranges and archive boundaries", () => {
    // arrange
    const latestDate = "2024-03-01";

    // act
    const noStart = validateClimateDateRange(
      { startDate: "", endDate: latestDate },
      latestDate,
    );
    const noEnd = validateClimateDateRange(
      { startDate: "2024-02-01", endDate: "" },
      latestDate,
    );
    const invalidStart = validateClimateDateRange(
      { startDate: "2024-02-30", endDate: latestDate },
      latestDate,
    );
    const invalidEnd = validateClimateDateRange(
      { startDate: "2024-02-01", endDate: "2024-02-30" },
      latestDate,
    );
    const invalidLatestDate = validateClimateDateRange(
      { startDate: "2024-02-01", endDate: latestDate },
      "not-a-date",
    );
    const tooEarly = validateClimateDateRange(
      { startDate: "1939-12-31", endDate: latestDate },
      latestDate,
    );
    const tooLate = validateClimateDateRange(
      { startDate: "2024-02-01", endDate: "2024-03-02" },
      latestDate,
    );
    const reversed = validateClimateDateRange(
      { startDate: "2024-02-02", endDate: "2024-02-01" },
      latestDate,
    );
    const tooWide = validateClimateDateRange(
      { startDate: "2003-03-01", endDate: "2024-03-01" },
      latestDate,
    );
    const maximumRange = validateClimateDateRange(
      { startDate: "2004-03-01", endDate: "2024-03-01" },
      latestDate,
    );
    const valid = validateClimateDateRange(
      { startDate: "2024-02-01", endDate: latestDate },
      latestDate,
    );

    // assert
    expect(noStart).toBe("Choose both a start date and an end date.");
    expect(noEnd).toBe("Choose both a start date and an end date.");
    expect(invalidStart).toBe("Enter valid calendar dates.");
    expect(invalidEnd).toBe("Enter valid calendar dates.");
    expect(invalidLatestDate).toBe("End date must be yesterday or earlier.");
    expect(tooEarly).toBe("Start date must be 1940-01-01 or later.");
    expect(tooLate).toBe("End date must be yesterday or earlier.");
    expect(reversed).toBe("Start date must be on or before the end date.");
    expect(tooWide).toBe("Date range cannot exceed 20 years.");
    expect(maximumRange).toBeNull();
    expect(valid).toBeNull();
  });

  it("maps archive values into city-labeled daily rows and applies units", () => {
    // arrange & act
    const rows = toClimateRows(city, archive);

    // assert
    expect(rows).toEqual([
      {
        cityId: city.id,
        cityName: "Boston, MA, US",
        date: "2024-02-28",
        high: 42,
        low: 30,
        precipitation: 0.1,
      },
      {
        cityId: city.id,
        cityName: "Boston, MA, US",
        date: "2024-02-29",
        high: null,
        low: null,
        precipitation: 0,
      },
      {
        cityId: city.id,
        cityName: "Boston, MA, US",
        date: "2024-03-01",
        high: null,
        low: null,
        precipitation: null,
      },
    ]);
    expect(getClimateUnits(unitSystems.imperial)).toEqual({
      temperature: "°F",
      precipitation: "in",
    });
    expect(getClimateUnits(unitSystems.metric)).toEqual({
      temperature: "°C",
      precipitation: "mm",
    });
  });
});

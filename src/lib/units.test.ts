import { describe, expect, it } from "vitest";
import {
  convertPrecipitation,
  convertTemperature,
  convertWindSpeed,
} from "./units";

describe("convertTemperature", () => {
  it("converts in both directions, including negative temperatures", () => {
    // arrange & act
    const celsiusToFahrenheit = convertTemperature(0, "celsius", "fahrenheit");
    const fahrenheitToCelsius = convertTemperature(
      212,
      "fahrenheit",
      "celsius",
    );
    const negativeTemperature = convertTemperature(
      -40,
      "celsius",
      "fahrenheit",
    );
    const fractionalTemperature = convertTemperature(
      1,
      "fahrenheit",
      "celsius",
    );
    //assert
    expect(celsiusToFahrenheit).toBe(32);
    expect(fahrenheitToCelsius).toBe(100);
    expect(negativeTemperature).toBe(-40);
    expect(fractionalTemperature).toBeCloseTo(-17.2222, 4);
  });
  it("preserves values in the same unit and missing values", () => {
    // arrange & act
    const sameUnit = convertTemperature(0, "fahrenheit", "fahrenheit");
    const convertedMissingValue = convertTemperature(
      null,
      "celsius",
      "fahrenheit",
    );
    const sameUnitMissingValue = convertTemperature(null, "celsius", "celsius");
    //assert
    expect(sameUnit).toBe(0);
    expect(convertedMissingValue).toBeNull();
    expect(sameUnitMissingValue).toBeNull();
  });
});

describe("convertWindSpeed", () => {
  it("converts between miles and kilometres per hour", () => {
    // arrange & act
    const milesPerHour = convertWindSpeed(10, "mph", "kmh");
    const kilometresPerHour = convertWindSpeed(16.09344, "kmh", "mph");
    //assert
    expect(milesPerHour).toBeCloseTo(16.09344);
    expect(kilometresPerHour).toBeCloseTo(10);
  });
  it("preserves values in the same unit and missing values", () => {
    // arrange & act
    const sameUnit = convertWindSpeed(0, "kmh", "kmh");
    const convertedMissingValue = convertWindSpeed(null, "mph", "kmh");
    const sameUnitMissingValue = convertWindSpeed(null, "mph", "mph");
    //assert
    expect(sameUnit).toBe(0);
    expect(convertedMissingValue).toBeNull();
    expect(sameUnitMissingValue).toBeNull();
  });
});

describe("convertPrecipitation", () => {
  it("converts between inches and millimetres", () => {
    // arrange & act
    const inches = convertPrecipitation(2, "inch", "mm");
    const millimetres = convertPrecipitation(50.8, "mm", "inch");
    //assert
    expect(inches).toBeCloseTo(50.8);
    expect(millimetres).toBeCloseTo(2);
  });
  it("preserves values in the same unit and missing values", () => {
    // arrange & act
    const sameUnit = convertPrecipitation(0, "mm", "mm");
    const convertedMissingValue = convertPrecipitation(null, "inch", "mm");
    const sameUnitMissingValue = convertPrecipitation(null, "inch", "inch");
    //assert
    expect(sameUnit).toBe(0);
    expect(convertedMissingValue).toBeNull();
    expect(sameUnitMissingValue).toBeNull();
  });
});

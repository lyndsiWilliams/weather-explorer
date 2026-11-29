import { describe, expect, it } from "vitest";
import { readWeatherView, urlWithWeatherView } from "./weatherView";

describe("weather view URL", () => {
  it("round-trips the view while preserving unrelated parameters and the hash", () => {
    //arrange
    const original = new URL("https://example.com/?city=Boston#weather");
    //act
    const url = urlWithWeatherView(original, "details", "metric");
    const result = readWeatherView(url, "imperial");
    //assert
    expect(result).toEqual({
      tab: "details",
      units: "metric",
      error: null,
    });
    expect(url.searchParams.get("city")).toBe("Boston");
    expect(url.hash).toBe("#weather");
    expect(original.searchParams.has("tab")).toBe(false);
  });

  it("uses the saved units and Today when settings are absent", () => {
    //arrange
    const url = new URL("https://example.com/");
    //act
    const result = readWeatherView(url, "metric");
    //assert
    expect(result).toEqual({
      tab: "today",
      units: "metric",
      error: null,
    });
  });

  it.each([
    "?tab=unknown",
    "?tab=today&tab=forecast",
    "?units=kelvin",
    "?units=metric&units=imperial",
    "?tab=&units=",
  ])("warns about invalid or duplicate settings: %s", (search) => {
    //arrange
    const url = new URL(search, "https://example.com/");
    //act
    const result = readWeatherView(url, "imperial");
    //assert
    expect(result).toEqual({
      tab: "today",
      units: "imperial",
      error:
        "The weather view in this link is invalid. Invalid settings were ignored.",
    });
  });

  it("retains a valid setting when the other is invalid", () => {
    //arrange
    const url = new URL("https://example.com/?tab=forecast&units=bad");
    //act
    const result = readWeatherView(url, "metric");
    //assert
    expect(result).toEqual({
      tab: "forecast",
      units: "metric",
      error:
        "The weather view in this link is invalid. Invalid settings were ignored.",
    });
  });
});

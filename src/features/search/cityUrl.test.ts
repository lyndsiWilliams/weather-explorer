import { describe, expect, it } from "vitest";
import type { GeocodingResult } from "../../api/types";
import { readCityFromUrl, urlWithCity } from "./cityUrl";

const city: GeocodingResult = {
  id: 123,
  name: "São Tomé & Príncipe",
  latitude: 0,
  longitude: 6.7,
  admin1: "São Tomé",
  country: "São Tomé & Príncipe",
  country_code: "ST",
};

describe("city URL", () => {
  it("round-trips a city without changing other parameters or the hash", () => {
    //arrange
    const original = new URL("https://example.com/?view=today#weather");
    //act
    const url = urlWithCity(original, city);
    const result = readCityFromUrl(url);
    //assert
    expect(result).toEqual({ city, error: null });
    expect(url.searchParams.get("view")).toBe("today");
    expect(url.searchParams.get("countryCode")).toBe("ST");
    expect(url.hash).toBe("#weather");
    expect(original.searchParams.has("city")).toBe(false);
  });
  it("removes old optional fields when the next city doesn't have them", () => {
    //arrange
    const first = urlWithCity(new URL("https://example.com/"), city);
    const nextCity: GeocodingResult = {
      id: 0,
      name: "Origin",
      latitude: 0,
      longitude: 0,
    };
    //act
    const next = urlWithCity(first, nextCity);
    const result = readCityFromUrl(next);
    //assert
    expect(next.searchParams.has("region")).toBe(false);
    expect(next.searchParams.has("country")).toBe(false);
    expect(next.searchParams.has("countryCode")).toBe(false);
    expect(result).toEqual({ city: nextCity, error: null });
  });
  it("treats a URL without city parameters as an empty selection", () => {
    //arrange
    const url = new URL("https://example.com/?view=today");
    //act
    const result = readCityFromUrl(url);
    //assert
    expect(result).toEqual({ city: null, error: null });
  });
  it.each([
    ["partial location", "?city=Boston"],
    [
      "duplicate field",
      "?city=Boston&city=London&cityId=1&latitude=1&longitude=1",
    ],
    [
      "duplicate country code",
      "?city=Boston&cityId=1&latitude=1&longitude=1&countryCode=US&countryCode=CA",
    ],
    ["empty name", "?city=%20&cityId=1&latitude=1&longitude=1"],
    ["missing id", "?city=Boston&latitude=1&longitude=1"],
    ["non-numeric id", "?city=Boston&cityId=x&latitude=1&longitude=1"],
    [
      "unsafe id",
      "?city=Boston&cityId=9007199254740992&latitude=1&longitude=1",
    ],
    ["missing latitude", "?city=Boston&cityId=1&longitude=1"],
    ["invalid latitude", "?city=Boston&cityId=1&latitude=x&longitude=1"],
    ["infinite latitude", "?city=Boston&cityId=1&latitude=1e999&longitude=1"],
    ["out-of-range latitude", "?city=Boston&cityId=1&latitude=91&longitude=1"],
    ["missing longitude", "?city=Boston&cityId=1&latitude=1"],
    ["invalid longitude", "?city=Boston&cityId=1&latitude=1&longitude=x"],
    ["infinite longitude", "?city=Boston&cityId=1&latitude=1&longitude=1e999"],
    [
      "out-of-range longitude",
      "?city=Boston&cityId=1&latitude=1&longitude=-181",
    ],
  ])("rejects a URL with %s", (_, search) => {
    //arrange
    const url = new URL(search, "https://example.com/");
    //act
    const result = readCityFromUrl(url);
    //assert
    expect(result).toEqual({
      city: null,
      error: "The city in this link is invalid. Search for a city to continue.",
    });
  });
});

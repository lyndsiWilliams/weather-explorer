import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GeocodingResult } from "../../api/types";
import { SavedCities as SavedCitiesControl } from "./SavedCities";
import { useSavedCities } from "./useSavedCities";

const storageKey = "weather-explorer-saved-cities";
const boston: GeocodingResult = {
  id: 1,
  name: "Boston",
  latitude: 42.36,
  longitude: -71.06,
  admin1: "Massachusetts",
  country: "United States",
  country_code: "US",
};

function SavedCities({
  selectedCity,
  onSelect,
}: {
  selectedCity: GeocodingResult | null;
  onSelect: (city: GeocodingResult) => void;
}) {
  const saved = useSavedCities();
  return (
    <SavedCitiesControl
      selectedCity={selectedCity}
      onSelect={onSelect}
      {...saved}
    />
  );
}

describe("SavedCities", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("saves, restores, selects, and removes a city", () => {
    // arrange
    const onSelect = vi.fn();
    const { unmount } = render(
      <SavedCities selectedCity={boston} onSelect={onSelect} />,
    );

    // act
    const saveButton = screen.getByRole("button", {
      name: "Save current city",
    });
    saveButton.focus();
    fireEvent.click(saveButton);
    const focusedAfterSave =
      screen.getByRole("heading", {
        name: "Saved cities (1/10)",
      }) === document.activeElement;
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    const savedButton = screen.getByRole("button", { name: "City saved" });
    unmount();
    render(<SavedCities selectedCity={null} onSelect={onSelect} />);
    fireEvent.click(screen.getByText("Show saved cities"));
    fireEvent.click(
      screen.getByRole("button", {
        name: "Boston, Massachusetts, United States",
      }),
    );
    const removeButton = screen.getByRole("button", {
      name: "Remove Boston, Massachusetts, United States from saved cities",
    });
    removeButton.focus();
    fireEvent.click(removeButton);

    // assert
    expect(stored).toEqual([boston]);
    expect(focusedAfterSave).toBe(true);
    expect(savedButton).toBeDisabled();
    expect(onSelect).toHaveBeenCalledWith(boston);
    expect(JSON.parse(localStorage.getItem(storageKey) ?? "null")).toEqual([]);
    expect(
      screen.getByRole("heading", { name: "Saved cities (0/10)" }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Saved cities (0/10)" }),
    ).toHaveFocus();
  });

  it("prevents duplicates and disables saving at the ten-city limit", () => {
    // arrange
    const cities = Array.from({ length: 10 }, (_, index) => ({
      ...boston,
      id: index + 1,
      name: `City ${index + 1}`,
      latitude: index,
    }));
    localStorage.setItem(storageKey, JSON.stringify(cities));
    const { rerender } = render(
      <SavedCities
        selectedCity={{ ...boston, id: 99, latitude: 0 }}
        onSelect={vi.fn()}
      />,
    );

    // act
    const duplicateButton = screen.getByRole("button", { name: "City saved" });
    rerender(<SavedCities selectedCity={boston} onSelect={vi.fn()} />);

    // assert
    expect(duplicateButton).toBeDisabled();
    expect(screen.getByRole("button", { name: "City saved" })).toBeDisabled();
    rerender(
      <SavedCities selectedCity={{ ...boston, id: 99 }} onSelect={vi.fn()} />,
    );
    expect(
      screen.getByRole("button", { name: "Save current city" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("heading", { name: "Saved cities (10/10)" }),
    ).toBeVisible();
  });

  it.each([
    ["invalid JSON", "{"],
    ["non-array", "{}"],
    ["too many cities", JSON.stringify(Array(11).fill(boston))],
    ["non-object city", JSON.stringify([null])],
    ["missing id", JSON.stringify([{ ...boston, id: "1" }])],
    ["unsafe id", JSON.stringify([{ ...boston, id: 9007199254740992 }])],
    ["negative id", JSON.stringify([{ ...boston, id: -1 }])],
    ["missing name", JSON.stringify([{ ...boston, name: null }])],
    ["blank name", JSON.stringify([{ ...boston, name: " " }])],
    ["invalid latitude type", JSON.stringify([{ ...boston, latitude: "0" }])],
    ["invalid latitude", JSON.stringify([{ ...boston, latitude: 91 }])],
    ["invalid longitude type", JSON.stringify([{ ...boston, longitude: "0" }])],
    ["invalid longitude", JSON.stringify([{ ...boston, longitude: 181 }])],
    ["invalid region", JSON.stringify([{ ...boston, admin1: 1 }])],
    ["invalid country", JSON.stringify([{ ...boston, country: 1 }])],
    ["invalid country code", JSON.stringify([{ ...boston, country_code: 1 }])],
    ["duplicate cities", JSON.stringify([boston, boston])],
  ])("reports %s in browser storage", (_, stored) => {
    // arrange
    localStorage.setItem(storageKey, stored);
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    // act
    render(<SavedCities selectedCity={null} onSelect={vi.fn()} />);

    // assert
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Saved cities could not be saved or restored.",
    );
    expect(consoleError).toHaveBeenCalled();
  });

  it("keeps cities available in memory when storage fails", () => {
    // arrange
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Storage unavailable");
    });
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    render(<SavedCities selectedCity={boston} onSelect={vi.fn()} />);

    // act
    fireEvent.click(screen.getByRole("button", { name: "Save current city" }));

    // assert
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Changes will only last until you reload.",
    );
    expect(screen.getByRole("button", { name: "City saved" })).toBeDisabled();
    expect(consoleError).toHaveBeenCalled();
  });
});

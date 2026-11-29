import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import type { GeocodingResult } from "../../api/types";
import { createQueryWrapper } from "../../test/queryWrapper";
import { server } from "../../test/server";
import { CitySearch } from "./CitySearch";

const cities: GeocodingResult[] = [
  {
    id: 1,
    name: "Springfield",
    admin1: "Illinois",
    country: "United States",
    latitude: 39.8,
    longitude: -89.6,
  },
  {
    id: 2,
    name: "Springfield",
    admin1: "Massachusetts",
    country: "United States",
    latitude: 42.1,
    longitude: -72.6,
  },
];

describe("CitySearch", () => {
  describe("search and navigation", () => {
    it("renders a labeled combobox", () => {
      //arrange
      render(<CitySearch onSelect={vi.fn()} />, {
        wrapper: createQueryWrapper(),
      });

      //act
      const input = screen.getByRole("combobox", { name: "Search city" });

      //assert
      expect(input).toHaveAttribute("aria-autocomplete", "list");
      expect(input).toHaveAttribute("aria-expanded", "false");
    });
    it("supports arrow-key navigation and selecting a result with Enter", async () => {
      //arrange
      const onSelect = vi.fn();
      server.use(
        http.get("https://geocoding-api.open-meteo.com/v1/search", () =>
          HttpResponse.json({ results: cities }),
        ),
      );

      //act
      render(<CitySearch onSelect={onSelect} />, {
        wrapper: createQueryWrapper(),
      });

      const input = screen.getByRole("combobox", { name: "Search city" });
      if (!(input instanceof HTMLInputElement)) {
        throw new Error("City search control should be an input");
      }
      input.focus();
      fireEvent.change(input, { target: { value: "Springfield" } });

      const options = await screen.findAllByRole("option");
      const activeIndexes: number[] = [];
      const activeIndex = () =>
        options.findIndex(
          (option) => option.getAttribute("aria-selected") === "true",
        );

      fireEvent.keyDown(input, { key: "Enter" });
      const enterWithoutSelection = onSelect.mock.calls.length === 0;

      fireEvent.keyDown(input, { key: "ArrowDown" });
      activeIndexes.push(activeIndex());
      const activeDescendant = input.getAttribute("aria-activedescendant");
      fireEvent.keyDown(input, { key: "ArrowDown" });
      activeIndexes.push(activeIndex());
      fireEvent.keyDown(input, { key: "ArrowUp" });
      activeIndexes.push(activeIndex());
      fireEvent.keyDown(input, { key: "ArrowUp" });
      activeIndexes.push(activeIndex());
      fireEvent.keyDown(input, { key: "ArrowDown" });
      fireEvent.keyDown(input, { key: "Enter" });
      activeIndexes.push(activeIndex());
      const selectedCity = onSelect.mock.calls[0]?.[0];
      const inputValue = input.value;
      const listboxClosed = screen.queryByRole("listbox") === null;

      //assert
      expect(options).toHaveLength(2);
      expect(enterWithoutSelection).toBe(true);
      expect(activeIndexes).toEqual([0, 1, 0, 1, 0]);
      expect(activeDescendant).toBe(options[0]?.id);
      expect(selectedCity).toEqual(cities[0]);
      expect(inputValue).toBe("Springfield, Illinois, United States");
      expect(listboxClosed).toBe(true);
    });
    it("selects a result with a pointer click", async () => {
      //arrange
      const onSelect = vi.fn();
      server.use(
        http.get("https://geocoding-api.open-meteo.com/v1/search", () =>
          HttpResponse.json({ results: cities }),
        ),
      );

      //act
      render(<CitySearch onSelect={onSelect} />, {
        wrapper: createQueryWrapper(),
      });

      fireEvent.change(screen.getByRole("combobox", { name: "Search city" }), {
        target: { value: "Springfield" },
      });

      const option = await screen.findByRole("option", {
        name: "Springfield, Illinois, United States",
      });
      fireEvent.mouseDown(option);
      fireEvent.click(option);

      //assert
      expect(onSelect).toHaveBeenCalledWith(cities[0]);
    });
    it("keeps the active option visible when navigating a scrollable list", async () => {
      //arrange
      const results = [
        ...cities,
        ...cities.map((city) => ({ ...city, id: city.id + 2 })),
      ];
      server.use(
        http.get("https://geocoding-api.open-meteo.com/v1/search", () =>
          HttpResponse.json({ results }),
        ),
      );

      //act
      render(<CitySearch onSelect={vi.fn()} />, {
        wrapper: createQueryWrapper(),
      });

      const input = screen.getByRole("combobox", { name: "Search city" });
      fireEvent.change(input, { target: { value: "Springfield" } });
      const options = await screen.findAllByRole("option");
      const listbox = screen.getByRole("listbox");

      // JSDOM has no layout, so model option positions relative to the scroll offset.
      Object.defineProperty(listbox, "clientHeight", { value: 80 });
      vi.spyOn(listbox, "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, 200, 80),
      );
      options.forEach((option, index) => {
        vi.spyOn(option, "getBoundingClientRect").mockImplementation(
          () => new DOMRect(0, index * 40 - listbox.scrollTop, 200, 40),
        );
      });

      fireEvent.keyDown(input, { key: "ArrowDown" });
      const scrollPositions = [listbox.scrollTop];
      const activeIndexes = [
        options.findIndex(
          (option) => option.getAttribute("aria-selected") === "true",
        ),
      ];
      fireEvent.keyDown(input, { key: "ArrowDown" });
      fireEvent.keyDown(input, { key: "ArrowDown" });
      scrollPositions.push(listbox.scrollTop);
      activeIndexes.push(
        options.findIndex(
          (option) => option.getAttribute("aria-selected") === "true",
        ),
      );
      fireEvent.keyDown(input, { key: "ArrowUp" });
      fireEvent.keyDown(input, { key: "ArrowUp" });
      scrollPositions.push(listbox.scrollTop);
      activeIndexes.push(
        options.findIndex(
          (option) => option.getAttribute("aria-selected") === "true",
        ),
      );
      fireEvent.keyDown(input, { key: "ArrowUp" });
      scrollPositions.push(listbox.scrollTop);
      activeIndexes.push(
        options.findIndex(
          (option) => option.getAttribute("aria-selected") === "true",
        ),
      );
      fireEvent.keyDown(input, { key: "ArrowDown" });
      scrollPositions.push(listbox.scrollTop);
      activeIndexes.push(
        options.findIndex(
          (option) => option.getAttribute("aria-selected") === "true",
        ),
      );

      //assert
      expect(scrollPositions).toEqual([0, 40, 0, 80, 0]);
      expect(activeIndexes).toEqual([0, 2, 0, 3, 0]);
    });
    it("shows a no-results status and closes it with Escape", async () => {
      //arrange
      server.use(
        http.get("https://geocoding-api.open-meteo.com/v1/search", () =>
          HttpResponse.json({}),
        ),
      );

      //act
      render(<CitySearch onSelect={vi.fn()} />, {
        wrapper: createQueryWrapper(),
      });

      const input = screen.getByRole("combobox", { name: "Search city" });
      input.focus();
      fireEvent.change(input, { target: { value: "Nowhere" } });

      await screen.findByText("No cities found.");
      const noResultsVisible = screen.queryByText("No cities found.") !== null;
      fireEvent.keyDown(input, { key: "Escape" });
      await waitFor(() => {
        if (input.getAttribute("aria-expanded") !== "false") {
          throw new Error("Expected the popup to close");
        }
      });
      const popupClosed = input.getAttribute("aria-expanded") === "false";
      const noResultsRemoved = screen.queryByText("No cities found.") === null;

      //assert
      expect(noResultsVisible).toBe(true);
      expect(popupClosed).toBe(true);
      expect(noResultsRemoved).toBe(true);
    });
    it("closes the popup when focus leaves the combobox", async () => {
      //arrange
      server.use(
        http.get("https://geocoding-api.open-meteo.com/v1/search", () =>
          HttpResponse.json({}),
        ),
      );

      //act
      render(<CitySearch onSelect={vi.fn()} />, {
        wrapper: createQueryWrapper(),
      });

      const input = screen.getByRole("combobox", { name: "Search city" });
      input.focus();
      fireEvent.change(input, { target: { value: "Nowhere" } });
      await screen.findByText("No cities found.");
      const noResultsVisible = screen.queryByText("No cities found.") !== null;
      fireEvent.blur(input);
      await waitFor(() => {
        if (input.getAttribute("aria-expanded") !== "false") {
          throw new Error("Expected the popup to close");
        }
      });
      const popupClosed = input.getAttribute("aria-expanded") === "false";
      const noResultsRemoved = screen.queryByText("No cities found.") === null;

      //assert
      expect(noResultsVisible).toBe(true);
      expect(popupClosed).toBe(true);
      expect(noResultsRemoved).toBe(true);
    });
  });

  it("shows an error and retries when requested", async () => {
    //arrange
    let requestCount = 0;
    server.use(
      http.get("https://geocoding-api.open-meteo.com/v1/search", () => {
        requestCount += 1;
        return HttpResponse.json(
          { error: true, reason: "Invalid request" },
          { status: 400 },
        );
      }),
    );

    //act
    render(<CitySearch onSelect={vi.fn()} />, {
      wrapper: createQueryWrapper(),
    });

    const input = screen.getByRole("combobox", { name: "Search city" });
    fireEvent.change(input, {
      target: { value: "Boston" },
    });

    const alertText = await screen
      .findByRole("alert")
      .then((alert) => alert.textContent?.trim());
    const retryButton = screen.getByRole("button", { name: "Retry" });
    input.focus();
    retryButton.focus();
    const retryButtonFocused = retryButton === document.activeElement;
    fireEvent.click(retryButton);
    await waitFor(() => {
      if (requestCount !== 2) throw new Error("Expected one retry");
    });

    //assert
    expect(alertText).toBe("City search failed.");
    expect(retryButtonFocused).toBe(true);
    expect(requestCount).toBe(2);
  });
});

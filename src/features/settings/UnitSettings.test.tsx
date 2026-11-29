import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UnitSettings as UnitSettingsControl } from "./UnitSettings";
import {
  createUnitSettingsStore,
  unitSystems,
  useUnitSettings,
} from "./unitSettingsStore";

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

describe("unit settings", () => {
  beforeEach(() => {
    localStorage.clear();
    useUnitSettings.setState({ unitSystem: "imperial", storageError: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });
  it("updates the shared units and restores the choice from storage", () => {
    //arrange
    render(<UnitSettings />);
    const imperialInitiallySelected = screen
      .getByRole("radio", { name: /imperial/i })
      .matches(":checked");

    //act
    fireEvent.click(screen.getByRole("radio", { name: /metric/i }));
    const metricSelection = {
      selected: screen
        .getByRole("radio", { name: /metric/i })
        .matches(":checked"),
      units: unitSystems[useUnitSettings.getState().unitSystem],
      stored: createUnitSettingsStore().getState().unitSystem,
    };
    fireEvent.click(screen.getByRole("radio", { name: /imperial/i }));
    const imperialSelection = {
      selected: screen
        .getByRole("radio", { name: /imperial/i })
        .matches(":checked"),
      units: unitSystems[useUnitSettings.getState().unitSystem],
      stored: createUnitSettingsStore().getState().unitSystem,
    };

    //assert
    expect(imperialInitiallySelected).toBe(true);
    expect(metricSelection).toEqual({
      selected: true,
      units: {
        temperature: "celsius",
        windSpeed: "kmh",
        precipitation: "mm",
      },
      stored: "metric",
    });
    expect(imperialSelection).toEqual({
      selected: true,
      units: {
        temperature: "fahrenheit",
        windSpeed: "mph",
        precipitation: "inch",
      },
      stored: "imperial",
    });
  });
  describe("storage error paths", () => {
    it("warns about invalid saved preferences rather than trusting them", () => {
      //arrange
      localStorage.setItem("weather-explorer-units", "invalid");
      const logError = vi.spyOn(console, "error").mockImplementation(() => {});

      //act
      const store = createUnitSettingsStore();

      //assert
      expect(store.getState().unitSystem).toBe("imperial");
      expect(store.getState().storageError).not.toBeNull();
      expect(logError).toHaveBeenCalled();
    });
    it("reports storage read failures and remains usable", () => {
      //arrange
      const logError = vi.spyOn(console, "error").mockImplementation(() => {});
      vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
        throw new Error("Storage unavailable");
      });

      //act
      const store = createUnitSettingsStore();

      //assert
      expect(store.getState().unitSystem).toBe("imperial");
      expect(store.getState().storageError).not.toBeNull();
      expect(logError).toHaveBeenCalled();
    });
    it("reports save failures while keeping the selection, and clears the warning on recovery", () => {
      //arrange
      const logError = vi.spyOn(console, "error").mockImplementation(() => {});
      const save = vi
        .spyOn(Storage.prototype, "setItem")
        .mockImplementation(() => {
          throw new Error("Storage unavailable");
        });
      render(<UnitSettings />);

      //act
      fireEvent.click(screen.getByRole("radio", { name: /metric/i }));
      const metricSelected = screen
        .getByRole("radio", { name: /metric/i })
        .matches(":checked");
      const saveError = screen.getByRole("alert").textContent;
      const errorLogged = logError.mock.calls.length > 0;

      save.mockRestore();
      fireEvent.click(screen.getByRole("radio", { name: /imperial/i }));
      const errorCleared = screen.queryByRole("alert") === null;
      const selectedPreference =
        createUnitSettingsStore().getState().unitSystem;

      //assert
      expect(metricSelected).toBe(true);
      expect(saveError).toContain(
        "Unit preferences could not be saved or restored.",
      );
      expect(errorLogged).toBe(true);
      expect(errorCleared).toBe(true);
      expect(selectedPreference).toBe("imperial");
    });
  });
});

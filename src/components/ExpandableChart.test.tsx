import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ExpandableChart } from "./ExpandableChart";

describe("ExpandableChart", () => {
  it("opens an accessible larger view and closes it from its button", () => {
    // arrange
    render(
      <ExpandableChart
        renderChart={(expanded) => (
          <div>{expanded ? "Expanded chart" : "Inline chart"}</div>
        )}
        title="Daily temperatures"
      />,
    );
    const dialog = document.querySelector("dialog");

    // act
    fireEvent.click(
      screen.getByRole("button", { name: "Maximize Daily temperatures" }),
    );

    // assert
    expect(dialog?.open).toBe(true);
    expect(
      screen.getByRole("dialog", { name: "Daily temperatures" }),
    ).toBeVisible();
    expect(screen.getByText("Expanded chart")).toBeVisible();

    // act
    fireEvent.click(
      screen.getByRole("button", {
        name: "Close Daily temperatures maximized view",
      }),
    );

    // assert
    expect(dialog?.open).toBe(false);
    expect(screen.queryByText("Expanded chart")).not.toBeInTheDocument();
  });

  it("closes the expanded view when the user presses Escape", () => {
    // arrange
    render(
      <ExpandableChart
        renderChart={(expanded) => (
          <div>{expanded ? "Expanded chart" : "Inline chart"}</div>
        )}
        title="Daily temperatures"
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Maximize Daily temperatures" }),
    );
    const dialog = document.querySelector<HTMLDialogElement>("dialog")!;

    // act
    fireEvent.keyDown(dialog, { key: "ArrowDown" });
    expect(dialog.open).toBe(true);
    fireEvent.keyDown(dialog, { key: "Escape" });

    // assert
    expect(dialog.open).toBe(false);
    expect(screen.queryByText("Expanded chart")).not.toBeInTheDocument();
  });

  it("closes the expanded view when the dialog is cancelled", () => {
    // arrange
    render(
      <ExpandableChart
        renderChart={(expanded) => (
          <div>{expanded ? "Expanded chart" : "Inline chart"}</div>
        )}
        title="Daily temperatures"
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Maximize Daily temperatures" }),
    );
    const dialog = document.querySelector<HTMLDialogElement>("dialog")!;

    // act
    fireEvent(dialog, new Event("cancel", { cancelable: true }));

    // assert
    expect(dialog.open).toBe(false);
    expect(screen.queryByText("Expanded chart")).not.toBeInTheDocument();
  });

  it("hides the maximize control when chart data is unavailable", () => {
    // arrange & act
    render(
      <ExpandableChart
        canExpand={false}
        renderChart={() => <p>No data</p>}
        title="Daily temperatures"
      />,
    );

    // assert
    expect(
      screen.queryByRole("button", { name: "Maximize Daily temperatures" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

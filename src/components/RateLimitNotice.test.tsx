import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RateLimitNotice } from "./RateLimitNotice";

describe("RateLimitNotice", () => {
  it.each([
    "Minutely API request limit exceeded. Please try again in one minute.",
    "Hourly API request limit exceeded. Please try again in one hour.",
    "Daily API request limit exceeded. Please try again tomorrow.",
    "Too Many Requests",
  ])("shows the supplied API message on tap: %s", async (message) => {
    // arrange
    render(
      <RateLimitNotice label="Weather rate limit details" message={message} />,
    );
    const button = screen.getByRole("button", {
      name: "Weather rate limit details",
    });

    // act
    fireEvent.click(button);
    const tooltip = await screen.findByRole("tooltip");

    // assert
    expect(screen.getByRole("alert")).toHaveTextContent("Rate limit reached.");
    expect(tooltip).toHaveTextContent(message);
    expect(button).toHaveAttribute("aria-describedby", tooltip.id);
  });

  it("opens on hover and closes with Escape", async () => {
    // arrange
    render(
      <RateLimitNotice
        label="Weather rate limit details"
        message="Try again in one minute."
      />,
    );
    const button = screen.getByRole("button", {
      name: "Weather rate limit details",
    });

    // act
    fireEvent.mouseEnter(button);
    const hovered = await screen.findByRole("tooltip");
    expect(hovered).toHaveTextContent("Try again in one minute.");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    // assert
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("reveals the message on keyboard focus", async () => {
    // arrange
    render(
      <RateLimitNotice
        label="Weather rate limit details"
        message="Try again in one minute."
      />,
    );

    // act
    fireEvent.keyDown(document, { key: "Tab" });
    fireEvent.focus(
      screen.getByRole("button", { name: "Weather rate limit details" }),
    );

    // assert
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Try again in one minute.",
    );
  });
});

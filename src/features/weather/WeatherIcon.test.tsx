import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { WeatherConditionIcon, WeatherIcon } from "./WeatherIcon";

it("uses decorative day, night, and neutral icons for clear weather", () => {
  //arrange
  const { container, rerender } = render(
    <WeatherIcon icon="clear-sky" isDay={1} />,
  );

  //act
  const dayIcon = container.querySelector("svg");
  rerender(<WeatherIcon icon="clear-sky" isDay={0} />);
  const nightClass = container.querySelector("svg")?.getAttribute("class");
  rerender(<WeatherIcon icon="clear-sky" isDay={null} />);
  const neutralClass = container.querySelector("svg")?.getAttribute("class");

  //assert
  expect(dayIcon).toHaveAttribute("aria-hidden", "true");
  expect(dayIcon).toHaveClass("lucide-sun");
  expect(nightClass).toContain("lucide-moon");
  expect(neutralClass).toContain("lucide-circle");
});

it("uses the appropriate partly cloudy icon for day, night, or unknown time", () => {
  //arrange
  const { container, rerender } = render(
    <WeatherIcon icon="partly-cloudy" isDay={1} />,
  );

  //act
  const dayClass = container.querySelector("svg")?.getAttribute("class");
  rerender(<WeatherIcon icon="partly-cloudy" isDay={0} />);
  const nightClass = container.querySelector("svg")?.getAttribute("class");
  rerender(<WeatherIcon icon="partly-cloudy" isDay={null} />);
  const neutralClass = container.querySelector("svg")?.getAttribute("class");

  //assert
  expect(dayClass).toContain("lucide-cloud-sun");
  expect(nightClass).toContain("lucide-cloud-moon");
  expect(neutralClass).toContain("lucide-cloud");
});

it("reveals the condition on tap and dismisses it with Escape", async () => {
  //arrange
  render(<WeatherConditionIcon code={61} />);
  const button = screen.getByRole("button", { name: "Rain" });

  //act
  const initiallyClosed = screen.queryByRole("tooltip") === null;
  fireEvent.click(button);
  const tooltipText = await screen
    .findByRole("tooltip")
    .then((tooltip) => tooltip.textContent?.trim());
  fireEvent.keyDown(document, { key: "Escape" });
  const dismissed = screen.queryByRole("tooltip") === null;

  //assert
  expect(initiallyClosed).toBe(true);
  expect(tooltipText).toBe("Rain");
  expect(dismissed).toBe(true);
});

it("reveals the condition on hover", async () => {
  //arrange
  render(<WeatherConditionIcon code={61} />);

  //act
  fireEvent.mouseEnter(screen.getByRole("button", { name: "Rain" }));
  const tooltipText = await screen
    .findByRole("tooltip")
    .then((tooltip) => tooltip.textContent?.trim());

  //assert
  expect(tooltipText).toBe("Rain");
});

it("reveals the condition when keyboard focus reaches the icon", async () => {
  //arrange
  render(<WeatherConditionIcon code={null} />);

  //act
  fireEvent.keyDown(document, { key: "Tab" });
  fireEvent.focus(screen.getByRole("button", { name: "Unknown conditions" }));
  const tooltipText = await screen
    .findByRole("tooltip")
    .then((tooltip) => tooltip.textContent?.trim());

  //assert
  expect(tooltipText).toBe("Unknown conditions");
});

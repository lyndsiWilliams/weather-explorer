import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";
import { WeatherConditionIcon, WeatherIcon } from "./WeatherIcon";

it("uses decorative day, night, and neutral icons for clear weather", () => {
  const { container, rerender } = render(
    <WeatherIcon icon="clear-sky" isDay={1} />,
  );
  const svg = container.querySelector("svg");
  expect(svg).toHaveAttribute("aria-hidden", "true");
  expect(svg).toHaveClass("lucide-sun");

  rerender(<WeatherIcon icon="clear-sky" isDay={0} />);
  expect(container.querySelector("svg")).toHaveClass("lucide-moon");

  rerender(<WeatherIcon icon="clear-sky" isDay={null} />);
  expect(container.querySelector("svg")).toHaveClass("lucide-circle");
});

it("uses the appropriate partly cloudy icon for day, night, or unknown time", () => {
  const { container, rerender } = render(
    <WeatherIcon icon="partly-cloudy" isDay={1} />,
  );
  expect(container.querySelector("svg")).toHaveClass("lucide-cloud-sun");

  rerender(<WeatherIcon icon="partly-cloudy" isDay={0} />);
  expect(container.querySelector("svg")).toHaveClass("lucide-cloud-moon");

  rerender(<WeatherIcon icon="partly-cloudy" isDay={null} />);
  expect(container.querySelector("svg")).toHaveClass("lucide-cloud");
});

it("reveals the condition on tap and dismisses it with Escape", async () => {
  render(<WeatherConditionIcon code={61} />);
  const button = screen.getByRole("button", { name: "Rain" });
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  fireEvent.click(button);
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Rain");
  fireEvent.keyDown(document, { key: "Escape" });
  await waitFor(() =>
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument(),
  );
});

it("reveals the condition on hover", async () => {
  render(<WeatherConditionIcon code={61} />);
  fireEvent.mouseEnter(screen.getByRole("button", { name: "Rain" }));
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Rain");
});

it("reveals the condition when keyboard focus reaches the icon", async () => {
  render(<WeatherConditionIcon code={null} />);
  fireEvent.keyDown(document, { key: "Tab" });
  fireEvent.focus(screen.getByRole("button", { name: "Unknown conditions" }));
  expect(await screen.findByRole("tooltip")).toHaveTextContent(
    "Unknown conditions",
  );
});

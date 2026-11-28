import { beforeEach, describe, expect, it, vi } from "vitest";

const { createRoot, render } = vi.hoisted(() => ({
  createRoot: vi.fn(),
  render: vi.fn(),
}));

vi.mock("react-dom/client", () => ({ createRoot }));
vi.mock("./App", () => ({ default: () => null }));

describe("application entry point", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    createRoot.mockReturnValue({ render });
    document.body.innerHTML = "";
  });

  it("renders the application into the root element", async () => {
    const root = document.createElement("div");
    root.id = "root";
    document.body.append(root);

    await import("./main");

    expect(createRoot).toHaveBeenCalledWith(root);
    expect(render).toHaveBeenCalledOnce();
  });

  it("reports a missing root element", async () => {
    await expect(import("./main")).rejects.toThrow(
      "Root element was not found",
    );
    expect(createRoot).not.toHaveBeenCalled();
  });
});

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
    //arrange
    const root = document.createElement("div");
    root.id = "root";
    document.body.append(root);

    //act
    await import("./main");
    //assert
    expect(createRoot).toHaveBeenCalledWith(root);
    expect(render).toHaveBeenCalledOnce();
  });

  it("reports a missing root element", async () => {
    // arrange & act
    const importApplication = import("./main");
    //assert
    await expect(importApplication).rejects.toThrow(
      "Root element was not found",
    );
    expect(createRoot).not.toHaveBeenCalled();
  });
});

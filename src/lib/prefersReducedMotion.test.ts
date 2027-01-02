import { afterEach, describe, expect, it, vi } from "bun:test";

import { preferredScrollBehavior } from "./prefersReducedMotion";

function stubReducedMotion(reduce: boolean) {
  const matchMedia = vi.fn((query: string) => ({
    matches: reduce && query === "(prefers-reduced-motion: reduce)",
  }));
  vi.stubGlobal("window", { matchMedia });
}

describe("preferredScrollBehavior", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("jumps instantly when the visitor asks for reduced motion", () => {
    stubReducedMotion(true);

    expect(preferredScrollBehavior()).toBe("instant");
  });

  it("scrolls smoothly otherwise", () => {
    stubReducedMotion(false);

    expect(preferredScrollBehavior()).toBe("smooth");
  });
});

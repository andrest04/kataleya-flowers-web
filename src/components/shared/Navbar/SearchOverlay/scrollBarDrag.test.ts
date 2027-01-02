import { describe, expect, it } from "bun:test";

import { draggedScrollLeft, nearestSnapDelta } from "./scrollBarDrag";

const drag = { startX: 100, startScrollLeft: 50, travelRange: 200, maxScroll: 400 };

describe("draggedScrollLeft", () => {
  it("maps thumb travel to the scrollable distance", () => {
    expect(draggedScrollLeft(drag, 150)).toBe(150);
  });

  it("stays put when the thumb has no room to travel", () => {
    expect(draggedScrollLeft({ ...drag, travelRange: 0 }, 150)).toBe(50);
  });
});

describe("nearestSnapDelta", () => {
  it("returns the signed distance to the closest child edge", () => {
    expect(nearestSnapDelta([-120, 30, 210], 40)).toBe(-10);
  });

  it("returns null without children", () => {
    expect(nearestSnapDelta([], 40)).toBeNull();
  });
});

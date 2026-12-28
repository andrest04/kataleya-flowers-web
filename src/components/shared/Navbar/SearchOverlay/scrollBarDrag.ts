export interface ScrollBarDrag {
  startX: number;
  startScrollLeft: number;
  travelRange: number;
  maxScroll: number;
}

export function draggedScrollLeft(drag: ScrollBarDrag, clientX: number): number {
  if (drag.travelRange <= 0) return drag.startScrollLeft;
  const deltaRatio = (clientX - drag.startX) / drag.travelRange;
  return drag.startScrollLeft + deltaRatio * drag.maxScroll;
}

export function nearestSnapDelta(childLefts: readonly number[], snapLeft: number): number | null {
  return childLefts.reduce<number | null>((closest, childLeft) => {
    const delta = childLeft - snapLeft;
    return closest === null || Math.abs(delta) < Math.abs(closest) ? delta : closest;
  }, null);
}

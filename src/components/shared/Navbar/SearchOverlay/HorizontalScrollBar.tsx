"use client";

import type { PointerEvent, RefObject } from "react";
import { useEffect, useRef, useState } from "react";

import { preferredScrollBehavior } from "@/lib/prefersReducedMotion";

import { draggedScrollLeft, nearestSnapDelta, type ScrollBarDrag } from "./scrollBarDrag";

interface HorizontalScrollBarProps {
  scrollRef: RefObject<HTMLDivElement | null>;
  size?: "default" | "large";
  alwaysVisible?: boolean;
}

interface Progress {
  thumbPercent: number;
  offsetPercent: number;
  visible: boolean;
}

const HIDDEN_PROGRESS: Progress = { thumbPercent: 100, offsetPercent: 0, visible: false };

export default function HorizontalScrollBar({
  scrollRef,
  size = "default",
  alwaysVisible = false,
}: HorizontalScrollBarProps) {
  const [progress, setProgress] = useState<Progress>(HIDDEN_PROGRESS);
  const dragRef = useRef<ScrollBarDrag | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const updateProgress = () => {
      if (el.scrollWidth <= el.clientWidth + 1) {
        dragRef.current = null;
        el.style.scrollSnapType = "";
        setProgress(HIDDEN_PROGRESS);
        return;
      }
      const thumbPercent = (el.clientWidth / el.scrollWidth) * 100;
      const maxScroll = el.scrollWidth - el.clientWidth;
      const offsetPercent = (el.scrollLeft / maxScroll) * (100 - thumbPercent);
      setProgress({ thumbPercent, offsetPercent, visible: true });
    };

    let frameId: number | undefined;
    const scheduleUpdate = () => {
      if (frameId !== undefined) cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(() => {
        frameId = undefined;
        updateProgress();
      });
    };
    const resizeObserver = new ResizeObserver(scheduleUpdate);
    const mutationObserver = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of Array.from(record.removedNodes)) {
          if (node instanceof Element) resizeObserver.unobserve(node);
        }
        for (const node of Array.from(record.addedNodes)) {
          if (node instanceof Element) resizeObserver.observe(node);
        }
      }
      scheduleUpdate();
    });

    for (const target of [el, ...Array.from(el.children)]) {
      resizeObserver.observe(target);
    }
    scheduleUpdate();
    el.addEventListener("scroll", scheduleUpdate);
    window.addEventListener("resize", scheduleUpdate);
    mutationObserver.observe(el, { childList: true });

    return () => {
      if (frameId !== undefined) cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      el.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      dragRef.current = null;
      el.style.scrollSnapType = "";
    };
  }, [scrollRef]);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const el = scrollRef.current;
    const track = event.currentTarget.parentElement;
    if (!el || !track || event.button !== 0) return;

    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const thumbWidth = (progress.thumbPercent / 100) * track.clientWidth;
    dragRef.current = {
      startX: event.clientX,
      startScrollLeft: el.scrollLeft,
      travelRange: track.clientWidth - thumbWidth,
      maxScroll,
    };
    el.style.scrollSnapType = "none";
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const el = scrollRef.current;
    if (!el || !dragRef.current) return;
    el.scrollLeft = draggedScrollLeft(dragRef.current, event.clientX);
  };

  const finishDrag = () => {
    const el = scrollRef.current;
    if (!el || !dragRef.current) return;
    dragRef.current = null;

    const paddingLeft = Number.parseFloat(getComputedStyle(el).paddingLeft) || 0;
    const delta = nearestSnapDelta(
      Array.from(el.children, (child) => child.getBoundingClientRect().left),
      el.getBoundingClientRect().left + paddingLeft,
    );
    if (delta !== null) {
      el.scrollTo({ left: el.scrollLeft + delta, behavior: preferredScrollBehavior() });
    }

    el.style.scrollSnapType = "";
  };

  if (!progress.visible && !alwaysVisible) return null;

  const isLarge = size === "large";

  return (
    <div
      className={`mx-auto mt-6 rounded-full bg-(--color-border) ${
        isLarge ? "h-2" : "h-1.5 w-64 sm:w-80"
      }`}
      style={isLarge ? { width: "min(32rem, calc(100vw - 2rem))" } : undefined}
    >
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onLostPointerCapture={finishDrag}
        className={`${isLarge ? "h-2 before:-inset-y-2" : "h-1.5 before:-inset-y-2.25"} relative cursor-grab touch-pan-y rounded-full bg-(--color-primary) before:absolute before:left-1/2 before:w-full before:min-w-6 before:-translate-x-1/2 before:content-[''] active:cursor-grabbing`}
        style={{
          width: `${progress.thumbPercent}%`,
          marginLeft: `${progress.offsetPercent}%`,
        }}
      />
    </div>
  );
}

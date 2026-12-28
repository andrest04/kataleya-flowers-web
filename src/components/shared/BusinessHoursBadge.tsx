"use client";

import { useEffect, useState } from "react";

import { isOpenNow, type SiteHours } from "@/lib/siteSettings";

const BADGE_CLASS_NAME =
  "inline-block w-24 rounded-full py-1 text-center text-xs font-semibold";

interface BusinessHoursBadgeProps {
  hours: SiteHours;
}

export default function BusinessHoursBadge({ hours }: BusinessHoursBadgeProps) {
  const [open, setOpen] = useState<boolean | null>(null);

  useEffect(() => {
    const updateOpenState = () => {
      setOpen(isOpenNow(hours));
    };

    const timeoutId = window.setTimeout(updateOpenState, 0);

    const intervalId = window.setInterval(updateOpenState, 60_000);

    return () => {
      window.clearTimeout(timeoutId);
      window.clearInterval(intervalId);
    };
  }, [hours]);

  if (open === null) {
    return (
      <span aria-hidden="true" className={`invisible ${BADGE_CLASS_NAME}`}>
        &nbsp;
      </span>
    );
  }

  return (
    <span
      className={BADGE_CLASS_NAME}
      style={{
        backgroundColor: open ? "var(--color-accent)" : "var(--color-primary)",
        color: "var(--color-cream)",
      }}
    >
      {open ? "ABIERTO" : "CERRADO"}
    </span>
  );
}

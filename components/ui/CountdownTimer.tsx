"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils/cn";

interface CountdownTimerProps {
  /**
   * Target end-time. If a number, treated as ms-since-epoch. If a Date, used as-is.
   * If omitted, the timer counts down to the next 12:00 AM (good for "deal of the day").
   */
  endsAt?: number | Date;
  className?: string;
  /** Background style. `solid` is a filled pill; `bare` is unstyled (just the digits). */
  style?: "solid" | "bare";
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

/** Compute remaining hours / minutes / seconds. Capped at non-negative. */
function diff(end: number) {
  const now = Date.now();
  const ms = Math.max(0, end - now);
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { hours, minutes, seconds, finished: ms === 0 };
}

export default function CountdownTimer({
  endsAt,
  className,
  style = "solid",
}: CountdownTimerProps) {
  const [endMs] = useState<number>(() => {
    if (endsAt instanceof Date) return endsAt.getTime();
    if (typeof endsAt === "number") return endsAt;
    // Default: end of today.
    const d = new Date();
    d.setHours(23, 59, 59, 999);
    return d.getTime();
  });

  const [t, setT] = useState(() => diff(endMs));

  useEffect(() => {
    const id = setInterval(() => setT(diff(endMs)), 1000);
    return () => clearInterval(id);
  }, [endMs]);

  const cell = style === "solid"
    ? "px-2 py-1 bg-text text-surface rounded-md font-mono font-bold tabular-nums text-sm min-w-[2.25rem] text-center"
    : "font-mono font-bold tabular-nums text-cta";
  const colon = style === "solid" ? "px-0.5 text-text-secondary" : "px-0.5 text-cta/60";

  return (
    <div
      className={cn("inline-flex items-center", className)}
      role="timer"
      aria-label="Time remaining"
      suppressHydrationWarning
    >
      <span className={cell}>{pad(t.hours)}</span>
      <span className={colon}>:</span>
      <span className={cell}>{pad(t.minutes)}</span>
      <span className={colon}>:</span>
      <span className={cell}>{pad(t.seconds)}</span>
    </div>
  );
}

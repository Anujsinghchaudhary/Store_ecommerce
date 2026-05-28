"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils/cn";

interface FadeInProps {
  children: React.ReactNode;
  /** Delay before the entrance plays, in ms. */
  delay?: number;
  /** Direction of entrance translate. `none` is opacity-only (best for reduced motion). */
  direction?: "up" | "down" | "left" | "right" | "none";
  /** Translate distance in px; default 16. */
  distance?: number;
  /** Duration in ms; default 500. */
  duration?: number;
  className?: string;
  /** Tag to render as. Default `div`. */
  as?: "div" | "section" | "article" | "header" | "footer";
  /** Trigger threshold for the IntersectionObserver. Default 0.12. */
  threshold?: number;
  /** If true, the component re-fades whenever it leaves and re-enters the viewport. */
  rerun?: boolean;
}

/**
 * Lightweight scroll-triggered fade-in built on IntersectionObserver + CSS
 * transitions. One of these can replace dozens of ad-hoc framer-motion blocks.
 *
 *   <FadeIn delay={120}>
 *     <h2>Today's deals</h2>
 *   </FadeIn>
 */
export default function FadeIn({
  children,
  delay = 0,
  direction = "up",
  distance = 16,
  duration = 500,
  className,
  as: Tag = "div",
  threshold = 0.12,
  rerun = false,
}: FadeInProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Already in view on mount? (above-the-fold sections.)
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            if (!rerun) obs.disconnect();
          } else if (rerun) {
            setVisible(false);
          }
        }
      },
      { threshold, rootMargin: "0px 0px -40px 0px" }
    );

    obs.observe(el);
    return () => obs.disconnect();
  }, [rerun, threshold]);

  const translate = (() => {
    switch (direction) {
      case "up":
        return `translateY(${distance}px)`;
      case "down":
        return `translateY(-${distance}px)`;
      case "left":
        return `translateX(${distance}px)`;
      case "right":
        return `translateX(-${distance}px)`;
      default:
        return "none";
    }
  })();

  return (
    <Tag
      ref={ref as never}
      className={cn(className)}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "none" : translate,
        transition: `opacity ${duration}ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms, transform ${duration}ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms`,
        willChange: visible ? "auto" : "opacity, transform",
      }}
    >
      {children}
    </Tag>
  );
}

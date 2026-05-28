"use client";

import { useEffect, useRef } from "react";

/**
 * Top-of-page scroll progress bar.
 *
 * Implementation:
 *   - Single fixed element with a CSS `transform: scaleX(...)` driven by a
 *     passive scroll listener throttled with `requestAnimationFrame`.
 *   - No framer-motion subscription, no `useScroll` machinery — for two
 *     pixels of progress UI the framework cost was disproportionate.
 *   - Honours `prefers-reduced-motion` via the global rule in globals.css.
 */
export default function ScrollProgress() {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let rafId = 0;
    let queued = false;

    const tick = () => {
      queued = false;
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, doc.scrollTop / max)) : 0;
      el.style.transform = `scaleX(${ratio})`;
    };

    const onScroll = () => {
      if (queued) return;
      queued = true;
      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    onScroll(); // capture initial position

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 h-[2px] z-[60] origin-left"
      style={{
        transform: "scaleX(0)",
        background:
          "linear-gradient(90deg, #6366f1, #818cf8, #6366f1)",
        boxShadow: "0 0 8px 2px rgba(99, 102, 241, 0.4)",
        willChange: "transform",
      }}
    />
  );
}

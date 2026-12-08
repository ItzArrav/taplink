"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Counts up to `value` once the element scrolls into view. Renders the final
 * value on the server so the page is still correct without JavaScript.
 */
export function CountUp({
  value,
  duration = 1100,
  prefix = "",
  suffix = "",
  className,
}: {
  value: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const node = ref.current;
    if (!node || prefersReducedMotion() || typeof IntersectionObserver === "undefined") {
      setDisplay(value);
      return;
    }

    let raf = 0;
    let running = false;

    setDisplay(0);

    const run = () => {
      running = true;
      setDisplay(0);
      const start = performance.now();
      const tick = (now: number) => {
        if (!running) return;
        const progress = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplay(value * eased);
        if (progress < 1) raf = requestAnimationFrame(tick);
        else running = false;
      };
      raf = requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (!entry) return;
        if (entry.intersectionRatio >= 0.35) {
          if (!running) run();
        } else if (entry.intersectionRatio === 0) {
          running = false;
          cancelAnimationFrame(raf);
          setDisplay(0);
        }
      },
      { threshold: [0, 0.35] },
    );

    observer.observe(node);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [value, duration]);

  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      {prefix}
      {Math.round(display).toLocaleString("en-IN")}
      {suffix}
    </span>
  );
}

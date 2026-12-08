"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { formatShortDay } from "@/lib/format";

export type ChartPoint = { day: string; count: number };

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function ScanChart({
  data,
  tone = "light",
  className,
  animate = false,
}: {
  data: ChartPoint[];
  tone?: "light" | "dark";
  className?: string;
  animate?: boolean;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [grown, setGrown] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (!animate) {
      setGrown(true);
      return;
    }
    const node = svgRef.current;
    if (!node) return;

    if (prefersReducedMotion() || typeof IntersectionObserver === "undefined") {
      setReducedMotion(true);
      setGrown(true);
      return;
    }

    setGrown(false);
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setGrown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    observer.observe(node);

    return () => observer.disconnect();
  }, [animate]);

  const points = data.length > 0 ? data : [{ day: "", count: 0 }];
  const max = Math.max(...points.map((point) => point.count), 1);
  const total = points.reduce((sum, point) => sum + point.count, 0);
  const width = 720;
  const height = 190;
  const padX = 4;
  const top = 10;
  const bottom = 12;
  const usableHeight = height - top - bottom;
  const slot = (width - padX * 2) / points.length;
  const barWidth = Math.max(3, Math.min(16, slot - 3));
  const mid = points[Math.floor(points.length / 2)];
  const last = points[points.length - 1];

  const gridColor =
    tone === "dark" ? "rgba(246,240,228,0.12)" : "rgba(24,36,28,0.08)";
  const barColor = tone === "dark" ? "#dfef88" : "#1f5d43";
  const zeroColor =
    tone === "dark" ? "rgba(246,240,228,0.16)" : "rgba(24,36,28,0.12)";
  const labelColor = tone === "dark" ? "text-cream/40" : "text-ink/35";

  return (
    <div className={cn("w-full", className)}>
      <div className="mb-2 flex items-center justify-between">
        <span
          className={cn(
            "text-[0.65rem] font-bold uppercase tracking-[0.14em]",
            labelColor,
          )}
        >
          Last {points.length} days
        </span>
        <span
          className={cn(
            "text-[0.65rem] font-semibold",
            tone === "dark" ? "text-cream/40" : "text-ink/35",
          )}
        >
          peak {max}/day
        </span>
      </div>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="h-36 w-full overflow-visible sm:h-44"
        role="img"
        aria-label={`Scan chart. ${total} scans over ${points.length} days.`}
        preserveAspectRatio="none"
      >
        {[0.25, 0.5, 0.75].map((fraction) => (
          <line
            key={fraction}
            x1={padX}
            x2={width - padX}
            y1={top + usableHeight * fraction}
            y2={top + usableHeight * fraction}
            stroke={gridColor}
            strokeWidth="1"
            strokeDasharray="4 6"
          />
        ))}
        {points.map((point, index) => {
          const barHeight =
            point.count === 0
              ? 2
              : Math.max(5, (point.count / max) * usableHeight);
          const x = padX + index * slot + (slot - barWidth) / 2;
          const y = top + usableHeight - barHeight;
          return (
            <g key={`${point.day}-${index}`}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx={Math.min(5, barWidth / 2)}
                fill={point.count === 0 ? zeroColor : barColor}
                style={
                  animate
                    ? {
                        transformBox: "fill-box",
                        transformOrigin: "50% 100%",
                        transform: grown ? "scaleY(1)" : "scaleY(0)",
                        transition: reducedMotion
                          ? undefined
                          : `transform 720ms cubic-bezier(0.22, 1, 0.36, 1) ${
                              index * 14
                            }ms`,
                        animation:
                          grown && !reducedMotion
                            ? `bar-flow 3.6s ease-in-out ${
                                900 + index * 45
                              }ms infinite`
                            : undefined,
                      }
                    : undefined
                }
              >
                <title>
                  {point.day
                    ? `${point.day}: ${point.count} scans`
                    : `${point.count} scans`}
                </title>
              </rect>
            </g>
          );
        })}
      </svg>
      <div
        className={cn(
          "mt-2 flex justify-between text-[0.62rem] font-semibold",
          labelColor,
        )}
      >
        <span>{points[0]?.day ? formatShortDay(points[0].day) : "Today"}</span>
        <span className="hidden sm:inline">
          {mid?.day ? formatShortDay(mid.day) : ""}
        </span>
        <span>{last?.day ? formatShortDay(last.day) : "Today"}</span>
      </div>
    </div>
  );
}

import { cn } from "@/lib/cn";
import type { ReactNode } from "react";

/**
 * Static section wrapper. The previous scroll-reveal animation is gone on
 * purpose: it hid content until an observer fired, which made pages flash and
 * left sections invisible when JavaScript was slow or disabled.
 */
export function Reveal({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return <div className={cn(className)}>{children}</div>;
}

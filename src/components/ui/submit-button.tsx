"use client";

import { useFormStatus } from "react-dom";
import { cn } from "@/lib/cn";
import { buttonClass } from "@/components/ui/styles";

type Variant =
  | "primary"
  | "accent"
  | "secondary"
  | "ghost"
  | "lime"
  | "danger"
  | "dark-outline";

export function SubmitButton({
  children,
  pendingLabel = "Working…",
  className,
  variant = "primary",
  size = "md",
  disabled,
}: {
  children: React.ReactNode;
  pendingLabel?: string;
  className?: string;
  variant?: Variant;
  size?: "sm" | "md" | "lg" | "icon";
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className={cn(buttonClass(variant, size), className)}
    >
      {pending ? (
        <>
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current" />
          {pendingLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}

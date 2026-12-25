"use client";

import { Info } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

interface InfoTooltipProps {
  /** Brief explanation shown on hover/focus. */
  content: string;
  /** Optional accessible label for the trigger button. */
  label?: string;
  /** Optional inline children wrapped before the subtle info icon. */
  children?: ReactNode;
  /** Horizontal alignment of the popup relative to the trigger. */
  align?: "right" | "left";
}

export function InfoTooltip({
  content,
  label = "More information",
  children,
  align = "right",
}: InfoTooltipProps) {
  const [open, setOpen] = useState(false);
  const tooltipId = useId();

  return (
    <span
      className="relative inline-flex items-center gap-1"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      {children}
      <button
        type="button"
        aria-label={label}
        aria-describedby={open ? tooltipId : undefined}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-muted/75 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <Info size={12.5} strokeWidth={1.85} aria-hidden="true" />
      </button>

      <span
        id={tooltipId}
        role="tooltip"
        aria-hidden={!open}
        className={`pointer-events-none absolute bottom-full z-40 mb-2 w-[240px] rounded-[10px] border border-border bg-background px-3 py-2 text-left text-[12px] leading-relaxed font-normal text-foreground/90 shadow-lg transition-all duration-150 ${
          align === "right" ? "right-0" : "left-0"
        } ${
          open
            ? "translate-y-0 opacity-100"
            : "translate-y-1 opacity-0"
        }`}
      >
        {content}
      </span>
    </span>
  );
}

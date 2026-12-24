"use client";

import { motion } from "framer-motion";

interface AnimatedToggleProps {
  checked: boolean;
  onChange: () => void;
  label: string;
}

/**
 * React Bits-style spring toggle switch with Electric Blue active track.
 */
export function AnimatedToggle({
  checked,
  onChange,
  label,
}: AnimatedToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
        checked
          ? "border-primary-hover bg-primary"
          : "border-border bg-surface-hover"
      }`}
    >
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 520, damping: 32 }}
        className={`pointer-events-none block h-4 w-4 rounded-full bg-white shadow-sm ${
          checked ? "ml-auto" : "mr-auto"
        }`}
      />
    </button>
  );
}

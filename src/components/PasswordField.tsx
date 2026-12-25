"use client";

import { AlertCircle, Check, Circle, Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { validatePassword } from "@/lib/password-validation";

interface PasswordFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string | null;
  /** When true, displays live strength bar, requirements checklist, and uniqueness hint. */
  showRequirements?: boolean;
  /** Optional success hint (e.g. "Passwords match" for confirm field). */
  validMessage?: string | null;
  /** Allow external control of visibility when syncing confirm field. */
  visible?: boolean;
  onToggleVisible?: () => void;
  /** Hide the eye icon toggle (e.g. on confirm field synced to primary password field). */
  hideToggle?: boolean;
  minLength?: number;
}

const STRENGTH_COLORS = {
  empty: "bg-border",
  weak: "bg-red-500",
  fair: "bg-amber-500",
  good: "bg-sky-500",
  strong: "bg-emerald-500",
} as const;

const STRENGTH_TEXT = {
  empty: "text-muted",
  weak: "text-red-500",
  fair: "text-amber-600 dark:text-amber-400",
  good: "text-sky-600 dark:text-sky-400",
  strong: "text-emerald-600 dark:text-emerald-400",
} as const;

export function PasswordField({
  id,
  label,
  value,
  onChange,
  placeholder = "Enter password",
  autoComplete,
  required = false,
  disabled = false,
  error = null,
  showRequirements = false,
  validMessage = null,
  visible,
  onToggleVisible,
  hideToggle = false,
  minLength,
}: PasswordFieldProps) {
  const [internalVisible, setInternalVisible] = useState(false);
  const [focused, setFocused] = useState(false);

  const isShown = visible !== undefined ? visible : internalVisible;
  const handleToggle = onToggleVisible ?? (() => setInternalVisible((v) => !v));

  const validation = validatePassword(value);
  const hasValue = value.length > 0;
  const showStrength = showRequirements && hasValue;
  const isStrongValid = showRequirements && hasValue && validation.isValid && !error;
  const showExternalValid = !showRequirements && Boolean(validMessage) && !error;

  const borderClass = error
    ? "border-red-500/70 focus:border-red-500 focus:ring-2 focus:ring-red-500/15"
    : isStrongValid || showExternalValid
      ? "border-emerald-500/60 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
      : "border-border focus:border-primary focus:ring-2 focus:ring-primary/15";

  const filledBars =
    validation.level === "empty"
      ? 0
      : validation.level === "weak"
        ? 1
        : validation.level === "fair"
          ? 2
          : validation.level === "good"
            ? 3
            : 4;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="text-[12.5px] font-medium text-muted"
        >
          {label}
        </label>
        {showStrength && (
          <span
            className={`text-[11.5px] font-medium tabular-nums ${STRENGTH_TEXT[validation.level]}`}
          >
            {validation.levelLabel}
          </span>
        )}
      </div>

      <div className="relative">
        <input
          id={id}
          type={isShown ? "text" : "password"}
          required={required}
          disabled={disabled}
          minLength={minLength}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoComplete={autoComplete}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error
              ? `${id}-error`
              : showRequirements
                ? `${id}-requirements`
                : undefined
          }
          className={`w-full rounded-[10px] border bg-background py-2.5 pl-3.5 text-[14.5px] text-foreground transition-colors placeholder:text-muted/60 focus:outline-none disabled:cursor-not-allowed disabled:bg-surface/60 disabled:opacity-60 ${
            hideToggle ? "pr-3.5" : "pr-10"
          } ${borderClass}`}
        />

        {!hideToggle && (
          <button
            type="button"
            disabled={disabled}
            onClick={handleToggle}
            aria-label={isShown ? "Hide password" : "Show password"}
            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-muted transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isShown ? (
              <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <EyeOff size={16} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {/* Inline error state */}
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="flex items-start gap-1.5 text-[12.5px] leading-snug text-red-500"
        >
          <AlertCircle
            size={14}
            strokeWidth={1.85}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <span>{error}</span>
        </p>
      )}

      {/* Valid indicator for confirm field or strong password */}
      {!error && showExternalValid && (
        <p className="flex items-center gap-1.5 text-[12px] font-medium text-emerald-600 dark:text-emerald-400">
          <Check size={13} strokeWidth={2.25} aria-hidden="true" />
          <span>{validMessage}</span>
        </p>
      )}

      {/* Compact strength bar + soft rounded requirement pills */}
      {showRequirements && (focused || hasValue) && (
        <div id={`${id}-requirements`} className="space-y-2 pt-0.5">
          {/* Thin 4-segment strength bar */}
          <div className="grid grid-cols-4 gap-1" aria-hidden="true">
            {[1, 2, 3, 4].map((step) => (
              <span
                key={step}
                className={`h-1 rounded-full transition-colors duration-200 ${
                  step <= filledBars
                    ? STRENGTH_COLORS[validation.level]
                    : "bg-border"
                }`}
              />
            ))}
          </div>

          <ul className="flex flex-wrap gap-1.5" aria-label="Password requirements">
            {validation.checks.map((check) => {
              const shortLabel =
                check.id === "length"
                  ? "12+ chars"
                  : check.id === "upper"
                    ? "A–Z"
                    : check.id === "lower"
                      ? "a–z"
                      : check.id === "number"
                        ? "0–9"
                        : "!@#$";
              return (
                <li
                  key={check.id}
                  title={check.label}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium transition-colors duration-150 ${
                    check.passed
                      ? "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300"
                      : "bg-surface text-muted"
                  }`}
                >
                  {check.passed ? (
                    <Check
                      size={11}
                      strokeWidth={2.5}
                      className="shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      size={8}
                      strokeWidth={2}
                      className="shrink-0 opacity-50"
                      aria-hidden="true"
                    />
                  )}
                  <span>{shortLabel}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

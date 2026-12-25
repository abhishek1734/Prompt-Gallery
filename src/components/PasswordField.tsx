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

      {/* Live strength bar + requirements checklist */}
      {showRequirements && (focused || hasValue) && (
        <div
          id={`${id}-requirements`}
          className="space-y-2 rounded-[10px] border border-border/80 bg-surface/50 p-3"
        >
          {/* 4-segment strength bar */}
          <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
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

          <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {validation.checks.map((check) => (
              <li
                key={check.id}
                className={`flex items-center gap-1.5 text-[12px] transition-colors ${
                  check.passed
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-muted"
                }`}
              >
                {check.passed ? (
                  <Check
                    size={12.5}
                    strokeWidth={2.25}
                    className="shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <Circle
                    size={10}
                    strokeWidth={1.75}
                    className="shrink-0 opacity-55"
                    aria-hidden="true"
                  />
                )}
                <span>{check.label}</span>
              </li>
            ))}
          </ul>

          {hasValue && !validation.isValid && validation.suggestions[0] && (
            <p className="text-[11.5px] text-amber-600 dark:text-amber-400">
              Tip: {validation.suggestions[0]}.
            </p>
          )}

          {validation.isValid && (
            <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-emerald-600 dark:text-emerald-400">
              <Check size={12.5} strokeWidth={2.25} aria-hidden="true" />
              <span>Password meets all requirements.</span>
            </p>
          )}

          <p className="text-[11px] text-muted/80">
            Don&apos;t reuse passwords from other sites.
          </p>
        </div>
      )}
    </div>
  );
}

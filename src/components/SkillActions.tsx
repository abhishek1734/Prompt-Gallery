"use client";

import { Check, Sparkles, Terminal } from "lucide-react";
import { useId, useRef, useState } from "react";

interface SkillActionsProps {
  title: string;
  /** Exact natural-language install prompt (primary button, LEFT). */
  prompt: string;
  /** Exact CLI install command (secondary button, RIGHT). */
  command: string;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function SkillActions({ title, prompt, command }: SkillActionsProps) {
  const [copiedTarget, setCopiedTarget] = useState<"prompt" | "command" | null>(
    null
  );
  const [hoveredTarget, setHoveredTarget] = useState<
    "prompt" | "command" | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const promptTooltipId = useId();
  const commandTooltipId = useId();

  function showTooltip(target: "prompt" | "command", immediate = false) {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    if (immediate) {
      setHoveredTarget(target);
      return;
    }
    hoverTimerRef.current = window.setTimeout(() => {
      setHoveredTarget(target);
    }, 120);
  }

  function hideTooltip() {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setHoveredTarget(null);
  }

  async function handleCopy(target: "prompt" | "command", text: string) {
    setError(null);
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedTarget(target);
      window.setTimeout(() => setCopiedTarget(null), 1800);
    } else {
      setError("Copy failed. Please copy from the Installation section.");
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {/* Primary: Copy Prompt (LEFT) | Secondary: Copy Command (RIGHT) */}
      <div className="grid grid-cols-2 gap-2">
        <div
          className="relative"
          onMouseEnter={() => showTooltip("prompt")}
          onMouseLeave={hideTooltip}
        >
          <button
            type="button"
            onClick={() => void handleCopy("prompt", prompt)}
            onFocus={() => showTooltip("prompt", true)}
            onBlur={hideTooltip}
            aria-label={`Copy install prompt for ${title}`}
            aria-describedby={
              hoveredTarget === "prompt" ? promptTooltipId : undefined
            }
            className="btn-primary relative inline-flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap px-3 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {copiedTarget === "prompt" ? (
              <Check size={15} strokeWidth={2.25} aria-hidden="true" />
            ) : (
              <Sparkles size={14} strokeWidth={1.9} aria-hidden="true" />
            )}
            <span>{copiedTarget === "prompt" ? "Copied" : "Copy Prompt"}</span>
          </button>

          <div
            id={promptTooltipId}
            role="tooltip"
            aria-hidden={hoveredTarget !== "prompt"}
            className={`pointer-events-none absolute bottom-full left-0 z-40 mb-2.5 w-[280px] rounded-[12px] border border-border bg-background/95 px-3.5 py-2.5 text-left shadow-[0_12px_32px_rgba(0,0,0,0.12)] backdrop-blur-md transition-all duration-150 sm:w-[300px] ${
              hoveredTarget === "prompt"
                ? "translate-y-0 opacity-100"
                : "translate-y-1 opacity-0"
            }`}
          >
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-muted">
              Install prompt
            </p>
            <p className="break-words text-[12px] leading-relaxed text-foreground/90">
              {prompt}
            </p>
            <span
              aria-hidden="true"
              className="absolute -bottom-[5px] left-12 h-2.5 w-2.5 rotate-45 border-r border-b border-border bg-background/95"
            />
          </div>
        </div>

        <div
          className="relative"
          onMouseEnter={() => showTooltip("command")}
          onMouseLeave={hideTooltip}
        >
          <button
            type="button"
            onClick={() => void handleCopy("command", command)}
            onFocus={() => showTooltip("command", true)}
            onBlur={hideTooltip}
            aria-label={`Copy install command for ${title}`}
            aria-describedby={
              hoveredTarget === "command" ? commandTooltipId : undefined
            }
            className="btn-secondary inline-flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap px-3 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {copiedTarget === "command" ? (
              <Check size={15} strokeWidth={2.25} aria-hidden="true" />
            ) : (
              <Terminal size={14} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{copiedTarget === "command" ? "Copied" : "Copy Command"}</span>
          </button>

          <div
            id={commandTooltipId}
            role="tooltip"
            aria-hidden={hoveredTarget !== "command"}
            className={`pointer-events-none absolute right-0 bottom-full z-40 mb-2.5 w-[280px] rounded-[12px] border border-border bg-background/95 px-3.5 py-2.5 text-left shadow-[0_12px_32px_rgba(0,0,0,0.12)] backdrop-blur-md transition-all duration-150 sm:w-[300px] ${
              hoveredTarget === "command"
                ? "translate-y-0 opacity-100"
                : "translate-y-1 opacity-0"
            }`}
          >
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-muted">
              CLI command
            </p>
            <p className="break-all font-mono text-[11.5px] leading-relaxed text-foreground/90">
              {command}
            </p>
            <span
              aria-hidden="true"
              className="absolute right-12 -bottom-[5px] h-2.5 w-2.5 rotate-45 border-r border-b border-border bg-background/95"
            />
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-[12.5px] leading-snug text-muted">
          {error}
        </p>
      )}
    </div>
  );
}

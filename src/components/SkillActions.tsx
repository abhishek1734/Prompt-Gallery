"use client";

import { Check, Sparkles, Terminal } from "lucide-react";
import { useState } from "react";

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
  const [error, setError] = useState<string | null>(null);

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
        <button
          type="button"
          onClick={() => void handleCopy("prompt", prompt)}
          aria-label={`Copy install prompt for ${title}`}
          title={prompt}
          className="btn-primary relative inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap px-2.5 py-2 text-[12.5px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-3 sm:text-[13px]"
        >
          {copiedTarget === "prompt" ? (
            <Check size={14} strokeWidth={2.25} aria-hidden="true" />
          ) : (
            <Sparkles size={13} strokeWidth={1.9} aria-hidden="true" />
          )}
          <span>{copiedTarget === "prompt" ? "Copied" : "Copy Prompt"}</span>
        </button>

        <button
          type="button"
          onClick={() => void handleCopy("command", command)}
          aria-label={`Copy install command for ${title}`}
          title={command}
          className="btn-secondary inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap px-2.5 py-2 text-[12.5px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-3 sm:text-[13px]"
        >
          {copiedTarget === "command" ? (
            <Check size={14} strokeWidth={2.25} aria-hidden="true" />
          ) : (
            <Terminal size={13} strokeWidth={1.75} aria-hidden="true" />
          )}
          <span>{copiedTarget === "command" ? "Copied" : "Copy Command"}</span>
        </button>
      </div>

      {error && (
        <p role="alert" className="text-[12.5px] leading-snug text-muted">
          {error}
        </p>
      )}
    </div>
  );
}

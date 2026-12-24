"use client";

import { Check, Copy, Download } from "lucide-react";
import { useState } from "react";

interface SkillActionsProps {
  title: string;
  slug: string;
  instructions: string;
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

export function SkillActions({ title, slug, instructions }: SkillActionsProps) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCopy() {
    setError(null);
    const ok = await copyToClipboard(instructions);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } else {
      setError("Copy failed. Select the instructions below and copy manually.");
    }
  }

  function handleDownload() {
    setError(null);
    const blob = new Blob([instructions], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slug}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="flex flex-col gap-2">
      {/* Only Copy skill and Download .md in the right detail column */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`Copy ${title} skill`}
          className="btn-primary relative inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap px-2.5 py-2 text-[12.5px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-3 sm:text-[13px]"
        >
          {copied ? (
            <Check size={14} strokeWidth={2.25} aria-hidden="true" />
          ) : (
            <Copy size={13} strokeWidth={1.9} aria-hidden="true" />
          )}
          <span>{copied ? "Copied" : "Copy skill"}</span>
        </button>

        <button
          type="button"
          onClick={handleDownload}
          aria-label={`Download ${title} as Markdown`}
          className="btn-secondary inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap px-2.5 py-2 text-[12.5px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-3 sm:text-[13px]"
        >
          <Download size={13} strokeWidth={1.75} aria-hidden="true" />
          <span>Download .md</span>
        </button>
      </div>

      {error && (
        <p role="alert" className="text-[12.5px] text-muted">
          {error}
        </p>
      )}
    </div>
  );
}

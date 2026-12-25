"use client";

import { ArrowUpRight, Check, Copy, Download, Terminal } from "lucide-react";
import { useState } from "react";

interface SkillActionsProps {
  title: string;
  slug: string;
  instructions: string;
  /** When false, renders Copy install command + View repo instead of full SKILL.md actions. */
  canCopyFull?: boolean;
  /** Repository string (e.g. "owner/repo") used to build `npx skills add <repo>`. */
  sourceRepo?: string | null;
  /** External GitHub repository URL. */
  sourceUrl?: string | null;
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

export function SkillActions({
  title,
  slug,
  instructions,
  canCopyFull = true,
  sourceRepo = null,
  sourceUrl = null,
}: SkillActionsProps) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const installCommand = sourceRepo ? `npx skills add ${sourceRepo}` : null;

  async function handleCopyText(text: string) {
    setError(null);
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } else {
      setError("Copy failed. Please copy the text manually.");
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

  if (canCopyFull) {
    return (
      <div className="flex flex-col gap-2">
        {/* Two-column primary actions: Copy skill + Download .md */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void handleCopyText(instructions)}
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

  if (!installCommand && !sourceUrl) return null;

  return (
    <div className="flex flex-col gap-2">
      {/* Fallback actions when full SKILL.md isn't hosted or license isn't verified */}
      <div
        className={`grid gap-2 ${
          installCommand && sourceUrl ? "grid-cols-2" : "grid-cols-1"
        }`}
      >
        {installCommand && (
          <button
            type="button"
            onClick={() => void handleCopyText(installCommand)}
            aria-label={`Copy install command for ${title}`}
            title={installCommand}
            className="btn-primary relative inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap px-2.5 py-2 text-[12.5px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-3 sm:text-[13px]"
          >
            {copied ? (
              <Check size={14} strokeWidth={2.25} aria-hidden="true" />
            ) : (
              <Terminal size={13} strokeWidth={1.9} aria-hidden="true" />
            )}
            <span>{copied ? "Copied" : "Copy install"}</span>
          </button>
        )}

        {sourceUrl && (
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap px-2.5 py-2 text-[12.5px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-3 sm:text-[13px]"
          >
            <span>View repo</span>
            <ArrowUpRight size={13.5} strokeWidth={1.75} aria-hidden="true" />
          </a>
        )}
      </div>

      {error && (
        <p role="alert" className="text-[12.5px] text-muted">
          {error}
        </p>
      )}
    </div>
  );
}

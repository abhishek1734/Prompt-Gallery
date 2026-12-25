"use client";

import { Check, Copy, Download, Loader2, Terminal } from "lucide-react";
import { useState } from "react";

interface SkillActionsProps {
  title: string;
  slug: string;
  instructions: string;
  /** When false, renders Copy install command + Download .md (fetches real SKILL.md from GitHub). */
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

function triggerMarkdownDownload(content: string, filename: string) {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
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
  const [downloading, setDownloading] = useState(false);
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

  async function handleDownload() {
    setError(null);

    if (canCopyFull) {
      triggerMarkdownDownload(instructions, `${slug}.md`);
      return;
    }

    setDownloading(true);
    try {
      const res = await fetch(`/api/skills/${encodeURIComponent(slug)}/download`);
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        setError(
          data?.error ||
            "Could not download SKILL.md. Check the Source link below."
        );
        return;
      }
      const markdown = await res.text();
      triggerMarkdownDownload(markdown, `${slug}.md`);
    } catch {
      setError("Download failed. Please try again.");
    } finally {
      setDownloading(false);
    }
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
            onClick={() => void handleDownload()}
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
      {/* Copy install command + Download .md (fetches real SKILL.md from GitHub on click) */}
      <div className={`grid gap-2 ${installCommand ? "grid-cols-2" : "grid-cols-1"}`}>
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

        <button
          type="button"
          disabled={downloading}
          onClick={() => void handleDownload()}
          aria-label={`Download ${title} SKILL.md from GitHub`}
          className="btn-secondary inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap px-2.5 py-2 text-[12.5px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60 sm:px-3 sm:text-[13px]"
        >
          {downloading ? (
            <Loader2 size={13} className="animate-spin" aria-hidden="true" />
          ) : (
            <Download size={13} strokeWidth={1.75} aria-hidden="true" />
          )}
          <span>{downloading ? "Fetching…" : "Download .md"}</span>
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

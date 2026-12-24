"use client";

import {
  Bookmark,
  Check,
  ChevronDown,
  Copy,
  Download,
  Link2,
} from "lucide-react";
import { useState } from "react";
import { MenuModal, type MenuModalItem } from "@/components/MenuModal";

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
  const [linkCopied, setLinkCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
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

  async function handleCopyLink() {
    const ok = await copyToClipboard(window.location.href);
    if (ok) {
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 1800);
    }
  }

  function handleSave() {
    setError(null);
    setNotice("Sign in to save skills (arrives in Phases 5–6).");
    window.setTimeout(() => setNotice(null), 2600);
  }

  const menuItems: MenuModalItem[] = [
    {
      id: "copy-skill",
      label: copied ? "Copied" : "Copy skill",
      icon: copied ? (
        <Check size={16} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
      ),
      onSelect: () => {
        void handleCopy();
      },
    },
    {
      id: "download-md",
      label: "Download .md",
      icon: <Download size={16} strokeWidth={1.75} aria-hidden="true" />,
      onSelect: handleDownload,
    },
    {
      id: "copy-link",
      label: linkCopied ? "Link copied" : "Copy link",
      icon: linkCopied ? (
        <Check size={16} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <Link2 size={16} strokeWidth={1.75} aria-hidden="true" />
      ),
      onSelect: () => {
        void handleCopyLink();
      },
      dividerAbove: true,
    },
  ];

  return (
    <div className="flex flex-col gap-2">
      {/* Row 1: Two-column grid (Primary Copy skill + Secondary Save) */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`Copy ${title} skill`}
          className="btn-primary relative inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap px-3 py-2 text-[13.5px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {copied ? (
            <Check size={14} strokeWidth={2.25} aria-hidden="true" />
          ) : (
            <Copy size={14} strokeWidth={1.9} aria-hidden="true" />
          )}
          <span>{copied ? "Copied" : "Copy skill"}</span>
        </button>

        <button
          type="button"
          onClick={handleSave}
          aria-label={`Save ${title}`}
          className="btn-secondary inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap px-3 py-2 text-[13.5px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Bookmark size={14} strokeWidth={1.75} aria-hidden="true" />
          <span>Save</span>
        </button>
      </div>

      {/* Row 2: Two-column grid (Download .md + More menu modal) */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleDownload}
          aria-label={`Download ${title} as Markdown`}
          className="btn-secondary inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap px-3 py-2 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Download size={14} strokeWidth={1.75} aria-hidden="true" />
          <span>Download .md</span>
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="More skill actions"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="btn-secondary inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap px-3 py-2 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span>More</span>
            <ChevronDown
              size={14}
              strokeWidth={1.75}
              aria-hidden="true"
              className={`transition-transform duration-150 ${
                menuOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          <MenuModal
            open={menuOpen}
            onClose={() => setMenuOpen(false)}
            items={menuItems}
            align="right"
          />
        </div>
      </div>

      {notice && (
        <p role="status" className="text-[12.5px] text-muted">
          {notice}
        </p>
      )}

      {error && (
        <p role="alert" className="text-[12.5px] text-muted">
          {error}
        </p>
      )}
    </div>
  );
}

"use client";

import {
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
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Primary split button matching Electric Blue glossy reference with MenuModal */}
        <div className="relative inline-flex">
          <div className="btn-primary inline-flex items-center">
            <button
              type="button"
              onClick={handleCopy}
              aria-label={`Copy ${title} skill`}
              className="relative z-10 inline-flex items-center gap-2 px-4 py-2 text-[14px] font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white"
            >
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/22">
                {copied ? (
                  <Check size={13} strokeWidth={2.25} aria-hidden="true" />
                ) : (
                  <Copy size={12} strokeWidth={2} aria-hidden="true" />
                )}
              </span>
              <span>{copied ? "Copied" : "Copy skill"}</span>
            </button>
            <span className="relative z-10 h-5 w-px bg-white/28" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="More skill actions"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="relative z-10 inline-flex items-center justify-center px-3 py-2 text-white focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white"
            >
              <ChevronDown
                size={15}
                strokeWidth={2}
                aria-hidden="true"
                className={`transition-transform duration-150 ${
                  menuOpen ? "rotate-180" : ""
                }`}
              />
            </button>
          </div>

          <MenuModal
            open={menuOpen}
            onClose={() => setMenuOpen(false)}
            items={menuItems}
            align="left"
          />
        </div>

        <button
          type="button"
          onClick={handleDownload}
          aria-label={`Download ${title} as Markdown`}
          className="btn-secondary inline-flex items-center gap-2 px-4 py-2 text-[14px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Download size={15} strokeWidth={1.75} aria-hidden="true" />
          <span>Download .md</span>
        </button>
      </div>

      {error && (
        <p role="alert" className="text-[13px] text-muted">
          {error}
        </p>
      )}
    </div>
  );
}

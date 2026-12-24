"use client";

import { useState } from "react";
import type { SkillWithAuthor } from "@/lib/skills";

interface SkillCardProps {
  skill: SkillWithAuthor;
  onNotice?: (message: string) => void;
}

function ArtworkPattern({ category }: { category: SkillWithAuthor["category"] }) {
  // Quiet monochrome geometric studies keyed to category, derived from surface/foreground tokens
  if (category === "Design") {
    return (
      <svg
        viewBox="0 0 320 260"
        className="h-full w-full text-foreground"
        aria-hidden="true"
      >
        <rect x="28" y="34" width="136" height="192" rx="12" fill="currentColor" opacity="0.06" />
        <rect x="180" y="34" width="112" height="88" rx="12" fill="currentColor" opacity="0.1" />
        <circle cx="236" cy="182" r="44" fill="currentColor" opacity="0.08" />
        <circle cx="96" cy="130" r="24" fill="currentColor" opacity="0.12" />
      </svg>
    );
  }

  if (category === "Productivity") {
    return (
      <svg
        viewBox="0 0 320 220"
        className="h-full w-full text-foreground"
        aria-hidden="true"
      >
        <rect x="28" y="32" width="264" height="36" rx="10" fill="currentColor" opacity="0.09" />
        <rect x="28" y="84" width="210" height="36" rx="10" fill="currentColor" opacity="0.06" />
        <rect x="28" y="136" width="146" height="36" rx="10" fill="currentColor" opacity="0.045" />
        <circle cx="272" cy="154" r="18" fill="currentColor" opacity="0.12" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 320 210"
      className="h-full w-full text-foreground"
      aria-hidden="true"
    >
      <circle cx="110" cy="105" r="58" fill="currentColor" opacity="0.06" />
      <circle cx="204" cy="105" r="58" fill="currentColor" opacity="0.1" />
    </svg>
  );
}

function SkillPreview({ skill }: { skill: SkillWithAuthor }) {
  if (skill.preview_type === "image" && skill.preview_url) {
    return (
      <img
        src={skill.preview_url}
        alt={skill.title}
        className="skill-preview block w-full object-cover"
        loading="lazy"
      />
    );
  }

  if (skill.preview_type === "video" && skill.preview_url) {
    return (
      <video
        src={skill.preview_url}
        muted
        loop
        playsInline
        preload="metadata"
        className="skill-preview block w-full object-cover"
      />
    );
  }

  if (skill.preview_type === "snippet") {
    const lines = skill.instructions
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 6);

    return (
      <div className="skill-preview p-4">
        <div className="rounded-lg bg-background p-3.5 text-[13px] leading-relaxed text-foreground/85">
          {lines.map((line, i) => (
            <p
              key={`${skill.id}-line-${i}`}
              className={i > 0 ? "mt-1.5" : ""}
            >
              {line.length > 96 ? `${line.slice(0, 96)}…` : line}
            </p>
          ))}
        </div>
      </div>
    );
  }

  if (skill.preview_type === "artwork") {
    const tall = skill.category === "Design";
    return (
      <div
        className={`skill-preview relative flex flex-col justify-between p-4 ${
          tall ? "min-h-[260px]" : "min-h-[210px]"
        }`}
      >
        <div className="absolute inset-0">
          <ArtworkPattern category={skill.category} />
        </div>
        <div className="relative z-10 mt-auto pt-12">
          <p className="max-w-[26ch] text-[15px] font-medium leading-snug tracking-tight text-foreground">
            {skill.title}
          </p>
        </div>
      </div>
    );
  }

  // Default: typographic preview card (varying natural height from description length)
  return (
    <div className="skill-preview flex min-h-[196px] flex-col justify-between px-5 py-6">
      <p className="text-[19px] font-medium leading-[1.25] tracking-tight text-foreground">
        {skill.title}
      </p>
      <p className="mt-5 text-[13px] leading-relaxed text-muted">
        {skill.description}
      </p>
    </div>
  );
}

async function copyText(text: string): Promise<boolean> {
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

export function SkillCard({ skill, onNotice }: SkillCardProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const ok = await copyText(skill.instructions);
    if (ok) {
      setCopied(true);
      onNotice?.(`Copied "${skill.title}" prompt.`);
      window.setTimeout(() => setCopied(false), 1800);
    } else {
      onNotice?.("Copy failed. Select and copy manually.");
    }
  }

  function handleAuthAction(action: "Like" | "Save") {
    onNotice?.(`Sign in to ${action.toLowerCase()} skills (arrives in Phases 5–6).`);
  }

  return (
    <article className="skill-card group mb-4 break-inside-avoid">
      <div className="relative overflow-hidden rounded-[12px] bg-surface">
        <SkillPreview skill={skill} />

        {/* Quick actions: hover/focus on desktop, always visible on touch screens */}
        <div className="card-actions absolute right-2.5 bottom-2.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleAuthAction("Like")}
            aria-label={`Like ${skill.title}`}
            title="Like"
            className="pressable inline-flex h-8 items-center gap-1 rounded-full bg-background/95 px-2.5 text-[12px] font-medium text-foreground backdrop-blur-xs hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
            </svg>
            <span className="tabular-nums">{skill.like_count}</span>
          </button>

          <button
            type="button"
            onClick={() => handleAuthAction("Save")}
            aria-label={`Save ${skill.title}`}
            title="Save"
            className="pressable inline-flex h-8 w-8 items-center justify-center rounded-full bg-background/95 text-foreground backdrop-blur-xs hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16Z" />
            </svg>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            aria-label={`Copy ${skill.title} prompt`}
            title={copied ? "Copied" : "Copy prompt"}
            className="pressable inline-flex h-8 items-center gap-1 rounded-full bg-foreground px-3 text-[12px] font-medium text-background hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>

      {/* Card metadata below preview */}
      <div className="px-0.5 pt-2.5">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-[14px] font-medium leading-snug text-foreground">
            {skill.title}
          </h2>
          {skill.is_sample && (
            <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">
              Sample
            </span>
          )}
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2 text-[13px] text-muted">
          <span className="truncate">{skill.category}</span>
          <span className="truncate">{skill.author.name}</span>
        </div>
      </div>
    </article>
  );
}

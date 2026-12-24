"use client";

import Link from "next/link";
import { useState } from "react";
import type { SkillWithAuthor } from "@/lib/skills";

interface SkillCardProps {
  skill: SkillWithAuthor;
  onNotice?: (message: string) => void;
}

function getCoverAspectClass(slug: string): string {
  // Subtle deterministic variation keeps masonry rhythm while waiting for uploaded cover images
  let hash = 0;
  for (let i = 0; i < slug.length; i++) {
    hash = (hash * 31 + slug.charCodeAt(i)) | 0;
  }
  const variants = ["aspect-[16/10]", "aspect-[4/3]", "aspect-[16/9]"];
  return variants[Math.abs(hash) % variants.length];
}

function SkillCover({ skill }: { skill: SkillWithAuthor }) {
  if (skill.preview_type === "video" && skill.preview_url) {
    return (
      <div className="w-full overflow-hidden bg-foreground/[0.04]">
        <video
          src={skill.preview_url}
          muted
          loop
          playsInline
          preload="metadata"
          className="skill-preview block w-full object-cover"
        />
      </div>
    );
  }

  if (skill.preview_url) {
    return (
      <div className="w-full overflow-hidden bg-foreground/[0.04]">
        <img
          src={skill.preview_url}
          alt={skill.title}
          className="skill-preview block w-full object-cover"
          loading="lazy"
        />
      </div>
    );
  }

  // Quiet cover placeholder until a cover image is uploaded
  return (
    <div
      className={`skill-preview w-full bg-foreground/[0.045] ${getCoverAspectClass(skill.slug)}`}
      aria-hidden="true"
    />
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
      onNotice?.(`Copied "${skill.title}" skill.`);
      window.setTimeout(() => setCopied(false), 1800);
    } else {
      onNotice?.("Copy failed. Open the skill to copy manually.");
    }
  }

  function handleAuthAction(action: "Like" | "Save") {
    onNotice?.(`Sign in to ${action.toLowerCase()} skills (arrives in Phases 5–6).`);
  }

  return (
    <article className="skill-card group mb-4 break-inside-avoid">
      <div className="relative overflow-hidden rounded-[12px] bg-surface">
        <Link
          href={`/skills/${skill.slug}`}
          className="flex flex-col focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-foreground"
        >
          {/* Element 1: Cover image (or quiet placeholder surface) */}
          <SkillCover skill={skill} />

          {/* Element 2: Heading and subheading grouped together at bottom-left */}
          <div className="flex flex-col items-start justify-end p-5 text-left">
            <h2 className="text-[19px] font-medium leading-[1.25] tracking-tight text-foreground">
              {skill.title}
            </h2>
            <p className="mt-2.5 text-[13.5px] leading-relaxed text-muted">
              {skill.description}
            </p>
          </div>
        </Link>

        {/* Quick actions anchored top-right so they never overlap bottom-left text */}
        <div className="card-actions absolute top-2.5 right-2.5 flex items-center gap-1.5">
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
            aria-label={`Copy ${skill.title} skill`}
            title={copied ? "Copied" : "Copy skill"}
            className="pressable inline-flex h-8 items-center gap-1 rounded-full bg-foreground px-3 text-[12px] font-medium text-background hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            {copied ? "Copied" : "Copy skill"}
          </button>
        </div>
      </div>

      {/* Card metadata below frame */}
      <div className="px-0.5 pt-2.5">
        <div className="flex items-start justify-between gap-2">
          <Link
            href={`/skills/${skill.slug}`}
            className="truncate text-[14px] font-medium leading-snug text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            {skill.title}
          </Link>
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

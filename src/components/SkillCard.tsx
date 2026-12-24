"use client";

import { Bookmark, Check, Copy, Heart } from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";
import { useState } from "react";
import type { SkillWithAuthor } from "@/lib/skills";
import { SkillCoverArt } from "@/components/SkillCoverArt";
import { useSettings } from "@/components/SettingsProvider";
import { useAuth } from "@/components/AuthProvider";

interface SkillCardProps {
  skill: SkillWithAuthor;
  index?: number;
  onNotice?: (message: string) => void;
}

function getCardAspectClass(slug: string): string {
  // Subtle deterministic variation keeps masonry rhythm across cards
  let hash = 0;
  for (let i = 0; i < slug.length; i++) {
    hash = (hash * 31 + slug.charCodeAt(i)) | 0;
  }
  const variants = ["aspect-[4/3]", "aspect-[5/4]", "aspect-[16/11]", "aspect-[4/4.2]"];
  return variants[Math.abs(hash) % variants.length];
}

function getCreatorMeta(skill: SkillWithAuthor): {
  avatarUrl: string | null;
  label: string;
  initial: string;
} {
  if (skill.source_url) {
    const match = skill.source_url.match(/github\.com\/([^/?#]+)/i);
    if (match?.[1]) {
      const owner = match[1];
      return {
        avatarUrl: `https://github.com/${owner}.png?size=80`,
        label: owner,
        initial: owner.charAt(0).toUpperCase(),
      };
    }
  }

  const label = skill.author.name || "Skills Gallery";
  return {
    avatarUrl: skill.author.avatar,
    label,
    initial: label.charAt(0).toUpperCase(),
  };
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

export function SkillCard({ skill, index = 0, onNotice }: SkillCardProps) {
  const [copied, setCopied] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const { showCardLabels } = useSettings();
  const { user, openAuthDialog } = useAuth();

  const creator = getCreatorMeta(skill);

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
    if (!user) {
      openAuthDialog();
      return;
    }
    onNotice?.(`${action} persistence arrives in Phase 6.`);
  }

  return (
    <motion.article
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{
        duration: 0.52,
        delay: Math.min((index % 4) * 0.05, 0.16),
        ease: [0.22, 1, 0.36, 1],
      }}
      className="skill-card group mb-3 break-inside-avoid"
    >
      <div
        className={`relative overflow-hidden rounded-[12px] bg-[#050A03] ${getCardAspectClass(skill.slug)}`}
      >
        <Link
          href={`/skills/${skill.slug}`}
          aria-label={`View ${skill.title}`}
          className="relative block h-full w-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
        >
          {/* Uploaded media or generated silk cover art */}
          {skill.preview_type === "video" && skill.preview_url ? (
            <video
              src={skill.preview_url}
              muted
              loop
              playsInline
              preload="metadata"
              className="skill-preview absolute inset-0 h-full w-full object-cover"
            />
          ) : skill.preview_url ? (
            <img
              src={skill.preview_url}
              alt={skill.title}
              className="skill-preview absolute inset-0 h-full w-full object-cover"
              loading="lazy"
            />
          ) : (
            <SkillCoverArt
              title={skill.title}
              slug={skill.slug}
              category={skill.category}
              authorName={skill.author.name}
              size="card"
            />
          )}
        </Link>

        {/* Round creator profile image at bottom-left inside card */}
        <div
          title={creator.label}
          className="pointer-events-none absolute bottom-2.5 left-2.5 z-20 flex h-7 w-7 items-center justify-center overflow-hidden rounded-full bg-background/90 text-[11px] font-semibold text-foreground shadow-sm ring-1 ring-white/30 backdrop-blur-xs"
        >
          {creator.avatarUrl && !avatarFailed ? (
            <img
              src={creator.avatarUrl}
              alt={creator.label}
              width={28}
              height={28}
              loading="lazy"
              onError={() => setAvatarFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <span aria-hidden="true">{creator.initial}</span>
          )}
        </div>

        {/* Quick actions anchored top-right */}
        <div className="card-actions absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleAuthAction("Like")}
            aria-label={`Like ${skill.title}`}
            title="Like"
            className="pressable inline-flex h-8 items-center gap-1 rounded-[10px] bg-background/95 px-2.5 text-[12px] font-medium text-foreground backdrop-blur-xs hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Heart size={14} strokeWidth={1.75} aria-hidden="true" />
            <span className="tabular-nums">{skill.like_count}</span>
          </button>

          <button
            type="button"
            onClick={() => handleAuthAction("Save")}
            aria-label={`Save ${skill.title}`}
            title="Save"
            className="pressable inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-background/95 text-foreground backdrop-blur-xs hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Bookmark size={14} strokeWidth={1.75} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleCopy}
            aria-label={`Copy ${skill.title} skill`}
            title={copied ? "Copied" : "Copy skill"}
            className="btn-primary inline-flex h-8 items-center gap-1.5 px-3 text-[12px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {copied ? (
              <Check size={13} strokeWidth={2.25} aria-hidden="true" />
            ) : (
              <Copy size={12} strokeWidth={1.9} aria-hidden="true" />
            )}
            <span>{copied ? "Copied" : "Copy skill"}</span>
          </button>
        </div>
      </div>

      {/* Hidden by default; enabled manually by users in Settings */}
      {showCardLabels && (
        <div className="px-0.5 pt-2.5">
          <div className="flex items-start justify-between gap-2">
            <Link
              href={`/skills/${skill.slug}`}
              className="truncate text-[14px] font-medium leading-snug text-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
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
      )}
    </motion.article>
  );
}

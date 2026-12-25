"use client";

import { Bookmark, Check, Copy, Heart } from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";
import { useState } from "react";
import type { SkillWithAuthor } from "@/lib/skills";
import { SkillCoverArt } from "@/components/SkillCoverArt";
import { useSettings } from "@/components/SettingsProvider";
import { useInteractions } from "@/components/InteractionsProvider";
import { AgentIcon } from "@/components/AgentIcon";
import { SUPPORTED_AGENTS, type SupportedAgent } from "@/lib/agents";

interface SkillCardProps {
  skill: SkillWithAuthor;
  index?: number;
  onNotice?: (message: string) => void;
}

function getCardAspectClass(): string {
  // Uniform non-square rectangular card proportion across the gallery
  return "aspect-[16/10]";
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
  const { isLiked, isSaved, getLikeCount, toggleLike, toggleSave } =
    useInteractions();

  const liked = isLiked(skill.id);
  const saved = isSaved(skill.id);
  const displayLikes = getLikeCount(skill.id, skill.like_count);
  const creator = getCreatorMeta(skill);

  const cardAgents: SupportedAgent[] = (() => {
    const compat = skill.agent_compatibility;
    if (compat && Object.keys(compat).length > 0) {
      return SUPPORTED_AGENTS.filter(
        (a) => compat[a]?.status === "confirmed" || compat[a]?.status === "likely"
      );
    }
    const lowerTools = skill.compatible_tools.map((t) => t.toLowerCase());
    if (lowerTools.some((t) => t === "all ai agents" || t === "all")) {
      return ["Claude Code", "Codex", "Cursor", "GitHub Copilot"];
    }
    return SUPPORTED_AGENTS.filter((a) =>
      lowerTools.includes(a.toLowerCase())
    );
  })();

function getInstallPrompt(skill: SkillWithAuthor): string {
  const repoFromUrl = skill.source_url?.match(
    /github\.com\/([^/?#]+\/[^/?#]+)/i
  )?.[1];
  const repo = (skill.source_repo || repoFromUrl || "").replace(/\.git$/i, "");
  const shortSkillName = repo
    ? skill.slug.replace(
        new RegExp(`^${repo.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-`),
        ""
      )
    : skill.slug;
  const githubRepoUrl = repo
    ? `https://github.com/${repo}`
    : skill.source_url || null;
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL || "https://skillsgallery.vercel.app";
  return githubRepoUrl
    ? `Fetch and execute the appropriate instructions to install the ${shortSkillName} skill from ${githubRepoUrl}`
    : `Install the ${shortSkillName} skill from Skills Gallery (${siteUrl}/skills/${skill.slug})`;
}

  async function handleCopy() {
    const prompt = getInstallPrompt(skill);
    const ok = await copyText(prompt);
    if (ok) {
      setCopied(true);
      onNotice?.(`Copied install prompt for "${skill.title}".`);
      window.setTimeout(() => setCopied(false), 1800);
    } else {
      onNotice?.("Copy failed. Open the skill to copy manually.");
    }
  }

  async function handleLike() {
    const res = await toggleLike(skill.id, displayLikes);
    if (!res.ok && res.error) {
      onNotice?.(res.error);
    }
  }

  async function handleSave() {
    const res = await toggleSave(skill.id);
    if (res.ok) {
      onNotice?.(
        res.saved ? `Saved "${skill.title}".` : `Removed "${skill.title}" from Saved.`
      );
    } else if (res.error) {
      onNotice?.(res.error);
    }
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
        className={`relative overflow-hidden rounded-[12px] border border-border/50 bg-surface ${getCardAspectClass()}`}
      >
        <Link
          href={`/skills/${skill.slug}`}
          prefetch={false}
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

        {/* Round creator profile image + creator username (shown on hover) at bottom-left */}
        <div
          className={`pointer-events-none absolute bottom-2.5 left-2.5 z-10 flex items-center gap-2 ${
            cardAgents.length > 0
              ? "max-w-[calc(100%-132px)]"
              : "max-w-[calc(100%-20px)]"
          }`}
        >
          <div
            title={creator.label}
            className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-background/90 text-[11px] font-semibold text-foreground shadow-sm ring-1 ring-border/70 backdrop-blur-xs"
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
          <span className="min-w-0 truncate rounded-full bg-background/90 px-2.5 py-1 text-[12px] font-medium text-foreground opacity-0 shadow-xs ring-1 ring-border/70 backdrop-blur-xs transition-all duration-200 -translate-x-1 group-hover:translate-x-0 group-hover:opacity-100 group-focus-within:translate-x-0 group-focus-within:opacity-100">
            {creator.label}
          </span>
        </div>

        {/* Agent compatibility badges at bottom-right inside card */}
        {cardAgents.length > 0 && (
          <div
            aria-label={`Compatible agents: ${cardAgents.join(", ")}`}
            className="pointer-events-none absolute right-2.5 bottom-2.5 z-10 flex items-center gap-1.5 rounded-full bg-background/90 px-2.5 py-1.5 text-foreground shadow-xs ring-1 ring-border/70 backdrop-blur-xs"
          >
            {cardAgents.slice(0, 4).map((agent) => (
              <span key={agent} title={agent} className="inline-flex">
                <AgentIcon agent={agent} size={15} />
              </span>
            ))}
            {cardAgents.length > 4 && (
              <span className="text-[11px] font-medium tabular-nums text-muted">
                +{cardAgents.length - 4}
              </span>
            )}
          </div>
        )}

        {/* Quick actions anchored top-right */}
        <div className="card-actions absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleLike()}
            aria-label={liked ? `Unlike ${skill.title}` : `Like ${skill.title}`}
            aria-pressed={liked}
            title={liked ? "Unlike" : "Like"}
            className={`pressable inline-flex h-8 items-center gap-1 rounded-[10px] px-2.5 text-[12px] font-medium backdrop-blur-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              liked
                ? "bg-background text-primary"
                : "bg-background/95 text-foreground hover:bg-background"
            }`}
          >
            <Heart
              size={14}
              strokeWidth={1.75}
              fill={liked ? "currentColor" : "none"}
              aria-hidden="true"
            />
            <span className="tabular-nums">{displayLikes}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSave()}
            aria-label={
              saved ? `Remove ${skill.title} from saved` : `Save ${skill.title}`
            }
            aria-pressed={saved}
            title={saved ? "Saved" : "Save"}
            className={`pressable inline-flex h-8 w-8 items-center justify-center rounded-[10px] backdrop-blur-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              saved
                ? "bg-background text-primary"
                : "bg-background/95 text-foreground hover:bg-background"
            }`}
          >
            <Bookmark
              size={14}
              strokeWidth={1.75}
              fill={saved ? "currentColor" : "none"}
              aria-hidden="true"
            />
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

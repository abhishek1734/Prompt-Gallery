"use client";

import { CheckCircle2, ImagePlus, Loader2, X } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { SKILL_CATEGORIES, type SkillCategory } from "@/types/database";
import { SUPPORTED_AGENTS, type SupportedAgent } from "@/lib/agents";
import { AgentIcon } from "@/components/AgentIcon";
import { useAuth } from "@/components/AuthProvider";
import { Skeleton } from "@/components/Skeletons";

const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp"];

export function SubmitSkillForm() {
  const { user, loading: authLoading, openAuthDialog } = useAuth();

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<SkillCategory>("Coding");
  const [description, setDescription] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [instructions, setInstructions] = useState("");
  const [exampleOutput, setExampleOutput] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [license, setLicense] = useState("MIT");
  const [selectedAgents, setSelectedAgents] = useState<SupportedAgent[]>([
    "Claude Code",
  ]);
  const [showOtherAgent, setShowOtherAgent] = useState(false);
  const [otherAgentsText, setOtherAgentsText] = useState("");
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedSlug, setSubmittedSlug] = useState<string | null>(null);

  function toggleAgent(agent: SupportedAgent) {
    setSelectedAgents((prev) =>
      prev.includes(agent) ? prev.filter((a) => a !== agent) : [...prev, agent]
    );
  }

  function handleFileChange(file: File | null) {
    setError(null);
    if (!file) {
      setPreviewFile(null);
      setPreviewDataUrl(null);
      return;
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Please upload a PNG, JPG, or WebP image.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError("Image must be 2 MB or smaller.");
      return;
    }
    setPreviewFile(file);
    const reader = new FileReader();
    reader.onload = () => setPreviewDataUrl(String(reader.result));
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!user) {
      openAuthDialog("/submit");
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      let uploadedPreviewUrl: string | undefined;

      if (previewFile) {
        const supabase = createClient();
        const ext = previewFile.name.split(".").pop()?.toLowerCase() || "png";
        const path = `${user.id}/${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from("skill-previews")
          .upload(path, previewFile, {
            cacheControl: "3600",
            upsert: false,
          });
        if (uploadError) {
          throw new Error(
            `Image upload failed: ${uploadError.message}. Run the 0003_submissions_storage.sql migration in Supabase.`
          );
        }
        const { data: publicUrlData } = supabase.storage
          .from("skill-previews")
          .getPublicUrl(path);
        uploadedPreviewUrl = publicUrlData.publicUrl;
      }

      const tags = tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const customAgents = showOtherAgent
        ? otherAgentsText
            .split(",")
            .map((a) => a.trim())
            .filter(Boolean)
        : [];
      const compatibleTools = Array.from(
        new Set([...selectedAgents, ...customAgents])
      );

      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          category,
          description,
          tags,
          instructions,
          example_output: exampleOutput || undefined,
          source_url: sourceUrl || undefined,
          license,
          compatible_tools: compatibleTools,
          preview_url: uploadedPreviewUrl,
        }),
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        error?: string;
        skill?: { slug: string };
      };

      if (!res.ok || !payload.ok) {
        throw new Error(payload.error || "Could not submit skill.");
      }

      setSubmittedSlug(payload.skill?.slug ?? "submitted");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit skill.");
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading) {
    return (
      <div className="space-y-4 rounded-[14px] border border-border bg-surface/40 p-6">
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-36 rounded-[10px]" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="rounded-[12px] bg-surface px-6 py-14 text-center">
        <h2 className="text-[18px] font-medium text-foreground">
          Sign in to submit a skill
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-[14px] text-muted">
          Submitted skills go into a review queue and become public after an
          admin approves them.
        </p>
        <button
          type="button"
          onClick={() => openAuthDialog("/submit")}
          className="btn-primary mt-5 inline-flex items-center px-5 py-2 text-[14px]"
        >
          Sign in
        </button>
      </div>
    );
  }

  if (submittedSlug) {
    return (
      <div className="rounded-[12px] border border-border bg-surface/60 px-6 py-12 text-center">
        <CheckCircle2
          size={36}
          strokeWidth={1.75}
          className="mx-auto text-emerald-600"
          aria-hidden="true"
        />
        <h2 className="mt-4 text-[19px] font-medium text-foreground">
          Submitted for review
        </h2>
        <p className="mx-auto mt-2 max-w-md text-[14px] text-muted">
          Your skill is saved as <strong>Pending</strong>. It will appear in the
          public gallery once an admin approves it.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/library"
            className="btn-primary inline-flex items-center px-4 py-2 text-[13.5px]"
          >
            View my submissions
          </Link>
          <button
            type="button"
            onClick={() => {
              setSubmittedSlug(null);
              setTitle("");
              setDescription("");
              setInstructions("");
              setExampleOutput("");
              setTagsText("");
              setSourceUrl("");
              setPreviewFile(null);
              setPreviewDataUrl(null);
            }}
            className="btn-secondary inline-flex items-center px-4 py-2 text-[13.5px]"
          >
            Submit another
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div
          role="alert"
          className="rounded-[10px] border border-red-500/30 bg-red-500/10 px-4 py-3 text-[13.5px] text-red-700 dark:text-red-300"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="text-[13px] font-medium text-foreground">
            Title <span className="text-red-500">*</span>
          </span>
          <input
            type="text"
            required
            minLength={3}
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Focused PR Reviewer"
            className="w-full rounded-[10px] border border-border bg-background px-3.5 py-2 text-[14px] text-foreground placeholder:text-muted focus:outline-2 focus:outline-primary/40"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-[13px] font-medium text-foreground">
            Category <span className="text-red-500">*</span>
          </span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as SkillCategory)}
            className="w-full rounded-[10px] border border-border bg-background px-3.5 py-2 text-[14px] text-foreground focus:outline-2 focus:outline-primary/40"
          >
            {SKILL_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="block space-y-1.5">
        <span className="text-[13px] font-medium text-foreground">
          Short summary <span className="text-red-500">*</span>
        </span>
        <textarea
          required
          minLength={10}
          maxLength={300}
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="One or two sentences explaining what this skill helps an AI agent do."
          className="w-full rounded-[10px] border border-border bg-background px-3.5 py-2 text-[14px] text-foreground placeholder:text-muted focus:outline-2 focus:outline-primary/40"
        />
      </label>

      <label className="block space-y-1.5">
        <span className="text-[13px] font-medium text-foreground">
          Instructions (SKILL.md) <span className="text-red-500">*</span>
        </span>
        <textarea
          required
          minLength={20}
          rows={10}
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          placeholder="Paste the Markdown instructions for the skill…"
          className="w-full rounded-[10px] border border-border bg-background px-3.5 py-2.5 font-mono text-[13px] leading-relaxed text-foreground placeholder:text-muted focus:outline-2 focus:outline-primary/40"
        />
      </label>

      <label className="block space-y-1.5">
        <span className="text-[13px] font-medium text-foreground">
          Example output <span className="text-muted">(optional)</span>
        </span>
        <textarea
          rows={4}
          value={exampleOutput}
          onChange={(e) => setExampleOutput(e.target.value)}
          placeholder="Show a short example of what the agent produces."
          className="w-full rounded-[10px] border border-border bg-background px-3.5 py-2 text-[14px] text-foreground placeholder:text-muted focus:outline-2 focus:outline-primary/40"
        />
      </label>

      <div className="space-y-2">
        <span className="block text-[13px] font-medium text-foreground">
          Compatible AI agents
        </span>
        <div className="flex flex-wrap gap-2">
          {SUPPORTED_AGENTS.map((agent) => {
            const active = selectedAgents.includes(agent);
            return (
              <button
                key={agent}
                type="button"
                onClick={() => toggleAgent(agent)}
                aria-pressed={active}
                className={`pressable inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-medium ${
                  active
                    ? "bg-chip-active-bg text-chip-active-fg"
                    : "bg-surface text-foreground/85 hover:bg-surface-hover"
                }`}
              >
                <AgentIcon agent={agent} size={13} />
                <span>{agent}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setShowOtherAgent((prev) => !prev)}
            aria-pressed={showOtherAgent}
            className={`pressable inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-medium ${
              showOtherAgent
                ? "bg-chip-active-bg text-chip-active-fg"
                : "bg-surface text-foreground/85 hover:bg-surface-hover"
            }`}
          >
            <span>+ Other</span>
          </button>
        </div>
        {showOtherAgent && (
          <input
            type="text"
            value={otherAgentsText}
            onChange={(e) => setOtherAgentsText(e.target.value)}
            placeholder="e.g. ChatGPT, Perplexity, Aider (comma-separated)"
            aria-label="Other compatible AI agents"
            className="mt-2 w-full rounded-[10px] border border-border bg-background px-3.5 py-2 text-[14px] text-foreground placeholder:text-muted focus:outline-2 focus:outline-primary/40"
          />
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <label className="block space-y-1.5">
          <span className="text-[13px] font-medium text-foreground">
            Tags <span className="text-muted">(comma-separated)</span>
          </span>
          <input
            type="text"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            placeholder="review, git, refactor"
            className="w-full rounded-[10px] border border-border bg-background px-3.5 py-2 text-[14px] text-foreground placeholder:text-muted focus:outline-2 focus:outline-primary/40"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-[13px] font-medium text-foreground">
            License
          </span>
          <input
            type="text"
            value={license}
            onChange={(e) => setLicense(e.target.value)}
            placeholder="MIT"
            className="w-full rounded-[10px] border border-border bg-background px-3.5 py-2 text-[14px] text-foreground placeholder:text-muted focus:outline-2 focus:outline-primary/40"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-[13px] font-medium text-foreground">
            Source URL <span className="text-muted">(optional)</span>
          </span>
          <input
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://github.com/..."
            className="w-full rounded-[10px] border border-border bg-background px-3.5 py-2 text-[14px] text-foreground placeholder:text-muted focus:outline-2 focus:outline-primary/40"
          />
        </label>
      </div>

      {/* Optional cover image upload */}
      <div className="space-y-2">
        <span className="block text-[13px] font-medium text-foreground">
          Cover image <span className="text-muted">(optional, PNG/JPG/WebP, max 2 MB)</span>
        </span>
        {previewDataUrl ? (
          <div className="relative inline-block overflow-hidden rounded-[12px] border border-border">
            <img
              src={previewDataUrl}
              alt="Preview"
              className="h-40 w-auto object-cover"
            />
            <button
              type="button"
              onClick={() => handleFileChange(null)}
              aria-label="Remove image"
              className="absolute top-2 right-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-background/90 text-foreground hover:bg-background"
            >
              <X size={14} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-dashed border-border bg-surface/50 px-4 py-6 text-[13.5px] text-muted hover:bg-surface">
            <ImagePlus size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>Click to upload a preview image</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              className="sr-only"
            />
          </label>
        )}
      </div>

      <div className="flex items-center gap-3 pt-2">
        <button
          type="submit"
          disabled={submitting}
          className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-[14px] disabled:opacity-60"
        >
          {submitting && (
            <Loader2 size={15} className="animate-spin" aria-hidden="true" />
          )}
          <span>{submitting ? "Submitting…" : "Submit for review"}</span>
        </button>
        <Link
          href="/"
          className="btn-secondary inline-flex items-center px-4 py-2.5 text-[14px]"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}

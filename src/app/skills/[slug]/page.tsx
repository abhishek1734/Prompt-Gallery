import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getSkillBySlug } from "@/lib/skills";
import { PageShell } from "@/components/PageShell";
import { SkillActions } from "@/components/SkillActions";

interface SkillDetailPageProps {
  params: Promise<{ slug: string }>;
}

function DetailFallback() {
  return (
    <PageShell activePage="detail">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        <p className="text-[14px] text-muted">Loading skill…</p>
      </div>
    </PageShell>
  );
}

async function SkillDetailContent({ params }: SkillDetailPageProps) {
  const { slug } = await params;
  const { skill, error } = await getSkillBySlug(slug);

  if (error) {
    return (
      <PageShell activePage="detail">
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
          <p className="text-[15px] font-medium text-foreground">
            Could not load skill
          </p>
          <p className="mt-1 text-[14px] text-muted">{error}</p>
          <Link
            href="/"
            className="pressable mt-5 inline-flex items-center rounded-full bg-surface px-4 py-2 text-[14px] font-medium text-foreground hover:bg-surface-hover"
          >
            Back to gallery
          </Link>
        </div>
      </PageShell>
    );
  }

  if (!skill) {
    notFound();
  }

  return (
    <PageShell activeCategory={skill.category} activePage="detail">
      <article className="mx-auto max-w-3xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <Link
          href="/"
          className="pressable inline-flex items-center gap-1.5 rounded-full text-[13px] font-medium text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
          <span>Back to gallery</span>
        </Link>

        {/* Preview + heading */}
        <div className="mt-5 overflow-hidden rounded-[12px] bg-surface">
          {skill.preview_type === "video" && skill.preview_url ? (
            <video
              src={skill.preview_url}
              controls
              playsInline
              preload="metadata"
              className="block max-h-[420px] w-full object-cover"
            />
          ) : skill.preview_url ? (
            <img
              src={skill.preview_url}
              alt={skill.title}
              className="block max-h-[420px] w-full object-cover"
            />
          ) : (
            <div
              className="aspect-[16/7] w-full bg-foreground/[0.045]"
              aria-hidden="true"
            />
          )}

          <div className="p-6 text-left">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-background px-2.5 py-0.5 text-[12px] font-medium text-muted">
                {skill.category}
              </span>
              {skill.is_sample && (
                <span className="rounded-full bg-background px-2.5 py-0.5 text-[12px] font-medium text-muted">
                  Sample
                </span>
              )}
            </div>

            <h1 className="mt-3 text-[26px] font-medium leading-tight tracking-tight text-foreground sm:text-[30px]">
              {skill.title}
            </h1>
            <p className="mt-2.5 max-w-2xl text-[15px] leading-relaxed text-muted">
              {skill.description}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
          <SkillActions
            title={skill.title}
            slug={skill.slug}
            instructions={skill.instructions}
          />
          <div className="flex items-center gap-4 text-[13px] text-muted">
            <span className="tabular-nums">{skill.like_count} likes</span>
            <span>{skill.author.name}</span>
          </div>
        </div>

        {/* Metadata */}
        <dl className="grid grid-cols-1 gap-4 border-b border-border py-6 text-[14px] sm:grid-cols-3">
          <div>
            <dt className="text-[12px] font-medium text-muted">Compatible tools</dt>
            <dd className="mt-1 text-foreground">
              {skill.compatible_tools.length > 0
                ? skill.compatible_tools.join(", ")
                : "All AI Agents"}
            </dd>
          </div>

          <div>
            <dt className="text-[12px] font-medium text-muted">License</dt>
            <dd className="mt-1 text-foreground">{skill.license || "Not specified"}</dd>
          </div>

          <div>
            <dt className="text-[12px] font-medium text-muted">Source</dt>
            <dd className="mt-1">
              {skill.source_url ? (
                <a
                  href={skill.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                >
                  View source
                </a>
              ) : (
                <span className="text-muted">Original</span>
              )}
            </dd>
          </div>
        </dl>

        {/* Full instructions */}
        <section aria-labelledby="instructions-heading" className="py-6">
          <h2
            id="instructions-heading"
            className="text-[16px] font-medium text-foreground"
          >
            Instructions
          </h2>
          <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-words rounded-[12px] bg-surface p-5 font-sans text-[14px] leading-relaxed text-foreground">
            {skill.instructions}
          </pre>
        </section>

        {/* Example output */}
        {skill.example_output && (
          <section
            aria-labelledby="example-heading"
            className="border-t border-border py-6"
          >
            <h2
              id="example-heading"
              className="text-[16px] font-medium text-foreground"
            >
              Example output
            </h2>
            <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-words rounded-[12px] bg-surface p-5 font-sans text-[14px] leading-relaxed text-foreground/90">
              {skill.example_output}
            </pre>
          </section>
        )}

        {/* Tags */}
        {skill.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 border-t border-border pt-6">
            {skill.tags.map((tag) => (
              <Link
                key={tag}
                href={`/?q=${encodeURIComponent(tag)}`}
                className="pressable rounded-full bg-surface px-3 py-1 text-[12px] font-medium text-muted hover:bg-surface-hover hover:text-foreground"
              >
                {tag}
              </Link>
            ))}
          </div>
        )}
      </article>
    </PageShell>
  );
}

export default function SkillDetailPage(props: SkillDetailPageProps) {
  return (
    <Suspense fallback={<DetailFallback />}>
      <SkillDetailContent {...props} />
    </Suspense>
  );
}

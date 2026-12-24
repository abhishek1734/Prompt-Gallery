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
      <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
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
        <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-8">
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

  const hasMedia = Boolean(skill.preview_url);

  return (
    <PageShell activeCategory={skill.category} activePage="detail">
      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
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

        {/* 4-column editorial layout: 1 column details (~25–30%) left, 3 columns content (~70–75%) right */}
        <article className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-4 lg:gap-10">
          {/* Left column: Skill details & actions */}
          <aside className="lg:col-span-1">
            <div className="space-y-6 lg:sticky lg:top-8">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/?category=${encodeURIComponent(skill.category)}`}
                    className="pressable rounded-full bg-surface px-2.5 py-0.5 text-[12px] font-medium text-muted hover:bg-surface-hover hover:text-foreground"
                  >
                    {skill.category}
                  </Link>
                  {skill.is_sample && (
                    <span className="rounded-full bg-surface px-2.5 py-0.5 text-[12px] font-medium text-muted">
                      Sample
                    </span>
                  )}
                </div>

                <h1 className="mt-3 text-[24px] font-medium leading-tight tracking-tight text-foreground sm:text-[26px]">
                  {skill.title}
                </h1>
                <p className="mt-2.5 text-[14.5px] leading-relaxed text-muted">
                  {skill.description}
                </p>
              </div>

              <SkillActions
                title={skill.title}
                slug={skill.slug}
                instructions={skill.instructions}
              />

              <dl className="space-y-4 border-t border-border pt-5 text-[14px]">
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-[12px] font-medium text-muted">Author</dt>
                  <dd className="text-right text-foreground">{skill.author.name}</dd>
                </div>

                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-[12px] font-medium text-muted">Likes</dt>
                  <dd className="tabular-nums text-foreground">{skill.like_count}</dd>
                </div>

                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-[12px] font-medium text-muted">Tools</dt>
                  <dd className="text-right text-foreground">
                    {skill.compatible_tools.length > 0
                      ? skill.compatible_tools.join(", ")
                      : "All AI Agents"}
                  </dd>
                </div>

                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-[12px] font-medium text-muted">License</dt>
                  <dd className="text-right text-foreground">
                    {skill.license || "Not specified"}
                  </dd>
                </div>

                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-[12px] font-medium text-muted">Source</dt>
                  <dd className="text-right">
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

              {skill.tags.length > 0 && (
                <div className="border-t border-border pt-5">
                  <p className="text-[12px] font-medium text-muted">Tags</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {skill.tags.map((tag) => (
                      <Link
                        key={tag}
                        href={`/?category=${encodeURIComponent(skill.category)}&tag=${encodeURIComponent(tag)}`}
                        className="pressable rounded-full bg-surface px-2.5 py-1 text-[12px] font-medium text-muted hover:bg-surface-hover hover:text-foreground"
                      >
                        {tag}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>

          {/* Right 3 columns: Cover preview, Instructions, Example output */}
          <div className="space-y-8 lg:col-span-3">
            {/* Preview frame */}
            <div className="relative flex min-h-[260px] flex-col justify-end overflow-hidden rounded-[12px] bg-surface sm:min-h-[340px]">
              {skill.preview_type === "video" && skill.preview_url ? (
                <video
                  src={skill.preview_url}
                  controls
                  playsInline
                  preload="metadata"
                  className="block max-h-[480px] w-full object-cover"
                />
              ) : skill.preview_url ? (
                <img
                  src={skill.preview_url}
                  alt={skill.title}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              ) : null}

              {hasMedia && skill.preview_type !== "video" && (
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent"
                  aria-hidden="true"
                />
              )}

              {skill.preview_type !== "video" && (
                <div className="relative z-10 p-6 sm:p-8">
                  <p
                    className={`text-[24px] font-medium leading-tight tracking-tight sm:text-[32px] ${
                      hasMedia ? "text-white" : "text-foreground"
                    }`}
                  >
                    {skill.title}
                  </p>
                  <p
                    className={`mt-2.5 max-w-2xl text-[15px] leading-relaxed ${
                      hasMedia ? "text-white/85" : "text-muted"
                    }`}
                  >
                    {skill.description}
                  </p>
                </div>
              )}
            </div>

            {/* Instructions */}
            <section aria-labelledby="instructions-heading">
              <h2
                id="instructions-heading"
                className="text-[16px] font-medium text-foreground"
              >
                Instructions
              </h2>
              <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-words rounded-[12px] bg-surface p-5 font-sans text-[14.5px] leading-relaxed text-foreground sm:p-6">
                {skill.instructions}
              </pre>
            </section>

            {/* Example output */}
            {skill.example_output && (
              <section aria-labelledby="example-heading">
                <h2
                  id="example-heading"
                  className="text-[16px] font-medium text-foreground"
                >
                  Example output
                </h2>
                <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-words rounded-[12px] bg-surface p-5 font-sans text-[14.5px] leading-relaxed text-foreground/90 sm:p-6">
                  {skill.example_output}
                </pre>
              </section>
            )}
          </div>
        </article>
      </div>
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

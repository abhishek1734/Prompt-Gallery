import type { Metadata } from "next";
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  Download,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  Star,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getSkillBySlug } from "@/lib/skills";
import { PageShell } from "@/components/PageShell";
import { SkillActions } from "@/components/SkillActions";
import { SaveSkillButton } from "@/components/SaveSkillButton";
import { SkillCoverArt } from "@/components/SkillCoverArt";
import { FadeIn } from "@/components/FadeIn";
import { AgentIcon } from "@/components/AgentIcon";
import { SUPPORTED_AGENTS } from "@/lib/agents";
import {
  buildExcerpt,
  classifyAgentCompatibility,
  isPermissiveLicense,
} from "@/lib/ingest/compatibility";
import {
  formatWebsiteLabel,
  getGitHubInstallGuide,
  getGitHubRepoLicense,
  getGitHubRepoWebsite,
} from "@/lib/github-guide";
import { InstallGuide } from "@/components/InstallGuide";
import { DetailCoverMedia } from "@/components/DetailCoverMedia";
import { DetailSkeleton } from "@/components/Skeletons";
import { InfoTooltip } from "@/components/InfoTooltip";

interface SkillDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: SkillDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { skill } = await getSkillBySlug(slug);
  if (!skill) {
    return { title: "Skill not found — Skills Gallery" };
  }
  const desc = skill.summary || skill.description;
  return {
    title: `${skill.title} — Skills Gallery`,
    description: desc,
    openGraph: {
      title: `${skill.title} — Skills Gallery`,
      description: desc,
    },
  };
}

function formatDateLabel(iso: string | null | undefined): string {
  if (!iso) return "Not specified";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Not specified";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function DetailFallback() {
  return (
    <PageShell activePage="detail">
      <DetailSkeleton />
    </PageShell>
  );
}

async function SkillDetailContent({ params }: SkillDetailPageProps) {
  const { slug } = await params;
  const { skill, error } = await getSkillBySlug(slug);

  if (error) {
    return (
      <PageShell activePage="detail">
        <div className="px-4 py-12 sm:px-6 lg:px-8">
          <p className="text-[15px] font-medium text-foreground">
            Could not load skill
          </p>
          <p className="mt-1 text-[15px] text-muted">{error}</p>
          <Link
            href="/"
            className="pressable mt-5 inline-flex items-center rounded-full bg-surface px-4 py-2 text-[15px] font-medium text-foreground hover:bg-surface-hover"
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

  const authorDisplay = skill.author_name || skill.author.name;
  const rawSummary = skill.summary || skill.description;
  const isPlaceholderSummary =
    !rawSummary || /^Curated workflow skill for /i.test(rawSummary.trim());
  const extractedSummary = isPlaceholderSummary
    ? (() => {
        const md = skill.instructions || "";
        const fm = md.match(/^---\s*\n([\s\S]*?)\n---/);
        if (fm) {
          const d = fm[1].match(/^description:\s*(.+)$/m);
          const clean = d?.[1]?.trim().replace(/^["']|["']$/g, "");
          if (clean && clean !== "|" && clean !== ">") return clean;
        }
        return null;
      })()
    : null;
  const summaryText = extractedSummary || rawSummary;
  const useCases = skill.use_cases ?? [];
  const requirements = skill.requirements ?? [];
  const rawDbLicense =
    skill.license && !/^unknown$/i.test(skill.license.trim())
      ? skill.license.trim()
      : null;

  const repoForGuide =
    skill.source_repo ||
    skill.source_url?.match(/github\.com\/([^/?#]+\/[^/?#]+)/i)?.[1] ||
    null;
  const [installGuide, websiteUrl, fetchedLicense] = repoForGuide
    ? await Promise.all([
        getGitHubInstallGuide(repoForGuide, {
          skillId: skill.id,
          cachedGuide: skill.generated_guide,
          cachedSourceUrl: skill.generated_guide_source_url,
        }),
        getGitHubRepoWebsite(repoForGuide),
        rawDbLicense ? Promise.resolve(null) : getGitHubRepoLicense(repoForGuide),
      ])
    : [null, null, null];

  const resolvedLicense = rawDbLicense || fetchedLicense || null;
  const displayLicense = resolvedLicense || "Unknown";
  const allowsFull =
    skill.license_allows_full === true || isPermissiveLicense(resolvedLicense);
  const displayedInstructions = allowsFull
    ? skill.instructions
    : buildExcerpt(skill.instructions, 420);

  const compatibilityMap =
    skill.agent_compatibility &&
    Object.keys(skill.agent_compatibility).length > 0
      ? skill.agent_compatibility
      : classifyAgentCompatibility({
          rawMarkdown: skill.instructions,
          description: skill.description,
          declaredTools: skill.compatible_tools,
        });
  const confirmedAgents = SUPPORTED_AGENTS.filter(
    (agent) => compatibilityMap[agent]?.status === "confirmed"
  );
  const auditStatus = skill.audit_status ?? "unknown";
  const auditDetails = skill.audit_details ?? [];
  const lastUpdatedLabel = formatDateLabel(
    skill.repo_updated_at || skill.updated_at
  );

  const detailCoverUrl = skill.preview_url || installGuide?.coverImageUrl || null;

  const trimmedInstructions = (skill.instructions ?? "").trim();
  const hasCopyableInstructions =
    allowsFull &&
    trimmedInstructions.length > 140 &&
    trimmedInstructions !== summaryText.trim() &&
    !/^Curated workflow skill for /i.test(trimmedInstructions);

  return (
    <PageShell activeCategory={skill.category} activePage="detail">
      <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <Link
          href="/"
          className="pressable inline-flex items-center gap-1 rounded-full text-[13px] font-medium text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Back to gallery</span>
        </Link>

        {/* 4-column layout: 3 columns content LEFT (~70–75%), 1 column details RIGHT (~25–30%) */}
        <article className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-4 lg:gap-10">
          {/* Left 3 columns: Cover preview, Summary/Use cases/Requirements, Compatibility, Instructions */}
          <FadeIn className="order-2 space-y-8 lg:order-1 lg:col-span-3">
            {/* Preview frame (repo README cover on details page when available, else SkillCoverArt) */}
            <div className="space-y-3">
              <div
                className={`relative w-full overflow-hidden rounded-[12px] border border-border/50 bg-surface ${
                  skill.preview_type !== "video" && detailCoverUrl
                    ? "max-h-[220px] sm:max-h-[300px] lg:max-h-[340px]"
                    : "h-[220px] sm:h-[300px] lg:h-[340px]"
                }`}
              >
                {skill.preview_type === "video" && skill.preview_url ? (
                  <video
                    src={skill.preview_url}
                    controls
                    playsInline
                    preload="metadata"
                    className="block h-full w-full object-cover"
                  />
                ) : detailCoverUrl ? (
                  <DetailCoverMedia
                    imageUrl={detailCoverUrl}
                    title={skill.title}
                    slug={skill.slug}
                    description={summaryText}
                    authorName={authorDisplay}
                    category={skill.category}
                  />
                ) : (
                  <SkillCoverArt
                    title={skill.title}
                    slug={skill.slug}
                    description={summaryText}
                    authorName={authorDisplay}
                    category={skill.category}
                    size="detail"
                  />
                )}

                {/* Like icon + Save button overlaid at cover's top-right */}
                <div className="absolute top-3 right-3 z-20">
                  <SaveSkillButton
                    skillId={skill.id}
                    title={skill.title}
                    initialLikeCount={skill.like_count}
                  />
                </div>
              </div>
            </div>

            {/* Curation overview: summary, use cases, requirements */}
            <section aria-labelledby="overview-heading" className="space-y-5">
              <div>
                <h2
                  id="overview-heading"
                  className="text-[16px] font-medium text-foreground"
                >
                  Summary
                </h2>
                <p className="mt-2 max-w-[68ch] text-[15px] leading-relaxed text-foreground/90">
                  {summaryText}
                </p>
              </div>

              {(useCases.length > 0 || requirements.length > 0) && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {useCases.length > 0 && (
                    <div className="rounded-[12px] bg-surface p-4">
                      <h3 className="text-[13px] font-medium text-foreground">
                        Use cases
                      </h3>
                      <ul className="mt-2 space-y-1.5 text-[15px] text-muted">
                        {useCases.map((item) => (
                          <li key={item} className="flex items-start gap-2">
                            <CheckCircle2
                              size={14}
                              strokeWidth={1.75}
                              className="mt-1 shrink-0 text-primary"
                              aria-hidden="true"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {requirements.length > 0 && (
                    <div className="rounded-[12px] bg-surface p-4">
                      <h3 className="text-[13px] font-medium text-foreground">
                        Requirements
                      </h3>
                      <ul className="mt-2 space-y-1.5 text-[15px] text-muted">
                        {requirements.map((req) => (
                          <li key={req} className="flex items-start gap-2">
                            <span
                              aria-hidden="true"
                              className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                            />
                            <span>{req}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Real Install & usage guide extracted verbatim from GitHub README */}
            {installGuide && <InstallGuide guide={installGuide} />}

            {/* Instructions (full SKILL.md only when license allows and real instructions exist) */}
            {(hasCopyableInstructions || !installGuide) && (
              <section aria-labelledby="instructions-heading">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2
                    id="instructions-heading"
                    className="text-[16px] font-medium text-foreground"
                  >
                    {allowsFull ? "SKILL.md" : "Excerpt"}
                  </h2>
                  <span className="text-[12px] text-muted">
                    {allowsFull
                      ? `Full instructions shown under ${skill.license || "permissive"} license (attributed to ${authorDisplay})`
                      : "Short excerpt shown — check original source for full SKILL.md"}
                  </span>
                </div>
                <pre className="mt-3 max-w-[74ch] overflow-x-auto whitespace-pre-wrap break-words rounded-[10px] bg-surface p-5 font-sans text-[15px] leading-relaxed text-foreground sm:p-6">
                  {displayedInstructions}
                </pre>
              </section>
            )}

            {/* Example output */}
            {skill.example_output && (
              <section aria-labelledby="example-heading">
                <h2
                  id="example-heading"
                  className="text-[16px] font-medium text-foreground"
                >
                  Example output
                </h2>
                <pre className="mt-3 max-w-[74ch] overflow-x-auto whitespace-pre-wrap break-words rounded-[10px] bg-surface p-5 font-sans text-[15px] leading-relaxed text-foreground/90 sm:p-6">
                  {skill.example_output}
                </pre>
              </section>
            )}
          </FadeIn>

          {/* Right column: Sticky skill details & actions */}
          <aside className="order-1 lg:order-2 lg:col-span-1">
            <FadeIn delay={0.08} className="space-y-6 lg:sticky lg:top-8">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/?category=${encodeURIComponent(skill.category.toLowerCase())}`}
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
                <p className="mt-2.5 text-[15px] leading-relaxed text-muted">
                  {summaryText}
                </p>
              </div>

              <SkillActions
                title={skill.title}
                slug={skill.slug}
                instructions={skill.instructions}
                canCopyFull={hasCopyableInstructions}
                sourceRepo={repoForGuide}
                sourceUrl={skill.source_url}
              />

              <dl className="space-y-3.5 border-t border-border pt-5 text-[15px]">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[12px] font-medium text-muted">Author</dt>
                  <dd className="text-right text-foreground">{authorDisplay}</dd>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[12px] font-medium text-muted">Stars</dt>
                  <dd className="inline-flex items-center gap-1.5 tabular-nums text-foreground">
                    <Star size={14} strokeWidth={1.75} className="text-muted" aria-hidden="true" />
                    <span>{(skill.stars ?? 0).toLocaleString()}</span>
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[12px] font-medium text-muted">Installs</dt>
                  <dd className="inline-flex items-center gap-1.5 tabular-nums text-foreground">
                    <Download size={14} strokeWidth={1.75} className="text-muted" aria-hidden="true" />
                    <span>{(skill.installs ?? 0).toLocaleString()}</span>
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[12px] font-medium text-muted">
                    Last updated
                  </dt>
                  <dd className="text-right text-foreground">
                    {lastUpdatedLabel}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[12px] font-medium text-muted">License</dt>
                  <dd className="text-right text-foreground">
                    <InfoTooltip
                      label={
                        resolvedLicense
                          ? `About ${displayLicense} license`
                          : "Why license is Unknown"
                      }
                      content={
                        resolvedLicense
                          ? allowsFull
                            ? `Verified ${displayLicense} license from the repository. This permissive license allows reusing and copying the skill with attribution.`
                            : `Detected ${displayLicense} license from the repository. Check the original repo for reuse terms before copying or redistributing.`
                          : "No verified license was found in this repository. Verified licenses clarify how you can safely reuse, modify, or share a skill — check the source repo before copying."
                      }
                    >
                      <span>{displayLicense}</span>
                    </InfoTooltip>
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[12px] font-medium text-muted">Audit</dt>
                  <dd className="text-right text-foreground">
                    <InfoTooltip
                      label={`About audit status: ${auditStatus}`}
                      content={
                        auditStatus === "pass"
                          ? "Automated checks found no obvious security issues. Still review any scripts or MCP commands before running them."
                          : auditStatus === "warn" || auditStatus === "fail"
                            ? "Automated checks flagged potential concerns. Inspect the source repository carefully before installing."
                            : "Automated security checks haven't run on this skill yet. Review the source repository before running scripts or MCP tools."
                      }
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {auditStatus === "pass" ? (
                          <ShieldCheck
                            size={14}
                            strokeWidth={1.75}
                            className="text-emerald-600"
                            aria-hidden="true"
                          />
                        ) : auditStatus === "warn" || auditStatus === "fail" ? (
                          <ShieldAlert
                            size={14}
                            strokeWidth={1.75}
                            className="text-amber-600"
                            aria-hidden="true"
                          />
                        ) : (
                          <ShieldQuestion
                            size={14}
                            strokeWidth={1.75}
                            className="text-muted"
                            aria-hidden="true"
                          />
                        )}
                        <span className="capitalize">{auditStatus}</span>
                      </span>
                    </InfoTooltip>
                  </dd>
                </div>

                {auditDetails.length > 0 && (
                  <div className="rounded-[10px] bg-surface p-2.5 text-[12px] text-muted">
                    {auditDetails.map((d) => (
                      <div
                        key={d.provider}
                        className="flex items-center justify-between gap-2 py-0.5"
                      >
                        <span>{d.provider}</span>
                        <span className="font-medium capitalize text-foreground">
                          {d.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[12px] font-medium text-muted">Source</dt>
                  <dd className="min-w-0 text-right">
                    {skill.source_url ? (
                      <a
                        href={skill.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex max-w-full items-center gap-1.5 text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                      >
                        <ArrowUpRight
                          size={14}
                          strokeWidth={1.75}
                          className="shrink-0 text-muted"
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          {skill.source_repo || "GitHub"}
                        </span>
                      </a>
                    ) : (
                      <span className="text-muted">Original</span>
                    )}
                  </dd>
                </div>

                {websiteUrl && (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-[12px] font-medium text-muted">
                      Website
                    </dt>
                    <dd className="min-w-0 text-right">
                      <a
                        href={websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex max-w-full items-center gap-1.5 text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                      >
                        <ArrowUpRight
                          size={14}
                          strokeWidth={1.75}
                          className="shrink-0 text-muted"
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          {formatWebsiteLabel(websiteUrl)}
                        </span>
                      </a>
                    </dd>
                  </div>
                )}
              </dl>

              {confirmedAgents.length > 0 && (
                <div className="border-t border-border pt-5">
                  <p className="text-[12px] font-medium text-muted">
                    Agent compatibility
                  </p>
                  <div className="mt-3 flex items-center justify-between gap-4">
                    <span className="text-[15px] text-foreground">
                      Compatible
                    </span>
                    <div
                      className="flex items-center -space-x-1.5"
                      aria-label={`Confirmed compatible with ${confirmedAgents.join(", ")}`}
                    >
                      {confirmedAgents.map((agent) => (
                        <span
                          key={agent}
                          title={`${agent}: ${compatibilityMap[agent]?.reason || "Confirmed"}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border-2 border-background bg-surface text-foreground shadow-xs transition-transform hover:z-10 hover:-translate-y-0.5"
                        >
                          <AgentIcon agent={agent} size={16} />
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {skill.tags.length > 0 && (
                <div className="border-t border-border pt-5">
                  <p className="text-[12px] font-medium text-muted">Tags</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {skill.tags.map((tag) => (
                      <Link
                        key={tag}
                        href={`/?category=${encodeURIComponent(skill.category.toLowerCase())}&tag=${encodeURIComponent(tag.toLowerCase())}`}
                        className="pressable rounded-full bg-surface px-2.5 py-1 text-[12px] font-medium text-muted hover:bg-surface-hover hover:text-foreground"
                      >
                        {tag}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </FadeIn>
          </aside>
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

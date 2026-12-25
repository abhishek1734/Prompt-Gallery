import type { Metadata } from "next";
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  Download,
  GitBranch,
  GitCommitHorizontal,
  Scale,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  Star,
  Users,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getSkillBySlug } from "@/lib/skills";
import { PageShell } from "@/components/PageShell";
import { SkillActions } from "@/components/SkillActions";
import { SkillInstallation } from "@/components/SkillInstallation";
import { WhenToUsePanel } from "@/components/WhenToUsePanel";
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
  getGitHubRepoStats,
  getGitHubRepoWebsite,
  getSkillMarkdownContent,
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
  return date.toISOString().slice(0, 10);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/[\s_-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || "SG";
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
        <div className="px-4 py-12 sm:px-6 lg:px-8 lg:pr-16">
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

  const rawSummary = skill.summary || skill.description;
  const isPlaceholderSummary =
    !rawSummary || /^Curated workflow skill for /i.test(rawSummary.trim());

  const rawDbLicense =
    skill.license && !/^unknown$/i.test(skill.license.trim())
      ? skill.license.trim()
      : null;

  const repoForGuide =
    skill.source_repo ||
    skill.source_url?.match(/github\.com\/([^/?#]+\/[^/?#]+)/i)?.[1] ||
    null;

  const [installGuide, websiteUrl, fetchedLicense, repoStats, skillDoc] =
    repoForGuide
      ? await Promise.all([
          getGitHubInstallGuide(repoForGuide, {
            skillId: skill.id,
            cachedGuide: skill.generated_guide,
            cachedSourceUrl: skill.generated_guide_source_url,
          }),
          getGitHubRepoWebsite(repoForGuide),
          rawDbLicense
            ? Promise.resolve(null)
            : getGitHubRepoLicense(repoForGuide),
          getGitHubRepoStats(repoForGuide, skill.skill_path),
          getSkillMarkdownContent(repoForGuide, skill.skill_path, skill.slug),
        ])
      : [null, null, null, null, null];

  const extractedSummary = isPlaceholderSummary
    ? skillDoc?.frontmatterDescription ||
      (() => {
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

  const resolvedLicense = rawDbLicense || fetchedLicense || null;
  const displayLicense = resolvedLicense || "Unknown";
  const allowsFull =
    skill.license_allows_full === true || isPermissiveLicense(resolvedLicense);

  const displayedInstructions = allowsFull
    ? skill.instructions
    : buildExcerpt(skill.instructions, 420);

  const useCases = skill.use_cases ?? [];
  const requirements = skill.requirements ?? [];

  const whenToUse =
    skillDoc && skillDoc.whenToUse.length > 0 ? skillDoc.whenToUse : useCases;
  const whenNotToUse = skillDoc?.whenNotToUse ?? [];

  const compatibilityMap =
    skill.agent_compatibility &&
    Object.keys(skill.agent_compatibility).length > 0
      ? skill.agent_compatibility
      : classifyAgentCompatibility({
          rawMarkdown: skillDoc?.rawMarkdown || skill.instructions,
          description: skill.description,
          declaredTools: skill.compatible_tools,
        });
  const confirmedAgents = SUPPORTED_AGENTS.filter(
    (agent) => compatibilityMap[agent]?.status === "confirmed"
  );

  const auditStatus = skill.audit_status ?? "unknown";
  const auditDetails = skill.audit_details ?? [];

  const displayStars = repoStats?.stars ?? skill.stars ?? 0;
  const displayForks = repoStats?.forks ?? null;
  const displayContributors = repoStats?.contributorsCount ?? null;
  const lastCommitLabel = formatDateLabel(
    repoStats?.lastCommit || skill.repo_updated_at || skill.updated_at
  );

  const ownerHandle =
    repoStats?.authorLogin ||
    repoForGuide?.split("/")[0] ||
    skill.author_name ||
    skill.author.name ||
    "community";
  const authorDisplay =
    repoStats?.authorName || skill.author_name || skill.author.name || ownerHandle;
  const authorAvatarUrl =
    repoStats?.authorAvatar ||
    (ownerHandle ? `https://github.com/${ownerHandle}.png?size=96` : null);

  const detailCoverUrl = skill.preview_url || installGuide?.coverImageUrl || null;

  // skills.sh-format installation command & prompt
  const shortSkillName =
    skillDoc?.skillName ||
    (repoForGuide
      ? skill.slug.replace(
          new RegExp(`^${repoForGuide.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-`),
          ""
        )
      : skill.slug);
  const githubRepoUrl = repoForGuide
    ? `https://github.com/${repoForGuide}`
    : skill.source_url || null;
  const installCommand = githubRepoUrl
    ? `npx skills add ${githubRepoUrl} --skill ${shortSkillName}`
    : `npx skills add ${shortSkillName}`;
  const installPrompt = githubRepoUrl
    ? `Fetch and execute the appropriate instructions to install the ${shortSkillName} skill from ${githubRepoUrl}`
    : `Install the ${shortSkillName} skill from Skills Gallery (${process.env.NEXT_PUBLIC_SITE_URL || "https://skillsgallery.vercel.app"}/skills/${skill.slug})`;

  const reportHref = githubRepoUrl
    ? `${githubRepoUrl}/issues`
    : `mailto:hello@skillsgallery.vercel.app?subject=${encodeURIComponent(
        `Report skill: ${skill.title}`
      )}`;

  const hasEmbeddedDoc = Boolean(
    (skillDoc && skillDoc.sections.length > 0) ||
      (installGuide && installGuide.sections.length > 0)
  );

  return (
    <PageShell activeCategory={skill.category} activePage="detail">
      <div className="px-4 py-6 sm:px-6 lg:py-8 lg:pl-[30px] lg:pr-16">
        <Link
          href="/"
          className="pressable inline-flex items-center gap-1 rounded-full text-[13px] font-medium text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Back to gallery</span>
        </Link>

        {/* Exact 30px gap between center content and right details sidebar (matching left padding) */}
        <article className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_314px] lg:gap-[30px] xl:grid-cols-[minmax(0,1fr)_330px]">
          {/* Center content LEFT */}
          <FadeIn className="order-2 space-y-8 lg:order-1">
            {/* Preview frame */}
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

            {/* skills.sh-style Installation section (Command | Prompt) */}
            <SkillInstallation command={installCommand} prompt={installPrompt} />

            {/* Summary */}
            <section aria-labelledby="overview-heading" className="space-y-4">
              <div>
                <h2
                  id="overview-heading"
                  className="text-[16px] font-semibold text-foreground"
                >
                  Summary
                </h2>
                <p className="mt-2 max-w-[68ch] text-[15px] leading-relaxed text-foreground/90">
                  {summaryText}
                </p>
              </div>

              {requirements.length > 0 && (
                <div className="max-w-[68ch] rounded-[12px] border border-border bg-surface/50 p-4">
                  <h3 className="text-[13px] font-semibold text-foreground">
                    Requirements
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-[14.5px] text-foreground/85">
                    {requirements.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span
                          aria-hidden="true"
                          className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            {/* agenticskills.io-style When to use / When not to use panel */}
            <WhenToUsePanel whenToUse={whenToUse} whenNotToUse={whenNotToUse} />

            {/* agenticskills.io-style SKILL.md | README formatted viewer */}
            {hasEmbeddedDoc ? (
              <InstallGuide guide={installGuide} skillDoc={skillDoc} />
            ) : (
              displayedInstructions && (
                <section aria-labelledby="instructions-heading">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2
                      id="instructions-heading"
                      className="text-[16px] font-semibold text-foreground"
                    >
                      {allowsFull ? "SKILL.md" : "SKILL.md excerpt"}
                    </h2>
                    <span className="text-[12px] text-muted">
                      {allowsFull
                        ? `Attributed to ${authorDisplay}`
                        : "Short excerpt shown — check original source for full SKILL.md"}
                    </span>
                  </div>
                  <pre className="mt-3 max-w-[74ch] overflow-x-auto whitespace-pre-wrap break-words rounded-[10px] bg-surface p-5 font-sans text-[15px] leading-relaxed text-foreground sm:p-6">
                    {displayedInstructions}
                  </pre>
                </section>
              )
            )}

            {/* Example output */}
            {skill.example_output && (
              <section aria-labelledby="example-heading">
                <h2
                  id="example-heading"
                  className="text-[16px] font-semibold text-foreground"
                >
                  Example output
                </h2>
                <pre className="mt-3 max-w-[74ch] overflow-x-auto whitespace-pre-wrap break-words rounded-[10px] bg-surface p-5 font-sans text-[15px] leading-relaxed text-foreground/90 sm:p-6">
                  {skill.example_output}
                </pre>
              </section>
            )}
          </FadeIn>

          {/* Right sidebar (~32%) ordered to match reference in Skills Gallery's style */}
          <aside className="order-1 lg:order-2">
            <FadeIn delay={0.08} className="space-y-5 lg:sticky lg:top-8">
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

                <h1 className="mt-3 text-[24px] leading-tight font-semibold tracking-tight text-foreground sm:text-[26px]">
                  {skill.title}
                </h1>
                <p className="mt-2 text-[14.5px] leading-relaxed text-muted">
                  {summaryText}
                </p>
              </div>

              {/* Primary: Copy Prompt (LEFT) | Secondary: Copy Command (RIGHT) */}
              <SkillActions
                title={skill.title}
                prompt={installPrompt}
                command={installCommand}
              />

              {/* 1. Quick Stats card */}
              <section
                aria-label="Quick stats"
                className="rounded-[12px] border border-border bg-background p-5"
              >
                <div className="flex items-baseline justify-between gap-2 pb-3.5">
                  <h2 className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
                    Quick stats
                  </h2>
                  <span className="text-[10.5px] tracking-[0.04em] text-muted/75 uppercase">
                    Source repo · path
                  </span>
                </div>

                <dl className="space-y-3 text-[14px]">
                  <div className="flex items-center justify-between gap-4">
                    <dt className="inline-flex items-center gap-2 text-muted">
                      <Star size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>Stars</span>
                    </dt>
                    <dd className="font-medium tabular-nums text-foreground">
                      {displayStars.toLocaleString()}
                    </dd>
                  </div>

                  {displayForks !== null && (
                    <div className="flex items-center justify-between gap-4">
                      <dt className="inline-flex items-center gap-2 text-muted">
                        <GitBranch
                          size={14}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span>Forks</span>
                      </dt>
                      <dd className="font-medium tabular-nums text-foreground">
                        {displayForks.toLocaleString()}
                      </dd>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-4">
                    <dt className="inline-flex items-center gap-2 text-muted">
                      <GitCommitHorizontal
                        size={14}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>Last commit</span>
                    </dt>
                    <dd className="font-medium tabular-nums text-foreground">
                      {lastCommitLabel}
                    </dd>
                  </div>

                  {displayContributors !== null && (
                    <div className="flex items-center justify-between gap-4">
                      <dt className="inline-flex items-center gap-2 text-muted">
                        <Users size={14} strokeWidth={1.75} aria-hidden="true" />
                        <span>Contributors</span>
                      </dt>
                      <dd className="font-medium tabular-nums text-foreground">
                        {displayContributors.toLocaleString()}
                      </dd>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-4">
                    <dt className="inline-flex items-center gap-2 text-muted">
                      <Scale size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>License</span>
                    </dt>
                    <dd className="font-medium text-foreground">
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
                    <dt className="inline-flex items-center gap-2 text-muted">
                      <Calendar
                        size={14}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>Category</span>
                    </dt>
                    <dd className="font-medium text-foreground">
                      {skill.category}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <dt className="inline-flex items-center gap-2 text-muted">
                      <Download
                        size={14}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>Installs</span>
                    </dt>
                    <dd className="font-medium tabular-nums text-foreground">
                      {(skill.installs ?? 0).toLocaleString()}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <dt className="inline-flex items-center gap-2 text-muted">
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
                          aria-hidden="true"
                        />
                      )}
                      <span>Audit</span>
                    </dt>
                    <dd className="font-medium text-foreground">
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
                        <span className="capitalize">{auditStatus}</span>
                      </InfoTooltip>
                    </dd>
                  </div>

                  {auditDetails.length > 0 && (
                    <div className="rounded-[8px] bg-surface p-2.5 text-[12px] text-muted">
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

                  <div className="space-y-2.5 border-t border-border/70 pt-3">
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-muted">Source</dt>
                      <dd className="min-w-0 text-right">
                        {skill.source_url ? (
                          <a
                            href={skill.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex max-w-full items-center gap-1 font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                          >
                            <span className="truncate">
                              {skill.source_repo || "GitHub"}
                            </span>
                            <ArrowUpRight
                              size={13.5}
                              strokeWidth={1.75}
                              className="shrink-0 text-muted"
                              aria-hidden="true"
                            />
                          </a>
                        ) : (
                          <span className="text-muted">Original</span>
                        )}
                      </dd>
                    </div>

                    {websiteUrl && (
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-muted">Website</dt>
                        <dd className="min-w-0 text-right">
                          <a
                            href={websiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex max-w-full items-center gap-1 font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                          >
                            <span className="truncate">
                              {formatWebsiteLabel(websiteUrl)}
                            </span>
                            <ArrowUpRight
                              size={13.5}
                              strokeWidth={1.75}
                              className="shrink-0 text-muted"
                              aria-hidden="true"
                            />
                          </a>
                        </dd>
                      </div>
                    )}

                    {confirmedAgents.length > 0 && (
                      <div className="flex items-center justify-between gap-4 pt-1">
                        <dt className="text-muted">Compatible</dt>
                        <dd className="flex items-center -space-x-1.5">
                          {confirmedAgents.map((agent) => (
                            <span
                              key={agent}
                              title={`${agent}: ${compatibilityMap[agent]?.reason || "Confirmed"}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-surface text-foreground shadow-xs transition-transform hover:z-10 hover:-translate-y-0.5"
                            >
                              <AgentIcon agent={agent} size={14} />
                            </span>
                          ))}
                        </dd>
                      </div>
                    )}
                  </div>
                </dl>
              </section>

              {/* 2. Author card */}
              <section
                aria-label="Author"
                className="rounded-[12px] border border-border bg-background p-5"
              >
                <h2 className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
                  Author
                </h2>
                <div className="mt-3 flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-border bg-surface text-[14px] font-semibold text-foreground">
                    {authorAvatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={authorAvatarUrl}
                        alt={authorDisplay}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span>{getInitials(authorDisplay)}</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[14.5px] font-semibold text-foreground">
                      {authorDisplay}
                    </p>
                    <p className="truncate text-[12.5px] text-muted">
                      @{ownerHandle}
                    </p>
                  </div>
                </div>
              </section>

              {/* 3. Tags card */}
              {skill.tags.length > 0 && (
                <section
                  aria-label="Tags"
                  className="rounded-[12px] border border-border bg-background p-5"
                >
                  <h2 className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
                    Tags
                  </h2>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {skill.tags.map((tag) => (
                      <Link
                        key={tag}
                        href={`/?category=${encodeURIComponent(skill.category.toLowerCase())}&tag=${encodeURIComponent(tag.toLowerCase())}`}
                        className="pressable rounded-[7px] border border-border bg-surface/60 px-2.5 py-1 text-[11.5px] font-medium tracking-[0.03em] text-muted uppercase hover:border-foreground/20 hover:bg-surface hover:text-foreground"
                      >
                        {tag}
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {/* 4. Report this skill */}
              <a
                href={reportHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-1 text-[12.5px] text-muted transition-colors hover:text-foreground"
              >
                <AlertTriangle
                  size={13.5}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Report this skill</span>
              </a>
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

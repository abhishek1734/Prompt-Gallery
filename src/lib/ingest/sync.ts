import { createClient } from "@supabase/supabase-js";
import {
  buildExcerpt,
  classifyAgentCompatibility,
  extractCuratedDetails,
  highestConfirmedAgents,
  isPermissiveLicense,
  mapCategory,
} from "@/lib/ingest/compatibility";
import {
  fetchSkillsShAudit,
  fetchSkillsShDetail,
  fetchSkillsShList,
  type SkillsShListItem,
} from "@/lib/ingest/skills-sh";
import { fetchSkillsMpSupplement } from "@/lib/ingest/skillsmp";
import type { AuditDetail, AuditStatus } from "@/types/database";

interface NormalizedSkillCandidate {
  externalId: string;
  sourceRepo: string;
  skillPath: string;
  title: string;
  description: string;
  authorName: string;
  authorAvatarUrl: string | null;
  sourceUrl: string;
  license: string | null;
  stars: number;
  installs: number;
  repoUpdatedAt: string | null;
  rawMarkdown: string | null;
  repoFiles: string[];
  tags: string[];
  auditStatus: AuditStatus;
  auditDetails: AuditDetail[];
  catalogSource: "skills.sh" | "skillsmp" | "skills.sh+skillsmp";
}

function normalizeRepo(input: string): string {
  return input
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/^\/+|\/+$/g, "")
    .split("/")
    .slice(0, 2)
    .join("/")
    .toLowerCase();
}

function normalizeSkillPath(path: string | null | undefined, fallbackName: string): string {
  const clean = (path ?? fallbackName).replace(/^\/+|\/+$/g, "").toLowerCase();
  return clean || fallbackName.toLowerCase();
}

function toSlug(sourceRepo: string, skillPath: string): string {
  const raw = `${sourceRepo}-${skillPath}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return raw.slice(0, 80) || "curated-skill";
}

function extractDescriptionFromMarkdown(md: string | null | undefined): string | null {
  if (!md) return null;
  const fmMatch = md.match(/^---\s*\n([\s\S]*?)\n---/);
  if (fmMatch) {
    const descMatch = fmMatch[1].match(/^description:\s*(.+)$/m);
    if (descMatch?.[1]) {
      const cleaned = descMatch[1].trim().replace(/^["']|["']$/g, "");
      if (cleaned && cleaned !== "|" && cleaned !== ">") {
        return cleaned;
      }
    }
  }
  const withoutFm = md.replace(/^---[\s\S]*?---\s*/m, "");
  for (const rawLine of withoutFm.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith("```") || line.startsWith("[Excerpt")) {
      continue;
    }
    const clean = line.replace(/[*_`]/g, "").trim();
    if (clean.length >= 20) {
      return clean.length > 220 ? `${clean.slice(0, 217).trimEnd()}…` : clean;
    }
  }
  return null;
}

async function fetchGitHubRepoMeta(repo: string): Promise<{
  stars?: number;
  license?: string | null;
  updatedAt?: string | null;
  avatarUrl?: string | null;
  description?: string | null;
}> {
  if (!repo || !repo.includes("/")) return {};
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "SkillsGalleryBot/1.0",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}`, {
      headers,
      cache: "no-store",
    });
    if (!res.ok) return {};
    const json = (await res.json()) as {
      stargazers_count?: number;
      description?: string | null;
      license?: { spdx_id?: string | null } | null;
      pushed_at?: string | null;
      owner?: { avatar_url?: string | null } | null;
    };
    return {
      stars: json.stargazers_count,
      description: json.description?.trim() || null,
      license:
        json.license?.spdx_id && json.license.spdx_id !== "NOASSERTION"
          ? json.license.spdx_id
          : null,
      updatedAt: json.pushed_at ?? null,
      avatarUrl: json.owner?.avatar_url ?? null,
    };
  } catch {
    return {};
  }
}

export interface SyncOptions {
  view?: "all-time" | "trending" | "hot" | "all";
  page?: number;
  perPage?: number;
  includeSkillsMp?: boolean;
  includeDetail?: boolean;
  query?: string;
}

function normalizeTitle(title: string): string {
  const clean = title.trim();
  if (clean.length >= 3) return clean.slice(0, 100);
  if (clean.length === 0) return "AI Skill";
  return `${clean.toUpperCase()} skill`;
}

async function runInBatches<T, R>(
  items: T[],
  batchSize: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += batchSize) {
    const chunk = items.slice(i, i + batchSize);
    const settled = await Promise.all(chunk.map(fn));
    results.push(...settled);
  }
  return results;
}

export async function runDailySkillsSync(options: SyncOptions = {}): Promise<{
  synced: number;
  mergedDuplicates: number;
  fetchedCount: number;
  hasMore: boolean;
  errors: string[];
}> {
  const view = options.view ?? "all";
  const page = Math.max(1, options.page ?? 1);
  const perPage = Math.min(500, Math.max(10, options.perPage ?? 100));
  const includeSkillsMp = options.includeSkillsMp ?? view === "all";
  const includeDetail = options.includeDetail ?? true;
  const query = options.query?.trim() || undefined;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false },
  });

  const errors: string[] = [];
  const candidatesByKey = new Map<string, NormalizedSkillCandidate>();
  let mergedDuplicates = 0;
  let fetchedCount = 0;
  let hasMore = false;

  // 1. Primary source: skills.sh
  try {
    const lists =
      view === "all" && !query
        ? await Promise.all([
            fetchSkillsShList("all-time", perPage, page).catch(() => []),
            fetchSkillsShList("trending", Math.min(perPage, 100), page).catch(
              () => []
            ),
            fetchSkillsShList("hot", Math.min(perPage, 50), page).catch(() => []),
          ])
        : [
            await fetchSkillsShList(
              view === "all" ? "all-time" : view,
              perPage,
              page,
              query
            ).catch(() => []),
          ];

    fetchedCount = lists.reduce((acc, list) => acc + list.length, 0);
    hasMore = lists.some((list) => list.length >= perPage);

    const uniqueItems: SkillsShListItem[] = [];
    const seenKeys = new Set<string>();
    for (const item of lists.flat()) {
      if (item.isDuplicate) continue;
      const repo = normalizeRepo(item.source);
      const skillPath = normalizeSkillPath(item.skillId, item.name);
      const dedupeKey = `${repo}::${skillPath}`;
      if (seenKeys.has(dedupeKey)) {
        mergedDuplicates += 1;
        continue;
      }
      seenKeys.add(dedupeKey);
      uniqueItems.push(item);
    }

    const enriched = await runInBatches(uniqueItems, 8, async (item) => {
      const repo = normalizeRepo(item.source);
      const skillPath = normalizeSkillPath(item.skillId, item.name);
      const [detail, audit] = includeDetail
        ? await Promise.all([
            fetchSkillsShDetail(item.source, item.skillId),
            fetchSkillsShAudit(item.source, item.skillId),
          ])
        : [null, { overall: "unknown" as AuditStatus, details: [] as AuditDetail[] }];

      const owner = repo.split("/")[0] || "community";
      return {
        dedupeKey: `${repo}::${skillPath}`,
        candidate: {
          externalId: `${repo}/${skillPath}`,
          sourceRepo: repo,
          skillPath,
          title: normalizeTitle(detail?.name ?? item.name),
          description: detail?.description ?? item.description ?? "",
          authorName: owner,
          authorAvatarUrl: `https://github.com/${owner}.png?size=64`,
          sourceUrl: `https://github.com/${repo}`,
          license: detail?.license ?? null,
          stars: detail?.stars ?? 0,
          installs: item.installs ?? detail?.installs ?? 0,
          repoUpdatedAt: detail?.updatedAt ?? null,
          rawMarkdown: detail?.rawMarkdown ?? null,
          repoFiles: detail?.repoFiles ?? [],
          tags: detail?.tags ?? [],
          auditStatus: audit.overall,
          auditDetails: audit.details,
          catalogSource: "skills.sh" as const,
        },
      };
    });

    for (const { dedupeKey, candidate } of enriched) {
      candidatesByKey.set(dedupeKey, candidate);
    }
  } catch (err) {
    errors.push(err instanceof Error ? err.message : "skills.sh sync failed");
  }

  if (includeSkillsMp) {

  // 2. Supplemental source: SkillsMP
  try {
    const mpItems = await fetchSkillsMpSupplement();
    for (const item of mpItems) {
      const repo = normalizeRepo(item.repo ?? item.githubUrl ?? "");
      if (!repo) continue;
      const skillPath = normalizeSkillPath(item.skillPath, item.name);
      const dedupeKey = `${repo}::${skillPath}`;
      const existing = candidatesByKey.get(dedupeKey);

      if (existing) {
        mergedDuplicates += 1;
        existing.stars = Math.max(existing.stars, item.stars ?? 0);
        existing.license = existing.license ?? item.license ?? null;
        existing.repoUpdatedAt =
          existing.repoUpdatedAt ?? item.updatedAt ?? null;
        if (!existing.description && item.description) {
          existing.description = item.description;
        }
        existing.tags = Array.from(
          new Set([...existing.tags, ...(item.tags ?? [])])
        );
        existing.catalogSource = "skills.sh+skillsmp";
        continue;
      }

      const owner = item.author || repo.split("/")[0] || "community";
      candidatesByKey.set(dedupeKey, {
        externalId: `${repo}/${skillPath}`,
        sourceRepo: repo,
        skillPath,
        title: item.name,
        description: item.description ?? "",
        authorName: owner,
        authorAvatarUrl: `https://github.com/${owner}.png?size=64`,
        sourceUrl: item.githubUrl ?? `https://github.com/${repo}`,
        license: item.license ?? null,
        stars: item.stars ?? 0,
        installs: 0,
        repoUpdatedAt: item.updatedAt ?? null,
        rawMarkdown: null,
        repoFiles: [],
        tags: item.tags ?? [],
        auditStatus: "unknown",
        auditDetails: [],
        catalogSource: "skillsmp",
      });
    }
  } catch (err) {
    errors.push(err instanceof Error ? err.message : "SkillsMP sync failed");
  }

  }

  // 3. Enrich and upsert into Supabase
  const nowIso = new Date().toISOString();
  const repoMetaCache = new Map<
    string,
    Awaited<ReturnType<typeof fetchGitHubRepoMeta>>
  >();

  // Pre-fetch unique GitHub repos in parallel batches to stay fast inside Vercel timeout
  const uniqueRepos = Array.from(
    new Set(Array.from(candidatesByKey.values()).map((c) => c.sourceRepo))
  );
  await runInBatches(uniqueRepos, 8, async (repo) => {
    const meta = await fetchGitHubRepoMeta(repo);
    repoMetaCache.set(repo, meta);
  });

  const rowsToUpsert = Array.from(candidatesByKey.values()).map((candidate) => {
    const ghMeta = repoMetaCache.get(candidate.sourceRepo) ?? {};
    const license = candidate.license ?? ghMeta.license ?? null;
    const stars = Math.max(candidate.stars, ghMeta.stars ?? 0);
    const repoUpdatedAt = candidate.repoUpdatedAt ?? ghMeta.updatedAt ?? null;
    const avatarUrl = ghMeta.avatarUrl ?? candidate.authorAvatarUrl;

    const bestDescription =
      candidate.description.trim() ||
      extractDescriptionFromMarkdown(candidate.rawMarkdown) ||
      ghMeta.description ||
      "";

    const allowsFull = isPermissiveLicense(license);
    const curated = extractCuratedDetails({
      title: candidate.title,
      description: bestDescription,
      rawMarkdown: candidate.rawMarkdown,
      tags: candidate.tags,
      repoFiles: candidate.repoFiles,
    });

    const compatibility = classifyAgentCompatibility({
      rawMarkdown: candidate.rawMarkdown,
      description: bestDescription,
      repoFiles: candidate.repoFiles,
    });

    const compatibleTools = highestConfirmedAgents(compatibility);
    const category = mapCategory(
      candidate.tags,
      `${candidate.title} ${bestDescription}`
    );

    const instructionsToStore = candidate.rawMarkdown
      ? allowsFull
        ? candidate.rawMarkdown
        : `${buildExcerpt(candidate.rawMarkdown)}\n\n[Excerpt shown — view the original repository for full instructions and license terms: ${candidate.sourceUrl}]`
      : curated.summary;

    return {
      external_id: candidate.externalId,
      source_repo: candidate.sourceRepo,
      skill_path: candidate.skillPath,
      title: normalizeTitle(candidate.title),
      slug: toSlug(candidate.sourceRepo, candidate.skillPath),
      description: curated.summary,
      summary: curated.summary,
      use_cases: curated.useCases,
      requirements: curated.requirements,
      category,
      tags: candidate.tags.slice(0, 8),
      instructions: instructionsToStore,
      preview_type: "artwork" as const,
      compatible_tools:
        compatibleTools.length > 0 ? compatibleTools : ["Claude Code"],
      author_name: candidate.authorName,
      author_avatar_url: avatarUrl,
      source_url: candidate.sourceUrl,
      license: license ?? "Unknown",
      license_allows_full: allowsFull,
      stars,
      installs: candidate.installs,
      repo_updated_at: repoUpdatedAt,
      audit_status: candidate.auditStatus,
      audit_details: candidate.auditDetails,
      agent_compatibility: compatibility,
      needs_scripts: curated.needsScripts,
      needs_mcp: curated.needsMcp,
      catalog_source: candidate.catalogSource,
      last_synced_at: nowIso,
      status: "approved" as const,
      is_sample: false,
    };
  });

  let synced = 0;
  for (let i = 0; i < rowsToUpsert.length; i += 50) {
    const batch = rowsToUpsert.slice(i, i + 50);
    const { error } = await supabase
      .from("skills")
      .upsert(batch, { onConflict: "external_id" });
    if (error) {
      errors.push(`batch ${i}: ${error.message}`);
    } else {
      synced += batch.length;
    }
  }

  return { synced, mergedDuplicates, fetchedCount, hasMore, errors };
}

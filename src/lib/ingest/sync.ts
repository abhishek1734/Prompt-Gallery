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

export async function runDailySkillsSync(): Promise<{
  synced: number;
  mergedDuplicates: number;
  errors: string[];
}> {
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

  // 1. Primary source: skills.sh
  try {
    const [trending, hot] = await Promise.all([
      fetchSkillsShList("trending", 30, 1).catch(() => []),
      fetchSkillsShList("hot", 20, 1).catch(() => []),
    ]);
    const combined = [...trending, ...hot].filter((item) => !item.isDuplicate);

    for (const item of combined.slice(0, 40)) {
      const repo = normalizeRepo(item.source);
      const skillPath = normalizeSkillPath(item.skillId, item.name);
      const dedupeKey = `${repo}::${skillPath}`;

      if (candidatesByKey.has(dedupeKey)) {
        mergedDuplicates += 1;
        continue;
      }

      const [detail, audit] = await Promise.all([
        fetchSkillsShDetail(item.source, item.skillId),
        fetchSkillsShAudit(item.source, item.skillId),
      ]);

      const owner = repo.split("/")[0] || "community";
      candidatesByKey.set(dedupeKey, {
        externalId: `${repo}/${skillPath}`,
        sourceRepo: repo,
        skillPath,
        title: detail?.name ?? item.name,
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
        catalogSource: "skills.sh",
      });
    }
  } catch (err) {
    errors.push(err instanceof Error ? err.message : "skills.sh sync failed");
  }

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

  // 3. Enrich and upsert into Supabase
  const nowIso = new Date().toISOString();
  const repoMetaCache = new Map<
    string,
    Awaited<ReturnType<typeof fetchGitHubRepoMeta>>
  >();
  let synced = 0;

  for (const candidate of candidatesByKey.values()) {
    let ghMeta = repoMetaCache.get(candidate.sourceRepo);
    if (!ghMeta) {
      ghMeta = await fetchGitHubRepoMeta(candidate.sourceRepo);
      repoMetaCache.set(candidate.sourceRepo, ghMeta);
    }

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

    const row = {
      external_id: candidate.externalId,
      source_repo: candidate.sourceRepo,
      skill_path: candidate.skillPath,
      title: candidate.title,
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

    const { error } = await supabase
      .from("skills")
      .upsert(row, { onConflict: "external_id" });

    if (error) {
      errors.push(`${candidate.externalId}: ${error.message}`);
    } else {
      synced += 1;
    }
  }

  return { synced, mergedDuplicates, errors };
}

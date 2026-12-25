import { cacheLife } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import {
  generateGuideFromReadmeWithGroq,
  generateWhenToUseWithGroq,
  type AiWhenToUseResult,
} from "@/lib/ingest/groq-guide";

export interface GitHubGuideSection {
  heading: string;
  body: string;
}

export interface GitHubInstallGuide {
  repo: string;
  readmeUrl: string;
  sections: GitHubGuideSection[];
  source?: "verbatim" | "ai_summary";
  coverImageUrl?: string | null;
  websiteUrl?: string | null;
}

export interface CachedGuideOptions {
  skillId?: string;
  cachedGuide?: string | null;
  cachedSourceUrl?: string | null;
}

function isSafeRepo(repo: string | null | undefined): repo is string {
  if (!repo) return false;
  return /^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(repo.trim());
}

const NON_WEBSITE_HOSTS_RE =
  /^(?:www\.)?(?:github\.com|gist\.github\.com|raw\.githubusercontent\.com|skills\.sh|localhost|127\.0\.0\.1|twitter\.com|x\.com|discord\.gg|discord\.com|youtube\.com|youtu\.be|linkedin\.com|reddit\.com|npmjs\.com|pypi\.org|img\.shields\.io|shields\.io|buymeacoffee\.com|ko-fi\.com|opencollective\.com|patreon\.com)$/i;

export function normalizeSkillWebsiteUrl(
  raw: string | null | undefined
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/[),.;]+$/, "");
  if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("mailto:")) {
    return null;
  }

  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/.*)?$/i.test(trimmed)
      ? `https://${trimmed}`
      : null;
  if (!candidate) return null;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    if (NON_WEBSITE_HOSTS_RE.test(parsed.hostname)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function formatWebsiteLabel(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./i, "");
  } catch {
    return url.replace(/^https?:\/\/(?:www\.)?/i, "").replace(/\/.*$/, "");
  }
}

function extractWebsiteFromReadme(markdown: string): string | null {
  const head = markdown.replace(/\r\n/g, "\n").slice(0, 3500);

  // Explicit markdown links labeled Website / Homepage / Docs / Live site
  const labeledLinkMatch = head.match(
    /\[(?:website|homepage|official\s+site|live\s+site|visit\s+site|docs|documentation)\]\((https?:\/\/[^)\s]+)\)/i
  );
  if (labeledLinkMatch?.[1]) {
    const url = normalizeSkillWebsiteUrl(labeledLinkMatch[1]);
    if (url) return url;
  }

  // Explicit key-value lines like "**Website:** https://example.com"
  const kvMatch = head.match(
    /(?:^|\n)\s*[-*]?\s*\*{0,2}(?:website|homepage|site|docs)\*{0,2}\s*:\s*\*{0,2}\s*(https?:\/\/\S+)/i
  );
  if (kvMatch?.[1]) {
    const url = normalizeSkillWebsiteUrl(kvMatch[1]);
    if (url) return url;
  }

  return null;
}

/**
 * Fetches a GitHub repository's official homepage website URL (cached hourly).
 */
export async function getGitHubRepoWebsite(
  sourceRepo: string | null | undefined
): Promise<string | null> {
  "use cache";
  cacheLife("hours");

  if (!isSafeRepo(sourceRepo)) return null;
  const repo = sourceRepo.trim();

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "SkillsGallery/1.0",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  try {
    const res = await fetch(`https://api.github.com/repos/${repo}`, {
      headers,
    });
    if (res.ok) {
      const data = (await res.json()) as { homepage?: string | null };
      const normalized = normalizeSkillWebsiteUrl(data.homepage);
      if (normalized) return normalized;
    }
  } catch {
    // Fall through to README check below
  }

  // Fallback: inspect top of README for an explicit Website/Homepage/Docs link
  for (const branch of ["main", "master"]) {
    try {
      const res = await fetch(
        `https://raw.githubusercontent.com/${repo}/${branch}/README.md`,
        { headers: { "User-Agent": "SkillsGallery/1.0" } }
      );
      if (res.ok) {
        const text = await res.text();
        return extractWebsiteFromReadme(text);
      }
    } catch {
      // Try next branch
    }
  }

  return null;
}

const KNOWN_SPDX_LICENSES: { re: RegExp; spdx: string }[] = [
  { re: /\bApache[- ]?(?:License[- ]?)?(?:Version\s*)?2(?:\.0)?\b/i, spdx: "Apache-2.0" },
  { re: /\bBSD[- ]?3[- ]?Clause\b/i, spdx: "BSD-3-Clause" },
  { re: /\bBSD[- ]?2[- ]?Clause\b/i, spdx: "BSD-2-Clause" },
  { re: /\bMIT\b/i, spdx: "MIT" },
  { re: /\bISC\b/i, spdx: "ISC" },
  { re: /\bMPL[- ]?2(?:\.0)?\b/i, spdx: "MPL-2.0" },
  { re: /\bCC0[- ]?1\.0\b/i, spdx: "CC0-1.0" },
  { re: /\bUnlicense\b/i, spdx: "Unlicense" },
  { re: /\bAGPL[- ]?3(?:\.0)?\b/i, spdx: "AGPL-3.0" },
  { re: /\bGPL[- ]?3(?:\.0)?\b/i, spdx: "GPL-3.0" },
  { re: /\bLGPL[- ]?3(?:\.0)?\b/i, spdx: "LGPL-3.0" },
];

function extractLicenseFromReadme(markdown: string): string | null {
  const normalized = markdown.replace(/\r\n/g, "\n");
  // Check explicit "License: MIT" / "**License**: Apache-2.0" lines
  const kvMatch = normalized.match(
    /(?:^|\n)\s*[-*]?\s*\*{0,2}license\*{0,2}\s*[:—-]\s*([^\n]{2,60})/i
  );
  if (kvMatch?.[1]) {
    for (const entry of KNOWN_SPDX_LICENSES) {
      if (entry.re.test(kvMatch[1])) return entry.spdx;
    }
  }

  // Check "## License" section body
  const sectionMatch = normalized.match(
    /(?:^|\n)#{1,3}\s+license\s*\n+([\s\S]{1,400})/i
  );
  if (sectionMatch?.[1]) {
    const firstChunk = sectionMatch[1].split(/\n#{1,3}\s+/)[0] ?? "";
    for (const entry of KNOWN_SPDX_LICENSES) {
      if (entry.re.test(firstChunk)) return entry.spdx;
    }
  }

  return null;
}

/**
 * Fetches a GitHub repository's SPDX license (API first, README fallback; cached hourly).
 */
export async function getGitHubRepoLicense(
  sourceRepo: string | null | undefined
): Promise<string | null> {
  "use cache";
  cacheLife("hours");

  if (!isSafeRepo(sourceRepo)) return null;
  const repo = sourceRepo.trim();

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "SkillsGallery/1.0",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  try {
    const res = await fetch(`https://api.github.com/repos/${repo}`, {
      headers,
    });
    if (res.ok) {
      const data = (await res.json()) as {
        license?: { spdx_id?: string | null; name?: string | null } | null;
      };
      const spdx = data.license?.spdx_id?.trim();
      if (spdx && spdx !== "NOASSERTION") {
        return spdx;
      }
    }
  } catch {
    // Fall through to README scan below
  }

  for (const branch of ["main", "master"]) {
    try {
      const res = await fetch(
        `https://raw.githubusercontent.com/${repo}/${branch}/README.md`,
        { headers: { "User-Agent": "SkillsGallery/1.0" } }
      );
      if (res.ok) {
        const text = await res.text();
        const found = extractLicenseFromReadme(text);
        if (found) return found;
      }
    } catch {
      // Try next branch
    }
  }

  return null;
}

const BADGE_OR_ICON_RE =
  /shields\.io|badgen\.net|codecov\.io|travis-ci|github\.com\/[^/]+\/[^/]+\/(?:workflows|actions)|star-history|trendshift|opencollective|buymeacoffee|ko-fi|sponsor|paypal|patreon|npmjs\.com|pypi\.org|producthunt|visitorbadge|komarev\.com|vercel\.com\/button|replit\.com\/badge|codespaces|discord\.com\/api\/guilds|avatars\.githubusercontent\.com|githubassets\.com\/images\/icons|\/badge[s/_.-]/i;

const COVER_HINT_RE =
  /\b(cover|banner|hero|preview|header|screenshot|social|demo|og[-_]?image|poster|showcase)\b/i;

const RASTER_EXT_RE = /\.(png|jpe?g|webp|gif|avif)(?:[?#]|$)/i;

function resolveReadmeImageUrl(
  rawSrc: string,
  repo: string,
  branch: string
): string | null {
  const src = rawSrc.trim().replace(/^<|>$/g, "");
  if (!src || src.startsWith("data:") || src.startsWith("#")) return null;

  // Absolute URL
  if (/^https?:\/\//i.test(src)) {
    // Convert GitHub blob URLs to raw URLs so <img> loads the image directly
    const blobMatch = src.match(
      /^https?:\/\/github\.com\/([^/]+\/[^/]+)\/blob\/([^/]+)\/(.+)$/i
    );
    if (blobMatch) {
      const cleanPath = blobMatch[3].replace(/\?raw=true$/i, "");
      return `https://raw.githubusercontent.com/${blobMatch[1]}/${blobMatch[2]}/${cleanPath}`;
    }
    return src.startsWith("https://") ? src : null;
  }

  if (src.startsWith("//")) return `https:${src}`;

  // Relative repo path
  const cleanRel = src.replace(/^\.\//, "").replace(/^\/+/, "");
  if (!cleanRel) return null;
  return `https://raw.githubusercontent.com/${repo}/${branch}/${cleanRel}`;
}

/**
 * Extracts a real cover/banner image URL from the top of a GitHub README.md,
 * skipping CI badges, shields, sponsor buttons, avatars, and tiny icons.
 */
function extractCoverImageUrl(
  markdown: string,
  repo: string,
  branch: string
): string | null {
  const head = markdown.replace(/\r\n/g, "\n").slice(0, 4500);
  const candidates: { url: string; score: number }[] = [];
  const seen = new Set<string>();

  function consider(rawSrc: string, alt: string, widthAttr?: string | null) {
    if (widthAttr) {
      const w = Number.parseInt(widthAttr, 10);
      if (!Number.isNaN(w) && w > 0 && w < 220) return;
    }

    const url = resolveReadmeImageUrl(rawSrc, repo, branch);
    if (!url || seen.has(url)) return;
    if (BADGE_OR_ICON_RE.test(url) || BADGE_OR_ICON_RE.test(alt)) return;

    const isRaster = RASTER_EXT_RE.test(url);
    const hasHint = COVER_HINT_RE.test(url) || COVER_HINT_RE.test(alt);

    // Only accept raster images, or SVGs that explicitly look like a banner/cover
    if (!isRaster && !hasHint) return;

    // Skip obvious tiny icon filenames
    if (/(?:^|\/)(?:favicon|icon|badge|emoji|button|pixel)\b/i.test(url) && !hasHint) {
      return;
    }

    seen.add(url);
    let score = 0;
    if (hasHint) score += 10;
    if (isRaster) score += 3;
    if (url.startsWith(`https://raw.githubusercontent.com/${repo}/`)) score += 2;
    candidates.push({ url, score });
  }

  // Markdown images: ![alt](url "optional title")
  for (const m of head.matchAll(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g)) {
    consider(m[2] ?? "", m[1] ?? "");
  }

  // HTML <img ...> tags
  for (const m of head.matchAll(/<img\b([^>]*)>/gi)) {
    const attrs = m[1] ?? "";
    const srcMatch = attrs.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
    if (!srcMatch?.[1]) continue;
    const altMatch = attrs.match(/\balt\s*=\s*["']([^"']*)["']/i);
    const widthMatch = attrs.match(/\bwidth\s*=\s*["']?(\d+)(?:px)?["']?/i);
    consider(srcMatch[1], altMatch?.[1] ?? "", widthMatch?.[1] ?? null);
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0].url;
}

const BADGE_ONLY_LINE_RE =
  /^\s*(?:\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)\s*|!\[[^\]]*\]\([^)]*shields\.io[^)]*\)\s*|!\[[^\]]*\]\([^)]*badgen\.net[^)]*\)\s*)+$/i;

function stripHtmlComments(markdown: string): string {
  return markdown.replace(/<!--[\s\S]*?-->/g, "");
}

/**
 * Extracts all sections from a GitHub README.md in original order so no
 * information is omitted on the skill detail page.
 */
function extractGuideSections(markdown: string): GitHubGuideSection[] {
  const cleaned = stripHtmlComments(markdown).replace(/\r\n/g, "\n");
  const lines = cleaned.slice(0, 120_000).split("\n");
  const sections: GitHubGuideSection[] = [];

  let inCodeBlock = false;
  let currentHeading: string | null = null;
  let currentLevel = 0;
  let buffer: string[] = [];

  function flush(fallbackHeading?: string) {
    const filteredLines = buffer.filter((l) => !BADGE_ONLY_LINE_RE.test(l));
    const body = filteredLines.join("\n").trim();
    if (body.length > 0) {
      const heading = currentHeading || fallbackHeading || "Overview";
      sections.push({ heading, body });
    }
    currentHeading = null;
    currentLevel = 0;
    buffer = [];
  }

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inCodeBlock = !inCodeBlock;
      buffer.push(line);
      continue;
    }

    if (!inCodeBlock) {
      const headingMatch = line.match(/^(#{1,3})\s+(.+?)\s*#*\s*$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const text = headingMatch[2]
          .replace(/<[^>]+>/g, "")
          .replace(/[*_`]/g, "")
          .trim();

        // Top-level H1 starts an Overview section if content follows directly
        if (level === 1 && !currentHeading) {
          flush("Overview");
          currentHeading = "Overview";
          currentLevel = 1;
          buffer = [];
          continue;
        }

        // Start a new top-level section for H1/H2, or when sibling/higher level appears
        if (
          !currentHeading ||
          level <= 2 ||
          level <= currentLevel ||
          currentHeading === "Overview"
        ) {
          flush("Overview");
          currentHeading = text || "Section";
          currentLevel = level;
          buffer = [];
          continue;
        }
      }
    }

    buffer.push(line);
  }

  flush("Overview");

  // Keep unique readable keys if a README repeats identical headings
  const seen = new Map<string, number>();
  return sections.map((sec) => {
    const count = seen.get(sec.heading) ?? 0;
    seen.set(sec.heading, count + 1);
    return count === 0 ? sec : { ...sec, heading: `${sec.heading} (${count + 1})` };
  });
}

function extractFallbackSections(readmeText: string): GitHubGuideSection[] {
  const fallbackSections: GitHubGuideSection[] = [];
  const withoutBadges = readmeText
    .replace(/\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "");

  const lines = withoutBadges.replace(/\r\n/g, "\n").split("\n");
  const introLines: string[] = [];
  for (const raw of lines) {
    const t = raw.trim();
    if (!t) {
      if (introLines.length > 0) break;
      continue;
    }
    if (t.startsWith("#") || t.startsWith("```") || t.startsWith("|")) {
      if (introLines.length > 0) break;
      continue;
    }
    introLines.push(t);
    if (introLines.join(" ").length > 320) break;
  }

  if (introLines.length > 0) {
    fallbackSections.push({
      heading: "Overview (from README)",
      body: introLines.join(" "),
    });
  }

  const commandBlocks: string[] = [];
  const codeBlockMatches = readmeText.matchAll(
    /```(?:bash|sh|zsh|shell|console|text)?\s*\n([\s\S]*?)```/gi
  );
  for (const m of codeBlockMatches) {
    const code = (m[1] ?? "").trim();
    if (
      code &&
      /\b(npx|npm|pnpm|yarn|bun|git clone|pip|uv|curl|claude|codex|skills|belt)\b/i.test(
        code
      )
    ) {
      commandBlocks.push("```bash\n" + code + "\n```");
      if (commandBlocks.length >= 2) break;
    }
  }

  if (commandBlocks.length > 0) {
    fallbackSections.push({
      heading: "Commands mentioned in README",
      body: commandBlocks.join("\n\n"),
    });
  }

  return fallbackSections;
}

async function persistGeneratedGuide(
  skillId: string,
  guideText: string,
  readmeUrl: string
) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return;

  try {
    const supabase = createClient(url, serviceKey, {
      auth: { persistSession: false },
    });
    await supabase
      .from("skills")
      .update({
        generated_guide: guideText,
        generated_guide_source_url: readmeUrl,
        generated_guide_at: new Date().toISOString(),
      })
      .eq("id", skillId);
  } catch {
    // Cache write is best-effort; never fail page rendering
  }
}

/**
 * Fetches and caches the real Install / Usage / Requirements sections
 * directly from a skill's GitHub repository README.md.
 *
 * Priority (100% free-tier safe):
 * 1. Verbatim Install / Setup / Usage / Requirements sections from README.md (0 AI calls)
 * 2. Cached AI-assisted summary already stored in Supabase (0 AI calls)
 * 3. One-time Groq free-tier summary (`llama-3.1-8b-instant`, strict 20/day cap) persisted to Supabase
 * 4. Verbatim README overview + CLI command fallback (0 AI calls)
 */
export async function getGitHubInstallGuide(
  sourceRepo: string | null | undefined,
  options: CachedGuideOptions = {}
): Promise<GitHubInstallGuide | null> {
  "use cache";
  cacheLife("hours");

  if (!isSafeRepo(sourceRepo)) return null;
  const repo = sourceRepo.trim();

  // Fast path: reuse Supabase-cached AI summary without re-calling Groq
  const branches = ["main", "master"];
  let readmeText: string | null = null;
  let matchedBranch = "main";

  for (const branch of branches) {
    try {
      const res = await fetch(
        `https://raw.githubusercontent.com/${repo}/${branch}/README.md`,
        {
          headers: { "User-Agent": "SkillsGallery/1.0" },
        }
      );
      if (res.ok) {
        const text = await res.text();
        if (text.trim().length > 0) {
          readmeText = text;
          matchedBranch = branch;
          break;
        }
      }
    } catch {
      // Try next branch
    }
  }

  const readmeUrl =
    options.cachedSourceUrl ||
    `https://github.com/${repo}/blob/${matchedBranch}/README.md`;

  const coverImageUrl = readmeText
    ? extractCoverImageUrl(readmeText, repo, matchedBranch)
    : null;

  if (readmeText) {
    const verbatim = extractGuideSections(readmeText);
    if (verbatim.length > 0) {
      return {
        repo,
        readmeUrl: `https://github.com/${repo}/blob/${matchedBranch}/README.md`,
        sections: verbatim,
        source: "verbatim",
        coverImageUrl,
      };
    }
  }

  if (options.cachedGuide && options.cachedGuide.trim().length >= 20) {
    return {
      repo,
      readmeUrl,
      sections: [
        {
          heading: "Usage & setup summary",
          body: options.cachedGuide.trim(),
        },
      ],
      source: "ai_summary",
      coverImageUrl,
    };
  }

  if (!readmeText) return null;

  // One-time free-tier Groq summary (no-op if GROQ_API_KEY unset or cap reached)
  const aiSummary = await generateGuideFromReadmeWithGroq(repo, readmeText);
  if (aiSummary) {
    const canonicalReadmeUrl = `https://github.com/${repo}/blob/${matchedBranch}/README.md`;
    if (options.skillId) {
      void persistGeneratedGuide(options.skillId, aiSummary, canonicalReadmeUrl);
    }
    return {
      repo,
      readmeUrl: canonicalReadmeUrl,
      sections: [
        {
          heading: "Usage & setup summary",
          body: aiSummary,
        },
      ],
      source: "ai_summary",
      coverImageUrl,
    };
  }

  const fallback = extractFallbackSections(readmeText);
  if (fallback.length === 0) return null;

  return {
    repo,
    readmeUrl: `https://github.com/${repo}/blob/${matchedBranch}/README.md`,
    sections: fallback,
    source: "verbatim",
    coverImageUrl,
  };
}

export interface GitHubRepoStats {
  stars: number | null;
  forks: number | null;
  lastCommit: string | null;
  contributorsCount: number | null;
  authorLogin: string | null;
  authorName: string | null;
  authorAvatar: string | null;
}

/**
 * Fetches live repository stats mirroring agenticskills.io's methodology:
 * stars & forks from the repo API, and per-path last commit + recent unique
 * contributor logins from the commits API when skillPath is known.
 */
export async function getGitHubRepoStats(
  sourceRepo: string | null | undefined,
  skillPath?: string | null
): Promise<GitHubRepoStats | null> {
  "use cache";
  cacheLife("hours");

  if (!isSafeRepo(sourceRepo)) return null;
  const repo = sourceRepo.trim();

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "SkillsGallery/1.0",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  let stars: number | null = null;
  let forks: number | null = null;
  let lastCommit: string | null = null;
  let contributorsCount: number | null = null;
  let authorLogin: string | null = repo.split("/")[0] || null;
  let authorName: string | null = null;
  let authorAvatar: string | null = null;

  const cleanPath = (skillPath ?? "")
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .replace(/\/SKILL\.md$/i, "");
  const commitsUrl = cleanPath
    ? `https://api.github.com/repos/${repo}/commits?path=${encodeURIComponent(cleanPath)}&per_page=100`
    : `https://api.github.com/repos/${repo}/commits?per_page=100`;

  const [repoRes, commitsRes] = await Promise.all([
    fetch(`https://api.github.com/repos/${repo}`, { headers }).catch(() => null),
    fetch(commitsUrl, { headers }).catch(() => null),
  ]);

  if (repoRes?.ok) {
    const data = (await repoRes.json().catch(() => null)) as {
      stargazers_count?: number;
      forks_count?: number;
      pushed_at?: string | null;
      owner?: { login?: string; avatar_url?: string } | null;
    } | null;
    if (data) {
      if (typeof data.stargazers_count === "number") stars = data.stargazers_count;
      if (typeof data.forks_count === "number") forks = data.forks_count;
      if (data.pushed_at) lastCommit = data.pushed_at;
      if (data.owner?.login) authorLogin = data.owner.login;
      if (data.owner?.avatar_url) authorAvatar = data.owner.avatar_url;
    }
  }

  if (commitsRes?.ok) {
    const commits = (await commitsRes.json().catch(() => null)) as
      | Array<{
          author?: { login?: string | null } | null;
          commit?: { author?: { name?: string | null; date?: string | null } | null };
        }>
      | null;
    if (Array.isArray(commits) && commits.length > 0) {
      const latestDate = commits[0]?.commit?.author?.date;
      if (latestDate) lastCommit = latestDate;
      const uniqueAuthors = new Set<string>();
      for (const c of commits) {
        const key = c.author?.login || c.commit?.author?.name;
        if (key) uniqueAuthors.add(key.toLowerCase());
      }
      if (uniqueAuthors.size > 0) contributorsCount = uniqueAuthors.size;
    }
  }

  // Optional display name from GitHub user/org profile
  if (authorLogin) {
    try {
      const userRes = await fetch(
        `https://api.github.com/users/${encodeURIComponent(authorLogin)}`,
        { headers }
      );
      if (userRes.ok) {
        const u = (await userRes.json()) as {
          name?: string | null;
          avatar_url?: string | null;
        };
        if (u.name?.trim()) authorName = u.name.trim();
        if (!authorAvatar && u.avatar_url) authorAvatar = u.avatar_url;
      }
    } catch {
      // ignore profile lookup errors
    }
  }

  return {
    stars,
    forks,
    lastCommit,
    contributorsCount,
    authorLogin,
    authorName,
    authorAvatar,
  };
}

export interface SkillMarkdownDoc {
  repo: string;
  skillName: string;
  fileUrl: string;
  rawMarkdown: string;
  bodyMarkdown: string;
  frontmatterDescription: string | null;
  sections: GitHubGuideSection[];
  whenToUse: string[];
  whenNotToUse: string[];
}

function parseFrontmatter(md: string): {
  name: string | null;
  description: string | null;
  body: string;
} {
  const normalized = md.replace(/\r\n/g, "\n");
  const match = normalized.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
  if (!match) {
    return { name: null, description: null, body: normalized };
  }
  const fm = match[1];
  const nameMatch = fm.match(/^name:\s*(.+)$/m);
  const descMatch = fm.match(/^description:\s*(.+)$/m);
  const cleanVal = (v: string | undefined) => {
    const t = v?.trim().replace(/^["']|["']$/g, "");
    return t && t !== "|" && t !== ">" ? t : null;
  };
  return {
    name: cleanVal(nameMatch?.[1]),
    description: cleanVal(descMatch?.[1]),
    body: normalized.slice(match[0].length),
  };
}

function extractBullets(block: string): string[] {
  const items: string[] = [];
  for (const raw of block.split("\n")) {
    const t = raw.trim();
    const m = t.match(/^[-*+]\s+(.+)$/) || t.match(/^\d+\.\s+(.+)$/);
    if (m?.[1]) {
      const cleaned = m[1].replace(/\*\*([^*]+)\*\*/g, "$1").trim();
      if (cleaned.length > 4) items.push(cleaned);
    }
  }
  return items.slice(0, 6);
}

const WHEN_TO_USE_RE =
  /\b(when\s+to\s+use|use\s+this\s+skill\s+when|use\s+when|good\s+for|best\s+for|ideal\s+for)\b/i;
const WHEN_NOT_TO_USE_RE =
  /\b(when\s+not\s+to\s+use|do\s+not\s+use|don'?t\s+use|not\s+for|out\s+of\s+scope|avoid\s+when|skip\s+when)\b/i;

function extractUsageGuidance(sections: GitHubGuideSection[]): {
  whenToUse: string[];
  whenNotToUse: string[];
} {
  let whenToUse: string[] = [];
  let whenNotToUse: string[] = [];

  for (const sec of sections) {
    if (whenToUse.length === 0 && WHEN_TO_USE_RE.test(sec.heading)) {
      const bullets = extractBullets(sec.body);
      if (bullets.length > 0) whenToUse = bullets;
    }
    if (whenNotToUse.length === 0 && WHEN_NOT_TO_USE_RE.test(sec.heading)) {
      const bullets = extractBullets(sec.body);
      if (bullets.length > 0) whenNotToUse = bullets;
    }
  }

  return { whenToUse, whenNotToUse };
}

function deriveShortSlug(repo: string, slug: string): string {
  const repoPrefix = repo.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-";
  return slug.toLowerCase().startsWith(repoPrefix)
    ? slug.slice(repoPrefix.length)
    : slug;
}

/**
 * Fetches and parses a skill's real SKILL.md directly from GitHub
 * (cached hourly), mirroring how agenticskills.io and skills.sh index content.
 */
export async function getSkillMarkdownContent(
  sourceRepo: string | null | undefined,
  skillPath: string | null | undefined,
  slug: string
): Promise<SkillMarkdownDoc | null> {
  "use cache";
  cacheLife("hours");

  if (!isSafeRepo(sourceRepo)) return null;
  const repo = sourceRepo.trim();
  const shortSlug = deriveShortSlug(repo, slug);

  const candidates: string[] = [];
  const addPath = (p: string | null | undefined) => {
    const clean = (p ?? "").trim().replace(/^\/+|\/+$/g, "");
    if (!clean || clean.includes("..")) return;
    if (!candidates.includes(clean)) candidates.push(clean);
  };

  if (skillPath) {
    const clean = skillPath.trim().replace(/^\/+|\/+$/g, "");
    if (/\.md$/i.test(clean)) {
      addPath(clean);
    } else {
      addPath(`${clean}/SKILL.md`);
      addPath(`${clean}/skill.md`);
    }
  }

  for (const name of Array.from(new Set([shortSlug, slug]))) {
    if (!name) continue;
    addPath(`skills/${name}/SKILL.md`);
    addPath(`${name}/SKILL.md`);
    addPath(`.claude/skills/${name}/SKILL.md`);
  }
  addPath("SKILL.md");
  addPath("skill.md");

  const apiHeaders: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "SkillsGallery/1.0",
  };
  const rawHeaders: Record<string, string> = {
    Accept: "text/plain",
    "User-Agent": "SkillsGallery/1.0",
  };
  if (process.env.GITHUB_TOKEN) {
    apiHeaders.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    rawHeaders.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  let matchedBranch = "main";
  let matchedPath: string | null = null;
  let rawMarkdown: string | null = null;

  for (const branch of ["main", "master"]) {
    for (const p of candidates) {
      try {
        const res = await fetch(
          `https://raw.githubusercontent.com/${repo}/${branch}/${p}`,
          { headers: rawHeaders }
        );
        if (res.ok) {
          const text = await res.text();
          if (text.trim().length > 0) {
            matchedBranch = branch;
            matchedPath = p;
            rawMarkdown = text;
            break;
          }
        }
      } catch {
        // try next
      }
    }
    if (rawMarkdown) break;

    // Fallback: locate SKILL.md via GitHub recursive tree API
    try {
      const treeRes = await fetch(
        `https://api.github.com/repos/${repo}/git/trees/${branch}?recursive=1`,
        { headers: apiHeaders }
      );
      if (treeRes.ok) {
        const treeData = (await treeRes.json()) as {
          tree?: { path?: string; type?: string }[];
        };
        const files = (treeData.tree ?? [])
          .filter(
            (n) => n.type === "blob" && n.path && /(?:^|\/)SKILL\.md$/i.test(n.path)
          )
          .map((n) => n.path as string);

        let chosen: string | undefined;
        if (files.length === 1) {
          chosen = files[0];
        } else if (files.length > 1) {
          chosen =
            files.find((fp) => {
              const folder = fp.split("/").slice(-2, -1)[0]?.toLowerCase() ?? "";
              return folder === shortSlug.toLowerCase() || folder === slug.toLowerCase();
            }) || files.find((fp) => fp.toLowerCase().includes(shortSlug.toLowerCase()));
        }

        if (chosen) {
          const res = await fetch(
            `https://raw.githubusercontent.com/${repo}/${branch}/${chosen}`,
            { headers: rawHeaders }
          );
          if (res.ok) {
            const text = await res.text();
            if (text.trim().length > 0) {
              matchedBranch = branch;
              matchedPath = chosen;
              rawMarkdown = text;
              break;
            }
          }
        }
      }
    } catch {
      // ignore tree failure
    }
  }

  if (!rawMarkdown || !matchedPath) return null;

  const { name, description, body } = parseFrontmatter(rawMarkdown);
  const sections = extractGuideSections(body);
  const { whenToUse, whenNotToUse } = extractUsageGuidance(sections);

  return {
    repo,
    skillName: name || shortSlug,
    fileUrl: `https://github.com/${repo}/blob/${matchedBranch}/${matchedPath}`,
    rawMarkdown,
    bodyMarkdown: body.trim(),
    frontmatterDescription: description,
    sections,
    whenToUse,
    whenNotToUse,
  };
}

/**
 * Cached Groq free-tier bullet-point generator for the "When to use this skill"
 * panel on detail pages. Cached per skill for days so repeated page views use
 * 0 AI calls.
 */
export async function getAiWhenToUse(
  skillKey: string,
  title: string,
  description: string,
  sourceMarkdown: string
): Promise<AiWhenToUseResult | null> {
  "use cache";
  cacheLife("days");
  void skillKey;
  return generateWhenToUseWithGroq(title, description, sourceMarkdown);
}

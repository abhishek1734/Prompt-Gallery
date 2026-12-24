import { cacheLife } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { generateGuideFromReadmeWithGroq } from "@/lib/ingest/groq-guide";

export interface GitHubGuideSection {
  heading: string;
  body: string;
}

export interface GitHubInstallGuide {
  repo: string;
  readmeUrl: string;
  sections: GitHubGuideSection[];
  source?: "verbatim" | "ai_summary";
}

export interface CachedGuideOptions {
  skillId?: string;
  cachedGuide?: string | null;
  cachedSourceUrl?: string | null;
}

const RELEVANT_HEADING_RE =
  /\b(install|installation|setup|quick\s*start|getting\s*started|how\s*to\s*use|usage|requirements|prerequisites)\b/i;

function isSafeRepo(repo: string | null | undefined): repo is string {
  if (!repo) return false;
  return /^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(repo.trim());
}

/**
 * Extracts only the Install / Setup / Usage / Requirements sections verbatim
 * from a GitHub README.md without inventing or modifying instructions.
 */
function extractGuideSections(markdown: string): GitHubGuideSection[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const sections: GitHubGuideSection[] = [];

  let inCodeBlock = false;
  let currentHeading: string | null = null;
  let currentLevel = 0;
  let buffer: string[] = [];

  function flush() {
    if (currentHeading && RELEVANT_HEADING_RE.test(currentHeading)) {
      const body = buffer.join("\n").trim();
      if (body.length > 0) {
        sections.push({ heading: currentHeading, body });
      }
    }
    currentHeading = null;
    currentLevel = 0;
    buffer = [];
  }

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inCodeBlock = !inCodeBlock;
      if (currentHeading) buffer.push(line);
      continue;
    }

    if (!inCodeBlock) {
      const headingMatch = line.match(/^(#{1,4})\s+(.+?)\s*#*\s*$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const text = headingMatch[2].replace(/[*_`]/g, "").trim();

        if (!currentHeading) {
          currentHeading = text;
          currentLevel = level;
          buffer = [];
          continue;
        }

        if (level <= currentLevel) {
          flush();
          currentHeading = text;
          currentLevel = level;
          buffer = [];
          continue;
        }
      }
    }

    if (currentHeading) {
      buffer.push(line);
    }
  }

  flush();
  return sections.slice(0, 4);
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

  if (readmeText) {
    const verbatim = extractGuideSections(readmeText);
    if (verbatim.length > 0) {
      return {
        repo,
        readmeUrl: `https://github.com/${repo}/blob/${matchedBranch}/README.md`,
        sections: verbatim,
        source: "verbatim",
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
    };
  }

  const fallback = extractFallbackSections(readmeText);
  if (fallback.length === 0) return null;

  return {
    repo,
    readmeUrl: `https://github.com/${repo}/blob/${matchedBranch}/README.md`,
    sections: fallback,
    source: "verbatim",
  };
}

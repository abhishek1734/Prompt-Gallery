import { NextRequest, NextResponse } from "next/server";
import { getSkillBySlug } from "@/lib/skills";
import { getGitHubRepoLicense } from "@/lib/github-guide";
import { isPermissiveLicense } from "@/lib/ingest/compatibility";

function isSafeRepo(repo: string | null | undefined): repo is string {
  if (!repo) return false;
  return /^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(repo.trim());
}

function getGitHubHeaders(accept = "text/plain"): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: accept,
    "User-Agent": "SkillsGallery/1.0",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  return headers;
}

function sanitizeFilename(raw: string): string {
  const clean = raw
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${clean || "skill"}.md`;
}

function candidatePaths(
  skillPath: string | null | undefined,
  slug: string,
  repo: string
): string[] {
  const paths: string[] = [];
  const add = (p: string | null | undefined) => {
    const clean = (p ?? "").trim().replace(/^\/+|\/+$/g, "");
    if (!clean || clean.includes("..")) return;
    if (!paths.includes(clean)) paths.push(clean);
  };

  if (skillPath) {
    const clean = skillPath.trim().replace(/^\/+|\/+$/g, "");
    if (/\.md$/i.test(clean)) {
      add(clean);
    } else {
      add(`${clean}/SKILL.md`);
      add(`${clean}/skill.md`);
    }
  }

  // Derive short skill name if slug is prefixed with owner-repo-
  const repoPrefix = repo.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-";
  const shortSlug = slug.toLowerCase().startsWith(repoPrefix)
    ? slug.slice(repoPrefix.length)
    : slug;

  for (const name of Array.from(new Set([shortSlug, slug]))) {
    if (!name) continue;
    add(`skills/${name}/SKILL.md`);
    add(`${name}/SKILL.md`);
    add(`.claude/skills/${name}/SKILL.md`);
  }

  add("SKILL.md");
  add("skill.md");
  return paths;
}

async function fetchRawFile(
  repo: string,
  branch: string,
  path: string
): Promise<string | null> {
  try {
    const res = await fetch(
      `https://raw.githubusercontent.com/${repo}/${branch}/${path}`,
      { headers: getGitHubHeaders("text/plain") }
    );
    if (!res.ok) return null;
    const text = await res.text();
    return text.trim().length > 0 ? text : null;
  } catch {
    return null;
  }
}

async function findSkillMdViaTree(
  repo: string,
  branch: string,
  slug: string
): Promise<string | null> {
  try {
    const res = await fetch(
      `https://api.github.com/repos/${repo}/git/trees/${branch}?recursive=1`,
      { headers: getGitHubHeaders("application/vnd.github+json") }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      tree?: { path?: string; type?: string }[];
    };
    const skillFiles = (data.tree ?? [])
      .filter((n) => n.type === "blob" && n.path && /(?:^|\/)SKILL\.md$/i.test(n.path))
      .map((n) => n.path as string);

    if (skillFiles.length === 0) return null;
    if (skillFiles.length === 1) return skillFiles[0];

    const repoPrefix = repo.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-";
    const shortSlug = slug.toLowerCase().startsWith(repoPrefix)
      ? slug.slice(repoPrefix.length)
      : slug.toLowerCase();

    const exact = skillFiles.find((p) => {
      const folder = p.split("/").slice(-2, -1)[0]?.toLowerCase() ?? "";
      return folder === shortSlug || folder === slug.toLowerCase();
    });
    if (exact) return exact;

    const partial = skillFiles.find((p) =>
      p.toLowerCase().includes(shortSlug)
    );
    return partial ?? null;
  } catch {
    return null;
  }
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  if (!slug || slug.length > 200) {
    return NextResponse.json({ error: "Invalid skill slug." }, { status: 400 });
  }

  const { skill, error } = await getSkillBySlug(slug);
  if (error || !skill) {
    return NextResponse.json({ error: "Skill not found." }, { status: 404 });
  }

  const repo =
    skill.source_repo ||
    skill.source_url?.match(/github\.com\/([^/?#]+\/[^/?#]+)/i)?.[1] ||
    null;

  const rawDbLicense =
    skill.license && !/^unknown$/i.test(skill.license.trim())
      ? skill.license.trim()
      : null;

  const resolvedLicense =
    rawDbLicense || (isSafeRepo(repo) ? await getGitHubRepoLicense(repo) : null);

  const allowsFull =
    skill.license_allows_full === true || isPermissiveLicense(resolvedLicense);

  if (!allowsFull) {
    return NextResponse.json(
      {
        error:
          "Download unavailable: this skill does not have a verified permissive license (e.g. MIT or Apache-2.0). Check the source repo on GitHub.",
      },
      { status: 403 }
    );
  }

  const filename = sanitizeFilename(skill.slug || skill.title);
  const trimmedDb = (skill.instructions ?? "").trim();
  const hasFullDb =
    trimmedDb.length > 140 && !/^Curated workflow skill for /i.test(trimmedDb);

  if (hasFullDb) {
    return new NextResponse(skill.instructions, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  }

  if (!isSafeRepo(repo)) {
    return NextResponse.json(
      { error: "No GitHub repository linked for this skill." },
      { status: 404 }
    );
  }

  const paths = candidatePaths(skill.skill_path, skill.slug, repo);
  for (const branch of ["main", "master"]) {
    for (const p of paths) {
      const content = await fetchRawFile(repo, branch, p);
      if (content) {
        return new NextResponse(content, {
          status: 200,
          headers: {
            "Content-Type": "text/markdown; charset=utf-8",
            "Content-Disposition": `attachment; filename="${filename}"`,
            "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
          },
        });
      }
    }

    const discoveredPath = await findSkillMdViaTree(repo, branch, skill.slug);
    if (discoveredPath) {
      const content = await fetchRawFile(repo, branch, discoveredPath);
      if (content) {
        return new NextResponse(content, {
          status: 200,
          headers: {
            "Content-Type": "text/markdown; charset=utf-8",
            "Content-Disposition": `attachment; filename="${filename}"`,
            "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
          },
        });
      }
    }
  }

  return NextResponse.json(
    {
      error:
        "Could not locate SKILL.md in the source repository. Try opening Source below.",
    },
    { status: 404 }
  );
}

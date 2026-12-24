export interface SkillsMpItem {
  id: string;
  name: string;
  description?: string | null;
  author?: string | null;
  githubUrl?: string | null;
  repo?: string | null;
  skillPath?: string | null;
  stars?: number;
  updatedAt?: string | null;
  category?: string | null;
  license?: string | null;
  tags?: string[];
}

const DEFAULT_QUERIES = ["coding", "design", "writing", "research"];

/**
 * Fetches supplemental skills from SkillsMP API v1.
 * Requires server-only SKILLSMP_API_KEY (free tier: 50 requests/UTC day).
 */
export async function fetchSkillsMpSupplement(
  queries: string[] = DEFAULT_QUERIES,
  limitPerQuery = 20
): Promise<SkillsMpItem[]> {
  const apiKey = process.env.SKILLSMP_API_KEY;
  if (!apiKey) {
    return [];
  }

  const collected: SkillsMpItem[] = [];
  const seenIds = new Set<string>();

  for (const q of queries) {
    const params = new URLSearchParams({
      q,
      limit: String(Math.min(limitPerQuery, 50)),
      sortBy: "stars",
    });

    try {
      const res = await fetch(
        `https://skillsmp.com/api/v1/skills/search?${params.toString()}`,
        {
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          cache: "no-store",
        }
      );

      if (!res.ok) continue;

      const payload = (await res.json()) as {
        skills?: SkillsMpItem[];
        data?: SkillsMpItem[];
      };
      const rows = payload.skills ?? payload.data ?? [];
      for (const item of rows) {
        if (item.id && !seenIds.has(item.id)) {
          seenIds.add(item.id);
          collected.push(item);
        }
      }
    } catch {
      // Skip failing query without aborting the rest of the sync
    }
  }

  return collected;
}

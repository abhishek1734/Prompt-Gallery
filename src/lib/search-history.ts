const STORAGE_KEY = "sg-recent-searches";
const MAX_RECENT_SEARCHES = 5;

const COMMON_SKILL_TERMS = [
  "ui/ux design",
  "frontend design",
  "graphic design",
  "thumbnail design",
  "youtube thumbnail design",
  "video editing",
  "image editing",
  "design systems",
  "web design",
  "landing page",
  "code review",
  "copywriting",
  "marketing",
  "research",
  "productivity",
  "animation",
  "motion design",
  "remotion",
  "hyperframes",
  "impeccable",
  "react",
  "nextjs",
  "tailwind",
  "supabase",
  "seo",
  "debugging",
  "testing",
  "documentation",
  "slides",
  "presentation",
];

export function getRecentSearches(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === "string" && item.trim().length >= 2)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

export function addRecentSearch(query: string): string[] {
  const clean = query.trim();
  if (clean.length < 2 || typeof window === "undefined") {
    return getRecentSearches();
  }
  const existing = getRecentSearches();
  const next = [
    clean,
    ...existing.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
  ].slice(0, MAX_RECENT_SEARCHES);

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota / privacy mode failures
  }
  return next;
}

export function removeRecentSearch(query: string): string[] {
  if (typeof window === "undefined") return [];
  const next = getRecentSearches().filter(
    (item) => item.toLowerCase() !== query.trim().toLowerCase()
  );
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function clearRecentSearches(): string[] {
  if (typeof window === "undefined") return [];
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return [];
}

/**
 * Returns the inline autocomplete completion string (preserving the user's
 * exact typed prefix) or null when no candidate cleanly extends the query.
 */
export function getAutocompleteSuggestion(
  query: string,
  candidates: string[]
): string | null {
  if (!query || query.length < 1) return null;
  if (query.trim().length === 0) return null;
  const qLower = query.toLowerCase();

  const seen = new Set<string>();
  const ordered = [...candidates, ...COMMON_SKILL_TERMS];

  for (const raw of ordered) {
    const candidate = raw?.trim();
    if (!candidate) continue;
    const cLower = candidate.toLowerCase();
    if (seen.has(cLower)) continue;
    seen.add(cLower);

    if (cLower.startsWith(qLower) && candidate.length > query.length) {
      return `${query}${candidate.slice(query.length)}`;
    }
  }

  return null;
}

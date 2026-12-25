"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Bookmark,
  Clock,
  FilePlus2,
  Flame,
  LogOut,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  addRecentSearch,
  clearRecentSearches,
  getAutocompleteSuggestion,
  getRecentSearches,
  removeRecentSearch,
} from "@/lib/search-history";
import { SKILL_CATEGORIES, type SkillCategory } from "@/types/database";
import type { SkillWithAuthor } from "@/lib/skills";
import { Sidebar } from "@/components/Sidebar";
import { SkillCard } from "@/components/SkillCard";
import { useAuth } from "@/components/AuthProvider";
import { MenuModal, type MenuModalItem } from "@/components/MenuModal";
import { SearchCommandModal } from "@/components/SearchCommandModal";
import { AgentIcon } from "@/components/AgentIcon";
import {
  agentToSlug,
  COMPATIBILITY_LABELS,
  parseAgentParam,
  SUPPORTED_AGENTS,
  type CompatibilityStatus,
  type SupportedAgent,
} from "@/lib/agents";
import {
  classifyAgentCompatibility,
  isPermissiveLicense,
} from "@/lib/ingest/compatibility";
import {
  getSubcategoriesForCategory,
  matchesCategory,
  matchesSubcategory,
} from "@/lib/subcategories";
import { SkillCardSkeletonGrid } from "@/components/Skeletons";

interface GalleryClientProps {
  skills: SkillWithAuthor[];
  loadError: string | null;
}

type FeedSort = "newest" | "installs" | "stars" | "trending";
type TrendingPeriod = "day" | "week" | "month";
type CompatFilter = "all" | CompatibilityStatus;
type LicenseFilter = "all" | "permissive" | "mit" | "apache-2.0" | "bsd" | "unknown";
type AuditFilter = "all" | "pass" | "warn" | "fail" | "unknown";
type ReqFilter = "all" | "scripts" | "mcp" | "none";
type UpdatedFilter = "all" | "7d" | "30d" | "90d";

const PAGE_SIZE = 12;

function parseCategory(value: string | null): SkillCategory | "All" {
  if (!value) return "All";
  const lower = value.trim().toLowerCase();
  return (
    SKILL_CATEGORIES.find(
      (cat) =>
        cat.toLowerCase() === lower ||
        cat.toLowerCase().replace(/\s+/g, "-") === lower
    ) ?? "All"
  );
}

function parseSort(value: string | null): FeedSort {
  if (
    value === "trending" ||
    value === "installs" ||
    value === "stars" ||
    value === "newest"
  ) {
    return value;
  }
  return "trending";
}

function parsePeriod(value: string | null): TrendingPeriod {
  if (value === "day" || value === "week" || value === "month") return value;
  return "week";
}

function parseCompatFilter(value: string | null): CompatFilter {
  if (
    value === "confirmed" ||
    value === "likely" ||
    value === "needs_changes" ||
    value === "unknown"
  ) {
    return value;
  }
  return "all";
}

function parseLicenseFilter(value: string | null): LicenseFilter {
  if (
    value === "permissive" ||
    value === "mit" ||
    value === "apache-2.0" ||
    value === "bsd" ||
    value === "unknown"
  ) {
    return value;
  }
  return "all";
}

function parseAuditFilter(value: string | null): AuditFilter {
  if (
    value === "pass" ||
    value === "warn" ||
    value === "fail" ||
    value === "unknown"
  ) {
    return value;
  }
  return "all";
}

function parseReqFilter(value: string | null): ReqFilter {
  if (value === "scripts" || value === "mcp" || value === "none") return value;
  return "all";
}

function parseUpdatedFilter(value: string | null): UpdatedFilter {
  if (value === "7d" || value === "30d" || value === "90d") return value;
  return "all";
}

const PERIOD_MS: Record<TrendingPeriod, number> = {
  day: 24 * 60 * 60 * 1000,
  week: 7 * 24 * 60 * 60 * 1000,
  month: 30 * 24 * 60 * 60 * 1000,
};

const CATEGORY_SUBTITLES: Record<SkillCategory | "All", string> = {
  All: "Curated AI skills and workflows across every agent.",
  Writing: "Sharp prompts and workflows for clear, natural writing.",
  Coding: "Reusable skills for reviews, debugging, and shipping code.",
  Design: "The best AI skills for UI, motion, and visual systems.",
  "Video Editing": "Skills for cuts, reels, captions, motion, and Remotion videos.",
  "Image Editing": "Thumbnails, graphics, retouching, banners, and image generation.",
  Research: "Structured skills for synthesis, audits, and deep dives.",
  Marketing: "Copy, launch, and growth skills built for AI agents.",
  Productivity: "Automations and routines to clear your week faster.",
};

export function GalleryClient({
  skills: initialSkills,
  loadError,
}: GalleryClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const category = parseCategory(searchParams.get("category"));
  const subTag = searchParams.get("tag") ?? "All";
  const sort = parseSort(searchParams.get("sort"));
  const period = parsePeriod(searchParams.get("period"));
  const selectedAgents = parseAgentParam(
    searchParams.get("agent") ?? searchParams.get("agents")
  );
  const compatFilter = parseCompatFilter(searchParams.get("compat"));
  const licenseFilter = parseLicenseFilter(searchParams.get("license"));
  const auditFilter = parseAuditFilter(searchParams.get("audit"));
  const reqFilter = parseReqFilter(searchParams.get("req"));
  const updatedFilter = parseUpdatedFilter(searchParams.get("updated"));
  const [query, setQuery] = useState(searchParams.get("q") ?? "");

  const [items, setItems] = useState<SkillWithAuthor[]>(initialSkills);
  const [hasMore, setHasMore] = useState(initialSkills.length >= PAGE_SIZE);
  const [visibleCount, setVisibleCount] = useState(24);
  const [loadingMore, setLoadingMore] = useState(false);

  const [notice, setNotice] = useState<string | null>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [smartIntent, setSmartIntent] = useState<{
    query: string;
    summary: string;
    mode: "ai" | "smart";
    keywords: string[];
    categories: string[];
  } | null>(null);
  const [smartResults, setSmartResults] = useState<{
    query: string;
    skills: SkillWithAuthor[];
  } | null>(null);
  const [smartSearching, setSmartSearching] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const noticeTimerRef = useRef<number | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const loadingRef = useRef(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setNowMs(Date.now());
      setRecentSearches(getRecentSearches());
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  // Default smart/AI search when typing in the main search bar (cached & capped server-side)
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      const frame = window.requestAnimationFrame(() => {
        setSmartIntent(null);
        setSmartResults(null);
        setSmartSearching(false);
      });
      return () => window.cancelAnimationFrame(frame);
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSmartSearching(true);
      try {
        const res = await fetch("/api/search/smart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: trimmed }),
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          query: string;
          summary: string;
          mode: "ai" | "smart";
          keywords: string[];
          categories: string[];
          matchedSkills?: SkillWithAuthor[];
        };
        setSmartIntent({
          query: data.query,
          summary: data.summary,
          mode: data.mode,
          keywords: data.keywords,
          categories: data.categories,
        });
        setSmartResults({
          query: data.query,
          skills: Array.isArray(data.matchedSkills) ? data.matchedSkills : [],
        });
        if (data.matchedSkills && data.matchedSkills.length > 0) {
          setRecentSearches(addRecentSearch(trimmed));
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setSmartIntent(null);
          setSmartResults(null);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSmartSearching(false);
        }
      }
    }, 320);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const { user, profile, loading: authLoading, signOut } = useAuth();

  function showNotice(message: string) {
    setNotice(message);
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
    }, 2600);
  }

  function updateUrl(opts: {
    nextCategory?: SkillCategory | "All";
    nextQuery?: string;
    nextTag?: string;
    nextSort?: FeedSort;
    nextPeriod?: TrendingPeriod;
    nextAgents?: SupportedAgent[];
    nextCompat?: CompatFilter;
    nextLicense?: LicenseFilter;
    nextAudit?: AuditFilter;
    nextReq?: ReqFilter;
    nextUpdated?: UpdatedFilter;
  }) {
    const nextCat = opts.nextCategory ?? category;
    const nextQ = opts.nextQuery ?? query;
    const nextTag = opts.nextTag ?? subTag;
    const nextSort = opts.nextSort ?? sort;
    const nextPeriod = opts.nextPeriod ?? period;
    const nextAgents = opts.nextAgents ?? selectedAgents;
    const nextCompat = opts.nextCompat ?? compatFilter;
    const nextLicense = opts.nextLicense ?? licenseFilter;
    const nextAudit = opts.nextAudit ?? auditFilter;
    const nextReq = opts.nextReq ?? reqFilter;
    const nextUpdated = opts.nextUpdated ?? updatedFilter;

    const params = new URLSearchParams();
    if (nextCat !== "All") {
      params.set("category", nextCat.toLowerCase().replace(/\s+/g, "-"));
      if (nextTag !== "All") params.set("tag", nextTag.toLowerCase());
    }
    if (nextSort !== "trending") {
      params.set("sort", nextSort);
    } else if (nextPeriod !== "week") {
      params.set("period", nextPeriod);
    }

    if (nextAgents.length === 1) {
      params.set("agent", agentToSlug(nextAgents[0]));
    } else if (nextAgents.length > 1) {
      params.set("agents", nextAgents.map(agentToSlug).join(","));
    }
    if (nextCompat !== "all") params.set("compat", nextCompat);
    if (nextLicense !== "all") params.set("license", nextLicense);
    if (nextAudit !== "all") params.set("audit", nextAudit);
    if (nextReq !== "all") params.set("req", nextReq);
    if (nextUpdated !== "all") params.set("updated", nextUpdated);

    const trimmed = nextQ.trim();
    if (trimmed) params.set("q", trimmed);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function handleSelectCategory(nextCategory: SkillCategory | "All") {
    updateUrl({ nextCategory, nextTag: "All" });
  }

  function handleSelectSubTag(nextTag: string) {
    updateUrl({ nextTag });
  }

  function handleSelectSort(nextSort: FeedSort) {
    updateUrl({
      nextSort:
        sort === nextSort && nextSort === "trending" ? "newest" : nextSort,
      nextPeriod: nextSort === "trending" ? period : "week",
    });
  }

  function handleSelectPeriod(nextPeriod: TrendingPeriod) {
    updateUrl({ nextCategory: "All", nextSort: "trending", nextPeriod });
  }

  function handleToggleAgent(agent: SupportedAgent) {
    const isAlreadySelected =
      selectedAgents.length === 1 && selectedAgents[0] === agent;
    updateUrl({ nextAgents: isAlreadySelected ? [] : [agent] });
  }

  function handleQueryChange(nextQuery: string) {
    setQuery(nextQuery);
    updateUrl({ nextQuery });
  }

  function clearFilters() {
    setQuery("");
    updateUrl({
      nextCategory: "All",
      nextQuery: "",
      nextTag: "All",
      nextSort: "trending",
      nextPeriod: "week",
      nextAgents: [],
      nextCompat: "all",
      nextLicense: "all",
      nextAudit: "all",
      nextReq: "all",
      nextUpdated: "all",
    });
  }

  // Global keyboard shortcut: Ctrl+S (or Cmd+S) opens the Search Command Modal
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Observe bottom sentinel to auto-load more skills seamlessly when scrolling
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node) return;

    const currentOffset = items.length;
    const currentCategory = category;
    const currentSubTag = subTag;
    const currentQuery = query.trim();

    async function loadNextBatch() {
      setVisibleCount((prev) => prev + 24);

      if (!hasMore || loadingRef.current) return;
      if (visibleCount + 24 < currentOffset) return;

      loadingRef.current = true;
      setLoadingMore(true);

      try {
        const params = new URLSearchParams({
          offset: String(currentOffset),
          limit: "40",
        });
        if (currentCategory !== "All") params.set("category", currentCategory);
        if (currentCategory !== "All" && currentSubTag !== "All") {
          params.set("tag", currentSubTag);
        }
        if (currentQuery) params.set("q", currentQuery);

        const res = await fetch(`/api/skills?${params.toString()}`);
        if (!res.ok) {
          setHasMore(false);
          return;
        }

        const payload = (await res.json()) as {
          skills: SkillWithAuthor[];
          hasMore: boolean;
        };

        setItems((prev) => {
          const existingIds = new Set(prev.map((s) => s.id));
          const fresh = payload.skills.filter((s) => !existingIds.has(s.id));
          return fresh.length > 0 ? [...prev, ...fresh] : prev;
        });
        setHasMore(payload.hasMore && payload.skills.length > 0);
      } catch {
        setHasMore(false);
      } finally {
        loadingRef.current = false;
        setLoadingMore(false);
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          void loadNextBatch();
        }
      },
      { rootMargin: "600px 0px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, items.length, visibleCount, category, subTag, query]);

  // Curated sub-category pills for the active category tab
  const subCategoryPills: { slug: string; label: string }[] =
    category === "All"
      ? []
      : [
          { slug: "All", label: `All ${category}` },
          ...getSubcategoriesForCategory(category).map(({ slug, label }) => ({
            slug,
            label,
          })),
        ];

  const normalizedSubTag = subTag.trim().toLowerCase();
  const activeSubTag =
    category !== "All" &&
    subCategoryPills.some(
      (pill) => pill.slug !== "All" && pill.slug === normalizedSubTag
    )
      ? normalizedSubTag
      : "All";

  const q = query.trim().toLowerCase();
  const matchingSmartSkills =
    q.length >= 2 && smartResults && smartResults.query.toLowerCase() === q
      ? smartResults.skills
      : [];
  const searchPool = (() => {
    if (matchingSmartSkills.length === 0) return items;
    const seen = new Set<string>();
    const merged: SkillWithAuthor[] = [];
    for (const s of matchingSmartSkills) {
      if (!seen.has(s.id)) {
        seen.add(s.id);
        merged.push(s);
      }
    }
    for (const s of items) {
      if (!seen.has(s.id)) {
        seen.add(s.id);
        merged.push(s);
      }
    }
    return merged;
  })();
  const smartResultIds = new Set(matchingSmartSkills.map((s) => s.id));

  const baseFiltered = searchPool.filter((skill) => {
    if (category !== "All" && !matchesCategory(skill, category)) {
      return false;
    }
    if (
      category !== "All" &&
      activeSubTag !== "All" &&
      !matchesSubcategory(skill, category, activeSubTag)
    ) {
      return false;
    }
    if (selectedAgents.length > 0 || compatFilter !== "all") {
      const compat =
        skill.agent_compatibility &&
        Object.keys(skill.agent_compatibility).length > 0
          ? skill.agent_compatibility
          : classifyAgentCompatibility({
              rawMarkdown: skill.instructions,
              description: skill.description,
              declaredTools: skill.compatible_tools,
            });

      if (selectedAgents.length > 0) {
        const toolsLower = skill.compatible_tools.map((t) => t.toLowerCase());
        const matchesSelected = selectedAgents.some((agent) => {
          const st = compat[agent]?.status;
          if (compatFilter !== "all") return st === compatFilter;
          if (st === "confirmed" || st === "likely") return true;
          return (
            toolsLower.includes(agent.toLowerCase()) ||
            toolsLower.includes("all ai agents") ||
            toolsLower.includes("all")
          );
        });
        if (!matchesSelected) return false;
      } else if (compatFilter !== "all") {
        const anyMatch = Object.values(compat).some(
          (entry) => entry?.status === compatFilter
        );
        if (!anyMatch) return false;
      }
    }

    if (licenseFilter !== "all") {
      const lic = (skill.license ?? "").toLowerCase();
      if (licenseFilter === "permissive") {
        if (!skill.license_allows_full && !isPermissiveLicense(skill.license)) {
          return false;
        }
      } else if (licenseFilter === "unknown") {
        if (lic && lic !== "unknown" && lic !== "not specified") return false;
      } else if (!lic.includes(licenseFilter)) {
        return false;
      }
    }

    if (auditFilter !== "all") {
      const st = skill.audit_status ?? "unknown";
      if (st !== auditFilter) return false;
    }

    if (reqFilter === "scripts" && !skill.needs_scripts) return false;
    if (reqFilter === "mcp" && !skill.needs_mcp) return false;
    if (reqFilter === "none" && (skill.needs_scripts || skill.needs_mcp)) {
      return false;
    }

    if (updatedFilter !== "all" && nowMs !== null) {
      const days =
        updatedFilter === "7d" ? 7 : updatedFilter === "30d" ? 30 : 90;
      const cutoff = nowMs - days * 24 * 60 * 60 * 1000;
      const ts = Date.parse(skill.repo_updated_at || skill.updated_at);
      if (!Number.isNaN(ts) && ts < cutoff) return false;
    }

    if (!q) return true;
    // Direct matches returned by server-side Supabase search always pass text filter
    if (smartResultIds.has(skill.id)) return true;

    const titleLower = skill.title.toLowerCase();
    const slugLower = (skill.slug ?? "").toLowerCase();
    const authorLower = (skill.author_name ?? "").toLowerCase();
    const repoLower = (skill.source_repo ?? "").toLowerCase();
    const descLower = (skill.summary || skill.description).toLowerCase();
    const tagsLower = skill.tags.map((tag) => tag.toLowerCase());
    if (
      titleLower.includes(q) ||
      slugLower.includes(q) ||
      authorLower.includes(q) ||
      repoLower.includes(q) ||
      descLower.includes(q) ||
      tagsLower.some((tag) => tag.includes(q))
    ) {
      return true;
    }

    // Default smart/AI expanded keyword matching (word-boundary so "ui" doesn't match "build")
    if (smartIntent && smartIntent.query.toLowerCase() === q) {
      const haystack = `${skill.title} ${skill.slug ?? ""} ${skill.author_name ?? ""} ${skill.source_repo ?? ""} ${skill.summary || skill.description} ${skill.tags.join(" ")}`;
      const kwMatch = smartIntent.keywords.some((kw) => {
        const clean = kw.trim();
        if (!clean) return false;
        if (clean.length <= 3) {
          const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          return new RegExp(`\\b${escaped}\\b`, "i").test(haystack);
        }
        return (
          titleLower.includes(clean) ||
          slugLower.includes(clean) ||
          authorLower.includes(clean) ||
          repoLower.includes(clean) ||
          descLower.includes(clean) ||
          tagsLower.some((tag) => tag.includes(clean))
        );
      });
      if (kwMatch) return true;
    }

    return false;
  });

  const activeFilterCount =
    selectedAgents.length +
    (compatFilter !== "all" ? 1 : 0) +
    (licenseFilter !== "all" ? 1 : 0) +
    (auditFilter !== "all" ? 1 : 0) +
    (reqFilter !== "all" ? 1 : 0) +
    (updatedFilter !== "all" ? 1 : 0) +
    (category !== "All" ? 1 : 0);

  const filteredSkills = (() => {
    if (sort === "installs") {
      return [...baseFiltered].sort(
        (a, b) => (b.installs ?? 0) - (a.installs ?? 0)
      );
    }
    if (sort === "stars") {
      return [...baseFiltered].sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0));
    }
    if (sort === "trending") {
      // Never hide matching search results behind the 7-day trending time window
      const inWindow =
        q || nowMs === null
          ? baseFiltered
          : baseFiltered.filter((s) => {
              const cutoff = nowMs - PERIOD_MS[period];
              const ts = Date.parse(s.repo_updated_at || s.created_at);
              return !Number.isNaN(ts) && ts >= cutoff;
            });
      return [...inWindow].sort(
        (a, b) =>
          (b.installs ?? 0) + b.like_count - ((a.installs ?? 0) + a.like_count)
      );
    }
    return [...baseFiltered].sort(
      (a, b) =>
        Date.parse(b.repo_updated_at || b.created_at) -
        Date.parse(a.repo_updated_at || a.created_at)
    );
  })();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Sidebar
        activeCategory={category}
        activePage="gallery"
        onSelectCategory={handleSelectCategory}
        onNotice={showNotice}
      />

      <main className="min-h-screen lg:pl-[268px]">
        {/* Non-sticky page heading & short subtitle (scrolls away naturally) */}
        <header className="px-4 pt-5 pb-1 sm:px-6 lg:px-6 lg:pt-6">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-[20px] font-semibold tracking-tight text-foreground sm:text-[22px]">
              {category === "All" ? "All skills" : category}
            </h1>
            <p className="text-[14px] text-muted sm:text-[15px]">
              {CATEGORY_SUBTITLES[category]}
            </p>
          </div>
        </header>

        {/* Fixed pills & search bar (stays pinned while scrolling; stacks cleanly on mobile/tablet) */}
        <div className="sticky top-[60px] z-30 border-b border-border bg-background/95 backdrop-blur-md lg:top-0 xl:h-16">
          <div className="flex h-full flex-col justify-center gap-2 px-4 py-2.5 sm:px-6 xl:flex-row xl:items-center xl:justify-between xl:py-0">
            <div
              role="tablist"
              aria-label={
                category === "All"
                  ? "Trending and AI agent filters"
                  : `Filter ${category} sub-categories`
              }
              className="no-scrollbar -mx-4 flex min-w-0 items-center gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6 xl:mx-0 xl:px-0"
            >
              {category === "All" ? (
                <>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={sort === "trending"}
                    onClick={() => handleSelectSort("trending")}
                    className={`pressable inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                      sort === "trending"
                        ? "bg-chip-active-bg text-chip-active-fg"
                        : "bg-surface text-foreground/85 hover:bg-surface-hover hover:text-foreground"
                    }`}
                  >
                    <Flame size={13} strokeWidth={2} aria-hidden="true" />
                    <span>Trending</span>
                  </button>

                  {sort === "trending" && (
                    <div
                      role="group"
                      aria-label="Trending timeframe"
                      className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-border bg-surface p-0.5"
                    >
                      {(["day", "week", "month"] as const).map((p) => {
                        const active = period === p;
                        const label =
                          p === "day" ? "Day" : p === "week" ? "Week" : "Month";
                        return (
                          <button
                            key={p}
                            type="button"
                            onClick={() => handleSelectPeriod(p)}
                            aria-pressed={active}
                            className={`pressable rounded-full px-2.5 py-1 text-[12px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                              active
                                ? "bg-background text-foreground shadow-xs"
                                : "text-muted hover:text-foreground"
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <span
                    aria-hidden="true"
                    className="mx-1 h-4 w-px shrink-0 bg-border"
                  />

                  <div
                    role="group"
                    aria-label="Filter by AI agent"
                    className="flex items-center gap-1.5"
                  >
                    {SUPPORTED_AGENTS.map((agent) => {
                      const active = selectedAgents.includes(agent);
                      return (
                        <button
                          key={agent}
                          type="button"
                          onClick={() => handleToggleAgent(agent)}
                          aria-pressed={active}
                          title={`Filter by ${agent}`}
                          className={`pressable inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                            active
                              ? "bg-chip-active-bg text-chip-active-fg"
                              : "bg-surface text-foreground/85 hover:bg-surface-hover hover:text-foreground"
                          }`}
                        >
                          <AgentIcon agent={agent} size={14} />
                          <span>{agent}</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                subCategoryPills.map(({ slug, label }) => {
                  const selected = activeSubTag === slug;
                  return (
                    <button
                      key={slug}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => handleSelectSubTag(slug)}
                      className={`pressable shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                        selected
                          ? "bg-chip-active-bg text-chip-active-fg"
                          : "bg-surface text-foreground/85 hover:bg-surface-hover hover:text-foreground"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })
              )}
            </div>

            <div className="flex w-full shrink-0 items-center gap-2 xl:w-auto xl:gap-2.5">
              {(() => {
                const suggestion =
                  searchFocused && query.length > 0
                    ? getAutocompleteSuggestion(query, [
                        ...recentSearches,
                        ...(smartResults?.skills ?? []).flatMap((s) => [
                          s.title,
                          s.slug,
                        ]),
                        ...(smartIntent?.keywords ?? []),
                        ...items.flatMap((s) => [
                          s.title,
                          s.slug,
                          s.author_name ?? "",
                          ...s.tags,
                        ]),
                      ])
                    : null;

                return (
                  <div className="relative min-w-0 flex-1 xl:w-[252px] xl:flex-none">
                    <Search
                      size={15}
                      strokeWidth={1.75}
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3.5 z-10 -translate-y-1/2 text-muted"
                    />
                    {suggestion && (
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute inset-0 flex items-center overflow-hidden rounded-[10px] border border-transparent pl-9 text-[14px] whitespace-pre ${
                          query ? "pr-9" : "pr-4 sm:pr-16"
                        }`}
                      >
                        <span className="invisible">{query}</span>
                        <span className="truncate text-muted/55">
                          {suggestion.slice(query.length)}
                        </span>
                      </div>
                    )}
                    <input
                      type="text"
                      value={query}
                      onFocus={() => {
                        setSearchFocused(true);
                        setRecentSearches(getRecentSearches());
                      }}
                      onBlur={() => setSearchFocused(false)}
                      onChange={(e) => handleQueryChange(e.target.value)}
                      onKeyDown={(e) => {
                        if (
                          suggestion &&
                          (e.key === "Tab" ||
                            (e.key === "ArrowRight" &&
                              e.currentTarget.selectionStart === query.length))
                        ) {
                          e.preventDefault();
                          handleQueryChange(suggestion);
                          return;
                        }
                        if (e.key === "Enter") {
                          e.preventDefault();
                          e.stopPropagation();
                          const trimmed = query.trim();
                          if (trimmed.length >= 2) {
                            setRecentSearches(addRecentSearch(trimmed));
                          }
                          updateUrl({ nextQuery: query });
                          (e.currentTarget as HTMLInputElement).blur();
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }
                      }}
                      placeholder="Search skills"
                      aria-label="Search skills by title, description, or tags (Ctrl+S for AI smart search)"
                      className={`relative z-[1] h-10 w-full rounded-[10px] border border-border bg-surface/90 pl-9 text-[14px] text-foreground placeholder:text-muted transition-colors hover:border-foreground/15 focus:border-foreground/25 focus:bg-transparent focus:outline-none sm:h-auto sm:py-1.5 ${
                        query ? "pr-9" : "pr-4 sm:pr-16"
                      } ${suggestion ? "!bg-transparent" : ""}`}
                    />
                    {!query ? (
                      <button
                        type="button"
                        onClick={() => setCommandOpen(true)}
                        title="Open command search (Ctrl+S)"
                        className="absolute top-1/2 right-2 z-10 hidden -translate-y-1/2 items-center rounded-[6px] border border-border bg-background px-1.5 py-0.5 font-sans text-[11px] font-medium text-muted hover:text-foreground sm:inline-flex"
                      >
                        Ctrl+S
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleQueryChange("")}
                        aria-label="Clear search"
                        className="pressable absolute top-1/2 right-2.5 z-10 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-surface-hover hover:text-foreground sm:h-5 sm:w-5"
                      >
                        <X size={14} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    )}

                    {/* Top 5 most recent searches while active with empty input */}
                    {searchFocused &&
                      query.trim().length === 0 &&
                      recentSearches.length > 0 && (
                        <div
                          role="listbox"
                          aria-label="Recent searches"
                          onMouseDown={(e) => e.preventDefault()}
                          className="menu-modal absolute top-full right-0 left-0 z-50 mt-2 overflow-hidden p-1.5"
                        >
                          <div className="flex items-center justify-between px-2.5 py-1.5">
                            <span className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                              Recent searches
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setRecentSearches(clearRecentSearches())
                              }
                              className="text-[11px] font-medium text-muted hover:text-foreground"
                            >
                              Clear
                            </button>
                          </div>
                          <ul className="space-y-0.5">
                            {recentSearches.slice(0, 5).map((term) => (
                              <li key={term} className="group flex items-center">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRecentSearches(addRecentSearch(term));
                                    handleQueryChange(term);
                                    setSearchFocused(false);
                                  }}
                                  className="flex min-w-0 flex-1 items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-left text-[13.5px] text-foreground/90 hover:bg-surface-hover"
                                >
                                  <Clock
                                    size={13.5}
                                    strokeWidth={1.75}
                                    className="shrink-0 text-muted"
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">{term}</span>
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Remove recent search ${term}`}
                                  onClick={() =>
                                    setRecentSearches(removeRecentSearch(term))
                                  }
                                  className="mr-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted opacity-0 transition-opacity hover:bg-surface-hover hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100"
                                >
                                  <X
                                    size={12.5}
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                  />
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                  </div>
                );
              })()}

              <button
                type="button"
                onClick={() => setFiltersOpen((prev) => !prev)}
                aria-expanded={filtersOpen}
                aria-label="Toggle filters and sort"
                className={`btn-secondary inline-flex h-10 min-w-10 shrink-0 items-center justify-center gap-1.5 px-2.5 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-auto sm:min-w-0 sm:px-3 sm:py-1.5 ${
                  filtersOpen ||
                  activeFilterCount > 0 ||
                  sort !== "trending" ||
                  period !== "week"
                    ? "border-primary/40 text-primary"
                    : ""
                }`}
              >
                <SlidersHorizontal
                  size={15}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">Filters</span>
                {activeFilterCount > 0 && (
                  <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10.5px] font-semibold text-white tabular-nums">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {authLoading ? (
                <div className="h-[34px] w-[76px] shrink-0 rounded-[12px] bg-surface" />
              ) : user ? (
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen((prev) => !prev)}
                    aria-label="Account menu"
                    aria-haspopup="menu"
                    aria-expanded={userMenuOpen}
                    className="btn-secondary inline-flex items-center gap-2 px-2.5 py-1 text-[13.5px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {profile?.avatar ? (
                      <img
                        src={profile.avatar}
                        alt={profile.name || "Account"}
                        width={22}
                        height={22}
                        className="h-[22px] w-[22px] rounded-full object-cover"
                      />
                    ) : (
                      <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-white">
                        {(profile?.name || user.email || "U")
                          .charAt(0)
                          .toUpperCase()}
                      </span>
                    )}
                    <span className="hidden max-w-[110px] truncate sm:inline">
                      {profile?.name || user.email?.split("@")[0] || "Account"}
                    </span>
                  </button>

                  <MenuModal
                    open={userMenuOpen}
                    onClose={() => setUserMenuOpen(false)}
                    align="right"
                    className="z-50"
                    items={
                      [
                        {
                          id: "library",
                          label: "Library",
                          icon: (
                            <Bookmark
                              size={16}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          ),
                          onSelect: () => router.push("/library"),
                        },
                        {
                          id: "submit",
                          label: "Submit a skill",
                          icon: (
                            <FilePlus2
                              size={16}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          ),
                          onSelect: () => router.push("/submit"),
                        },
                        ...(profile?.role === "admin"
                          ? [
                              {
                                id: "admin",
                                label: "Review queue",
                                icon: (
                                  <ShieldCheck
                                    size={16}
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                  />
                                ),
                                onSelect: () => router.push("/admin"),
                              },
                            ]
                          : []),
                        {
                          id: "settings",
                          label: "Account settings",
                          icon: (
                            <SlidersHorizontal
                              size={16}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          ),
                          onSelect: () => router.push("/settings"),
                        },
                        {
                          id: "sign-out",
                          label: "Sign out",
                          icon: (
                            <LogOut
                              size={16}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          ),
                          dividerAbove: true,
                          onSelect: () => {
                            void signOut().then(() =>
                              showNotice("Signed out.")
                            );
                          },
                        },
                      ] satisfies MenuModalItem[]
                    }
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => router.push("/auth?mode=signup")}
                  className="btn-primary inline-flex h-10 shrink-0 items-center justify-center px-3.5 text-[13px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-auto sm:px-4 sm:py-1.5 sm:text-[13.5px]"
                >
                  Sign up
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Collapsible URL-synced filter & sort bar */}
        {filtersOpen && (
          <div className="border-b border-border bg-surface/60 px-4 py-3 sm:px-6 lg:px-6">
            <div className="flex flex-wrap items-center gap-2.5 text-[12.5px]">
              <label className="inline-flex items-center gap-1.5 text-muted">
                <span>Sort</span>
                <select
                  aria-label="Sort skills"
                  value={sort}
                  onChange={(e) => handleSelectSort(e.target.value as FeedSort)}
                  className="rounded-[8px] border border-border bg-background px-2.5 py-1 text-foreground"
                >
                  <option value="newest">Newest</option>
                  <option value="installs">Most installs</option>
                  <option value="stars">Most stars</option>
                  <option value="trending">Trending</option>
                </select>
              </label>

              <label className="inline-flex items-center gap-1.5 text-muted">
                <span>Compatibility</span>
                <select
                  aria-label="Filter by compatibility status"
                  value={compatFilter}
                  onChange={(e) =>
                    updateUrl({ nextCompat: e.target.value as CompatFilter })
                  }
                  className="rounded-[8px] border border-border bg-background px-2.5 py-1 text-foreground"
                >
                  <option value="all">Any status</option>
                  {(Object.keys(COMPATIBILITY_LABELS) as CompatibilityStatus[]).map(
                    (st) => (
                      <option key={st} value={st}>
                        {COMPATIBILITY_LABELS[st]}
                      </option>
                    )
                  )}
                </select>
              </label>

              <label className="inline-flex items-center gap-1.5 text-muted">
                <span>License</span>
                <select
                  aria-label="Filter by license"
                  value={licenseFilter}
                  onChange={(e) =>
                    updateUrl({ nextLicense: e.target.value as LicenseFilter })
                  }
                  className="rounded-[8px] border border-border bg-background px-2.5 py-1 text-foreground"
                >
                  <option value="all">Any license</option>
                  <option value="permissive">Permissive (full SKILL.md)</option>
                  <option value="mit">MIT</option>
                  <option value="apache-2.0">Apache-2.0</option>
                  <option value="bsd">BSD</option>
                  <option value="unknown">Unknown</option>
                </select>
              </label>

              <label className="inline-flex items-center gap-1.5 text-muted">
                <span>Audit</span>
                <select
                  aria-label="Filter by audit result"
                  value={auditFilter}
                  onChange={(e) =>
                    updateUrl({ nextAudit: e.target.value as AuditFilter })
                  }
                  className="rounded-[8px] border border-border bg-background px-2.5 py-1 text-foreground"
                >
                  <option value="all">Any audit</option>
                  <option value="pass">Pass</option>
                  <option value="warn">Warn</option>
                  <option value="fail">Fail</option>
                  <option value="unknown">Unknown</option>
                </select>
              </label>

              <label className="inline-flex items-center gap-1.5 text-muted">
                <span>Requires</span>
                <select
                  aria-label="Filter by scripts or MCP requirement"
                  value={reqFilter}
                  onChange={(e) =>
                    updateUrl({ nextReq: e.target.value as ReqFilter })
                  }
                  className="rounded-[8px] border border-border bg-background px-2.5 py-1 text-foreground"
                >
                  <option value="all">Anything</option>
                  <option value="scripts">Scripts</option>
                  <option value="mcp">MCP</option>
                  <option value="none">Markdown only</option>
                </select>
              </label>

              <label className="inline-flex items-center gap-1.5 text-muted">
                <span>Updated</span>
                <select
                  aria-label="Filter by last updated"
                  value={updatedFilter}
                  onChange={(e) =>
                    updateUrl({ nextUpdated: e.target.value as UpdatedFilter })
                  }
                  className="rounded-[8px] border border-border bg-background px-2.5 py-1 text-foreground"
                >
                  <option value="all">Any time</option>
                  <option value="7d">Last 7 days</option>
                  <option value="30d">Last 30 days</option>
                  <option value="90d">Last 90 days</option>
                </select>
              </label>

              {(activeFilterCount > 0 ||
                sort !== "trending" ||
                period !== "week") && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="pressable ml-auto rounded-full bg-background px-3 py-1 text-[12px] font-medium text-foreground ring-1 ring-border hover:bg-surface-hover"
                >
                  Reset all
                </button>
              )}
            </div>
          </div>
        )}

        {/* Gallery content with exact 12px gaps between cards */}
        <div className="px-4 py-4 sm:px-6 lg:px-6">
          {q.length >= 2 && (smartSearching || (smartIntent && smartIntent.query.toLowerCase() === q)) && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-border/70 bg-surface/60 px-3.5 py-2 text-[13px]">
              {smartSearching ? (
                <div className="flex items-center gap-2 text-muted">
                  <span className="h-3.5 w-3.5 animate-pulse rounded-full bg-primary/40" />
                  <span>Finding relevant skills…</span>
                </div>
              ) : (
                smartIntent && (
                  <>
                    <span className="text-foreground/90">
                      {smartIntent.summary}
                    </span>
                    <span className="rounded-full bg-primary/12 px-2 py-0.5 text-[11px] font-medium text-primary">
                      {smartIntent.mode === "ai" ? "AI search" : "Smart search"}
                    </span>
                  </>
                )
              )}
            </div>
          )}

          {loadError ? (
            <div className="rounded-[12px] bg-surface px-6 py-12 text-center">
              <p className="text-[15px] font-medium text-foreground">
                Could not load skills
              </p>
              <p className="mt-1 text-[14px] text-muted">{loadError}</p>
            </div>
          ) : filteredSkills.length === 0 ? (
            q.length >= 2 && smartSearching ? (
              <SkillCardSkeletonGrid count={6} />
            ) : (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-[12px] bg-surface px-6 py-16 text-center"
            >
              <p className="text-[15px] text-foreground">
                No skills match. Try another word or filter.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                {query.trim().length >= 2 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setCommandOpen(true)}
                      className="btn-primary inline-flex items-center px-4 py-2 text-[13px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      Try AI smart search
                    </button>
                    <a
                      href={`https://www.google.com/search?q=${encodeURIComponent(`${query.trim()} AI skill SKILL.md`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-secondary inline-flex items-center px-4 py-2 text-[13px] font-medium"
                    >
                      Search the web ↗
                    </a>
                    <a
                      href={`https://www.skills.sh/?q=${encodeURIComponent(query.trim())}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-secondary inline-flex items-center px-4 py-2 text-[13px] font-medium"
                    >
                      Search skills.sh ↗
                    </a>
                  </>
                )}
                {(activeFilterCount > 0 ||
                  query.trim() !== "" ||
                  sort !== "trending" ||
                  period !== "week") && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="btn-secondary inline-flex items-center px-4 py-2 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            </motion.div>
            )
          ) : q.length >= 2 && category === "All" ? (
            <div className="space-y-8">
              {(() => {
                const grouped = new Map<SkillCategory, SkillWithAuthor[]>();
                for (const skill of filteredSkills) {
                  const list = grouped.get(skill.category) ?? [];
                  list.push(skill);
                  grouped.set(skill.category, list);
                }
                const priority = new Set<string>(
                  smartIntent && smartIntent.query.toLowerCase() === q
                    ? smartIntent.categories
                    : []
                );
                const ordered = Array.from(grouped.entries()).sort(
                  ([catA, listA], [catB, listB]) => {
                    const pA = priority.has(catA) ? 1 : 0;
                    const pB = priority.has(catB) ? 1 : 0;
                    if (pA !== pB) return pB - pA;
                    return listB.length - listA.length;
                  }
                );
                return ordered.map(([cat, list]) => (
                  <section key={cat} aria-label={`${cat} skills`}>
                    <div className="mb-3 flex items-center gap-3">
                      <h2 className="shrink-0 text-[13.5px] font-semibold tracking-tight text-foreground">
                        {cat} Skills
                      </h2>
                      <span
                        aria-hidden="true"
                        className="h-px flex-1 bg-border"
                      />
                      <span className="shrink-0 text-[12px] tabular-nums text-muted">
                        {list.length}
                      </span>
                    </div>
                    <div className="columns-1 gap-3 sm:columns-2 lg:columns-3 2xl:columns-4">
                      {list.map((skill, index) => (
                        <SkillCard
                          key={skill.id}
                          skill={skill}
                          index={index}
                          onNotice={showNotice}
                        />
                      ))}
                    </div>
                  </section>
                ));
              })()}
            </div>
          ) : (
            <>
              <section
                aria-label="Skills gallery"
                className="columns-1 gap-3 sm:columns-2 lg:columns-3 2xl:columns-4"
              >
                {filteredSkills.slice(0, visibleCount).map((skill, index) => (
                  <SkillCard
                    key={skill.id}
                    skill={skill}
                    index={index}
                    onNotice={showNotice}
                  />
                ))}
              </section>

              {loadingMore && (
                <div className="pt-3">
                  <SkillCardSkeletonGrid count={4} />
                </div>
              )}

              {/* Infinite scroll sentinel */}
              <div
                ref={sentinelRef}
                className="flex h-14 items-center justify-center"
              >
                {loadingMore ? null : visibleCount < filteredSkills.length || hasMore ? (
                  <p className="text-[12.5px] text-muted">
                    Showing {Math.min(visibleCount, filteredSkills.length)} of{" "}
                    {filteredSkills.length} loaded skills — scroll for more
                  </p>
                ) : (
                  <p className="text-[12.5px] text-muted">
                    All {filteredSkills.length} skills loaded
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </main>

      {/* Command Search Modal (Ctrl+S) */}
      <SearchCommandModal
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        skills={items}
        initialQuery={query}
        onSelectAll={() => handleSelectSort("newest")}
        onSelectTrending={() => handleSelectSort("trending")}
      />

      {/* Animated live region notice */}
      <AnimatePresence>
        {notice && (
          <motion.div
            key="gallery-notice"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="fixed right-4 bottom-4 z-50 rounded-full bg-foreground px-4 py-2 text-[13px] font-medium text-background"
          >
            {notice}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

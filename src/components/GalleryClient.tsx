"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Bookmark,
  FilePlus2,
  Flame,
  LogOut,
  Search,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SKILL_CATEGORIES, type SkillCategory } from "@/types/database";
import type { SkillWithAuthor } from "@/lib/skills";
import { Sidebar } from "@/components/Sidebar";
import { SkillCard } from "@/components/SkillCard";
import { useAuth } from "@/components/AuthProvider";
import { MenuModal, type MenuModalItem } from "@/components/MenuModal";
import { SearchCommandModal } from "@/components/SearchCommandModal";

interface GalleryClientProps {
  skills: SkillWithAuthor[];
  loadError: string | null;
}

type FeedSort = "latest" | "trending";
type TrendingPeriod = "day" | "week" | "month";

const PAGE_SIZE = 12;

function parseCategory(value: string | null): SkillCategory | "All" {
  if (!value) return "All";
  return SKILL_CATEGORIES.includes(value as SkillCategory)
    ? (value as SkillCategory)
    : "All";
}

function parseSort(value: string | null): FeedSort {
  return value === "trending" ? "trending" : "latest";
}

function parsePeriod(value: string | null): TrendingPeriod {
  if (value === "day" || value === "week" || value === "month") return value;
  return "week";
}

function formatPillLabel(value: string): string {
  const spaced = value.replace(/-/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

const PERIOD_MS: Record<TrendingPeriod, number> = {
  day: 24 * 60 * 60 * 1000,
  week: 7 * 24 * 60 * 60 * 1000,
  month: 30 * 24 * 60 * 60 * 1000,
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
  const query = searchParams.get("q") ?? "";

  const [items, setItems] = useState<SkillWithAuthor[]>(initialSkills);
  const [hasMore, setHasMore] = useState(initialSkills.length >= PAGE_SIZE);
  const [loadingMore, setLoadingMore] = useState(false);

  const [notice, setNotice] = useState<string | null>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const loadingRef = useRef(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setNowMs(Date.now()));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const { user, profile, loading: authLoading, openAuthDialog, signOut } =
    useAuth();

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
  }) {
    const nextCat = opts.nextCategory ?? category;
    const nextQ = opts.nextQuery ?? query;
    const nextTag = opts.nextTag ?? subTag;
    const nextSort = opts.nextSort ?? sort;
    const nextPeriod = opts.nextPeriod ?? period;

    const params = new URLSearchParams();
    if (nextCat !== "All") {
      params.set("category", nextCat);
      if (nextTag !== "All") params.set("tag", nextTag);
    } else if (nextSort === "trending") {
      params.set("sort", "trending");
      params.set("period", nextPeriod);
    }

    const trimmed = nextQ.trim();
    if (trimmed) params.set("q", trimmed);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function handleSelectCategory(nextCategory: SkillCategory | "All") {
    updateUrl({ nextCategory, nextTag: "All", nextSort: "latest" });
  }

  function handleSelectSubTag(nextTag: string) {
    updateUrl({ nextTag });
  }

  function handleSelectSort(nextSort: FeedSort) {
    updateUrl({ nextCategory: "All", nextSort, nextPeriod: period });
  }

  function handleSelectPeriod(nextPeriod: TrendingPeriod) {
    updateUrl({ nextCategory: "All", nextSort: "trending", nextPeriod });
  }

  function handleQueryChange(nextQuery: string) {
    updateUrl({ nextQuery });
  }

  function clearFilters() {
    updateUrl({
      nextCategory: "All",
      nextQuery: "",
      nextTag: "All",
      nextSort: "latest",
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

  // Observe bottom sentinel to auto-load more skills from /api/skills when scrolling
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore) return;

    const currentOffset = items.length;
    const currentCategory = category;
    const currentSubTag = subTag;
    const currentQuery = query.trim();

    async function loadNextPage() {
      if (loadingRef.current) return;
      loadingRef.current = true;
      setLoadingMore(true);

      try {
        const params = new URLSearchParams({
          offset: String(currentOffset),
          limit: String(PAGE_SIZE),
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
          void loadNextPage();
        }
      },
      { rootMargin: "320px 0px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, items.length, category, subTag, query]);

  // Derive sub-category pills from tags of skills in the active category
  const subCategoryPills: string[] = [];
  if (category !== "All") {
    const seen = new Set<string>();
    for (const skill of items) {
      if (skill.category !== category) continue;
      for (const raw of skill.tags) {
        const tag = raw.trim().toLowerCase();
        if (!tag || tag === "sample") continue;
        seen.add(tag);
      }
    }
    subCategoryPills.push("All", ...Array.from(seen).sort());
  }

  const activeSubTag =
    category !== "All" && subCategoryPills.includes(subTag.toLowerCase())
      ? subTag.toLowerCase()
      : "All";

  const q = query.trim().toLowerCase();
  const baseFiltered = items.filter((skill) => {
    if (category !== "All" && skill.category !== category) {
      return false;
    }
    if (
      category !== "All" &&
      activeSubTag !== "All" &&
      !skill.tags.some((t) => t.trim().toLowerCase() === activeSubTag)
    ) {
      return false;
    }
    if (!q) return true;
    const inTitle = skill.title.toLowerCase().includes(q);
    const inDesc = skill.description.toLowerCase().includes(q);
    const inTags = skill.tags.some((tag) => tag.toLowerCase().includes(q));
    return inTitle || inDesc || inTags;
  });

  // When in All skills -> Trending, filter by Day / Week / Month and sort by likes desc
  const filteredSkills =
    category === "All" && sort === "trending"
      ? (() => {
          const cutoff = nowMs !== null ? nowMs - PERIOD_MS[period] : 0;
          const inWindow =
            nowMs !== null
              ? baseFiltered.filter((s) => {
                  const ts = Date.parse(s.created_at);
                  return Number.isNaN(ts) || ts >= cutoff;
                })
              : baseFiltered;
          const pool = inWindow.length > 0 ? inWindow : baseFiltered;
          return [...pool].sort((a, b) => b.like_count - a.like_count);
        })()
      : baseFiltered;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Sidebar
        activeCategory={category}
        activePage="gallery"
        onSelectCategory={handleSelectCategory}
        onNotice={showNotice}
      />

      <main className="lg:pl-[224px]">
        {/* Sticky top bar at z-30 so user MenuModal always floats above card actions (z-10) */}
        <div className="sticky top-14 z-30 border-b border-border bg-background/95 backdrop-blur-md lg:top-0 lg:h-16">
          <div className="flex h-full flex-col justify-center gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-6 lg:py-0">
            <div
              role="tablist"
              aria-label={
                category === "All"
                  ? "Browse feed or trending"
                  : `Filter ${category} sub-categories`
              }
              className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:overflow-visible sm:px-0 sm:pb-0"
            >
              {category === "All" ? (
                <>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={sort === "latest"}
                    onClick={() => handleSelectSort("latest")}
                    className={`pressable shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                      sort === "latest"
                        ? "bg-chip-active-bg text-chip-active-fg"
                        : "bg-surface text-foreground/85 hover:bg-surface-hover hover:text-foreground"
                    }`}
                  >
                    Latest
                  </button>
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
                      className="ml-1 inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-surface p-0.5"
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
                </>
              ) : (
                subCategoryPills.map((tag) => {
                  const selected = activeSubTag === tag;
                  const label =
                    tag === "All" ? `All ${category}` : formatPillLabel(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => handleSelectSubTag(tag)}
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

            <div className="flex w-full shrink-0 items-center gap-2.5 sm:w-auto">
              <div className="relative min-w-0 flex-1 sm:w-[236px] sm:flex-none md:w-[264px]">
                <Search
                  size={15}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => handleQueryChange(e.target.value)}
                  placeholder="Search skills"
                  aria-label="Search skills by title, description, or tags (Ctrl+S)"
                  className="w-full rounded-[10px] border border-border bg-surface py-1.5 pr-16 pl-9 text-[14px] text-foreground placeholder:text-muted focus:bg-surface-hover focus:outline-2 focus:outline-offset-0 focus:outline-primary/40"
                />
                {!query && (
                  <button
                    type="button"
                    onClick={() => setCommandOpen(true)}
                    title="Open command search (Ctrl+S)"
                    className="absolute top-1/2 right-2 hidden -translate-y-1/2 items-center rounded-[6px] border border-border bg-background px-1.5 py-0.5 font-sans text-[11px] font-medium text-muted hover:text-foreground sm:inline-flex"
                  >
                    Ctrl+S
                  </button>
                )}
              </div>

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
                          onSelect: () =>
                            showNotice("Submissions open in Phase 7."),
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
                                onSelect: () =>
                                  showNotice("Admin queue opens in Phase 7."),
                              },
                            ]
                          : []),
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
                  onClick={() => openAuthDialog()}
                  className="btn-primary shrink-0 px-4 py-1.5 text-[13.5px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Sign up
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Gallery content with exact 12px gaps between cards */}
        <div className="px-4 py-4 sm:px-6 lg:px-6">
          {loadError ? (
            <div className="rounded-[12px] bg-surface px-6 py-12 text-center">
              <p className="text-[15px] font-medium text-foreground">
                Could not load skills
              </p>
              <p className="mt-1 text-[14px] text-muted">{loadError}</p>
            </div>
          ) : filteredSkills.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-[12px] bg-surface px-6 py-16 text-center"
            >
              <p className="text-[15px] text-foreground">
                No skills match. Try another word or category.
              </p>
              {(category !== "All" || query.trim() !== "") && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="btn-primary mt-4 inline-flex items-center px-4 py-2 text-[13px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Clear filters
                </button>
              )}
            </motion.div>
          ) : (
            <>
              <section
                aria-label="Skills gallery"
                className="columns-1 gap-3 sm:columns-2 lg:columns-3 2xl:columns-4"
              >
                {filteredSkills.map((skill, index) => (
                  <SkillCard
                    key={skill.id}
                    skill={skill}
                    index={index}
                    onNotice={showNotice}
                  />
                ))}
              </section>

              {/* Infinite scroll sentinel */}
              <div
                ref={sentinelRef}
                className="flex h-16 items-center justify-center"
              >
                {loadingMore && (
                  <p className="text-[13px] text-muted">Loading more skills…</p>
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
        onSelectAll={() => handleSelectSort("latest")}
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

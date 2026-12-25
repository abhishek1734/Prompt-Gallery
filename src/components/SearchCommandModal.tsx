"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  Bookmark,
  Clock,
  Compass,
  Flame,
  Globe,
  Info,
  Loader2,
  Search,
  SlidersHorizontal,
  Sparkles,
  SunMoon,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { SkillWithAuthor } from "@/lib/skills";
import { useSettings } from "@/components/SettingsProvider";
import { useMenuSound } from "@/lib/sound";
import { SearchResultsSkeleton } from "@/components/Skeletons";
import {
  addRecentSearch,
  clearRecentSearches,
  getAutocompleteSuggestion,
  getRecentSearches,
  removeRecentSearch,
} from "@/lib/search-history";

interface SearchCommandModalProps {
  open: boolean;
  onClose: () => void;
  skills: SkillWithAuthor[];
  initialQuery?: string;
  onSelectTrending: () => void;
  onSelectAll: () => void;
}

interface SmartSearchSkill {
  id: string;
  title: string;
  slug: string;
  category: string;
  description: string;
  installs: number;
  source_repo: string | null;
  author_name?: string | null;
}

interface SmartSearchResponse {
  query: string;
  summary: string;
  mode: "ai" | "smart";
  categories: string[];
  keywords: string[];
  skills: SmartSearchSkill[];
  webSearchLinks?: {
    google: string;
    skillsSh: string;
    github: string;
  };
}

interface CommandEntry {
  id: string;
  section: "SKILLS" | "ACTIONS";
  label: string;
  creator?: string;
  subtitle?: string;
  icon: React.ReactNode;
  run: () => void;
}

export function SearchCommandModal({
  open,
  onClose,
  skills,
  initialQuery = "",
  onSelectTrending,
  onSelectAll,
}: SearchCommandModalProps) {
  const router = useRouter();
  const { showCardLabels, toggleCardLabels } = useSettings();
  const [search, setSearch] = useState(initialQuery);
  const [activeIndex, setActiveIndex] = useState(0);
  const [smartResult, setSmartResult] = useState<SmartSearchResponse | null>(
    null
  );
  const [smartLoading, setSmartLoading] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);
  useMenuSound(open);

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      setSearch(initialQuery);
      setActiveIndex(0);
      setSmartResult(null);
      setRecentSearches(getRecentSearches());
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, initialQuery]);

  const q = search.trim().toLowerCase();

  // Debounced server-side smart/AI search across the full catalog
  useEffect(() => {
    if (!open) return;
    const trimmed = search.trim();
    if (trimmed.length < 2) {
      const frame = window.requestAnimationFrame(() => {
        setSmartResult(null);
        setSmartLoading(false);
      });
      return () => window.cancelAnimationFrame(frame);
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSmartLoading(true);
      try {
        const res = await fetch("/api/search/smart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: trimmed }),
          signal: controller.signal,
        });
        if (!res.ok) {
          setSmartLoading(false);
          return;
        }
        const data = (await res.json()) as SmartSearchResponse;
        setSmartResult(data);
        if (data.skills && data.skills.length > 0) {
          setRecentSearches(addRecentSearch(trimmed));
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setSmartResult(null);
        }
      } finally {
        setSmartLoading(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, search]);

  const localMatchingSkills = useMemo(() => {
    return skills
      .filter((skill) => {
        if (!q) return true;
        return (
          skill.title.toLowerCase().includes(q) ||
          skill.description.toLowerCase().includes(q) ||
          skill.category.toLowerCase().includes(q) ||
          skill.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .slice(0, 6);
  }, [skills, q]);

  const displayedSkills = useMemo(() => {
    if (q.length >= 2 && smartResult && smartResult.query.toLowerCase() === q) {
      return smartResult.skills;
    }
    return localMatchingSkills.map((s) => ({
      id: s.id,
      title: s.title,
      slug: s.slug,
      category: s.category,
      description: s.summary || s.description,
      installs: s.installs ?? 0,
      source_repo: s.source_repo ?? null,
      author_name: s.author_name || s.author?.name || null,
    }));
  }, [q, smartResult, localMatchingSkills]);

  const actions: CommandEntry[] = useMemo(() => {
    function toggleTheme() {
      const attr = document.documentElement.getAttribute("data-theme");
      const isDark =
        attr === "dark" ||
        (!attr && window.matchMedia("(prefers-color-scheme: dark)").matches);
      const next = isDark ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try {
        localStorage.setItem("pg-theme", next);
      } catch {
        // Ignore
      }
    }

    return [
      {
        id: "action-all",
        section: "ACTIONS",
        label: "Browse all skills",
        icon: <Compass size={16} strokeWidth={1.75} aria-hidden="true" />,
        run: () => {
          onSelectAll();
          onClose();
        },
      },
      {
        id: "action-trending",
        section: "ACTIONS",
        label: "View trending skills",
        icon: <Flame size={16} strokeWidth={1.75} aria-hidden="true" />,
        run: () => {
          onSelectTrending();
          onClose();
        },
      },
      {
        id: "action-library",
        section: "ACTIONS",
        label: "Open library",
        icon: <Bookmark size={16} strokeWidth={1.75} aria-hidden="true" />,
        run: () => {
          onClose();
          router.push("/library");
        },
      },
      {
        id: "action-card-details",
        section: "ACTIONS",
        label: showCardLabels ? "Hide card details" : "Show card details",
        icon: (
          <SlidersHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />
        ),
        run: () => {
          toggleCardLabels();
          onClose();
        },
      },
      {
        id: "action-theme",
        section: "ACTIONS",
        label: "Customize appearance",
        icon: <SunMoon size={16} strokeWidth={1.75} aria-hidden="true" />,
        run: () => {
          toggleTheme();
          onClose();
        },
      },
      {
        id: "action-about",
        section: "ACTIONS",
        label: "About Skills Gallery",
        icon: <Info size={16} strokeWidth={1.75} aria-hidden="true" />,
        run: () => {
          onClose();
          router.push("/about");
        },
      },
    ];
  }, [
    onSelectAll,
    onSelectTrending,
    onClose,
    router,
    showCardLabels,
    toggleCardLabels,
  ]);

  const skillEntries: CommandEntry[] = useMemo(
    () =>
      displayedSkills.map((skill) => {
        const repoOwner = skill.source_repo?.split("/")[0]?.trim();
        const creator = repoOwner || skill.author_name?.trim() || undefined;
        return {
          id: `skill-${skill.id}`,
          section: "SKILLS" as const,
          label: skill.title,
          creator,
          subtitle: skill.category,
          icon: <Sparkles size={15} strokeWidth={1.75} aria-hidden="true" />,
          run: () => {
            onClose();
            router.push(`/skills/${skill.slug}`);
          },
        };
      }),
    [displayedSkills, onClose, router]
  );

  const filteredActions = useMemo(
    () =>
      q ? actions.filter((a) => a.label.toLowerCase().includes(q)) : actions,
    [actions, q]
  );

  const entries = useMemo(
    () => [...skillEntries, ...filteredActions],
    [skillEntries, filteredActions]
  );

  const safeIndex =
    entries.length > 0 ? Math.min(activeIndex, entries.length - 1) : 0;

  const autocompleteSuggestion = useMemo(() => {
    if (search.length === 0) return null;
    return getAutocompleteSuggestion(search, [
      ...recentSearches,
      ...(smartResult?.skills ?? []).flatMap((s) => [s.title, s.slug]),
      ...(smartResult?.keywords ?? []),
      ...skills.flatMap((s) => [s.title, s.slug, s.author_name ?? "", ...s.tags]),
    ]);
  }, [search, recentSearches, smartResult, skills]);

  useEffect(() => {
    if (!open) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (
        autocompleteSuggestion &&
        (e.key === "Tab" ||
          (e.key === "ArrowRight" &&
            inputRef.current &&
            inputRef.current.selectionStart === search.length))
      ) {
        e.preventDefault();
        setSearch(autocompleteSuggestion);
        setActiveIndex(0);
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) =>
          entries.length > 0 ? (prev + 1) % entries.length : 0
        );
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) =>
          entries.length > 0
            ? (prev - 1 + entries.length) % entries.length
            : 0
        );
        return;
      }
      if (e.key === "Enter" && !e.repeat && !smartLoading && entries[safeIndex]) {
        e.preventDefault();
        const trimmed = search.trim();
        if (trimmed.length >= 2) {
          setRecentSearches(addRecentSearch(trimmed));
        }
        entries[safeIndex].run();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    open,
    onClose,
    entries,
    safeIndex,
    smartLoading,
    autocompleteSuggestion,
    search,
  ]);

  const trimmedQuery = search.trim();
  const webLinks = smartResult?.webSearchLinks ?? {
    google: `https://www.google.com/search?q=${encodeURIComponent(`${trimmedQuery} AI skill SKILL.md`)}`,
    skillsSh: `https://www.skills.sh/?q=${encodeURIComponent(trimmedQuery)}`,
    github: `https://github.com/search?q=${encodeURIComponent(`${trimmedQuery} SKILL.md`)}&type=repositories`,
  };

  const activeSmartMatch =
    q.length >= 2 && smartResult && smartResult.query.toLowerCase() === q
      ? smartResult
      : null;

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Search skills or ask AI"
          className="fixed inset-0 z-50 flex items-start justify-center px-3 pt-[7vh] sm:px-4 sm:pt-[12vh]"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/35 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -4 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            className="menu-modal relative z-10 w-full max-w-[560px] overflow-hidden"
          >
            {/* Top search input */}
            <div className="flex items-center gap-3 border-b border-border px-4 py-3.5">
              {smartLoading ? (
                <Loader2
                  size={17}
                  className="shrink-0 animate-spin text-primary"
                  aria-hidden="true"
                />
              ) : (
                <Search
                  size={17}
                  strokeWidth={1.75}
                  className="shrink-0 text-muted"
                  aria-hidden="true"
                />
              )}
              <div className="relative min-w-0 flex-1">
                {autocompleteSuggestion && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center overflow-hidden text-[15px] whitespace-pre"
                  >
                    <span className="invisible">{search}</span>
                    <span className="truncate text-muted/55">
                      {autocompleteSuggestion.slice(search.length)}
                    </span>
                  </div>
                )}
                <input
                  ref={inputRef}
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setActiveIndex(0);
                  }}
                  placeholder="Describe a skill (e.g. ui/ux design skill) or run a command..."
                  aria-label="Describe a skill or run a command"
                  className="relative z-[1] w-full bg-transparent text-[15px] text-foreground placeholder:text-muted focus:outline-none"
                />
              </div>
              {autocompleteSuggestion && (
                <span className="hidden rounded-[6px] border border-border bg-surface px-1.5 py-0.5 text-[10.5px] font-medium text-muted sm:inline-flex">
                  Tab
                </span>
              )}
              <button
                type="button"
                onClick={onClose}
                className="rounded-[6px] border border-border bg-background px-2 py-0.5 text-[11.5px] font-medium text-muted hover:text-foreground"
              >
                esc
              </button>
            </div>

            {/* Smart AI intent summary bar */}
            {activeSmartMatch && (
              <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-primary/5 px-4 py-2 text-[12.5px]">
                <span className="inline-flex min-w-0 items-center gap-1.5 text-foreground/90">
                  <Sparkles
                    size={13}
                    strokeWidth={2}
                    className="shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span className="truncate">{activeSmartMatch.summary}</span>
                </span>
                <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary">
                  {activeSmartMatch.mode === "ai"
                    ? "AI search"
                    : "Smart search"}
                </span>
              </div>
            )}

            {/* Scrollable results list */}
            <div className="max-h-[58vh] overflow-y-auto p-2">
              {!q && recentSearches.length > 0 && (
                <div className="mb-2 border-b border-border/70 pb-2">
                  <div className="flex items-center justify-between px-3 py-1.5">
                    <span className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                      Recent searches
                    </span>
                    <button
                      type="button"
                      onClick={() => setRecentSearches(clearRecentSearches())}
                      className="text-[11px] font-medium text-muted hover:text-foreground"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="space-y-0.5">
                    {recentSearches.slice(0, 5).map((term) => (
                      <div key={term} className="group flex items-center">
                        <button
                          type="button"
                          onClick={() => {
                            setRecentSearches(addRecentSearch(term));
                            setSearch(term);
                            setActiveIndex(0);
                            inputRef.current?.focus();
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-[13.5px] text-foreground/90 hover:bg-surface-hover"
                        >
                          <Clock
                            size={14}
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
                          className="mr-1.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted opacity-0 transition-opacity hover:bg-surface-hover hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100"
                        >
                          <X
                            size={13}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {smartLoading && (
                <div className="pb-1">
                  <p className="px-3 py-1.5 text-[11px] font-semibold tracking-wider text-muted uppercase">
                    Searching skills
                  </p>
                  <SearchResultsSkeleton rows={4} />
                </div>
              )}

              {!smartLoading && skillEntries.length > 0 && (
                <div className="pb-1">
                  <p className="px-3 py-1.5 text-[11px] font-semibold tracking-wider text-muted uppercase">
                    {activeSmartMatch
                      ? "Suggested skills"
                      : q
                        ? "Skills"
                        : "Popular skills"}
                  </p>
                  {skillEntries.map((entry, idx) => {
                    const isActive = idx === safeIndex;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={entry.run}
                        className={`flex w-full items-center justify-between gap-3 rounded-[12px] px-3 py-2.5 text-left text-[14.5px] transition-colors ${
                          isActive
                            ? "bg-surface-hover text-foreground"
                            : "text-foreground/90 hover:bg-surface-hover/60"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center text-muted">
                            {entry.icon}
                          </span>
                          <span className="flex min-w-0 flex-col leading-tight">
                            <span className="truncate font-medium">
                              {entry.label}
                            </span>
                            {entry.creator && (
                              <span className="truncate text-[11.5px] text-muted">
                                by {entry.creator}
                              </span>
                            )}
                          </span>
                        </span>
                        {entry.subtitle && (
                          <span className="shrink-0 text-[12.5px] text-muted">
                            {entry.subtitle}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Empty state with prominent web search fallback */}
              {q.length >= 2 && skillEntries.length === 0 && !smartLoading && (
                <div className="mx-1 my-2 rounded-[12px] border border-border bg-surface/60 p-4 text-center">
                  <p className="text-[14px] font-medium text-foreground">
                    No matching skills on Skills Gallery yet
                  </p>
                  <p className="mt-1 text-[13px] text-muted">
                    Try searching the web for &ldquo;{trimmedQuery}&rdquo;
                  </p>
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                    <a
                      href={webLinks.google}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium"
                    >
                      <Globe size={13} strokeWidth={1.75} aria-hidden="true" />
                      <span>Search Google</span>
                      <ArrowUpRight size={13} strokeWidth={1.75} aria-hidden="true" />
                    </a>
                    <a
                      href={webLinks.skillsSh}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-secondary inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium"
                    >
                      <span>skills.sh</span>
                      <ArrowUpRight size={13} strokeWidth={1.75} aria-hidden="true" />
                    </a>
                    <a
                      href={webLinks.github}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-secondary inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium"
                    >
                      <span>GitHub</span>
                      <ArrowUpRight size={13} strokeWidth={1.75} aria-hidden="true" />
                    </a>
                  </div>
                </div>
              )}

              {filteredActions.length > 0 && (
                <div className={skillEntries.length > 0 ? "pt-1" : ""}>
                  <p className="px-3 py-1.5 text-[11px] font-semibold tracking-wider text-muted uppercase">
                    Actions
                  </p>
                  {filteredActions.map((entry, idx) => {
                    const flatIdx = skillEntries.length + idx;
                    const isActive = flatIdx === safeIndex;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(flatIdx)}
                        onClick={entry.run}
                        className={`flex w-full items-center gap-3 rounded-[12px] px-3 py-2.5 text-left text-[14.5px] transition-colors ${
                          isActive
                            ? "bg-surface-hover text-foreground"
                            : "text-foreground/90 hover:bg-surface-hover/60"
                        }`}
                      >
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center text-muted">
                          {entry.icon}
                        </span>
                        <span className="truncate">{entry.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Subtle "Search the web" footer whenever user typed a query and got results */}
              {q.length >= 2 && skillEntries.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 px-3 pt-2.5 pb-1 text-[12.5px] text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <Globe size={13} strokeWidth={1.75} aria-hidden="true" />
                    <span>Not finding what you need?</span>
                  </span>
                  <div className="flex items-center gap-2.5">
                    <a
                      href={webLinks.google}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-primary"
                    >
                      <span>Search web</span>
                      <ArrowUpRight size={12} strokeWidth={1.75} aria-hidden="true" />
                    </a>
                    <a
                      href={webLinks.skillsSh}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-primary"
                    >
                      <span>skills.sh</span>
                      <ArrowUpRight size={12} strokeWidth={1.75} aria-hidden="true" />
                    </a>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

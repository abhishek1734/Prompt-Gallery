"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Bookmark,
  Compass,
  Flame,
  Info,
  Search,
  SlidersHorizontal,
  Sparkles,
  SunMoon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { SkillWithAuthor } from "@/lib/skills";
import { useSettings } from "@/components/SettingsProvider";
import { useMenuSound } from "@/lib/sound";

interface SearchCommandModalProps {
  open: boolean;
  onClose: () => void;
  skills: SkillWithAuthor[];
  initialQuery?: string;
  onSelectTrending: () => void;
  onSelectAll: () => void;
}

interface CommandEntry {
  id: string;
  section: "SKILLS" | "ACTIONS";
  label: string;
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
  const inputRef = useRef<HTMLInputElement | null>(null);
  useMenuSound(open);

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      setSearch(initialQuery);
      setActiveIndex(0);
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, initialQuery]);

  const q = search.trim().toLowerCase();

  const matchingSkills = skills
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

  const actions: CommandEntry[] = [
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
      icon: <SlidersHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />,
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

  const skillEntries: CommandEntry[] = matchingSkills.map((skill) => ({
    id: `skill-${skill.id}`,
    section: "SKILLS",
    label: skill.title,
    subtitle: skill.category,
    icon: <Sparkles size={15} strokeWidth={1.75} aria-hidden="true" />,
    run: () => {
      onClose();
      router.push(`/skills/${skill.slug}`);
    },
  }));

  const filteredActions = q
    ? actions.filter((a) => a.label.toLowerCase().includes(q))
    : actions;

  const entries = [...skillEntries, ...filteredActions];
  const safeIndex =
    entries.length > 0 ? Math.min(activeIndex, entries.length - 1) : 0;

  useEffect(() => {
    if (!open) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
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
      if (e.key === "Enter" && entries[safeIndex]) {
        e.preventDefault();
        entries[safeIndex].run();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, entries, safeIndex]);

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Search skills or run a command"
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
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
            className="menu-modal relative z-10 w-full max-w-[540px] overflow-hidden"
          >
            {/* Top search input matching reference */}
            <div className="flex items-center gap-3 border-b border-border px-4 py-3.5">
              <Search
                size={17}
                strokeWidth={1.75}
                className="shrink-0 text-muted"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setActiveIndex(0);
                }}
                placeholder="Search skills or run a command..."
                aria-label="Search skills or run a command"
                className="min-w-0 flex-1 bg-transparent text-[15px] text-foreground placeholder:text-muted focus:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                className="rounded-[6px] border border-border bg-background px-2 py-0.5 text-[11.5px] font-medium text-muted hover:text-foreground"
              >
                esc
              </button>
            </div>

            {/* Scrollable results list */}
            <div className="max-h-[58vh] overflow-y-auto p-2">
              {entries.length === 0 ? (
                <p className="px-3 py-8 text-center text-[14px] text-muted">
                  No skills or actions match.
                </p>
              ) : (
                <>
                  {skillEntries.length > 0 && (
                    <div className="pb-1">
                      <p className="px-3 py-1.5 text-[11px] font-semibold tracking-wider text-muted uppercase">
                        Skills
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
                              <span className="truncate font-medium">
                                {entry.label}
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
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

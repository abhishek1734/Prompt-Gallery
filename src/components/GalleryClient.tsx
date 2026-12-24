"use client";

import { useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SKILL_CATEGORIES, type SkillCategory } from "@/types/database";
import type { SkillWithAuthor } from "@/lib/skills";
import { Sidebar } from "@/components/Sidebar";
import { SkillCard } from "@/components/SkillCard";

interface GalleryClientProps {
  skills: SkillWithAuthor[];
  loadError: string | null;
}

const ALL_CHIPS: Array<SkillCategory | "All"> = ["All", ...SKILL_CATEGORIES];

function parseCategory(value: string | null): SkillCategory | "All" {
  if (!value) return "All";
  return SKILL_CATEGORIES.includes(value as SkillCategory)
    ? (value as SkillCategory)
    : "All";
}

function formatPillLabel(value: string): string {
  const spaced = value.replace(/-/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export function GalleryClient({ skills, loadError }: GalleryClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const category = parseCategory(searchParams.get("category"));
  const subTag = searchParams.get("tag") ?? "All";
  const query = searchParams.get("q") ?? "";

  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  function showNotice(message: string) {
    setNotice(message);
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
    }, 2600);
  }

  function updateUrl(
    nextCategory: SkillCategory | "All",
    nextQuery: string,
    nextTag = "All"
  ) {
    const params = new URLSearchParams();
    if (nextCategory !== "All") {
      params.set("category", nextCategory);
      if (nextTag !== "All") params.set("tag", nextTag);
    }
    const trimmed = nextQuery.trim();
    if (trimmed) params.set("q", trimmed);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function handleSelectCategory(nextCategory: SkillCategory | "All") {
    // Switching categories resets the active sub-category tag filter
    updateUrl(nextCategory, query, "All");
  }

  function handleSelectSubTag(nextTag: string) {
    updateUrl(category, query, nextTag);
  }

  function handleQueryChange(nextQuery: string) {
    updateUrl(category, nextQuery, subTag);
  }

  function clearFilters() {
    updateUrl("All", "", "All");
  }

  // Derive sub-category pills from tags of skills in the active category
  const subCategoryPills: string[] = [];
  if (category !== "All") {
    const seen = new Set<string>();
    for (const skill of skills) {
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
  const filteredSkills = skills.filter((skill) => {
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

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Sidebar
        activeCategory={category}
        activePage="gallery"
        onSelectCategory={handleSelectCategory}
        onNotice={showNotice}
      />

      <main className="lg:pl-[224px]">
        <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
          {/* Top toolbar: category chips (All) or sub-category pills (category) + search + Sign up */}
          <div className="flex flex-col gap-3 pb-6 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="tablist"
              aria-label={
                category === "All"
                  ? "Filter by category"
                  : `Filter ${category} sub-categories`
              }
              className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
            >
              {category === "All"
                ? ALL_CHIPS.map((chip) => {
                    const selected = category === chip;
                    return (
                      <button
                        key={chip}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => handleSelectCategory(chip)}
                        className={`pressable shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${
                          selected
                            ? "bg-chip-active-bg text-chip-active-fg"
                            : "bg-surface text-foreground/85 hover:bg-surface-hover hover:text-foreground"
                        }`}
                      >
                        {chip}
                      </button>
                    );
                  })
                : subCategoryPills.map((tag) => {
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
                        className={`pressable shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${
                          selected
                            ? "bg-chip-active-bg text-chip-active-fg"
                            : "bg-surface text-foreground/85 hover:bg-surface-hover hover:text-foreground"
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
            </div>

            <div className="flex w-full shrink-0 items-center gap-2.5 sm:w-auto">
              <div className="relative min-w-0 flex-1 sm:w-[220px] sm:flex-none md:w-[248px]">
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => handleQueryChange(e.target.value)}
                  placeholder="Search skills"
                  aria-label="Search skills by title, description, or tags"
                  className="w-full rounded-full bg-surface py-1.5 pr-4 pl-9 text-[14px] text-foreground placeholder:text-muted focus:bg-surface-hover focus:outline-2 focus:outline-offset-0 focus:outline-foreground/30"
                />
              </div>

              <button
                type="button"
                onClick={() =>
                  showNotice("Google and GitHub sign-in arrive in Phase 5.")
                }
                className="pressable shrink-0 rounded-full bg-chip-active-bg px-4 py-1.5 text-[13px] font-medium text-chip-active-fg hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
              >
                Sign up
              </button>
            </div>
          </div>

          {loadError ? (
            <div className="rounded-[12px] bg-surface px-6 py-12 text-center">
              <p className="text-[15px] font-medium text-foreground">
                Could not load skills
              </p>
              <p className="mt-1 text-[14px] text-muted">{loadError}</p>
            </div>
          ) : filteredSkills.length === 0 ? (
            <div className="rounded-[12px] bg-surface px-6 py-16 text-center">
              <p className="text-[15px] text-foreground">
                No skills match. Try another word or category.
              </p>
              {(category !== "All" || query.trim() !== "") && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="pressable mt-4 inline-flex items-center rounded-full bg-chip-active-bg px-4 py-2 text-[13px] font-medium text-chip-active-fg hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <section
              aria-label="Skills gallery"
              className="columns-1 gap-4 sm:columns-2 lg:columns-3 2xl:columns-4"
            >
              {filteredSkills.map((skill) => (
                <SkillCard key={skill.id} skill={skill} onNotice={showNotice} />
              ))}
            </section>
          )}
        </div>
      </main>

      {/* Lightweight live region notice */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-4 z-50 rounded-full bg-foreground px-4 py-2 text-[13px] font-medium text-background"
        >
          {notice}
        </div>
      )}
    </div>
  );
}

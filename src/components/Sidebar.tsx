"use client";

import {
  Bookmark,
  Compass,
  FilePlus2,
  Info,
  Menu,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SKILL_CATEGORIES, type SkillCategory } from "@/types/database";
import { ThemeToggle } from "@/components/ThemeToggle";

interface SidebarProps {
  activeCategory: SkillCategory | "All";
  activePage?: "gallery" | "about" | "detail";
  onSelectCategory: (category: SkillCategory | "All") => void;
  onNotice?: (message: string) => void;
}

/** Keep the existing 2x2 masonry logo icon unchanged. */
function LogoMark() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden="true"
      className="shrink-0 text-primary"
    >
      <rect x="2" y="2" width="7" height="9" rx="2" />
      <rect x="11" y="2" width="7" height="5" rx="2" opacity="0.45" />
      <rect x="11" y="9" width="7" height="9" rx="2" />
      <rect x="2" y="13" width="7" height="5" rx="2" opacity="0.45" />
    </svg>
  );
}

function NavContent({
  activeCategory,
  activePage = "gallery",
  onSelectCategory,
  onNotice,
  onCloseMobile,
}: SidebarProps & { onCloseMobile?: () => void }) {
  function pickCategory(category: SkillCategory | "All") {
    onSelectCategory(category);
    onCloseMobile?.();
  }

  function comingSoon(label: string) {
    onCloseMobile?.();
    onNotice?.(label);
  }

  return (
    <div className="flex h-full flex-col justify-between px-4 py-5">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <button
            type="button"
            onClick={() => pickCategory("All")}
            className="pressable inline-flex items-center gap-2.5 text-left text-[15px] font-medium tracking-tight text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <LogoMark />
            <span>Skills Gallery</span>
          </button>
          <div className="hidden lg:block">
            <ThemeToggle />
          </div>
        </div>

        <nav aria-label="Browse categories" className="space-y-0.5">
          <p className="px-2 pb-1.5 text-[12px] font-medium text-muted">
            Browse
          </p>
          <button
            type="button"
            onClick={() => pickCategory("All")}
            aria-current={
              activePage === "gallery" && activeCategory === "All"
                ? "true"
                : undefined
            }
            className={`pressable flex w-full items-center gap-2.5 rounded-[12px] px-2.5 py-1.5 text-left text-[14px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              activePage === "gallery" && activeCategory === "All"
                ? "bg-surface font-medium text-primary"
                : "text-muted hover:bg-surface/80 hover:text-foreground"
            }`}
          >
            <Compass size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>All skills</span>
          </button>
          {SKILL_CATEGORIES.map((category) => {
            const selected =
              activePage === "gallery" && activeCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => pickCategory(category)}
                aria-current={selected ? "true" : undefined}
                className={`pressable flex w-full items-center rounded-[12px] px-2.5 py-1.5 text-left text-[14px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  selected
                    ? "bg-surface font-medium text-primary"
                    : "text-muted hover:bg-surface/80 hover:text-foreground"
                }`}
              >
                {category}
              </button>
            );
          })}
        </nav>

        <nav aria-label="Workspace" className="space-y-0.5 border-t border-border pt-4">
          <button
            type="button"
            onClick={() =>
              comingSoon("Library opens in Phases 5–6 once sign-in is wired.")
            }
            className="pressable flex w-full items-center gap-2.5 rounded-[12px] px-2.5 py-1.5 text-left text-[14px] text-muted hover:bg-surface/80 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Bookmark size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Library</span>
          </button>
          <button
            type="button"
            onClick={() => comingSoon("Skill submissions open in Phase 7.")}
            className="pressable flex w-full items-center gap-2.5 rounded-[12px] px-2.5 py-1.5 text-left text-[14px] text-muted hover:bg-surface/80 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <FilePlus2 size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Submit a skill</span>
          </button>
          <Link
            href="/about"
            onClick={() => onCloseMobile?.()}
            aria-current={activePage === "about" ? "page" : undefined}
            className={`pressable flex w-full items-center gap-2.5 rounded-[12px] px-2.5 py-1.5 text-left text-[14px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              activePage === "about"
                ? "bg-surface font-medium text-primary"
                : "text-muted hover:bg-surface/80 hover:text-foreground"
            }`}
          >
            <Info size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>About</span>
          </Link>
        </nav>
      </div>

      <div className="border-t border-border pt-4">
        <button
          type="button"
          onClick={() =>
            comingSoon("Google and GitHub sign-in arrive in Phase 5.")
          }
          className="btn-secondary flex w-full items-center justify-center rounded-full px-4 py-2 text-[14px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Sign in
        </button>
      </div>
    </div>
  );
}

export function Sidebar({
  activeCategory,
  activePage = "gallery",
  onSelectCategory,
  onNotice,
}: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  return (
    <>
      {/* Desktop fixed left sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-[224px] lg:flex-col lg:border-r lg:border-border lg:bg-background">
        <NavContent
          activeCategory={activeCategory}
          activePage={activePage}
          onSelectCategory={onSelectCategory}
          onNotice={onNotice}
        />
      </aside>

      {/* Mobile & tablet sticky top header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background/95 px-4 py-3 backdrop-blur-sm lg:hidden">
        <button
          type="button"
          onClick={() => onSelectCategory("All")}
          className="pressable inline-flex items-center gap-2 text-[15px] font-medium tracking-tight text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <LogoMark />
          <span>Skills Gallery</span>
        </button>

        <div className="flex items-center gap-1">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            aria-expanded={mobileOpen}
            className="pressable inline-flex h-8 w-8 items-center justify-center rounded-full text-foreground hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Menu size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/35 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 w-[264px] max-w-[82vw] border-r border-border bg-background">
            <div className="flex items-center justify-end px-4 pt-3">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="pressable inline-flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <X size={18} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
            <div className="h-[calc(100%-44px)] overflow-y-auto">
              <NavContent
                activeCategory={activeCategory}
                activePage={activePage}
                onSelectCategory={onSelectCategory}
                onNotice={onNotice}
                onCloseMobile={() => setMobileOpen(false)}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

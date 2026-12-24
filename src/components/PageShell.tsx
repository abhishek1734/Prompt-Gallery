"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Sidebar } from "@/components/Sidebar";
import type { SkillCategory } from "@/types/database";

interface PageShellProps {
  activeCategory?: SkillCategory | "All";
  activePage?: "gallery" | "about" | "detail" | "library" | "submit" | "admin";
  children: React.ReactNode;
}

export function PageShell({
  activeCategory = "All",
  activePage = "detail",
  children,
}: PageShellProps) {
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  function showNotice(message: string) {
    setNotice(message);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setNotice(null), 2600);
  }

  function handleSelectCategory(category: SkillCategory | "All") {
    router.push(category === "All" ? "/" : `/?category=${encodeURIComponent(category)}`);
  }

  return (
    <div className="min-h-screen bg-background text-foreground xl:px-[64px]">
      <Sidebar
        activeCategory={activeCategory}
        activePage={activePage}
        onSelectCategory={handleSelectCategory}
        onNotice={showNotice}
      />

      <main className="min-h-screen lg:pl-[224px] xl:border-r xl:border-border">
        {children}
      </main>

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

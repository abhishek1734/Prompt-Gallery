"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Bookmark, FilePlus2, Heart } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { PublicProfile, Skill } from "@/types/database";
import type { SkillWithAuthor } from "@/lib/skills";
import { useAuth } from "@/components/AuthProvider";
import { useInteractions } from "@/components/InteractionsProvider";
import { PageShell } from "@/components/PageShell";
import { SkillCard } from "@/components/SkillCard";

type LibraryTab = "saved" | "liked" | "submissions";

export function LibraryClient() {
  const { user, loading: authLoading, openAuthDialog } = useAuth();
  const { savedIds, likedIds } = useInteractions();

  const [tab, setTab] = useState<LibraryTab>("saved");
  const [savedSkills, setSavedSkills] = useState<SkillWithAuthor[]>([]);
  const [likedSkills, setLikedSkills] = useState<SkillWithAuthor[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  function showNotice(message: string) {
    setNotice(message);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setNotice(null), 2600);
  }

  useEffect(() => {
    let active = true;

    if (!user) {
      return;
    }

    const supabase = createClient();
    const userId = user.id;

    async function loadLibrary() {
      setLoadingData(true);
      setLoadError(null);

      try {
        const [savesRes, likesRes] = await Promise.all([
          supabase
            .from("saves")
            .select("skill_id, created_at")
            .eq("user_id", userId)
            .order("created_at", { ascending: false }),
          supabase
            .from("likes")
            .select("skill_id, created_at")
            .eq("user_id", userId)
            .order("created_at", { ascending: false }),
        ]);

        if (savesRes.error) throw savesRes.error;
        if (likesRes.error) throw likesRes.error;

        const saveOrder = ((savesRes.data ?? []) as Array<{ skill_id: string }>).map(
          (r) => r.skill_id
        );
        const likeOrder = ((likesRes.data ?? []) as Array<{ skill_id: string }>).map(
          (r) => r.skill_id
        );

        const allIds = Array.from(new Set([...saveOrder, ...likeOrder]));
        if (allIds.length === 0) {
          if (active) {
            setSavedSkills([]);
            setLikedSkills([]);
            setLoadingData(false);
          }
          return;
        }

        const { data: skillsData, error: skillsError } = await supabase
          .from("skills")
          .select("*")
          .in("id", allIds)
          .eq("status", "approved");

        if (skillsError) throw skillsError;

        const skillsList = (skillsData ?? []) as Skill[];
        const authorIds = Array.from(
          new Set(
            skillsList
              .map((s) => s.author_id)
              .filter((id): id is string => Boolean(id))
          )
        );

        const authorMap = new Map<
          string,
          Pick<PublicProfile, "name" | "avatar">
        >();
        if (authorIds.length > 0) {
          const { data: authorsData } = await supabase
            .from("public_profiles")
            .select("id, name, avatar")
            .in("id", authorIds);

          for (const a of (authorsData ?? []) as PublicProfile[]) {
            authorMap.set(a.id, { name: a.name, avatar: a.avatar });
          }
        }

        const skillById = new Map<string, SkillWithAuthor>();
        for (const s of skillsList) {
          skillById.set(s.id, {
            ...s,
            author: (s.author_id && authorMap.get(s.author_id)) || {
              name: s.is_sample ? "Skills Gallery" : "Community",
              avatar: null,
            },
          });
        }

        if (!active) return;
        setSavedSkills(
          saveOrder
            .map((id) => skillById.get(id))
            .filter((s): s is SkillWithAuthor => Boolean(s))
        );
        setLikedSkills(
          likeOrder
            .map((id) => skillById.get(id))
            .filter((s): s is SkillWithAuthor => Boolean(s))
        );
      } catch (err) {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : "Could not load library."
          );
        }
      } finally {
        if (active) setLoadingData(false);
      }
    }

    void loadLibrary();
    return () => {
      active = false;
    };
  }, [user]);

  const visibleSaved = savedSkills.filter((s) => savedIds.has(s.id));
  const visibleLiked = likedSkills.filter((s) => likedIds.has(s.id));
  const activeList = tab === "saved" ? visibleSaved : visibleLiked;

  return (
    <PageShell activePage="library">
      <div className="px-4 py-6 sm:px-8 md:px-12 lg:px-16 lg:py-8 xl:px-[112px]">
        <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-[24px] font-medium tracking-tight text-foreground">
              Library
            </h1>
            <p className="mt-1 text-[14px] text-muted">
              Your saved bookmarks and liked skills.
            </p>
          </div>

          {user && (
            <div
              role="tablist"
              aria-label="Library sections"
              className="flex items-center gap-2"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === "saved"}
                onClick={() => setTab("saved")}
                className={`pressable inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  tab === "saved"
                    ? "bg-chip-active-bg text-chip-active-fg"
                    : "bg-surface text-foreground/85 hover:bg-surface-hover hover:text-foreground"
                }`}
              >
                <Bookmark size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>Saved</span>
                <span className="tabular-nums opacity-80">
                  {visibleSaved.length}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={tab === "liked"}
                onClick={() => setTab("liked")}
                className={`pressable inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  tab === "liked"
                    ? "bg-chip-active-bg text-chip-active-fg"
                    : "bg-surface text-foreground/85 hover:bg-surface-hover hover:text-foreground"
                }`}
              >
                <Heart size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>Liked</span>
                <span className="tabular-nums opacity-80">
                  {visibleLiked.length}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={tab === "submissions"}
                onClick={() => setTab("submissions")}
                className={`pressable inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  tab === "submissions"
                    ? "bg-chip-active-bg text-chip-active-fg"
                    : "bg-surface text-foreground/85 hover:bg-surface-hover hover:text-foreground"
                }`}
              >
                <FilePlus2 size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>My submissions</span>
              </button>
            </div>
          )}
        </div>

        <div className="pt-6">
          {authLoading ? (
            <p className="text-[14px] text-muted">Loading account…</p>
          ) : !user ? (
            <div className="rounded-[12px] bg-surface px-6 py-14 text-center">
              <h2 className="text-[17px] font-medium text-foreground">
                Sign in to view your library
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-[14px] text-muted">
                Save skills privately and keep track of everything you like
                across devices.
              </p>
              <button
                type="button"
                onClick={() => openAuthDialog("/library")}
                className="btn-primary mt-5 inline-flex items-center px-5 py-2 text-[14px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Sign in
              </button>
            </div>
          ) : tab === "submissions" ? (
            <div className="rounded-[12px] bg-surface px-6 py-14 text-center">
              <p className="text-[15px] font-medium text-foreground">
                Skill submissions open in Phase 7
              </p>
              <p className="mt-1.5 text-[14px] text-muted">
                Once live, your pending, approved, and rejected submissions will
                appear here.
              </p>
            </div>
          ) : loadError ? (
            <div className="rounded-[12px] bg-surface px-6 py-12 text-center">
              <p className="text-[15px] font-medium text-foreground">
                Could not load library
              </p>
              <p className="mt-1 text-[14px] text-muted">{loadError}</p>
            </div>
          ) : loadingData ? (
            <p className="text-[14px] text-muted">Loading your skills…</p>
          ) : activeList.length === 0 ? (
            <div className="rounded-[12px] bg-surface px-6 py-14 text-center">
              <p className="text-[15px] text-foreground">
                {tab === "saved"
                  ? "No saved skills yet."
                  : "No liked skills yet."}
              </p>
              <p className="mt-1 text-[14px] text-muted">
                {tab === "saved"
                  ? "Bookmark any skill to keep it here for quick access."
                  : "Tap the heart on any skill you find useful."}
              </p>
              <Link
                href="/"
                className="btn-primary mt-5 inline-flex items-center px-4 py-2 text-[13.5px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Browse skills
              </Link>
            </div>
          ) : (
            <section
              aria-label={`${tab} skills`}
              className="columns-1 gap-3 sm:columns-2 lg:columns-3 2xl:columns-4"
            >
              {activeList.map((skill, index) => (
                <SkillCard
                  key={skill.id}
                  skill={skill}
                  index={index}
                  onNotice={showNotice}
                />
              ))}
            </section>
          )}
        </div>
      </div>

      <AnimatePresence>
        {notice && (
          <motion.div
            key="library-notice"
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
    </PageShell>
  );
}

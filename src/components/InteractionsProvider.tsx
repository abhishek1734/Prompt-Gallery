"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/AuthProvider";

interface InteractionsContextValue {
  likedIds: Set<string>;
  savedIds: Set<string>;
  loaded: boolean;
  isLiked: (skillId: string) => boolean;
  isSaved: (skillId: string) => boolean;
  getLikeCount: (skillId: string, fallbackCount: number) => number;
  toggleLike: (
    skillId: string,
    currentCount: number
  ) => Promise<{ ok: boolean; liked?: boolean; error?: string }>;
  toggleSave: (
    skillId: string
  ) => Promise<{ ok: boolean; saved?: boolean; error?: string }>;
}

const InteractionsContext = createContext<InteractionsContextValue>({
  likedIds: new Set(),
  savedIds: new Set(),
  loaded: false,
  isLiked: () => false,
  isSaved: () => false,
  getLikeCount: (_id, count) => count,
  toggleLike: async () => ({ ok: false }),
  toggleSave: async () => ({ ok: false }),
});

export function InteractionsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, openAuthDialog } = useAuth();
  const [likedIds, setLikedIds] = useState<Set<string>>(() => new Set());
  const [savedIds, setSavedIds] = useState<Set<string>>(() => new Set());
  const [countOverrides, setCountOverrides] = useState<Record<string, number>>(
    {}
  );
  const [loaded, setLoaded] = useState(false);

  // In-flight locks prevent double-clicks from issuing duplicate requests
  const pendingLikesRef = useRef<Set<string>>(new Set());
  const pendingSavesRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let active = true;

    if (!user) {
      const frame = window.requestAnimationFrame(() => {
        if (!active) return;
        setLikedIds(new Set());
        setSavedIds(new Set());
        setCountOverrides({});
        setLoaded(true);
      });
      return () => {
        active = false;
        window.cancelAnimationFrame(frame);
      };
    }

    const supabase = createClient();

    Promise.all([
      supabase.from("likes").select("skill_id").eq("user_id", user.id),
      supabase.from("saves").select("skill_id").eq("user_id", user.id),
    ])
      .then(([likesRes, savesRes]) => {
        if (!active) return;
        const nextLikes = new Set(
          ((likesRes.data ?? []) as Array<{ skill_id: string }>).map(
            (r) => r.skill_id
          )
        );
        const nextSaves = new Set(
          ((savesRes.data ?? []) as Array<{ skill_id: string }>).map(
            (r) => r.skill_id
          )
        );
        setLikedIds(nextLikes);
        setSavedIds(nextSaves);
        setLoaded(true);
      })
      .catch(() => {
        if (active) setLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [user]);

  function isLiked(skillId: string): boolean {
    return likedIds.has(skillId);
  }

  function isSaved(skillId: string): boolean {
    return savedIds.has(skillId);
  }

  function getLikeCount(skillId: string, fallbackCount: number): number {
    return skillId in countOverrides ? countOverrides[skillId] : fallbackCount;
  }

  async function toggleLike(
    skillId: string,
    currentCount: number
  ): Promise<{ ok: boolean; liked?: boolean; error?: string }> {
    if (!user) {
      openAuthDialog();
      return { ok: false };
    }

    if (pendingLikesRef.current.has(skillId)) {
      return { ok: false };
    }

    pendingLikesRef.current.add(skillId);
    const wasLiked = likedIds.has(skillId);
    const nextLiked = !wasLiked;
    const optimisticCount = Math.max(0, currentCount + (nextLiked ? 1 : -1));

    setLikedIds((prev) => {
      const next = new Set(prev);
      if (nextLiked) next.add(skillId);
      else next.delete(skillId);
      return next;
    });
    setCountOverrides((prev) => ({ ...prev, [skillId]: optimisticCount }));

    try {
      const supabase = createClient();

      if (nextLiked) {
        const { error } = await supabase
          .from("likes")
          .insert({ user_id: user.id, skill_id: skillId });
        if (error && error.code !== "23505") {
          throw error;
        }
      } else {
        const { error } = await supabase
          .from("likes")
          .delete()
          .eq("user_id", user.id)
          .eq("skill_id", skillId);
        if (error) {
          throw error;
        }
      }

      const { data: fresh } = await supabase
        .from("skills")
        .select("like_count")
        .eq("id", skillId)
        .maybeSingle();

      if (fresh && typeof fresh.like_count === "number") {
        setCountOverrides((prev) => ({
          ...prev,
          [skillId]: fresh.like_count,
        }));
      }

      return { ok: true, liked: nextLiked };
    } catch (err) {
      // Roll back optimistic state on failure
      setLikedIds((prev) => {
        const next = new Set(prev);
        if (wasLiked) next.add(skillId);
        else next.delete(skillId);
        return next;
      });
      setCountOverrides((prev) => ({ ...prev, [skillId]: currentCount }));
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Could not update like.",
      };
    } finally {
      pendingLikesRef.current.delete(skillId);
    }
  }

  async function toggleSave(
    skillId: string
  ): Promise<{ ok: boolean; saved?: boolean; error?: string }> {
    if (!user) {
      openAuthDialog();
      return { ok: false };
    }

    if (pendingSavesRef.current.has(skillId)) {
      return { ok: false };
    }

    pendingSavesRef.current.add(skillId);
    const wasSaved = savedIds.has(skillId);
    const nextSaved = !wasSaved;

    setSavedIds((prev) => {
      const next = new Set(prev);
      if (nextSaved) next.add(skillId);
      else next.delete(skillId);
      return next;
    });

    try {
      const supabase = createClient();

      if (nextSaved) {
        const { error } = await supabase
          .from("saves")
          .insert({ user_id: user.id, skill_id: skillId });
        if (error && error.code !== "23505") {
          throw error;
        }
      } else {
        const { error } = await supabase
          .from("saves")
          .delete()
          .eq("user_id", user.id)
          .eq("skill_id", skillId);
        if (error) {
          throw error;
        }
      }

      return { ok: true, saved: nextSaved };
    } catch (err) {
      setSavedIds((prev) => {
        const next = new Set(prev);
        if (wasSaved) next.add(skillId);
        else next.delete(skillId);
        return next;
      });
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Could not update save.",
      };
    } finally {
      pendingSavesRef.current.delete(skillId);
    }
  }

  return (
    <InteractionsContext.Provider
      value={{
        likedIds,
        savedIds,
        loaded,
        isLiked,
        isSaved,
        getLikeCount,
        toggleLike,
        toggleSave,
      }}
    >
      {children}
    </InteractionsContext.Provider>
  );
}

export function useInteractions() {
  return useContext(InteractionsContext);
}

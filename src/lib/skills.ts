import { cacheLife, cacheTag } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import type { PublicProfile, Skill } from "@/types/database";

export interface SkillWithAuthor extends Skill {
  author: Pick<PublicProfile, "name" | "avatar">;
}

/**
 * Loads public approved skills from Supabase using the anon/publishable key.
 * Cached via Next.js 16 `"use cache"` so home & navigation render immediately.
 */
export async function getApprovedSkills(): Promise<{
  skills: SkillWithAuthor[];
  error: string | null;
}> {
  "use cache";
  cacheLife("minutes");
  cacheTag("skills");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return {
      skills: [],
      error: "Supabase environment variables are not configured.",
    };
  }

  const supabase = createClient(url, anonKey, {
    auth: { persistSession: false },
  });

  const { data: skillsData, error: skillsError } = await supabase
    .from("skills")
    .select("*")
    .eq("status", "approved")
    .order("created_at", { ascending: false });

  if (skillsError) {
    return { skills: [], error: skillsError.message };
  }

  const skills = (skillsData ?? []) as Skill[];
  const authorIds = Array.from(
    new Set(
      skills.map((s) => s.author_id).filter((id): id is string => Boolean(id))
    )
  );

  const authorMap = new Map<string, Pick<PublicProfile, "name" | "avatar">>();

  if (authorIds.length > 0) {
    const { data: authorsData } = await supabase
      .from("public_profiles")
      .select("id, name, avatar")
      .in("id", authorIds);

    for (const author of (authorsData ?? []) as PublicProfile[]) {
      authorMap.set(author.id, { name: author.name, avatar: author.avatar });
    }
  }

  const skillsWithAuthors: SkillWithAuthor[] = skills.map((skill) => ({
    ...skill,
    author: (skill.author_id && authorMap.get(skill.author_id)) || {
      name: skill.is_sample ? "Skills Gallery" : "Community",
      avatar: null,
    },
  }));

  return { skills: skillsWithAuthors, error: null };
}

/**
 * Loads a single approved skill by slug from Supabase.
 * Cached via Next.js 16 `"use cache"` for instant detail page transitions.
 */
export async function getSkillBySlug(slug: string): Promise<{
  skill: SkillWithAuthor | null;
  error: string | null;
}> {
  "use cache";
  cacheLife("minutes");
  cacheTag("skills", `skill-${slug}`);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return {
      skill: null,
      error: "Supabase environment variables are not configured.",
    };
  }

  const supabase = createClient(url, anonKey, {
    auth: { persistSession: false },
  });

  const { data, error } = await supabase
    .from("skills")
    .select("*")
    .eq("slug", slug)
    .eq("status", "approved")
    .maybeSingle();

  if (error) {
    return { skill: null, error: error.message };
  }

  if (!data) {
    return { skill: null, error: null };
  }

  const skill = data as Skill;
  let author: Pick<PublicProfile, "name" | "avatar"> = {
    name: skill.is_sample ? "Skills Gallery" : "Community",
    avatar: null,
  };

  if (skill.author_id) {
    const { data: authorData } = await supabase
      .from("public_profiles")
      .select("id, name, avatar")
      .eq("id", skill.author_id)
      .maybeSingle();

    if (authorData) {
      author = {
        name: (authorData as PublicProfile).name,
        avatar: (authorData as PublicProfile).avatar,
      };
    }
  }

  return { skill: { ...skill, author }, error: null };
}

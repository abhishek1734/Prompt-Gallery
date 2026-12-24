import { createClient } from "@supabase/supabase-js";
import type { PublicProfile, Skill } from "@/types/database";

export interface SkillWithAuthor extends Skill {
  author: Pick<PublicProfile, "name" | "avatar">;
}

/**
 * Loads public approved skills from Supabase using the anon/publishable key.
 * Safe for static or server rendering without reading request cookies.
 */
export async function getApprovedSkills(): Promise<{
  skills: SkillWithAuthor[];
  error: string | null;
}> {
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
    new Set(skills.map((s) => s.author_id).filter((id): id is string => Boolean(id)))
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
      name: skill.is_sample ? "Prompt Gallery" : "Community",
      avatar: null,
    },
  }));

  return { skills: skillsWithAuthors, error: null };
}

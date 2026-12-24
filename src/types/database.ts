export const SKILL_CATEGORIES = [
  "Writing",
  "Coding",
  "Design",
  "Research",
  "Marketing",
  "Productivity",
] as const;

export type SkillCategory = (typeof SKILL_CATEGORIES)[number];

export type SkillStatus = "pending" | "approved" | "rejected";

export type UserRole = "user" | "admin";

export type PreviewType =
  | "image"
  | "video"
  | "typographic"
  | "snippet"
  | "artwork";

export interface Profile {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
  provider: string;
  role: UserRole;
  created_at: string;
}

export interface PublicProfile {
  id: string;
  name: string;
  avatar: string | null;
}

export interface Skill {
  id: string;
  title: string;
  slug: string;
  description: string;
  category: SkillCategory;
  tags: string[];
  instructions: string;
  example_output: string | null;
  preview_url: string | null;
  preview_type: PreviewType;
  compatible_tools: string[];
  author_id: string | null;
  source_url: string | null;
  license: string | null;
  status: SkillStatus;
  like_count: number;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
}

export interface Like {
  user_id: string;
  skill_id: string;
  created_at: string;
}

export interface Save {
  user_id: string;
  skill_id: string;
  created_at: string;
}

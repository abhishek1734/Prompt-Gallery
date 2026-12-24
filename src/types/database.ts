import type { AgentCompatibilityMap } from "@/lib/agents";

export const SKILL_CATEGORIES = [
  "Writing",
  "Coding",
  "Design",
  "Video Editing",
  "Image Editing",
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

export type AuditStatus = "pass" | "warn" | "fail" | "unknown";

export interface AuditDetail {
  provider: string;
  status: AuditStatus;
  riskLevel?: string | null;
  summary?: string | null;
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
  // Curated catalog metadata (optional for backward compatibility with existing rows)
  external_id?: string | null;
  source_repo?: string | null;
  skill_path?: string | null;
  author_name?: string | null;
  author_avatar_url?: string | null;
  summary?: string | null;
  use_cases?: string[];
  requirements?: string[];
  stars?: number;
  installs?: number;
  repo_updated_at?: string | null;
  audit_status?: AuditStatus;
  audit_details?: AuditDetail[];
  license_allows_full?: boolean;
  agent_compatibility?: AgentCompatibilityMap;
  needs_scripts?: boolean;
  needs_mcp?: boolean;
  catalog_source?: string;
  last_synced_at?: string | null;
  generated_guide?: string | null;
  generated_guide_source_url?: string | null;
  generated_guide_at?: string | null;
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

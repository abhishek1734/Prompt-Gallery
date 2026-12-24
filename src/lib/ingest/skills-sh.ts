import { getVercelOidcToken } from "@vercel/oidc";
import type { AuditDetail, AuditStatus } from "@/types/database";

const SKILLS_SH_BASE = "https://skills.sh";

export interface SkillsShListItem {
  id: string;
  skillId: string;
  name: string;
  description?: string | null;
  source: string;
  installs?: number;
  isDuplicate?: boolean;
}

export interface SkillsShDetail {
  id: string;
  skillId: string;
  name: string;
  description?: string | null;
  source: string;
  installs?: number;
  files?: Array<{ path: string; content?: string }>;
  rawMarkdown?: string | null;
  repoFiles?: string[];
  license?: string | null;
  stars?: number;
  updatedAt?: string | null;
  tags?: string[];
}

async function getSkillsShHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  try {
    const oidcToken = await getVercelOidcToken();
    if (oidcToken) {
      headers.Authorization = `Bearer ${oidcToken}`;
      return headers;
    }
  } catch {
    // Not running on Vercel or OIDC Federation not enabled yet; fallback if SKILLS_SH_TOKEN exists
  }
  if (process.env.SKILLS_SH_TOKEN) {
    headers.Authorization = `Bearer ${process.env.SKILLS_SH_TOKEN}`;
  }
  return headers;
}

export async function fetchSkillsShList(
  view: "all-time" | "trending" | "hot" = "trending",
  perPage = 50,
  page = 1,
  query?: string
): Promise<SkillsShListItem[]> {
  const headers = await getSkillsShHeaders();
  const qParam = query?.trim()
    ? `&q=${encodeURIComponent(query.trim())}`
    : "";
  const url = `${SKILLS_SH_BASE}/api/v1/skills?view=${view}&per_page=${perPage}&page=${page}${qParam}`;
  const res = await fetch(url, { headers, cache: "no-store" });
  if (!res.ok) {
    throw new Error(`skills.sh list failed (${res.status})`);
  }
  const data = (await res.json()) as {
    skills?: SkillsShListItem[];
    data?: SkillsShListItem[];
  };
  return data.skills ?? data.data ?? [];
}

export async function fetchSkillsShDetail(
  source: string,
  skillId: string
): Promise<SkillsShDetail | null> {
  const headers = await getSkillsShHeaders();
  const url = `${SKILLS_SH_BASE}/api/v1/skills/${source}/${encodeURIComponent(skillId)}`;
  const res = await fetch(url, { headers, cache: "no-store" });
  if (!res.ok) return null;

  const data = (await res.json()) as SkillsShDetail & {
    skill?: SkillsShDetail;
  };
  const detail = data.skill ?? data;
  const files = detail.files ?? [];
  const skillMdFile = files.find((f) =>
    f.path.toLowerCase().endsWith("skill.md")
  );
  return {
    ...detail,
    rawMarkdown: detail.rawMarkdown ?? skillMdFile?.content ?? null,
    repoFiles: files.map((f) => f.path),
  };
}

export async function fetchSkillsShAudit(
  source: string,
  skillId: string
): Promise<{ overall: AuditStatus; details: AuditDetail[] }> {
  const headers = await getSkillsShHeaders();
  const url = `${SKILLS_SH_BASE}/api/v1/skills/audit/${source}/${encodeURIComponent(skillId)}`;
  try {
    const res = await fetch(url, { headers, cache: "no-store" });
    if (!res.ok) return { overall: "unknown", details: [] };
    const data = (await res.json()) as {
      audits?: Array<{
        provider?: string;
        name?: string;
        status?: string;
        riskLevel?: string;
        summary?: string;
      }>;
    };
    const audits = data.audits ?? [];
    if (audits.length === 0) return { overall: "unknown", details: [] };

    const details: AuditDetail[] = audits.map((a) => {
      const st = (a.status ?? "unknown").toLowerCase();
      const normalized: AuditStatus =
        st === "pass" || st === "warn" || st === "fail" ? st : "unknown";
      return {
        provider: a.provider ?? a.name ?? "Security Audit",
        status: normalized,
        riskLevel: a.riskLevel ?? null,
        summary: a.summary ?? null,
      };
    });

    let overall: AuditStatus = "pass";
    if (details.some((d) => d.status === "fail")) overall = "fail";
    else if (details.some((d) => d.status === "warn")) overall = "warn";
    else if (details.every((d) => d.status === "unknown")) overall = "unknown";

    return { overall, details };
  } catch {
    return { overall: "unknown", details: [] };
  }
}

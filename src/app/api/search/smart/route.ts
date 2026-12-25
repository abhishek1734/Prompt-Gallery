import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  SKILL_CATEGORIES,
  type PublicProfile,
  type Skill,
  type SkillCategory,
} from "@/types/database";
import { CATEGORY_SUBCATEGORIES } from "@/lib/subcategories";

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_FREE_MODEL = "llama-3.1-8b-instant";
const MAX_SEARCH_AI_CALLS_PER_DAY = 50;

let counterDay = "";
let callsToday = 0;

function getUtcDay(): string {
  return new Date().toISOString().slice(0, 10);
}

function canCallGroq(): boolean {
  if (!process.env.GROQ_API_KEY) return false;
  const today = getUtcDay();
  if (counterDay !== today) {
    counterDay = today;
    callsToday = 0;
  }
  return callsToday < MAX_SEARCH_AI_CALLS_PER_DAY;
}

const INTENT_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const INTENT_CACHE_MAX = 300;
const intentCache = new Map<
  string,
  { intent: SmartIntent; expiresAt: number }
>();

function getCachedIntent(key: string): SmartIntent | null {
  const entry = intentCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    intentCache.delete(key);
    return null;
  }
  return entry.intent;
}

function setCachedIntent(key: string, intent: SmartIntent) {
  if (intentCache.size >= INTENT_CACHE_MAX) {
    const oldestKey = intentCache.keys().next().value;
    if (oldestKey) intentCache.delete(oldestKey);
  }
  intentCache.set(key, {
    intent,
    expiresAt: Date.now() + INTENT_CACHE_TTL_MS,
  });
}

const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "for",
  "and",
  "or",
  "to",
  "of",
  "in",
  "on",
  "with",
  "my",
  "me",
  "i",
  "need",
  "want",
  "find",
  "best",
  "good",
  "some",
  "skill",
  "skills",
  "agent",
  "agents",
  "ai",
  "tool",
  "tools",
  "prompt",
  "prompts",
  "workflow",
  "workflows",
  "help",
  "about",
]);

const SYNONYM_MAP: Record<string, { categories?: SkillCategory[]; keywords: string[] }> = {
  ui: { categories: ["Design"], keywords: ["ui", "interface", "layout", "frontend", "tailwind", "component", "visual"] },
  ux: { categories: ["Design"], keywords: ["ux", "usability", "experience", "wireframe", "user flow", "accessibility", "design"] },
  design: { categories: ["Design"], keywords: ["design", "ui", "ux", "layout", "typography", "color", "system", "figma", "motion"] },
  frontend: { categories: ["Coding", "Design"], keywords: ["frontend", "react", "nextjs", "tailwind", "css", "html", "ui", "component"] },
  backend: { categories: ["Coding"], keywords: ["backend", "api", "server", "database", "sql", "node", "python", "go", "rust"] },
  code: { categories: ["Coding"], keywords: ["code", "coding", "review", "debug", "refactor", "test", "architecture"] },
  coding: { categories: ["Coding"], keywords: ["coding", "developer", "engineering", "react", "api", "test", "debug"] },
  debug: { categories: ["Coding"], keywords: ["debug", "bug", "error", "trace", "fix", "troubleshoot", "diagnose"] },
  test: { categories: ["Coding"], keywords: ["test", "testing", "tdd", "playwright", "vitest", "jest", "qa", "e2e"] },
  write: { categories: ["Writing"], keywords: ["writing", "copywriting", "docs", "edit", "clarity", "content", "draft"] },
  writing: { categories: ["Writing"], keywords: ["writing", "copywriting", "docs", "readme", "editing", "blog", "technical"] },
  copy: { categories: ["Writing", "Marketing"], keywords: ["copy", "copywriting", "headline", "landing", "messaging", "conversion"] },
  seo: { categories: ["Marketing"], keywords: ["seo", "keyword", "serp", "organic", "search", "audit", "sitemap", "meta"] },
  marketing: { categories: ["Marketing"], keywords: ["marketing", "seo", "cro", "email", "social", "growth", "launch", "pricing"] },
  research: { categories: ["Research"], keywords: ["research", "web search", "analysis", "audit", "synthesis", "academic", "report"] },
  data: { categories: ["Research"], keywords: ["data", "analysis", "analytics", "sql", "python", "csv", "chart", "metrics"] },
  productivity: { categories: ["Productivity"], keywords: ["productivity", "workflow", "automation", "git", "planning", "docs", "cli"] },
  automation: { categories: ["Productivity"], keywords: ["automation", "workflow", "mcp", "script", "cron", "webhook", "integration"] },
  git: { categories: ["Productivity", "Coding"], keywords: ["git", "github", "pr", "commit", "branch", "release", "changelog"] },
  security: { categories: ["Coding"], keywords: ["security", "auth", "oauth", "vulnerability", "owasp", "audit", "pentest"] },
  mobile: { categories: ["Coding"], keywords: ["mobile", "ios", "android", "swift", "expo", "react native", "flutter"] },
  animation: { categories: ["Design"], keywords: ["animation", "motion", "framer", "transition", "gesture", "spring", "gsap"] },
  accessibility: { categories: ["Design"], keywords: ["accessibility", "a11y", "wcag", "aria", "contrast", "keyboard"] },
  video: { categories: ["Video Editing", "Design"], keywords: ["video", "editing", "remotion", "hyperframes", "ffmpeg", "motion", "youtube", "reel", "shorts"] },
  graphic: { categories: ["Image Editing", "Design"], keywords: ["graphic", "design", "poster", "banner", "brand", "illustration", "thumbnail", "visual", "svg"] },
  thumbnail: { categories: ["Image Editing", "Design", "Marketing"], keywords: ["thumbnail", "youtube", "cover", "banner", "graphic", "poster", "design", "image"] },
  image: { categories: ["Image Editing", "Design"], keywords: ["image", "photo", "editing", "retouch", "graphic", "thumbnail", "generate", "visual", "banner"] },
  photo: { categories: ["Image Editing", "Design"], keywords: ["photo", "image", "editing", "retouch", "color grade", "filter", "crop", "visual"] },
};

interface SmartIntent {
  categories: SkillCategory[];
  keywords: string[];
  summary: string;
  mode: "ai" | "smart";
}

function tokenizeQuery(query: string): string[] {
  return query
    .toLowerCase()
    .replace(/[^a-z0-9+.#/\s-]/g, " ")
    .split(/[\s/]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function buildLocalIntent(query: string): SmartIntent {
  const rawTokens = tokenizeQuery(query);
  const categories = new Set<SkillCategory>();
  const keywords = new Set<string>(rawTokens);

  for (const token of rawTokens) {
    const mapped = SYNONYM_MAP[token];
    if (mapped) {
      mapped.categories?.forEach((c) => categories.add(c));
      mapped.keywords.forEach((k) => keywords.add(k));
    }
  }

  // Also check curated subcategory labels/patterns
  for (const cat of SKILL_CATEGORIES) {
    if (query.toLowerCase().includes(cat.toLowerCase())) {
      categories.add(cat);
    }
    for (const sub of CATEGORY_SUBCATEGORIES[cat]) {
      if (sub.pattern.test(query) || query.toLowerCase().includes(sub.label.toLowerCase())) {
        categories.add(cat);
        keywords.add(sub.slug.replace(/-/g, " "));
      }
    }
  }

  const catList = Array.from(categories);
  const kwList = Array.from(keywords).slice(0, 12);
  const summary =
    catList.length > 0
      ? `Smart match in ${catList.slice(0, 2).join(" & ")} skills.`
      : kwList.length > 0
        ? `Smart match for "${kwList.slice(0, 3).join(", ")}".`
        : "Showing top matching skills.";

  return { categories: catList, keywords: kwList, summary, mode: "smart" };
}

async function expandWithGroq(query: string): Promise<SmartIntent | null> {
  if (!canCallGroq()) return null;
  callsToday += 1;

  try {
    const res = await fetch(GROQ_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: GROQ_FREE_MODEL,
        temperature: 0.1,
        max_tokens: 180,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You help search an AI skills gallery (SKILL.md prompts & workflows). " +
              "Given a user query, return ONLY valid JSON with: " +
              '{"categories": string[], "keywords": string[], "summary": string}. ' +
              `Allowed categories: ${SKILL_CATEGORIES.join(", ")}. ` +
              "Provide 4-8 concise lowercase keywords (synonyms, related tools, tasks) to match skill titles/descriptions/tags, and a short 1-sentence summary under 14 words.",
          },
          { role: "user", content: query.slice(0, 160) },
        ],
      }),
      cache: "no-store",
    });

    if (res.status === 429) {
      callsToday = MAX_SEARCH_AI_CALLS_PER_DAY;
      return null;
    }
    if (!res.ok) return null;

    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = payload.choices?.[0]?.message?.content;
    if (!raw) return null;

    const parsed = JSON.parse(raw) as {
      categories?: unknown;
      keywords?: unknown;
      summary?: unknown;
    };

    const categories = Array.isArray(parsed.categories)
      ? parsed.categories.filter((c): c is SkillCategory =>
          (SKILL_CATEGORIES as readonly string[]).includes(String(c))
        )
      : [];

    const keywords = Array.isArray(parsed.keywords)
      ? parsed.keywords
          .map((k) => String(k).trim().toLowerCase())
          .filter((k) => k.length >= 2 && k.length <= 32)
          .slice(0, 10)
      : [];

    const summary =
      typeof parsed.summary === "string" && parsed.summary.trim().length > 0
        ? parsed.summary.trim().slice(0, 120)
        : "AI-suggested skills matching your search.";

    if (categories.length === 0 && keywords.length === 0) return null;

    return { categories, keywords, summary, mode: "ai" };
  } catch {
    return null;
  }
}

function sanitizeFilterToken(token: string): string {
  return token.replace(/[^a-z0-9-]/gi, "").trim();
}

function scoreSkill(
  skill: Skill,
  rawQuery: string,
  intent: SmartIntent
): number {
  const title = skill.title.toLowerCase();
  const slug = (skill.slug ?? "").toLowerCase();
  const author = (skill.author_name ?? "").toLowerCase();
  const repo = (skill.source_repo ?? "").toLowerCase();
  const desc = `${skill.summary ?? ""} ${skill.description ?? ""}`.toLowerCase();
  const tags = (skill.tags ?? []).map((t) => t.toLowerCase());
  const qLower = rawQuery.toLowerCase().trim();

  let score = 0;

  if (qLower && title.includes(qLower)) score += 30;
  if (qLower && slug.includes(qLower)) score += 24;
  if (qLower && (author.includes(qLower) || repo.includes(qLower))) score += 16;
  if (qLower && desc.includes(qLower)) score += 12;

  for (const kw of intent.keywords) {
    if (title.includes(kw)) score += 10;
    if (slug.includes(kw)) score += 8;
    if (tags.some((t) => t.includes(kw))) score += 8;
    if (author.includes(kw) || repo.includes(kw)) score += 6;
    if (desc.includes(kw)) score += 4;
  }

  if (score > 0 && intent.categories.includes(skill.category)) {
    score += 5;
  }

  // Slight popularity tie-breaker only for matching items
  if (score > 0) {
    score += Math.min(Math.log10((skill.installs ?? 0) + 1), 3);
  }

  return score;
}

export async function POST(request: NextRequest) {
  let body: { query?: string };
  try {
    body = (await request.json()) as { query?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const rawQuery = (body.query ?? "").trim().slice(0, 160);
  if (rawQuery.length < 2) {
    return NextResponse.json({
      query: rawQuery,
      summary: "",
      mode: "smart",
      skills: [],
      categories: [],
      keywords: [],
    });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  const cacheKey = rawQuery.toLowerCase();
  const cachedIntent = getCachedIntent(cacheKey);
  const localIntent = buildLocalIntent(rawQuery);

  let intent: SmartIntent;
  if (cachedIntent) {
    intent = cachedIntent;
  } else {
    const wordCount = rawQuery.split(/\s+/).filter(Boolean).length;
    const shouldUseAi = wordCount >= 2 || localIntent.categories.length === 0;
    const groqIntent = shouldUseAi ? await expandWithGroq(rawQuery) : null;

    intent = groqIntent
      ? {
          mode: "ai",
          summary: groqIntent.summary,
          categories: Array.from(
            new Set([...groqIntent.categories, ...localIntent.categories])
          ),
          keywords: Array.from(
            new Set([...groqIntent.keywords, ...localIntent.keywords])
          ).slice(0, 12),
        }
      : localIntent;

    setCachedIntent(cacheKey, intent);
  }

  const supabase = createClient(url, anonKey, {
    auth: { persistSession: false },
  });

  // Build safe OR conditions for Supabase PostgREST
  const safeTokens = Array.from(
    new Set([
      ...tokenizeQuery(rawQuery).map(sanitizeFilterToken),
      ...intent.keywords.map(sanitizeFilterToken),
    ])
  )
    .filter((t) => t.length >= 2)
    .slice(0, 8);

  const orParts: string[] = [];
  for (const tok of safeTokens) {
    orParts.push(`title.ilike.%${tok}%`);
    orParts.push(`slug.ilike.%${tok}%`);
    orParts.push(`summary.ilike.%${tok}%`);
    orParts.push(`description.ilike.%${tok}%`);
    orParts.push(`author_name.ilike.%${tok}%`);
    orParts.push(`source_repo.ilike.%${tok}%`);
  }
  if (orParts.length === 0 && intent.categories.length > 0) {
    for (const cat of intent.categories) {
      orParts.push(`category.eq.${cat}`);
    }
  }

  let rows: Skill[] = [];
  if (orParts.length > 0) {
    const { data, error } = await supabase
      .from("skills")
      .select("*")
      .eq("status", "approved")
      .or(orParts.join(","))
      .limit(100);

    if (!error && data) {
      rows = data as Skill[];
    }
  }

  const scored = rows
    .map((skill) => ({ skill, score: scoreSkill(skill, rawQuery, intent) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const topFull = scored.slice(0, 40).map((entry) => entry.skill);
  const authorIds = Array.from(
    new Set(
      topFull.map((s) => s.author_id).filter((id): id is string => Boolean(id))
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

  const matchedSkills = topFull.map((skill) => ({
    ...skill,
    author: (skill.author_id && authorMap.get(skill.author_id)) || {
      name: skill.is_sample ? "Skills Gallery" : "Community",
      avatar: null,
    },
  }));

  const ranked = scored.slice(0, 8).map(({ skill }) => ({
    id: skill.id,
    title: skill.title,
    slug: skill.slug,
    category: skill.category,
    description: skill.summary || skill.description,
    installs: skill.installs ?? 0,
    source_repo: skill.source_repo ?? null,
    author_name: skill.author_name ?? null,
  }));

  const webQuery = encodeURIComponent(`${rawQuery} AI skill SKILL.md`);
  const rawEncoded = encodeURIComponent(rawQuery);

  return NextResponse.json({
    query: rawQuery,
    summary: intent.summary,
    mode: intent.mode,
    categories: intent.categories,
    keywords: intent.keywords,
    skills: ranked,
    matchedSkills,
    webSearchLinks: {
      google: `https://www.google.com/search?q=${webQuery}`,
      skillsSh: `https://www.skills.sh/?q=${rawEncoded}`,
      github: `https://github.com/search?q=${webQuery}&type=repositories`,
    },
  });
}

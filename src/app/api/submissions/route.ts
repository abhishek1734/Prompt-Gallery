import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { SKILL_CATEGORIES, type SkillCategory } from "@/types/database";
import {
  classifyAgentCompatibility,
  isPermissiveLicense,
} from "@/lib/ingest/compatibility";

const MAX_SUBMISSIONS_PER_24H = 5;

function toSlug(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || "skill"}-${suffix}`;
}

function isValidHttpsUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Please sign in to submit a skill." },
      { status: 401 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const categoryRaw = typeof body.category === "string" ? body.category : "";
  const instructions =
    typeof body.instructions === "string" ? body.instructions.trim() : "";
  const exampleOutput =
    typeof body.example_output === "string"
      ? body.example_output.trim() || null
      : null;
  const sourceUrlRaw =
    typeof body.source_url === "string" ? body.source_url.trim() : "";
  const license =
    typeof body.license === "string" && body.license.trim()
      ? body.license.trim().slice(0, 60)
      : "MIT";
  const previewUrlRaw =
    typeof body.preview_url === "string" ? body.preview_url.trim() : "";

  const tags = Array.isArray(body.tags)
    ? body.tags
        .filter((t): t is string => typeof t === "string")
        .map((t) => t.trim().toLowerCase().slice(0, 32))
        .filter(Boolean)
        .slice(0, 8)
    : [];

  const declaredTools = Array.isArray(body.compatible_tools)
    ? Array.from(
        new Set(
          body.compatible_tools
            .filter((t): t is string => typeof t === "string")
            .map((t) => t.trim().slice(0, 40))
            .filter(Boolean)
        )
      ).slice(0, 10)
    : [];

  if (title.length < 3 || title.length > 100) {
    return NextResponse.json(
      { error: "Title must be between 3 and 100 characters." },
      { status: 400 }
    );
  }

  if (description.length < 10 || description.length > 300) {
    return NextResponse.json(
      { error: "Summary must be between 10 and 300 characters." },
      { status: 400 }
    );
  }

  if (!SKILL_CATEGORIES.includes(categoryRaw as SkillCategory)) {
    return NextResponse.json(
      { error: "Please choose a valid category." },
      { status: 400 }
    );
  }

  if (instructions.length < 20 || instructions.length > 50000) {
    return NextResponse.json(
      { error: "Instructions must be between 20 and 50,000 characters." },
      { status: 400 }
    );
  }

  if (sourceUrlRaw && !isValidHttpsUrl(sourceUrlRaw)) {
    return NextResponse.json(
      { error: "Source URL must start with https://." },
      { status: 400 }
    );
  }

  if (previewUrlRaw && !isValidHttpsUrl(previewUrlRaw)) {
    return NextResponse.json(
      { error: "Preview image URL must start with https://." },
      { status: 400 }
    );
  }

  // Per-user rate limit: max 5 submissions in the last 24 hours
  const dayAgoIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count: recentCount, error: countErr } = await supabase
    .from("skills")
    .select("id", { count: "exact", head: true })
    .eq("author_id", user.id)
    .gte("created_at", dayAgoIso);

  if (!countErr && (recentCount ?? 0) >= MAX_SUBMISSIONS_PER_24H) {
    return NextResponse.json(
      {
        error: `Rate limit reached: you can submit up to ${MAX_SUBMISSIONS_PER_24H} skills per 24 hours.`,
      },
      { status: 429 }
    );
  }

  const compatibility = classifyAgentCompatibility({
    rawMarkdown: instructions,
    description,
    declaredTools,
  });

  const { data, error } = await supabase
    .from("skills")
    .insert({
      title,
      slug: toSlug(title),
      description,
      summary: description,
      category: categoryRaw as SkillCategory,
      tags,
      instructions,
      example_output: exampleOutput,
      preview_url: previewUrlRaw || null,
      preview_type: previewUrlRaw ? "image" : "artwork",
      compatible_tools:
        declaredTools.length > 0 ? declaredTools : ["Claude Code"],
      agent_compatibility: compatibility,
      author_id: user.id,
      source_url: sourceUrlRaw || null,
      license,
      license_allows_full: isPermissiveLicense(license),
      status: "pending",
      is_sample: false,
      catalog_source: "community",
    })
    .select("id, slug, status")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, skill: data }, { status: 201 });
}

import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import type { TranslatableSection } from "@/lib/translate";

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_FREE_MODEL = "llama-3.1-8b-instant";
const MAX_TRANSLATE_CALLS_PER_DAY = 40;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 120;
const MAX_SECTIONS = 10;
const MAX_SECTION_CHARS = 1800;

interface CacheEntry {
  sections: TranslatableSection[];
  expiresAt: number;
}

const translationCache = new Map<string, CacheEntry>();
let counterDay = "";
let callsToday = 0;

function getUtcDay(): string {
  return new Date().toISOString().slice(0, 10);
}

function canCallGroq(): boolean {
  const today = getUtcDay();
  if (counterDay !== today) {
    counterDay = today;
    callsToday = 0;
  }
  return callsToday < MAX_TRANSLATE_CALLS_PER_DAY;
}

function makeCacheKey(sections: TranslatableSection[]): string {
  const hash = createHash("sha256");
  hash.update(JSON.stringify(sections));
  return hash.digest("hex");
}

function setCachedTranslation(key: string, sections: TranslatableSection[]) {
  if (translationCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = translationCache.keys().next().value;
    if (oldestKey) translationCache.delete(oldestKey);
  }
  translationCache.set(key, {
    sections,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

function getCachedTranslation(key: string): TranslatableSection[] | null {
  const entry = translationCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    translationCache.delete(key);
    return null;
  }
  return entry.sections;
}

export async function POST(request: NextRequest) {
  let body: { sections?: unknown; cacheHint?: string };
  try {
    body = (await request.json()) as { sections?: unknown; cacheHint?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!Array.isArray(body.sections) || body.sections.length === 0) {
    return NextResponse.json({ error: "No sections provided." }, { status: 400 });
  }

  const sanitized: TranslatableSection[] = body.sections
    .slice(0, MAX_SECTIONS)
    .map((s) => {
      const item = s as Partial<TranslatableSection>;
      return {
        heading: typeof item.heading === "string" ? item.heading.slice(0, 180) : "",
        body:
          typeof item.body === "string"
            ? item.body.slice(0, MAX_SECTION_CHARS)
            : "",
      };
    })
    .filter((s) => s.heading.trim() || s.body.trim());

  if (sanitized.length === 0) {
    return NextResponse.json({ error: "Empty sections." }, { status: 400 });
  }

  const cacheKey = makeCacheKey(sanitized);
  const cached = getCachedTranslation(cacheKey);
  if (cached) {
    return NextResponse.json({ sections: cached, cached: true });
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Translation service is not configured." },
      { status: 503 }
    );
  }

  if (!canCallGroq()) {
    return NextResponse.json(
      { error: "Daily free translation limit reached. Showing original text." },
      { status: 429 }
    );
  }

  callsToday += 1;

  try {
    const res = await fetch(GROQ_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: GROQ_FREE_MODEL,
        temperature: 0.15,
        max_tokens: 2800,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You are a precise technical translator. Translate the provided Markdown documentation sections into clear, natural English. " +
              'Return JSON only: {"sections": [{"heading": string, "body": string}]}. ' +
              "Rules: " +
              "1. Keep the exact same number and order of sections. " +
              "2. Preserve all Markdown formatting (lists, bold, tables, blockquotes, links, inline code, fenced code blocks). " +
              "3. NEVER translate URLs, file paths, repo names, CLI commands, flags, or code inside backticks/fences. " +
              "4. Keep technical terms concise and accurate. Do not add commentary or explanations.",
          },
          {
            role: "user",
            content: JSON.stringify({ sections: sanitized }),
          },
        ],
      }),
      cache: "no-store",
    });

    if (res.status === 429) {
      callsToday = MAX_TRANSLATE_CALLS_PER_DAY;
      return NextResponse.json(
        { error: "Translation rate limit reached. Showing original text." },
        { status: 429 }
      );
    }

    if (!res.ok) {
      return NextResponse.json(
        { error: "Could not translate right now. Showing original text." },
        { status: 502 }
      );
    }

    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = payload.choices?.[0]?.message?.content?.trim();
    if (!raw) {
      return NextResponse.json(
        { error: "Empty translation response." },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(raw) as { sections?: unknown };
    if (!Array.isArray(parsed.sections) || parsed.sections.length === 0) {
      return NextResponse.json(
        { error: "Invalid translation format." },
        { status: 502 }
      );
    }

    const parsedSections = parsed.sections as Partial<TranslatableSection>[];
    const translated: TranslatableSection[] = sanitized.map((orig, idx) => {
      const candidate = parsedSections[idx];
      return {
        heading:
          typeof candidate?.heading === "string" && candidate.heading.trim()
            ? candidate.heading.trim()
            : orig.heading,
        body:
          typeof candidate?.body === "string" && candidate.body.trim()
            ? candidate.body
            : orig.body,
      };
    });

    setCachedTranslation(cacheKey, translated);
    return NextResponse.json({ sections: translated, cached: false });
  } catch {
    return NextResponse.json(
      { error: "Translation failed. Showing original text." },
      { status: 502 }
    );
  }
}

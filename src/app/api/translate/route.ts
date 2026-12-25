import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { detectNonEnglish, type TranslatableSection } from "@/lib/translate";

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_FREE_MODEL = "llama-3.1-8b-instant";
const MAX_TRANSLATE_REQUESTS_PER_DAY = 80;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 160;
const MAX_SECTIONS = 14;
const MAX_SECTION_CHARS = 3000;
const MAX_BATCH_CHARS = 1800;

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
  return callsToday < MAX_TRANSLATE_REQUESTS_PER_DAY;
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

interface BatchItem {
  index: number;
  section: TranslatableSection;
}

function buildBatches(items: BatchItem[]): BatchItem[][] {
  const batches: BatchItem[][] = [];
  let current: BatchItem[] = [];
  let currentChars = 0;

  for (const item of items) {
    const len = item.section.heading.length + item.section.body.length;
    if (current.length > 0 && currentChars + len > MAX_BATCH_CHARS) {
      batches.push(current);
      current = [];
      currentChars = 0;
    }
    current.push(item);
    currentChars += len;
    // Always flush single large sections as their own batch
    if (len >= MAX_BATCH_CHARS) {
      batches.push(current);
      current = [];
      currentChars = 0;
    }
  }
  if (current.length > 0) batches.push(current);
  return batches;
}

function serializeBatch(batch: BatchItem[]): string {
  return batch
    .map(
      (item, i) =>
        `[[[H${i}]]]\n${item.section.heading}\n[[[B${i}]]]\n${item.section.body}`
    )
    .join("\n\n");
}

function parseBatchOutput(
  output: string,
  batch: BatchItem[]
): Map<number, TranslatableSection> {
  const results = new Map<number, TranslatableSection>();

  for (let i = 0; i < batch.length; i++) {
    const hMarker = `[[[H${i}]]]`;
    const bMarker = `[[[B${i}]]]`;
    const nextHMarker = `[[[H${i + 1}]]]`;

    const hStart = output.indexOf(hMarker);
    const bStart = output.indexOf(bMarker);
    if (hStart === -1 || bStart === -1 || bStart < hStart) {
      // Fallback: if single-section batch and model omitted markers, use full text
      if (batch.length === 1 && output.trim()) {
        results.set(batch[0].index, {
          heading: batch[0].section.heading,
          body: output.trim(),
        });
      }
      continue;
    }

    const heading = output
      .slice(hStart + hMarker.length, bStart)
      .trim();
    const bEnd =
      i + 1 < batch.length ? output.indexOf(nextHMarker, bStart) : -1;
    const body = (
      bEnd === -1
        ? output.slice(bStart + bMarker.length)
        : output.slice(bStart + bMarker.length, bEnd)
    ).trim();

    results.set(batch[i].index, {
      heading: heading || batch[i].section.heading,
      body: body || batch[i].section.body,
    });
  }

  return results;
}

async function translateBatch(
  apiKey: string,
  batch: BatchItem[]
): Promise<{
  ok: boolean;
  status: number;
  results: Map<number, TranslatableSection>;
}> {
  if (!canCallGroq()) {
    return { ok: false, status: 429, results: new Map() };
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
        max_tokens: 4096,
        messages: [
          {
            role: "system",
            content:
              "You are a precise technical translator. Translate all non-English text into clear, natural English.\n" +
              "Keep every marker like [[[H0]]] and [[[B0]]] EXACTLY as given, in the exact same order.\n" +
              "Preserve all Markdown formatting (lists, bold, tables, blockquotes, links, inline code, fenced code blocks).\n" +
              "NEVER translate URLs, file paths, repo names, CLI commands, flags, or code inside backticks/fences.\n" +
              "Output only the translated text with its markers — no extra commentary.",
          },
          {
            role: "user",
            content: serializeBatch(batch),
          },
        ],
      }),
      cache: "no-store",
    });

    if (res.status === 429) {
      callsToday = MAX_TRANSLATE_REQUESTS_PER_DAY;
      return { ok: false, status: 429, results: new Map() };
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("[/api/translate] Groq error:", res.status, errText.slice(0, 300));
      return { ok: false, status: res.status, results: new Map() };
    }

    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = payload.choices?.[0]?.message?.content?.trim();
    if (!raw) {
      return { ok: false, status: 502, results: new Map() };
    }

    const parsed = parseBatchOutput(raw, batch);
    return {
      ok: parsed.size > 0,
      status: parsed.size > 0 ? 200 : 502,
      results: parsed,
    };
  } catch (err) {
    console.error("[/api/translate] Request exception:", err);
    return { ok: false, status: 502, results: new Map() };
  }
}

export async function POST(request: NextRequest) {
  let body: { sections?: unknown };
  try {
    body = (await request.json()) as { sections?: unknown };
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

  // Only translate sections that actually contain non-English script
  const toTranslate: BatchItem[] = [];
  sanitized.forEach((section, index) => {
    if (detectNonEnglish(`${section.heading}\n${section.body}`)) {
      toTranslate.push({ index, section });
    }
  });

  if (toTranslate.length === 0) {
    return NextResponse.json({ sections: sanitized, cached: false });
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

  const batches = buildBatches(toTranslate);
  const translatedSections = sanitized.map((s) => ({ ...s }));
  let anySucceeded = false;
  let rateLimited = false;

  // Run batches in small groups of 2 to stay gentle on Groq free-tier TPM
  for (let i = 0; i < batches.length; i += 2) {
    const group = batches.slice(i, i + 2);
    const groupResults = await Promise.all(
      group.map((batch) => translateBatch(apiKey, batch))
    );

    for (const res of groupResults) {
      if (res.status === 429) rateLimited = true;
      if (res.ok) {
        anySucceeded = true;
        for (const [idx, translated] of res.results.entries()) {
          translatedSections[idx] = translated;
        }
      }
    }
    if (rateLimited) break;
  }

  if (!anySucceeded) {
    return NextResponse.json(
      {
        error: rateLimited
          ? "Translation rate limit reached. Showing original text."
          : "Could not translate right now. Showing original text.",
      },
      { status: rateLimited ? 429 : 502 }
    );
  }

  setCachedTranslation(cacheKey, translatedSections);
  return NextResponse.json({ sections: translatedSections, cached: false });
}

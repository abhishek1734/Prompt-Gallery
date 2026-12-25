import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  callAiWithFallback,
  getAiProvidersStatus,
  hasAnyAiProvider,
} from "@/lib/ai-fallback";
import { detectNonEnglish, type TranslatableSection } from "@/lib/translate";

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 160;
const MAX_SECTIONS = 14;
const MAX_SECTION_CHARS = 3000;
const MAX_BATCH_CHARS = 1800;

interface CacheEntry {
  sections: TranslatableSection[];
  provider?: string;
  expiresAt: number;
}

const translationCache = new Map<string, CacheEntry>();

function makeCacheKey(sections: TranslatableSection[]): string {
  const hash = createHash("sha256");
  hash.update(JSON.stringify(sections));
  return hash.digest("hex");
}

function setCachedTranslation(
  key: string,
  sections: TranslatableSection[],
  provider?: string
) {
  if (translationCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = translationCache.keys().next().value;
    if (oldestKey) translationCache.delete(oldestKey);
  }
  translationCache.set(key, {
    sections,
    provider,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

function getCachedTranslation(key: string): CacheEntry | null {
  const entry = translationCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    translationCache.delete(key);
    return null;
  }
  return entry;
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
      if (batch.length === 1 && output.trim()) {
        results.set(batch[0].index, {
          heading: batch[0].section.heading,
          body: output.trim(),
        });
      }
      continue;
    }

    const heading = output.slice(hStart + hMarker.length, bStart).trim();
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

async function translateBatch(batch: BatchItem[]): Promise<{
  ok: boolean;
  provider?: string;
  results: Map<number, TranslatableSection>;
}> {
  const response = await callAiWithFallback({
    temperature: 0.15,
    maxTokens: 4096,
    timeoutMs: 12000,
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
  });

  if (!response?.text) {
    return { ok: false, results: new Map() };
  }

  const parsed = parseBatchOutput(response.text, batch);
  return {
    ok: parsed.size > 0,
    provider: response.provider,
    results: parsed,
  };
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
        heading:
          typeof item.heading === "string" ? item.heading.slice(0, 180) : "",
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
    return NextResponse.json({
      sections: cached.sections,
      provider: cached.provider,
      cached: true,
    });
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

  if (!hasAnyAiProvider()) {
    return NextResponse.json(
      {
        error: "Translation service is temporarily unavailable. Showing original text.",
        providers: getAiProvidersStatus(),
      },
      { status: 503 }
    );
  }

  const batches = buildBatches(toTranslate);
  const translatedSections = sanitized.map((s) => ({ ...s }));
  let anySucceeded = false;
  let lastProvider: string | undefined;

  for (let i = 0; i < batches.length; i += 2) {
    const group = batches.slice(i, i + 2);
    const groupResults = await Promise.all(
      group.map((batch) => translateBatch(batch))
    );

    for (const res of groupResults) {
      if (res.ok) {
        anySucceeded = true;
        lastProvider = res.provider ?? lastProvider;
        for (const [idx, translated] of res.results.entries()) {
          translatedSections[idx] = translated;
        }
      }
    }
  }

  if (!anySucceeded) {
    return NextResponse.json(
      {
        error: "Could not translate right now. Showing original text.",
        providers: getAiProvidersStatus(),
      },
      { status: 502 }
    );
  }

  setCachedTranslation(cacheKey, translatedSections, lastProvider);
  return NextResponse.json({
    sections: translatedSections,
    provider: lastProvider,
    cached: false,
  });
}

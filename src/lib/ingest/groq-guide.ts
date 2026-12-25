/**
 * Free-tier-safe Groq README summarizer.
 *
 * Safeguards to guarantee we NEVER exceed Groq's free tier:
 * - Hard-coded lightweight free-tier model (`llama-3.1-8b-instant`).
 * - Strict input truncation (4,000 chars) and short output cap (450 tokens).
 * - Hard in-process daily call limit (20 calls / UTC day).
 * - Stops immediately on HTTP 429 without retrying.
 * - Never throws; returns null on any error so callers fall back cleanly.
 */

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_FREE_MODEL = "llama-3.1-8b-instant";
const MAX_INPUT_CHARS = 4000;
const MAX_OUTPUT_TOKENS = 450;
const MAX_CALLS_PER_DAY = 20;

let counterDay = "";
let callsToday = 0;

function getUtcDay(): string {
  return new Date().toISOString().slice(0, 10);
}

function canCallFreeTier(): boolean {
  const today = getUtcDay();
  if (counterDay !== today) {
    counterDay = today;
    callsToday = 0;
  }
  return callsToday < MAX_CALLS_PER_DAY;
}

export function getGroqFreeTierStatus() {
  const today = getUtcDay();
  const used = counterDay === today ? callsToday : 0;
  return {
    configured: Boolean(process.env.GROQ_API_KEY),
    model: GROQ_FREE_MODEL,
    usedToday: used,
    limitPerDay: MAX_CALLS_PER_DAY,
  };
}

export async function generateGuideFromReadmeWithGroq(
  repo: string,
  readmeMarkdown: string
): Promise<string | null> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;
  if (!canCallFreeTier()) return null;

  const trimmedReadme = readmeMarkdown.trim().slice(0, MAX_INPUT_CHARS);
  if (trimmedReadme.length < 40) return null;

  // Reserve slot before fetching so concurrent requests can't overshoot the cap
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
        temperature: 0.1,
        max_tokens: MAX_OUTPUT_TOKENS,
        messages: [
          {
            role: "system",
            content:
              "You write concise, factual install and usage guides for AI skills strictly from the provided GitHub README. " +
              "Rules: ONLY state facts, commands, requirements, and steps that explicitly appear in the README. " +
              "NEVER invent CLI commands, flags, packages, or URLs. If the README does not give install steps, briefly summarize what the skill does and what the README says about using it. " +
              "Output plain Markdown using short bullet points and fenced code blocks only when verbatim commands appear in the README.",
          },
          {
            role: "user",
            content: `Repository: ${repo}\n\nREADME:\n${trimmedReadme}`,
          },
        ],
      }),
      cache: "no-store",
    });

    // Hard-stop on rate limit (free tier protection — never retry)
    if (res.status === 429) {
      callsToday = MAX_CALLS_PER_DAY;
      return null;
    }

    if (!res.ok) return null;

    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = payload.choices?.[0]?.message?.content?.trim();
    return text && text.length >= 20 ? text : null;
  } catch {
    return null;
  }
}

export interface AiWhenToUseResult {
  whenToUse: string[];
  whenNotToUse: string[];
}

function cleanBulletList(value: unknown, maxItems: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === "string" ? item.replace(/^[-•*]\s*/, "").trim() : ""))
    .filter((item) => item.length >= 6 && item.length <= 160)
    .slice(0, maxItems);
}

/**
 * Uses Groq free tier (`llama-3.1-8b-instant`) to summarize a skill's
 * SKILL.md / description into short, scannable "When to use" (and optional
 * "When not to use") bullet points. Always returns null on error or 429 so
 * callers fall back cleanly.
 */
export async function generateWhenToUseWithGroq(
  title: string,
  description: string,
  sourceMarkdown: string
): Promise<AiWhenToUseResult | null> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;
  if (!canCallFreeTier()) return null;

  const context = [
    `Skill: ${title}`,
    description ? `Description: ${description}` : "",
    sourceMarkdown ? `Content:\n${sourceMarkdown.trim().slice(0, 3200)}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  if (context.length < 25) return null;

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
        temperature: 0.2,
        max_tokens: 280,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "Write crisp, scannable bullet points telling users when to use an AI skill based strictly on the provided text. " +
              'Return JSON only: {"whenToUse": string[], "whenNotToUse": string[]}. ' +
              "Rules: 3 to 5 short points in whenToUse (each 6-16 words, starting with an action verb or scenario). " +
              "Include 0 to 3 short points in whenNotToUse only if clear limits/non-goals are implied by the text. " +
              "Never invent unsupported features or tools.",
          },
          {
            role: "user",
            content: context,
          },
        ],
      }),
      cache: "no-store",
    });

    if (res.status === 429) {
      callsToday = MAX_CALLS_PER_DAY;
      return null;
    }

    if (!res.ok) return null;

    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = payload.choices?.[0]?.message?.content?.trim();
    if (!raw) return null;

    const parsed = JSON.parse(raw) as {
      whenToUse?: unknown;
      whenNotToUse?: unknown;
    };
    const whenToUse = cleanBulletList(parsed.whenToUse, 5);
    const whenNotToUse = cleanBulletList(parsed.whenNotToUse, 3);

    if (whenToUse.length === 0) return null;
    return { whenToUse, whenNotToUse };
  } catch {
    return null;
  }
}

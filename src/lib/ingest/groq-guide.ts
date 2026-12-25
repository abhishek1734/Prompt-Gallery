import {
  callAiWithFallback,
  getAiProvidersStatus,
} from "@/lib/ai-fallback";

/**
 * Free-tier-safe AI README summarizer & "When to use" bullet generator.
 * Automatically fails over: Groq → Gemini (Google AI Studio) → OpenRouter free tier.
 * Never throws; returns null when all providers are unavailable or capped so
 * callers fall back cleanly to verbatim README / SKILL.md sections.
 */

const MAX_INPUT_CHARS = 4000;
const MAX_OUTPUT_TOKENS = 450;

export function getGroqFreeTierStatus() {
  const providers = getAiProvidersStatus();
  const groq = providers[0];
  return {
    configured: providers.some((p) => p.configured),
    model: "groq -> gemini -> openrouter",
    usedToday: groq?.usedToday ?? 0,
    limitPerDay: groq?.dailyLimit ?? 120,
    providers,
  };
}

export async function generateGuideFromReadmeWithGroq(
  repo: string,
  readmeMarkdown: string
): Promise<string | null> {
  const trimmedReadme = readmeMarkdown.trim().slice(0, MAX_INPUT_CHARS);
  if (trimmedReadme.length < 40) return null;

  const result = await callAiWithFallback({
    temperature: 0.1,
    maxTokens: MAX_OUTPUT_TOKENS,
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
  });

  const text = result?.text?.trim();
  return text && text.length >= 20 ? text : null;
}

export interface AiWhenToUseResult {
  whenToUse: string[];
  whenNotToUse: string[];
}

function cleanBulletList(value: unknown, maxItems: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) =>
      typeof item === "string" ? item.replace(/^[-•*]\s*/, "").trim() : ""
    )
    .filter((item) => item.length >= 6 && item.length <= 160)
    .slice(0, maxItems);
}

/**
 * Summarizes a skill's SKILL.md / description into short, scannable
 * "When to use" (and optional "When not to use") bullet points using the
 * free-tier failover chain (Groq → Gemini → OpenRouter).
 */
export async function generateWhenToUseWithGroq(
  title: string,
  description: string,
  sourceMarkdown: string
): Promise<AiWhenToUseResult | null> {
  const context = [
    `Skill: ${title}`,
    description ? `Description: ${description}` : "",
    sourceMarkdown ? `Content:\n${sourceMarkdown.trim().slice(0, 3200)}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  if (context.length < 25) return null;

  const result = await callAiWithFallback({
    temperature: 0.2,
    maxTokens: 280,
    jsonMode: true,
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
  });

  if (!result?.text) return null;

  try {
    const parsed = JSON.parse(result.text) as {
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

/**
 * Shared free-tier AI caller with automatic provider failover:
 *   1. Groq       (`llama-3.1-8b-instant`)                    via GROQ_API_KEY
 *   2. Gemini     (`gemini-2.5-flash`, Google AI Studio)      via GEMINI_API_KEY
 *   3. OpenRouter (`meta-llama/llama-3.3-70b-instruct:free`)  via OPENROUTER_API_KEY
 *
 * Safeguards:
 * - Providers without an env key are silently skipped.
 * - Per-provider daily UTC call cap to stay strictly within free tiers.
 * - Per-provider 15-minute cooldown after HTTP 429 or server errors.
 * - 8-second timeout per attempt so requests never hang.
 * - Never throws and never logs API keys.
 */

export type AiProviderId = "groq" | "gemini" | "openrouter";

export interface AiMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AiFallbackRequest {
  messages: AiMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
  /** Optional override for per-attempt timeout in milliseconds. */
  timeoutMs?: number;
}

export interface AiFallbackResponse {
  text: string;
  provider: AiProviderId;
}

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "openai/gpt-oss-20b";

const GEMINI_MODEL = "gemini-3.5-flash-lite";
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

const OPENROUTER_ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const OPENROUTER_MODEL = "openrouter/free";

const COOLDOWN_MS = 60 * 1000;
const DEFAULT_TIMEOUT_MS = 8000;

interface ProviderState {
  day: string;
  calls: number;
  dailyLimit: number;
  cooldownUntil: number;
  lastStatus: number | null;
  lastError: string | null;
}

const providerStates: Record<AiProviderId, ProviderState> = {
  groq: {
    day: "",
    calls: 0,
    dailyLimit: 120,
    cooldownUntil: 0,
    lastStatus: null,
    lastError: null,
  },
  gemini: {
    day: "",
    calls: 0,
    dailyLimit: 120,
    cooldownUntil: 0,
    lastStatus: null,
    lastError: null,
  },
  openrouter: {
    day: "",
    calls: 0,
    dailyLimit: 80,
    cooldownUntil: 0,
    lastStatus: null,
    lastError: null,
  },
};

function getUtcDay(): string {
  return new Date().toISOString().slice(0, 10);
}

function getApiKey(id: AiProviderId): string | undefined {
  if (id === "groq") return process.env.GROQ_API_KEY?.trim() || undefined;
  if (id === "gemini") return process.env.GEMINI_API_KEY?.trim() || undefined;
  return process.env.OPENROUTER_API_KEY?.trim() || undefined;
}

function canUseProvider(id: AiProviderId): boolean {
  const key = getApiKey(id);
  if (!key) return false;

  const state = providerStates[id];
  const now = Date.now();
  if (now < state.cooldownUntil) return false;

  const today = getUtcDay();
  if (state.day !== today) {
    state.day = today;
    state.calls = 0;
  }
  return state.calls < state.dailyLimit;
}

function markCooldown(id: AiProviderId, ms = COOLDOWN_MS) {
  providerStates[id].cooldownUntil = Date.now() + ms;
}

export function hasAnyAiProvider(): boolean {
  return (
    canUseProvider("groq") ||
    canUseProvider("gemini") ||
    canUseProvider("openrouter")
  );
}

export function getNextCooldownRemainingMs(): number {
  const now = Date.now();
  const configured = (["groq", "gemini", "openrouter"] as AiProviderId[]).filter(
    (id) => Boolean(getApiKey(id))
  );
  if (configured.length === 0) return 0;

  let minRemaining = Number.POSITIVE_INFINITY;
  for (const id of configured) {
    const st = providerStates[id];
    const remaining = st.cooldownUntil - now;
    if (remaining <= 0) {
      // Provider is not cooling down (might be daily-capped)
      return 0;
    }
    if (remaining < minRemaining) minRemaining = remaining;
  }

  return Number.isFinite(minRemaining) ? Math.max(0, minRemaining) : 0;
}

export function getAiProvidersStatus() {
  const today = getUtcDay();
  const now = Date.now();
  return (["groq", "gemini", "openrouter"] as AiProviderId[]).map((id) => {
    const st = providerStates[id];
    const remaining = Math.max(0, st.cooldownUntil - now);
    return {
      provider: id,
      configured: Boolean(getApiKey(id)),
      usedToday: st.day === today ? st.calls : 0,
      dailyLimit: st.dailyLimit,
      coolingDown: remaining > 0,
      cooldownRemainingMs: remaining,
      lastStatus: st.lastStatus,
      lastError: st.lastError,
    };
  });
}

async function callOpenAiCompatible(
  id: "groq" | "openrouter",
  endpoint: string,
  model: string,
  apiKey: string,
  req: AiFallbackRequest,
  extraHeaders?: Record<string, string>
): Promise<{ text: string | null; status: number }> {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    req.timeoutMs ?? DEFAULT_TIMEOUT_MS
  );

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        ...extraHeaders,
      },
      body: JSON.stringify({
        model,
        temperature: req.temperature ?? 0.15,
        max_tokens: req.maxTokens ?? 1024,
        ...(req.jsonMode ? { response_format: { type: "json_object" } } : {}),
        messages: req.messages,
      }),
      cache: "no-store",
      signal: controller.signal,
    });

    if (res.status === 429) {
      providerStates[id].lastStatus = 429;
      providerStates[id].lastError = "rate_limited";
      markCooldown(id);
      return { text: null, status: 429 };
    }

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      providerStates[id].lastStatus = res.status;
      providerStates[id].lastError = errBody.slice(0, 120) || `http_${res.status}`;
      console.error(`[ai-fallback] ${id} error:`, res.status, errBody.slice(0, 240));
      if (res.status >= 500) markCooldown(id, 5 * 60 * 1000);
      return { text: null, status: res.status };
    }

    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = payload.choices?.[0]?.message?.content?.trim() || null;
    providerStates[id].lastStatus = text ? 200 : 502;
    providerStates[id].lastError = text ? null : "empty_response";
    return { text, status: text ? 200 : 502 };
  } catch (err) {
    const name = err instanceof Error ? err.name : "error";
    providerStates[id].lastStatus = 502;
    providerStates[id].lastError = name;
    console.error(`[ai-fallback] ${id} exception:`, name);
    return { text: null, status: 502 };
  } finally {
    clearTimeout(timer);
  }
}

async function callGemini(
  apiKey: string,
  req: AiFallbackRequest
): Promise<{ text: string | null; status: number }> {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    req.timeoutMs ?? DEFAULT_TIMEOUT_MS
  );

  const systemText = req.messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n")
    .trim();

  const contents = req.messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

  try {
    const res = await fetch(GEMINI_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        ...(systemText
          ? { system_instruction: { parts: [{ text: systemText }] } }
          : {}),
        contents:
          contents.length > 0
            ? contents
            : [{ role: "user", parts: [{ text: systemText }] }],
        generationConfig: {
          maxOutputTokens: req.maxTokens ?? 1024,
          ...(req.jsonMode ? { responseMimeType: "application/json" } : {}),
        },
      }),
      cache: "no-store",
      signal: controller.signal,
    });

    if (res.status === 429) {
      providerStates.gemini.lastStatus = 429;
      providerStates.gemini.lastError = "rate_limited";
      markCooldown("gemini");
      return { text: null, status: 429 };
    }

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      providerStates.gemini.lastStatus = res.status;
      providerStates.gemini.lastError = errBody.slice(0, 120) || `http_${res.status}`;
      console.error("[ai-fallback] gemini error:", res.status, errBody.slice(0, 240));
      if (res.status >= 500) markCooldown("gemini", 5 * 60 * 1000);
      return { text: null, status: res.status };
    }

    const payload = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const parts = payload.candidates?.[0]?.content?.parts ?? [];
    const text = parts
      .map((p) => p.text ?? "")
      .join("")
      .trim();
    providerStates.gemini.lastStatus = text ? 200 : 502;
    providerStates.gemini.lastError = text ? null : "empty_response";
    return { text: text || null, status: text ? 200 : 502 };
  } catch (err) {
    const name = err instanceof Error ? err.name : "error";
    providerStates.gemini.lastStatus = 502;
    providerStates.gemini.lastError = name;
    console.error("[ai-fallback] gemini exception:", name);
    return { text: null, status: 502 };
  } finally {
    clearTimeout(timer);
  }
}

export async function callAiWithFallback(
  req: AiFallbackRequest
): Promise<AiFallbackResponse | null> {
  const order: AiProviderId[] = ["groq", "gemini", "openrouter"];

  for (const id of order) {
    if (!canUseProvider(id)) continue;
    const apiKey = getApiKey(id);
    if (!apiKey) continue;

    // Reserve slot before calling so concurrent requests respect daily caps
    providerStates[id].calls += 1;

    const result =
      id === "gemini"
        ? await callGemini(apiKey, req)
        : id === "groq"
          ? await callOpenAiCompatible("groq", GROQ_ENDPOINT, GROQ_MODEL, apiKey, req)
          : await callOpenAiCompatible(
              "openrouter",
              OPENROUTER_ENDPOINT,
              OPENROUTER_MODEL,
              apiKey,
              req,
              {
                "HTTP-Referer":
                  process.env.NEXT_PUBLIC_SITE_URL ||
                  "https://skillsgallery.vercel.app",
                "X-Title": "Skills Gallery",
              }
            );

    if (result.text) {
      return { text: result.text, provider: id };
    }
  }

  return null;
}

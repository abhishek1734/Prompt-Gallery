export const SUPPORTED_AGENTS = [
  "Claude Code",
  "Codex",
  "GitHub Copilot",
  "Cursor",
  "Gemini CLI",
  "OpenCode",
  "Windsurf",
] as const;

export type SupportedAgent = (typeof SUPPORTED_AGENTS)[number];

export type CompatibilityStatus =
  | "confirmed"
  | "likely"
  | "needs_changes"
  | "unknown";

export interface AgentCompatibilityEntry {
  status: CompatibilityStatus;
  reason: string;
}

export type AgentCompatibilityMap = Partial<
  Record<SupportedAgent, AgentCompatibilityEntry>
>;

export const AGENT_SHORT_LABELS: Record<SupportedAgent, string> = {
  "Claude Code": "Claude",
  Codex: "Codex",
  "GitHub Copilot": "Copilot",
  Cursor: "Cursor",
  "Gemini CLI": "Gemini",
  OpenCode: "OpenCode",
  Windsurf: "Windsurf",
};

export const COMPATIBILITY_LABELS: Record<CompatibilityStatus, string> = {
  confirmed: "Confirmed",
  likely: "Likely",
  needs_changes: "Needs changes",
  unknown: "Unknown",
};

export const AGENT_TO_SLUG: Record<SupportedAgent, string> = {
  "Claude Code": "claude-code",
  Codex: "codex",
  "GitHub Copilot": "github-copilot",
  Cursor: "cursor",
  "Gemini CLI": "gemini-cli",
  OpenCode: "opencode",
  Windsurf: "windsurf",
};

const SLUG_TO_AGENT: Record<string, SupportedAgent> = Object.fromEntries(
  SUPPORTED_AGENTS.map((agent) => [AGENT_TO_SLUG[agent], agent])
);

export function agentToSlug(agent: SupportedAgent): string {
  return AGENT_TO_SLUG[agent];
}

export function parseAgentParam(value: string | null): SupportedAgent[] {
  if (!value) return [];
  const parts = value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const resolved: SupportedAgent[] = [];
  for (const part of parts) {
    const bySlug = SLUG_TO_AGENT[part.toLowerCase()];
    if (bySlug && !resolved.includes(bySlug)) {
      resolved.push(bySlug);
      continue;
    }
    const byName = SUPPORTED_AGENTS.find(
      (a) => a.toLowerCase() === part.toLowerCase()
    );
    if (byName && !resolved.includes(byName)) {
      resolved.push(byName);
    }
  }
  return resolved;
}

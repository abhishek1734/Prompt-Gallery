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

export function parseAgentParam(value: string | null): SupportedAgent[] {
  if (!value) return [];
  const parts = value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.filter((p): p is SupportedAgent =>
    SUPPORTED_AGENTS.includes(p as SupportedAgent)
  );
}

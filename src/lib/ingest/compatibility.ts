import {
  SUPPORTED_AGENTS,
  type AgentCompatibilityMap,
  type CompatibilityStatus,
  type SupportedAgent,
} from "@/lib/agents";
import { SKILL_CATEGORIES, type SkillCategory } from "@/types/database";

const PERMISSIVE_LICENSES = new Set([
  "MIT",
  "APACHE-2.0",
  "APACHE 2.0",
  "BSD-2-CLAUSE",
  "BSD-3-CLAUSE",
  "ISC",
  "UNLICENSE",
  "CC0-1.0",
  "CC-BY-4.0",
  "0BSD",
]);

export function isPermissiveLicense(license: string | null | undefined): boolean {
  if (!license) return false;
  const normalized = license.trim().toUpperCase();
  if (PERMISSIVE_LICENSES.has(normalized)) return true;
  // Handle compound SPDX like "MIT OR Apache-2.0"
  if (normalized.includes(" OR ")) {
    return normalized
      .split(" OR ")
      .some((part) => PERMISSIVE_LICENSES.has(part.trim()));
  }
  return false;
}

export function buildExcerpt(markdown: string, maxChars = 420): string {
  const cleaned = markdown
    .replace(/^---[\s\S]*?---\s*/m, "")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length <= maxChars) return cleaned;
  return `${cleaned.slice(0, maxChars).trimEnd()}…`;
}

export interface CompatibilityInput {
  rawMarkdown?: string | null;
  description?: string | null;
  declaredTools?: string[];
  repoFiles?: string[];
}

const AGENT_PATTERNS: Record<
  SupportedAgent,
  {
    mention: RegExp;
    configFiles: string[];
    exclusiveSyntax: RegExp[];
  }
> = {
  "Claude Code": {
    mention: /\bclaude\s*code\b|\.claude\/|CLAUDE\.md/i,
    configFiles: [".claude/", "CLAUDE.md", ".claude/skills"],
    exclusiveSyntax: [/\bCLAUDE\.md\b/i, /\/compact\b/i, /\bclaude\s+mcp\b/i],
  },
  Codex: {
    mention: /\bcodex\b|AGENTS\.md|\.codex\//i,
    configFiles: ["AGENTS.md", ".codex/"],
    exclusiveSyntax: [/\bAGENTS\.md\b/i, /\$codex\b/i],
  },
  "GitHub Copilot": {
    mention: /\bcopilot\b|copilot-instructions\.md|\.github\/prompts/i,
    configFiles: [
      ".github/copilot-instructions.md",
      ".github/prompts/",
      ".github/instructions/",
    ],
    exclusiveSyntax: [/copilot-instructions\.md/i, /\.instructions\.md/i],
  },
  Cursor: {
    mention: /\bcursor\b|\.cursor\/|\.cursorrules/i,
    configFiles: [".cursor/", ".cursor/rules", ".cursorrules"],
    exclusiveSyntax: [/\.cursorrules/i, /\.mdc\b/i],
  },
  "Gemini CLI": {
    mention: /\bgemini\s*cli\b|GEMINI\.md|\.gemini\//i,
    configFiles: ["GEMINI.md", ".gemini/"],
    exclusiveSyntax: [/\bGEMINI\.md\b/i, /\.gemini\//i],
  },
  OpenCode: {
    mention: /\bopencode\b|\.opencode\//i,
    configFiles: [".opencode/", "opencode.json"],
    exclusiveSyntax: [/opencode\.json/i],
  },
  Windsurf: {
    mention: /\bwindsurf\b|\.windsurfrules|\.windsurf\//i,
    configFiles: [".windsurfrules", ".windsurf/"],
    exclusiveSyntax: [/\.windsurfrules/i, /\.windsurf\//i],
  },
};

function hasStandardSkillFrontmatter(markdown: string): boolean {
  return /^---\s*\n[\s\S]*?\bname:\s*.+[\s\S]*?\bdescription:\s*.+[\s\S]*?\n---/m.test(
    markdown
  );
}

/**
 * Classifies compatibility for each of the 7 agents without guessing:
 * - Confirmed: author states support or repo ships setup for that agent
 * - Likely: standard SKILL.md with no agent-specific features
 * - Needs changes: relies on another agent's features
 * - Unknown: not enough information
 */
export function classifyAgentCompatibility(
  input: CompatibilityInput
): AgentCompatibilityMap {
  const md = input.rawMarkdown ?? "";
  const desc = input.description ?? "";
  const combinedText = `${desc}\n${md}`;
  const declared = new Set(
    (input.declaredTools ?? []).map((t) => t.trim().toLowerCase())
  );
  const filesLower = (input.repoFiles ?? []).map((f) => f.toLowerCase());
  const isStandardSkill = md.trim().length > 0 && hasStandardSkillFrontmatter(md);

  // Detect which agents have exclusive features referenced in the skill
  const exclusiveToAgents = SUPPORTED_AGENTS.filter((agent) =>
    AGENT_PATTERNS[agent].exclusiveSyntax.some((re) => re.test(combinedText))
  );

  const result: AgentCompatibilityMap = {};

  for (const agent of SUPPORTED_AGENTS) {
    const pattern = AGENT_PATTERNS[agent];
    const authorDeclared =
      declared.has(agent.toLowerCase()) || pattern.mention.test(combinedText);
    const repoShipsSetup = pattern.configFiles.some((cfg) =>
      filesLower.some((f) => f.includes(cfg.toLowerCase()))
    );

    if (repoShipsSetup) {
      result[agent] = {
        status: "confirmed",
        reason: `Repository ships ${agent} configuration files.`,
      };
      continue;
    }

    if (authorDeclared) {
      result[agent] = {
        status: "confirmed",
        reason: `Author or skill instructions explicitly target ${agent}.`,
      };
      continue;
    }

    const otherExclusive = exclusiveToAgents.filter((a) => a !== agent);
    if (otherExclusive.length > 0) {
      result[agent] = {
        status: "needs_changes",
        reason: `Relies on ${otherExclusive.join(", ")}-specific files or syntax.`,
      };
      continue;
    }

    if (isStandardSkill) {
      result[agent] = {
        status: "likely",
        reason: "Standard SKILL.md format with no agent-specific dependencies.",
      };
      continue;
    }

    result[agent] = {
      status: "unknown",
      reason: "Not enough information in SKILL.md or repository metadata.",
    };
  }

  return result;
}

export function extractCuratedDetails(input: {
  title: string;
  description?: string | null;
  rawMarkdown?: string | null;
  tags?: string[];
  repoFiles?: string[];
}) {
  const md = input.rawMarkdown ?? "";
  const filesLower = (input.repoFiles ?? []).map((f) => f.toLowerCase());

  const needsScripts =
    filesLower.some(
      (f) =>
        f.endsWith(".sh") ||
        f.endsWith(".py") ||
        f.endsWith(".ts") ||
        f.endsWith(".js") ||
        f.includes("scripts/")
    ) || /```(?:bash|sh|zsh|python)\b/i.test(md);

  const needsMcp =
    /\bmcp\b|model context protocol|mcpServers/i.test(md) ||
    filesLower.some((f) => f.includes("mcp"));

  const requirements: string[] = [];
  if (needsScripts) requirements.push("Local script execution (CLI / runtime)");
  if (needsMcp) requirements.push("MCP server connection");
  if (/\bgit\b/i.test(md)) requirements.push("Git repository access");
  if (/\bdocker\b/i.test(md)) requirements.push("Docker");
  if (/\bnode|npm|pnpm\b/i.test(md)) requirements.push("Node.js");
  if (/\bpython\b|pip\b/i.test(md)) requirements.push("Python 3");
  if (requirements.length === 0) {
    requirements.push("Markdown-capable AI coding agent");
  }

  // Extract up to 4 use-case bullets from headings or list items
  const useCases: string[] = [];
  const bulletMatches = md.match(/^\s*[-*]\s+([^\n]{12,110})/gm) ?? [];
  for (const line of bulletMatches.slice(0, 4)) {
    const clean = line.replace(/^\s*[-*]\s+/, "").replace(/[*_`]/g, "").trim();
    if (clean && !useCases.includes(clean)) useCases.push(clean);
  }
  if (useCases.length === 0 && input.description) {
    useCases.push(input.description.trim());
  }

  const rawDesc = (input.description ?? "").trim();
  const summary = rawDesc
    ? rawDesc.length > 220
      ? `${rawDesc.slice(0, 217).trimEnd()}…`
      : rawDesc
    : `Curated workflow skill for ${input.title}.`;

  return {
    summary,
    useCases,
    requirements,
    needsScripts,
    needsMcp,
  };
}

export function mapCategory(
  tags: string[] = [],
  text = ""
): SkillCategory {
  const haystack = `${tags.join(" ")} ${text}`.toLowerCase();
  if (/\b(ui|ux|design|css|figma|tailwind|animation|frontend)\b/.test(haystack)) {
    return "Design";
  }
  if (/\b(write|writing|copy|blog|docs|documentation|article|prose)\b/.test(haystack)) {
    return "Writing";
  }
  if (/\b(research|search|analy|audit|review|sec|pentest|vuln)\b/.test(haystack)) {
    return "Research";
  }
  if (/\b(market|seo|growth|ads|social|launch)\b/.test(haystack)) {
    return "Marketing";
  }
  if (/\b(workflow|productiv|plan|task|git|deploy|ops|automation)\b/.test(haystack)) {
    return "Productivity";
  }
  if (SKILL_CATEGORIES.includes("Coding")) {
    return "Coding";
  }
  return "Coding";
}

export function highestConfirmedAgents(
  map: AgentCompatibilityMap
): SupportedAgent[] {
  return SUPPORTED_AGENTS.filter(
    (agent) =>
      map[agent]?.status === "confirmed" || map[agent]?.status === "likely"
  );
}

export type { CompatibilityStatus };

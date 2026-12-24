import type { SupportedAgent } from "@/lib/agents";

interface AgentIconProps {
  agent: SupportedAgent;
  size?: number;
  className?: string;
}

/**
 * Consistent 1.75px stroke-weight icons for the 7 supported AI coding agents.
 */
export function AgentIcon({
  agent,
  size = 14,
  className = "",
}: AgentIconProps) {
  switch (agent) {
    case "Claude Code":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={className}
        >
          <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" />
        </svg>
      );
    case "Codex":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={className}
        >
          <rect x="3" y="4" width="18" height="16" rx="3" />
          <path d="m8 9 3 3-3 3M13 15h3" />
        </svg>
      );
    case "GitHub Copilot":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={className}
        >
          <path d="M6 10a6 6 0 0 1 12 0v5a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3v-5Z" />
          <path d="M9.5 11.5v2M14.5 11.5v2M4 12v3M20 12v3" />
        </svg>
      );
    case "Cursor":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={className}
        >
          <path d="m5 4 14 7.5-6.2 1.8L10.5 20 5 4Z" />
        </svg>
      );
    case "Gemini CLI":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={className}
        >
          <path d="M12 3c0 5-4 9-9 9 5 0 9 4 9 9 0-5 4-9 9-9-5 0-9-4-9-9Z" />
        </svg>
      );
    case "OpenCode":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={className}
        >
          <polyline points="8 7 3 12 8 17" />
          <polyline points="16 7 21 12 16 17" />
          <line x1="13.5" y1="6" x2="10.5" y2="18" />
        </svg>
      );
    case "Windsurf":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={className}
        >
          <path d="M3 16c3-6 7-10 12-10-1.5 3.5-1.5 6.5 1 10H3Z" />
          <path d="M6 19h14" />
        </svg>
      );
  }
}

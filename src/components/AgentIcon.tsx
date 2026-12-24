import type { SupportedAgent } from "@/lib/agents";

interface AgentIconProps {
  agent: SupportedAgent;
  size?: number;
  className?: string;
}

/**
 * Brand logos for the 7 supported AI coding agents.
 */
export function AgentIcon({
  agent,
  size = 14,
  className = "",
}: AgentIconProps) {
  switch (agent) {
    case "Claude Code":
      // Anthropic / Claude starburst mark
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M12 2.2v19.6M3.5 7.1l17 9.8M20.5 7.1l-17 9.8M5.1 4.4l13.8 15.2M18.9 4.4 5.1 19.6"
            stroke="#D97757"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      );

    case "Codex":
      // OpenAI hexagonal knot mark
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={className}
        >
          <path d="M12 3a4.5 4.5 0 0 1 3.9 2.25l3.1 1.8a4.5 4.5 0 0 1 0 7.8l-3.1 1.8A4.5 4.5 0 0 1 8.1 18.9l-3.1-1.8a4.5 4.5 0 0 1 0-7.8l3.1-1.8A4.5 4.5 0 0 1 12 3Z" />
          <path d="M12 8.2 15.3 10.1v3.8L12 15.8l-3.3-1.9v-3.8L12 8.2Z" />
        </svg>
      );

    case "GitHub Copilot":
      // GitHub Copilot visor mark
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
          className={className}
        >
          <path d="M12 3C7.8 3 5 5.6 4.4 9.5c-.9.4-1.4 1.3-1.4 2.4v2.2c0 1.4.9 2.5 2.1 2.8.8 2 3.1 3.1 6.9 3.1s6.1-1.1 6.9-3.1c1.2-.3 2.1-1.4 2.1-2.8v-2.2c0-1.1-.5-2-1.4-2.4C19 5.6 16.2 3 12 3Zm-3.6 9.8c0-.7.5-1.3 1.2-1.3s1.2.6 1.2 1.3v1.9c0 .7-.5 1.3-1.2 1.3s-1.2-.6-1.2-1.3v-1.9Zm4.8 0c0-.7.5-1.3 1.2-1.3s1.2.6 1.2 1.3v1.9c0 .7-.5 1.3-1.2 1.3s-1.2-.6-1.2-1.3v-1.9Z" />
        </svg>
      );

    case "Cursor":
      // Cursor 3D isometric cube + pointer mark
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M12 2.5 20.5 7.4v9.2L12 21.5l-8.5-4.9V7.4L12 2.5Z"
            fill="currentColor"
            fillOpacity="0.14"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="m12 2.5 8.5 4.9L12 12.2 3.5 7.4 12 2.5Z"
            fill="currentColor"
            fillOpacity="0.35"
          />
          <path d="M12 12.2v9.3" stroke="currentColor" strokeWidth="1.7" />
        </svg>
      );

    case "Gemini CLI":
      // Google Gemini 4-point sparkle
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <defs>
            <linearGradient
              id="gemini-spark"
              x1="3"
              y1="3"
              x2="21"
              y2="21"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#4285F4" />
              <stop offset="55%" stopColor="#7C5CFF" />
              <stop offset="100%" stopColor="#E96D9B" />
            </linearGradient>
          </defs>
          <path
            d="M12 2C12 7.5 7.5 12 2 12c5.5 0 10 4.5 10 10 0-5.5 4.5-10 10-10-5.5 0-10-4.5-10-10Z"
            fill="url(#gemini-spark)"
          />
        </svg>
      );

    case "OpenCode":
      // OpenCode terminal bracket mark
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <rect
            x="3"
            y="4"
            width="18"
            height="16"
            rx="4"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <path
            d="m9.5 9-3 3 3 3M14.5 9l3 3-3 3M12.8 8.5l-1.6 7"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "Windsurf":
      // Windsurf wave / sail mark
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M4 17.5C6.5 10 11 5.5 17.5 5c-2.2 3.8-2.2 7.5.5 12.5H4Z"
            fill="#09B6A2"
          />
          <path
            d="M5 20h14"
            stroke="#09B6A2"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

"use client";

import { Check, Copy, Sparkles, Terminal } from "lucide-react";
import { useState } from "react";

interface SkillInstallationProps {
  command: string;
  prompt: string;
}

export function SkillInstallation({ command, prompt }: SkillInstallationProps) {
  const [tab, setTab] = useState<"command" | "prompt">("command");
  const [copied, setCopied] = useState(false);

  const activeText = tab === "command" ? command : prompt;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(activeText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  }

  return (
    <section aria-labelledby="installation-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="installation-heading"
          className="text-[12px] font-semibold tracking-[0.08em] text-muted uppercase"
        >
          Installation
        </h2>

        <div
          role="tablist"
          aria-label="Installation method"
          className="inline-flex items-center gap-0.5 rounded-[10px] border border-border bg-surface p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "command"}
            onClick={() => {
              setTab("command");
              setCopied(false);
            }}
            className={`pressable inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1 text-[12.5px] font-medium transition-colors ${
              tab === "command"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted hover:text-foreground"
            }`}
          >
            <Terminal size={12.5} strokeWidth={1.85} aria-hidden="true" />
            <span>Command</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === "prompt"}
            onClick={() => {
              setTab("prompt");
              setCopied(false);
            }}
            className={`pressable inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1 text-[12.5px] font-medium transition-colors ${
              tab === "prompt"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted hover:text-foreground"
            }`}
          >
            <Sparkles size={12.5} strokeWidth={1.85} aria-hidden="true" />
            <span>Prompt</span>
          </button>
        </div>
      </div>

      <div className="group relative flex items-center justify-between gap-3 rounded-[10px] border border-border bg-surface px-4 py-3">
        <div className="min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tab === "command" ? (
            <code className="font-mono text-[13px] whitespace-nowrap text-foreground">
              <span className="mr-2 select-none text-muted">$</span>
              {command}
            </code>
          ) : (
            <p className="text-[13.5px] leading-relaxed text-foreground/90">
              {prompt}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => void handleCopy()}
          aria-label={copied ? "Copied" : tab === "command" ? "Copy command" : "Copy prompt"}
          title={copied ? "Copied" : tab === "command" ? "Copy command" : "Copy prompt"}
          className="pressable inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-transparent text-muted transition-colors hover:border-border hover:bg-background hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {copied ? (
            <Check
              size={15}
              strokeWidth={2.25}
              className="text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
          ) : (
            <Copy size={15} strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>
      </div>
    </section>
  );
}

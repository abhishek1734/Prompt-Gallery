"use client";

import { ArrowUpRight, Check, Copy, Terminal } from "lucide-react";
import { useState } from "react";
import type { GitHubInstallGuide } from "@/lib/github-guide";

interface InstallGuideProps {
  guide: GitHubInstallGuide;
}

function CopySnippetButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label="Copy command"
      className="pressable inline-flex items-center gap-1 rounded-[6px] border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-muted hover:text-foreground"
    >
      {copied ? (
        <>
          <Check size={11} strokeWidth={2.25} aria-hidden="true" />
          <span>Copied</span>
        </>
      ) : (
        <>
          <Copy size={11} strokeWidth={1.75} aria-hidden="true" />
          <span>Copy</span>
        </>
      )}
    </button>
  );
}

/**
 * Safely renders verbatim GitHub README markdown sections (headings, tables,
 * fenced code blocks, and lists) as React JSX with zero raw HTML injection.
 */
function renderSectionBody(body: string) {
  const lines = body.split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (/^\s*```/.test(line)) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^\s*```/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1; // skip closing fence
      const codeText = codeLines.join("\n").trim();
      if (codeText) {
        blocks.push(
          <div
            key={key++}
            className="relative overflow-hidden rounded-[10px] border border-border bg-background"
          >
            <div className="flex items-center justify-end border-b border-border/70 px-2.5 py-1">
              <CopySnippetButton text={codeText} />
            </div>
            <pre className="overflow-x-auto p-3 font-mono text-[12.5px] leading-relaxed text-foreground">
              <code>{codeText}</code>
            </pre>
          </div>
        );
      }
      continue;
    }

    // Markdown table
    if (
      line.trim().startsWith("|") &&
      i + 1 < lines.length &&
      /^\s*\|[\s:-]+\|/.test(lines[i + 1])
    ) {
      const parseRow = (r: string) =>
        r
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((c) => c.trim());

      const headers = parseRow(line);
      i += 2; // skip header + separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(parseRow(lines[i]));
        i += 1;
      }

      blocks.push(
        <div
          key={key++}
          className="overflow-x-auto rounded-[10px] border border-border bg-background"
        >
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-border bg-surface/60">
                {headers.map((h, idx) => (
                  <th
                    key={idx}
                    className="px-3 py-2 text-[12px] font-medium text-foreground"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {row.map((cell, cIdx) => {
                    const codeMatch = cell.match(/^`([^`]+)`$/);
                    return (
                      <td key={cIdx} className="px-3 py-2 text-muted">
                        {codeMatch ? (
                          <span className="inline-flex flex-wrap items-center gap-1.5">
                            <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[12px] text-foreground">
                              {codeMatch[1]}
                            </code>
                            <CopySnippetButton text={codeMatch[1]} />
                          </span>
                        ) : (
                          cell.replace(/`/g, "")
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Regular text / list item
    const trimmed = line.trim();
    const isListItem = /^([-*]|\d+\.)\s+/.test(trimmed);
    blocks.push(
      <p
        key={key++}
        className={`text-[13.5px] leading-relaxed text-muted ${isListItem ? "pl-3" : ""}`}
      >
        {trimmed.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")}
      </p>
    );
    i += 1;
  }

  return blocks;
}

export function InstallGuide({ guide }: InstallGuideProps) {
  return (
    <section
      aria-labelledby="install-guide-heading"
      className="space-y-4 rounded-[12px] border border-border bg-surface/50 p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Terminal
            size={16}
            strokeWidth={1.75}
            className="text-primary"
            aria-hidden="true"
          />
          <h2
            id="install-guide-heading"
            className="text-[16px] font-medium text-foreground"
          >
            Install &amp; usage guide
          </h2>
          {guide.source === "ai_summary" && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
              AI summary of README
            </span>
          )}
        </div>
        <a
          href={guide.readmeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-muted underline decoration-border underline-offset-4 hover:text-foreground"
        >
          <span>From {guide.repo} README</span>
          <ArrowUpRight size={13} strokeWidth={1.75} aria-hidden="true" />
        </a>
      </div>

      <div className="space-y-5">
        {guide.sections.map((section) => (
          <div key={section.heading} className="space-y-2.5">
            <h3 className="text-[13px] font-semibold uppercase tracking-wide text-foreground/80">
              {section.heading}
            </h3>
            <div className="space-y-2.5">{renderSectionBody(section.body)}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

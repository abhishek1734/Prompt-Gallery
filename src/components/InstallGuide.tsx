"use client";

import { ArrowUpRight, Check, ChevronRight, Copy, Terminal } from "lucide-react";
import { useState, type ReactNode } from "react";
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

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Strips stray HTML tags while preserving basic bold/summary text.
 */
function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/?[a-z][a-z0-9]*(?:\s+[^>]*)?>/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Parses inline markdown (`code`, **bold**, [label](url)) and simple <b>/<strong>
 * tags into safe React JSX nodes with zero raw HTML injection.
 */
function renderInline(input: string): ReactNode[] {
  // Normalize simple inline HTML bold tags to markdown **bold**
  const normalized = input
    .replace(/<\/?(?:b|strong)>/gi, "**")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/?(?:p|div|span|details|summary|em|i|code|kbd|sup|sub|small)(?:\s+[^>]*)?>/gi, "");

  const tokenRe =
    /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g;

  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRe.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(normalized.slice(lastIndex, match.index));
    }

    const token = match[0];
    if (token.startsWith("`") && token.endsWith("`")) {
      const code = token.slice(1, -1);
      nodes.push(
        <code
          key={key++}
          className="rounded-[5px] border border-border/70 bg-background px-1.5 py-0.5 font-mono text-[12px] text-foreground"
        >
          {code}
        </code>
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={key++} className="font-semibold text-foreground">
          {renderInline(token.slice(2, -2))}
        </strong>
      );
    } else {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      if (linkMatch && isSafeHttpUrl(linkMatch[2])) {
        nodes.push(
          <a
            key={key++}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-foreground underline decoration-border underline-offset-4 hover:decoration-primary"
          >
            {linkMatch[1]}
          </a>
        );
      } else if (linkMatch) {
        nodes.push(linkMatch[1]);
      } else {
        nodes.push(token);
      }
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < normalized.length) {
    nodes.push(normalized.slice(lastIndex));
  }

  return nodes;
}

/**
 * Safely renders verbatim GitHub README markdown sections (headings, collapsible
 * <details>/<summary> blocks, tables, fenced code blocks, lists, and inline code)
 * as React JSX with zero raw HTML injection.
 */
function renderSectionBody(body: string): ReactNode[] {
  const lines = body.split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Collapsible <details> ... <summary>...</summary> ... </details>
    if (/^<details(?:\s+[^>]*)?>$/i.test(trimmed)) {
      i += 1;
      let summaryText = "Details";
      const innerLines: string[] = [];
      let depth = 1;

      while (i < lines.length) {
        const inner = lines[i];
        const innerTrimmed = inner.trim();

        if (/^<details(?:\s+[^>]*)?>$/i.test(innerTrimmed)) {
          depth += 1;
          innerLines.push(inner);
          i += 1;
          continue;
        }

        if (/^<\/details>$/i.test(innerTrimmed)) {
          depth -= 1;
          i += 1;
          if (depth === 0) break;
          innerLines.push(inner);
          continue;
        }

        if (depth === 1 && /<summary(?:\s+[^>]*)?>/i.test(innerTrimmed)) {
          const singleLine = innerTrimmed.match(
            /^<summary(?:\s+[^>]*)?>([\s\S]*?)<\/summary>$/i
          );
          if (singleLine) {
            summaryText = singleLine[1];
            i += 1;
            continue;
          }
          // Multi-line <summary>
          const parts = [innerTrimmed.replace(/^<summary(?:\s+[^>]*)?>/i, "")];
          i += 1;
          while (i < lines.length) {
            const sumLine = lines[i].trim();
            if (/<\/summary>/i.test(sumLine)) {
              parts.push(sumLine.replace(/<\/summary>.*$/i, ""));
              i += 1;
              break;
            }
            parts.push(sumLine);
            i += 1;
          }
          summaryText = parts.join(" ");
          continue;
        }

        innerLines.push(inner);
        i += 1;
      }

      const cleanSummary = summaryText.trim();
      const innerBody = innerLines.join("\n").trim();

      if (innerBody) {
        blocks.push(
          <details
            key={key++}
            className="group overflow-hidden rounded-[10px] border border-border bg-background"
          >
            <summary className="flex cursor-pointer list-none items-center gap-2 px-3.5 py-2.5 text-[13.5px] font-medium text-foreground transition-colors hover:bg-surface/60 [&::-webkit-details-marker]:hidden">
              <ChevronRight
                size={15}
                strokeWidth={1.75}
                aria-hidden="true"
                className="shrink-0 text-muted transition-transform duration-200 group-open:rotate-90"
              />
              <span>{renderInline(cleanSummary)}</span>
            </summary>
            <div className="space-y-2.5 border-t border-border/70 px-3.5 py-3">
              {renderSectionBody(innerBody)}
            </div>
          </details>
        );
      } else if (stripHtmlTags(cleanSummary)) {
        blocks.push(
          <p key={key++} className="text-[13.5px] font-medium text-foreground">
            {renderInline(cleanSummary)}
          </p>
        );
      }
      continue;
    }

    // Stray closing </details> or standalone <summary> tags
    if (/^<\/?(?:details|summary)(?:\s+[^>]*)?>$/i.test(trimmed)) {
      i += 1;
      continue;
    }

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
      trimmed.startsWith("|") &&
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
                    {renderInline(h)}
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
                          renderInline(cell)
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

    // Subheading inside section (### / ####)
    const subHeadingMatch = trimmed.match(/^#{2,6}\s+(.+?)\s*#*\s*$/);
    if (subHeadingMatch) {
      blocks.push(
        <h4
          key={key++}
          className="pt-1 text-[13.5px] font-semibold text-foreground"
        >
          {renderInline(subHeadingMatch[1])}
        </h4>
      );
      i += 1;
      continue;
    }

    // Blank line
    if (!trimmed) {
      i += 1;
      continue;
    }

    // Unordered list block
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ul
          key={key++}
          className="list-disc space-y-1.5 pl-5 text-[13.5px] leading-relaxed text-muted marker:text-muted/60"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list block
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ol
          key={key++}
          className="list-decimal space-y-1.5 pl-5 text-[13.5px] leading-relaxed text-muted marker:text-muted/60"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Regular paragraph
    blocks.push(
      <p key={key++} className="text-[13.5px] leading-relaxed text-muted">
        {renderInline(trimmed)}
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

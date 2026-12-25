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
      className="pressable inline-flex shrink-0 items-center gap-1 rounded-[6px] border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-muted hover:text-foreground"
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

function resolveDocUrl(rawUrl: string, readmeUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith("#")) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    // Resolve relative GitHub README links (e.g. cli-install.md, docs/setup.md)
    try {
      const base = new URL(readmeUrl);
      const resolved = new URL(trimmed, base);
      if (resolved.protocol === "https:" || resolved.protocol === "http:") {
        return resolved.toString();
      }
    } catch {
      // ignore
    }
    return null;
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
 * Parses inline markdown (`code`, **bold**, [label](url), bare https URLs) and
 * simple HTML tags (<b>, <strong>, <a>) into safe React JSX with zero raw HTML injection.
 */
function renderInline(input: string, readmeUrl: string): ReactNode[] {
  const normalized = input
    // Safely convert inline HTML <a href="...">label</a> to markdown links
    .replace(
      /<a\s+[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
      (_m, href: string, label: string) => `[${stripHtmlTags(label)}](${href})`
    )
    .replace(/<\/?(?:b|strong)>/gi, "**")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(
      /<\/?(?:p|div|span|details|summary|em|i|code|kbd|sup|sub|small)(?:\s+[^>]*)?>/gi,
      ""
    );

  const tokenRe =
    /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\)|https?:\/\/[^\s)<>]+)/g;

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
          className="rounded-[5px] border border-border/80 bg-surface px-1.5 py-0.5 font-mono text-[12.5px] text-foreground"
        >
          {code}
        </code>
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={key++} className="font-semibold text-foreground">
          {renderInline(token.slice(2, -2), readmeUrl)}
        </strong>
      );
    } else if (token.startsWith("[")) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      const resolved = linkMatch ? resolveDocUrl(linkMatch[2], readmeUrl) : null;
      if (linkMatch && resolved) {
        nodes.push(
          <a
            key={key++}
            href={resolved}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline decoration-primary/35 underline-offset-4 transition-colors hover:decoration-primary"
          >
            {linkMatch[1]}
          </a>
        );
      } else if (linkMatch) {
        nodes.push(linkMatch[1]);
      } else {
        nodes.push(token);
      }
    } else {
      const cleaned = token.replace(/[.,;:]+$/, "");
      const trailing = token.slice(cleaned.length);
      const resolved = resolveDocUrl(cleaned, readmeUrl);
      if (resolved) {
        nodes.push(
          <a
            key={key++}
            href={resolved}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all text-primary underline decoration-primary/35 underline-offset-4 transition-colors hover:decoration-primary"
          >
            {cleaned}
          </a>
        );
        if (trailing) nodes.push(trailing);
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
function renderSectionBody(body: string, readmeUrl: string): ReactNode[] {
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
            <summary className="flex cursor-pointer list-none items-center gap-2 px-3.5 py-2.5 text-[15px] font-medium text-foreground transition-colors hover:bg-surface/60 [&::-webkit-details-marker]:hidden">
              <ChevronRight
                size={15}
                strokeWidth={1.75}
                aria-hidden="true"
                className="shrink-0 text-muted transition-transform duration-200 group-open:rotate-90"
              />
              <span>{renderInline(cleanSummary, readmeUrl)}</span>
            </summary>
            <div className="space-y-3 border-t border-border/70 px-3.5 py-3">
              {renderSectionBody(innerBody, readmeUrl)}
            </div>
          </details>
        );
      } else if (stripHtmlTags(cleanSummary)) {
        blocks.push(
          <p key={key++} className="text-[15px] font-medium text-foreground">
            {renderInline(cleanSummary, readmeUrl)}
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
            <div className="flex items-center justify-end border-b border-border/70 bg-surface/40 px-2.5 py-1.5">
              <CopySnippetButton text={codeText} />
            </div>
            <pre className="overflow-x-auto p-3.5 font-mono text-[13px] leading-relaxed text-foreground">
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
          <table className="w-full border-collapse text-left text-[14.5px]">
            <thead>
              <tr className="border-b border-border bg-surface/70">
                {headers.map((h, idx) => (
                  <th
                    key={idx}
                    className="px-4 py-2.5 text-[11.5px] font-semibold uppercase tracking-wider text-muted"
                  >
                    {renderInline(h, readmeUrl)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className="transition-colors hover:bg-surface/35"
                >
                  {row.map((cell, cIdx) => {
                    const codeMatch = cell.match(/^`([^`]+)`$/);
                    const isFirstCol = cIdx === 0;
                    return (
                      <td
                        key={cIdx}
                        className={`px-4 py-3 align-top leading-relaxed ${
                          isFirstCol
                            ? "whitespace-nowrap font-medium text-foreground"
                            : "text-foreground/85"
                        }`}
                      >
                        {codeMatch ? (
                          <div className="flex items-center justify-between gap-3">
                            <code className="rounded-[5px] border border-border/80 bg-surface px-2 py-0.5 font-mono text-[12.5px] text-foreground">
                              {codeMatch[1]}
                            </code>
                            {!isFirstCol && (
                              <CopySnippetButton text={codeMatch[1]} />
                            )}
                          </div>
                        ) : (
                          renderInline(cell, readmeUrl)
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
          className="pt-1 text-[14.5px] font-semibold text-foreground"
        >
          {renderInline(subHeadingMatch[1], readmeUrl)}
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
          className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-foreground/85 marker:text-primary/60"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, readmeUrl)}</li>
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
          className="list-decimal space-y-2 pl-5 text-[15px] leading-relaxed text-foreground/85 marker:font-medium marker:text-primary/70"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, readmeUrl)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Regular paragraph
    blocks.push(
      <p key={key++} className="text-[15px] leading-relaxed text-foreground/85">
        {renderInline(trimmed, readmeUrl)}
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
      className="space-y-5 rounded-[14px] border border-border bg-surface/40 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3.5">
        <div className="flex items-center gap-2">
          <Terminal
            size={16}
            strokeWidth={1.75}
            className="text-primary"
            aria-hidden="true"
          />
          <h2
            id="install-guide-heading"
            className="text-[16px] font-semibold text-foreground"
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
          className="inline-flex items-center gap-1 text-[12.5px] font-medium text-muted underline decoration-border underline-offset-4 hover:text-foreground"
        >
          <span>From {guide.repo} README</span>
          <ArrowUpRight size={13} strokeWidth={1.75} aria-hidden="true" />
        </a>
      </div>

      <div className="divide-y divide-border/60">
        {guide.sections.map((section, idx) => (
          <div
            key={section.heading}
            className={`space-y-3 ${idx === 0 ? "pb-5" : idx === guide.sections.length - 1 ? "pt-5" : "py-5"}`}
          >
            <h3 className="text-[14.5px] font-semibold tracking-tight text-foreground">
              {section.heading}
            </h3>
            <div className="space-y-3">
              {renderSectionBody(section.body, guide.readmeUrl)}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

"use client";

import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronRight,
  Copy,
  Info,
  Lightbulb,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import type { GitHubInstallGuide } from "@/lib/github-guide";

interface InstallGuideProps {
  guide: GitHubInstallGuide;
}

function slugifyHeading(heading: string, index: number): string {
  const base = heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `readme-${index}-${base || "section"}`;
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

function resolveRawImageUrl(rawUrl: string, readmeUrl: string): string | null {
  const resolved = resolveDocUrl(rawUrl, readmeUrl);
  if (!resolved) return null;

  // Convert github.com/owner/repo/blob/branch/path to raw.githubusercontent.com
  const blobMatch = resolved.match(
    /^https?:\/\/github\.com\/([^/]+\/[^/]+)\/blob\/([^/]+)\/(.+)$/i
  );
  if (blobMatch) {
    const cleanPath = blobMatch[3].replace(/\?raw=true$/i, "");
    return `https://raw.githubusercontent.com/${blobMatch[1]}/${blobMatch[2]}/${cleanPath}`;
  }
  return resolved;
}

const BADGE_URL_RE =
  /shields\.io|badgen\.net|codecov\.io|star-history|trendshift|visitorbadge|komarev\.com/i;

/**
 * Strips stray HTML tags while preserving basic text.
 */
function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/?[a-z][a-z0-9]*(?:\s+[^>]*)?>/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Parses inline markdown (`code`, **bold**, *italic*, [label](url), bare URLs)
 * and simple HTML tags (<b>, <strong>, <a>) into safe React JSX.
 */
function renderInline(input: string, readmeUrl: string): ReactNode[] {
  const normalized = input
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
    /(`[^`]+`|\*\*[^*]+\*\*|(?<!\*)\*[^*\s][^*]*\*(?!\*)|\[[^\]]+\]\([^)\s]+\)|https?:\/\/[^\s)<>]+)/g;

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
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={key++} className="italic text-foreground/90">
          {renderInline(token.slice(1, -1), readmeUrl)}
        </em>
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

const ALERT_STYLES = {
  NOTE: {
    label: "Note",
    icon: Info,
    wrapper: "border-primary/40 bg-primary/5",
    title: "text-primary",
  },
  TIP: {
    label: "Tip",
    icon: Lightbulb,
    wrapper: "border-emerald-500/40 bg-emerald-500/5",
    title: "text-emerald-600 dark:text-emerald-400",
  },
  IMPORTANT: {
    label: "Important",
    icon: Info,
    wrapper: "border-violet-500/40 bg-violet-500/5",
    title: "text-violet-600 dark:text-violet-400",
  },
  WARNING: {
    label: "Warning",
    icon: AlertTriangle,
    wrapper: "border-amber-500/40 bg-amber-500/5",
    title: "text-amber-600 dark:text-amber-400",
  },
  CAUTION: {
    label: "Caution",
    icon: AlertTriangle,
    wrapper: "border-red-500/40 bg-red-500/5",
    title: "text-red-600 dark:text-red-400",
  },
} as const;

/**
 * Safely renders verbatim GitHub README markdown sections (headings, alerts,
 * blockquotes, images, collapsible <details>/<summary> blocks, tables, fenced
 * code blocks, lists, and inline formatting) with zero raw HTML injection.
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

    // Horizontal rule
    if (/^(?:[-*_]\s*){3,}$/.test(trimmed)) {
      blocks.push(<hr key={key++} className="border-border/60" />);
      i += 1;
      continue;
    }

    // Fenced code block
    const fenceMatch = line.match(/^\s*```([\w+-]*)/);
    if (fenceMatch) {
      const lang = fenceMatch[1]?.trim() || "";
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
            <div className="flex items-center justify-between border-b border-border/70 bg-surface/40 px-3 py-1.5">
              <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
                {lang || "code"}
              </span>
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

    // Blockquotes & GitHub Alerts
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }
      const firstLine = quoteLines[0] ?? "";
      const alertMatch = firstLine.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*$/i);
      if (alertMatch) {
        const alertKey = alertMatch[1].toUpperCase() as keyof typeof ALERT_STYLES;
        const style = ALERT_STYLES[alertKey];
        const Icon = style.icon;
        const rest = quoteLines.slice(1).join("\n").trim();
        blocks.push(
          <div
            key={key++}
            className={`space-y-1.5 rounded-[10px] border-l-2 px-4 py-3 ${style.wrapper}`}
          >
            <p className={`inline-flex items-center gap-1.5 text-[13px] font-semibold ${style.title}`}>
              <Icon size={14} strokeWidth={2} aria-hidden="true" />
              <span>{style.label}</span>
            </p>
            {rest && (
              <div className="space-y-2 text-[14.5px] leading-relaxed text-foreground/85">
                {renderSectionBody(rest, readmeUrl)}
              </div>
            )}
          </div>
        );
      } else {
        const quoteBody = quoteLines.join("\n").trim();
        blocks.push(
          <blockquote
            key={key++}
            className="space-y-2 rounded-r-[10px] border-l-2 border-primary/45 bg-surface/60 px-4 py-2.5 text-[15px] leading-relaxed text-foreground/85"
          >
            {renderSectionBody(quoteBody, readmeUrl)}
          </blockquote>
        );
      }
      continue;
    }

    // Standalone markdown image
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)$/);
    if (imgMatch) {
      const alt = imgMatch[1] || "README image";
      const src = resolveRawImageUrl(imgMatch[2], readmeUrl);
      if (src && !BADGE_URL_RE.test(src)) {
        blocks.push(
          <figure key={key++} className="overflow-hidden rounded-[10px] border border-border bg-background">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={alt}
              loading="lazy"
              className="block h-auto max-h-[420px] w-full object-contain"
            />
          </figure>
        );
      }
      i += 1;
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
          className="pt-1.5 text-[14.5px] font-semibold text-foreground"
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
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ""));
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
  const showToc = guide.sections.length >= 3;

  return (
    <section
      aria-labelledby="install-guide-heading"
      className="space-y-5 rounded-[14px] border border-border bg-surface/40 p-5 sm:p-6"
    >
      <div className="space-y-3 border-b border-border/70 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen
              size={16}
              strokeWidth={1.75}
              className="text-primary"
              aria-hidden="true"
            />
            <h2
              id="install-guide-heading"
              className="text-[16px] font-semibold text-foreground"
            >
              README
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
            <span>View on GitHub ({guide.repo})</span>
            <ArrowUpRight size={13} strokeWidth={1.75} aria-hidden="true" />
          </a>
        </div>

        {/* Quick-jump section pills for easy scanning */}
        {showToc && (
          <nav
            aria-label="README sections"
            className="flex flex-wrap gap-1.5"
          >
            {guide.sections.map((section, idx) => (
              <a
                key={section.heading}
                href={`#${slugifyHeading(section.heading, idx)}`}
                className="pressable rounded-full border border-border bg-background px-2.5 py-1 text-[12px] font-medium text-muted transition-colors hover:border-foreground/25 hover:text-foreground"
              >
                {section.heading}
              </a>
            ))}
          </nav>
        )}
      </div>

      <div className="divide-y divide-border/60">
        {guide.sections.map((section, idx) => (
          <section
            key={section.heading}
            id={slugifyHeading(section.heading, idx)}
            className={`scroll-mt-20 space-y-3 ${
              idx === 0
                ? "pb-5"
                : idx === guide.sections.length - 1
                  ? "pt-5"
                  : "py-5"
            }`}
          >
            <h3 className="text-[15px] font-semibold tracking-tight text-foreground">
              {section.heading}
            </h3>
            <div className="space-y-3">
              {renderSectionBody(section.body, guide.readmeUrl)}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}

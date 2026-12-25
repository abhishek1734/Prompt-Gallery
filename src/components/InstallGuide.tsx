"use client";

import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronRight,
  Copy,
  Info,
  Languages,
  Lightbulb,
  Loader2,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { GitHubInstallGuide, SkillMarkdownDoc } from "@/lib/github-guide";
import {
  hasNonEnglishSections,
  type TranslatableSection,
} from "@/lib/translate";

interface InstallGuideProps {
  guide?: GitHubInstallGuide | null;
  skillDoc?: SkillMarkdownDoc | null;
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
      className="pressable inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[8px] border border-border bg-background px-3 text-[12px] font-medium text-muted transition-colors hover:border-foreground/25 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      {copied ? (
        <>
          <Check size={13} strokeWidth={2.25} className="text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <span>Copied</span>
        </>
      ) : (
        <>
          <Copy size={13} strokeWidth={1.75} aria-hidden="true" />
          <span>Copy</span>
        </>
      )}
    </button>
  );
}

function CopyIconButton({ text }: { text: string }) {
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
      aria-label={copied ? "Copied" : "Copy code"}
      title={copied ? "Copied" : "Copy code"}
      className="pressable inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-transparent text-muted transition-colors hover:border-border hover:bg-background/80 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      {copied ? (
        <Check
          size={16}
          strokeWidth={2.25}
          className="text-emerald-600 dark:text-emerald-400"
          aria-hidden="true"
        />
      ) : (
        <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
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
  /shields\.io|badgen\.net|codecov\.io|star-history|trendshift|visitorbadge|komarev\.com|github\.com\/[^/]+\/[^/]+\/(?:workflows|actions)|avatars\.githubusercontent\.com|opencollective|buymeacoffee|ko-fi|badge[s/_.-]/i;

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

function stripHtmlTags(raw: string): string {
  return decodeHtmlEntities(raw)
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/?[a-z][a-z0-9]*(?:\s+[^>]*)?>/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function extractAttr(attrs: string, name: string): string | null {
  const re = new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, "i");
  return attrs.match(re)?.[1] ?? null;
}

interface HtmlTableCellMedia {
  href: string | null;
  imgSrc: string | null;
  imgAlt: string;
  caption: string;
}

function parseHtmlTable(
  rawHtml: string,
  readmeUrl: string
): {
  isGallery: boolean;
  rows: HtmlTableCellMedia[][];
  textRows: string[][];
} {
  const trMatches = [...rawHtml.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)];
  const rows: HtmlTableCellMedia[][] = [];
  const textRows: string[][] = [];
  let mediaCount = 0;
  let totalCells = 0;

  for (const tr of trMatches) {
    const cellMatches = [
      ...tr[1].matchAll(/<(?:td|th)\b[^>]*>([\s\S]*?)<\/(?:td|th)>/gi),
    ];
    if (cellMatches.length === 0) continue;

    const mediaRow: HtmlTableCellMedia[] = [];
    const textRow: string[] = [];

    for (const cm of cellMatches) {
      totalCells += 1;
      const inner = cm[1] ?? "";
      const imgTag = inner.match(/<img\b([^>]*)>/i);
      const rawImgSrc = imgTag ? extractAttr(imgTag[1], "src") : null;
      const imgSrc = rawImgSrc ? resolveRawImageUrl(rawImgSrc, readmeUrl) : null;
      const imgAlt = imgTag ? extractAttr(imgTag[1], "alt") || "" : "";

      const linkTag = inner.match(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>/i);
      const href = linkTag ? resolveDocUrl(linkTag[1], readmeUrl) : null;

      const caption = stripHtmlTags(inner);
      if (imgSrc && !BADGE_URL_RE.test(imgSrc)) {
        mediaCount += 1;
      }
      mediaRow.push({ href, imgSrc, imgAlt, caption });
      textRow.push(inner.trim());
    }

    rows.push(mediaRow);
    textRows.push(textRow);
  }

  return {
    isGallery: totalCells > 0 && mediaCount / totalCells >= 0.5,
    rows,
    textRows,
  };
}

/**
 * Parses inline markdown (`code`, **bold**, *italic*, _italic_, [label](url),
 * bare URLs) and simple HTML tags (<b>, <strong>, <a>) into safe React JSX.
 */
function renderInline(input: string, readmeUrl: string): ReactNode[] {
  const normalized = decodeHtmlEntities(input)
    // Remove linked images & badge links that would otherwise collapse to [](url)
    .replace(/\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    // Safely convert inline HTML <a href="...">...</a>: drop if anchor only held an image/empty label
    .replace(
      /<a\s+[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
      (_m, href: string, inner: string) => {
        const label = stripHtmlTags(inner);
        return label ? `[${label}](${href})` : "";
      }
    )
    // Drop any empty markdown links like [](https://...) or [](LICENSE)
    .replace(/\[\s*\]\([^)]*\)/g, "")
    .replace(/<\/?(?:b|strong)>/gi, "**")
    .replace(/<\/?(?:i|em)>/gi, "*")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(
      /<\/?(?:p|div|span|details|summary|code|kbd|sup|sub|small|picture|source|img|center|table|thead|tbody|tr|td|th)(?:\s+[^>]*)?>/gi,
      ""
    )
    .replace(/\s{2,}/g, " ")
    .trim();

  if (!normalized) return [];

  const tokenRe =
    /(`[^`]+`|\*\*[^*]+\*\*|(?<!\*)\*[^*\s][^*]*\*(?!\*)|(?<!\w)_[^_\s][^_]*_(?!\w)|\[[^\]]+\]\([^)\s]+\)|https?:\/\/[^\s)<>]+)/g;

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
    } else if (
      (token.startsWith("*") && token.endsWith("*")) ||
      (token.startsWith("_") && token.endsWith("_"))
    ) {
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
 * blockquotes, HTML/markdown tables, media grids, images, collapsible
 * <details>/<summary> blocks, fenced code blocks, lists, and inline formatting)
 * with zero raw HTML injection and comfortable reading measure (max-w-[68ch]).
 */
function renderSectionBody(body: string, readmeUrl: string): ReactNode[] {
  const lines = body.split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Skip raw <picture>...</picture> blocks (logos/headers already shown in hero)
    if (/^<picture\b/i.test(trimmed)) {
      i += 1;
      while (i < lines.length && !/<\/picture>/i.test(lines[i])) {
        i += 1;
      }
      i += 1;
      continue;
    }

    // Parse raw HTML <table>...</table> blocks into clean gallery grids or tables
    if (/^<table\b/i.test(trimmed)) {
      const tableLines: string[] = [line];
      i += 1;
      while (i < lines.length && !/<\/table>/i.test(tableLines[tableLines.length - 1])) {
        tableLines.push(lines[i]);
        i += 1;
      }
      const parsed = parseHtmlTable(tableLines.join("\n"), readmeUrl);
      if (parsed.isGallery) {
        const items = parsed.rows
          .flat()
          .filter((cell) => cell.imgSrc || cell.caption);
        if (items.length > 0) {
          blocks.push(
            <div
              key={key++}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
            >
              {items.map((item, idx) => {
                const cardContent = (
                  <>
                    {item.imgSrc && (
                      <div className="aspect-video w-full overflow-hidden bg-surface">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.imgSrc}
                          alt={item.imgAlt || item.caption || "Showcase preview"}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                      </div>
                    )}
                    {item.caption && (
                      <div className="flex items-center justify-between gap-2 px-3 py-2">
                        <span className="line-clamp-2 text-[13px] font-medium text-foreground">
                          {item.caption}
                        </span>
                        {item.href && (
                          <ArrowUpRight
                            size={13}
                            strokeWidth={1.75}
                            aria-hidden="true"
                            className="shrink-0 text-muted group-hover:text-primary"
                          />
                        )}
                      </div>
                    )}
                  </>
                );

                return item.href ? (
                  <a
                    key={idx}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group overflow-hidden rounded-[10px] border border-border bg-background transition-colors hover:border-foreground/25"
                  >
                    {cardContent}
                  </a>
                ) : (
                  <div
                    key={idx}
                    className="group overflow-hidden rounded-[10px] border border-border bg-background"
                  >
                    {cardContent}
                  </div>
                );
              })}
            </div>
          );
        }
      } else if (parsed.textRows.length > 0) {
        blocks.push(
          <div
            key={key++}
            className="w-full max-w-[74ch] overflow-x-auto rounded-[10px] border border-border bg-background"
          >
            <table className="w-full border-collapse text-left text-[14.5px]">
              <tbody className="divide-y divide-border/70">
                {parsed.textRows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className="transition-colors hover:bg-surface/35"
                  >
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="px-4 py-3 align-top leading-relaxed text-foreground/85"
                      >
                        {renderInline(cell, readmeUrl)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      continue;
    }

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
            className="group w-full max-w-[74ch] overflow-hidden rounded-[10px] border border-border bg-background"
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
          <p
            key={key++}
            className="max-w-[68ch] text-[15px] font-medium text-foreground"
          >
            {renderInline(cleanSummary, readmeUrl)}
          </p>
        );
      }
      continue;
    }

    // Stray HTML container / void tags
    if (
      /^<\/?(?:details|summary|div|p|center|source|picture|br|table|thead|tbody|tr|td|th|img)(?:\s+[^>]*)?\/?>$/i.test(
        trimmed
      )
    ) {
      i += 1;
      continue;
    }

    // Skip empty markdown image-links like [](https://...) or badge-only lines
    if (
      /^(?:\[\s*\]\([^)]*\)\s*|\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)\s*|!\[[^\]]*\]\([^)]*shields\.io[^)]*\)\s*)+$/i.test(
        trimmed
      )
    ) {
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(?:[-*_]\s*){3,}$/.test(trimmed)) {
      blocks.push(<hr key={key++} className="border-border/60" />);
      i += 1;
      continue;
    }

    // Fenced code block (GitHub-style clean tinted block with constrained width)
    const fenceMatch = line.match(/^\s*```([\w+-]*)/);
    if (fenceMatch) {
      const lang = (fenceMatch[1]?.trim() || "").toLowerCase();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^\s*```/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1; // skip closing fence
      const codeText = codeLines.join("\n").trim();
      if (codeText) {
        const highlightHashComments =
          !lang || /^(bash|sh|zsh|shell|console|yaml|yml|python|py|toml|env)$/.test(lang);
        const splitLines = codeText.split("\n");
        blocks.push(
          <div
            key={key++}
            className="group relative w-full max-w-[74ch] overflow-hidden rounded-[8px] bg-surface"
          >
            <div className="absolute top-2 right-2 z-10">
              <CopyIconButton text={codeText} />
            </div>
            <pre className="overflow-x-auto px-4 py-3.5 pr-14 font-mono text-[13px] leading-[1.6] text-foreground">
              <code>
                {highlightHashComments
                  ? splitLines.map((cl, idx) => {
                      const isComment = /^\s*#/.test(cl);
                      return (
                        <span
                          key={idx}
                          className={isComment ? "text-muted" : undefined}
                        >
                          {cl}
                          {idx < splitLines.length - 1 ? "\n" : ""}
                        </span>
                      );
                    })
                  : codeText}
              </code>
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
      const alertMatch = firstLine.match(
        /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*$/i
      );
      if (alertMatch) {
        const alertKey = alertMatch[1].toUpperCase() as keyof typeof ALERT_STYLES;
        const style = ALERT_STYLES[alertKey];
        const Icon = style.icon;
        const rest = quoteLines.slice(1).join("\n").trim();
        blocks.push(
          <div
            key={key++}
            className={`max-w-[68ch] space-y-1.5 rounded-[10px] border-l-2 px-4 py-3 ${style.wrapper}`}
          >
            <p
              className={`inline-flex items-center gap-1.5 text-[13px] font-semibold ${style.title}`}
            >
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
            className="max-w-[68ch] space-y-2 rounded-r-[10px] border-l-2 border-primary/45 bg-surface/60 px-4 py-2.5 text-[15px] leading-relaxed text-foreground/85"
          >
            {renderSectionBody(quoteBody, readmeUrl)}
          </blockquote>
        );
      }
      continue;
    }

    // Standalone markdown image
    const imgMatch = trimmed.match(
      /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)$/
    );
    if (imgMatch) {
      const alt = imgMatch[1] || "README image";
      const src = resolveRawImageUrl(imgMatch[2], readmeUrl);
      if (src && !BADGE_URL_RE.test(src)) {
        blocks.push(
          <figure
            key={key++}
            className="overflow-hidden rounded-[10px] border border-border bg-background"
          >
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

    // Markdown table (constrained width so commands and copy buttons stay easy to reach)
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
          className="w-full max-w-[74ch] overflow-x-auto rounded-[10px] border border-border bg-background"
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
                            ? "font-medium text-foreground"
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
          className="max-w-[68ch] pt-1.5 text-[14.5px] font-semibold text-foreground"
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
          className="max-w-[68ch] list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-foreground/85 marker:text-primary/60"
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
          className="max-w-[68ch] list-decimal space-y-2 pl-5 text-[15px] leading-relaxed text-foreground/85 marker:font-medium marker:text-primary/70"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, readmeUrl)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Regular paragraph (constrained to comfortable 68ch reading measure)
    const rendered = renderInline(trimmed, readmeUrl);
    if (rendered.length > 0) {
      blocks.push(
        <p
          key={key++}
          className="max-w-[68ch] text-[15px] leading-relaxed text-foreground/85"
        >
          {rendered}
        </p>
      );
    }
    i += 1;
  }

  return blocks;
}

export function InstallGuide({ guide, skillDoc }: InstallGuideProps) {
  const hasSkill = Boolean(skillDoc && skillDoc.sections.length > 0);
  const hasReadme = Boolean(guide && guide.sections.length > 0);
  const [activeTab, setActiveTab] = useState<"skill" | "readme">(
    hasSkill ? "skill" : "readme"
  );
  // Default to AI Translated English whenever foreign-language content is detected
  const [languageView, setLanguageView] = useState<"translated" | "original">(
    "translated"
  );
  const [translatedByTab, setTranslatedByTab] = useState<
    Partial<Record<"skill" | "readme", TranslatableSection[]>>
  >({});
  const [providerByTab, setProviderByTab] = useState<
    Partial<Record<"skill" | "readme", string>>
  >({});
  const [translatingTab, setTranslatingTab] = useState<
    "skill" | "readme" | null
  >(null);
  const [translateErrorByTab, setTranslateErrorByTab] = useState<
    Partial<Record<"skill" | "readme", string>>
  >({});
  const [cooldownEndsAtByTab, setCooldownEndsAtByTab] = useState<
    Partial<Record<"skill" | "readme", number>>
  >({});
  const [cooldownSecondsLeft, setCooldownSecondsLeft] = useState<number>(0);

  const showingSkill = hasSkill && (activeTab === "skill" || !hasReadme);
  const currentTabKey: "skill" | "readme" = showingSkill ? "skill" : "readme";
  const originalSections = useMemo(
    () =>
      showingSkill ? (skillDoc?.sections ?? []) : (guide?.sections ?? []),
    [showingSkill, skillDoc, guide]
  );

  const isForeignLanguage = useMemo(
    () => hasNonEnglishSections(originalSections),
    [originalSections]
  );

  const translatedSections = translatedByTab[currentTabKey];
  const translateProvider = providerByTab[currentTabKey];
  const translateError = translateErrorByTab[currentTabKey];
  const cooldownEndsAt = cooldownEndsAtByTab[currentTabKey];
  const isTranslating = translatingTab === currentTabKey;

  const providerLabel = (() => {
    switch (translateProvider) {
      case "groq":
        return "Groq · GPT-OSS 20B";
      case "gemini":
        return "Gemini · 3.5 Flash-Lite";
      case "openrouter":
        return "OpenRouter · Free";
      default:
        return translateProvider || null;
    }
  })();

  // Live 1s countdown when free AI providers are in cooldown; auto-retry at 0s
  useEffect(() => {
    if (!cooldownEndsAt) return;

    const tabKey = currentTabKey;
    const tick = () => {
      const remaining = Math.max(
        0,
        Math.ceil((cooldownEndsAt - Date.now()) / 1000)
      );
      setCooldownSecondsLeft(remaining);
      if (remaining === 0) {
        setCooldownEndsAtByTab((prev) => {
          const next = { ...prev };
          delete next[tabKey];
          return next;
        });
        setTranslateErrorByTab((prev) => {
          const next = { ...prev };
          delete next[tabKey];
          return next;
        });
      }
    };

    const initialTimer = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(id);
    };
  }, [cooldownEndsAt, currentTabKey]);

  useEffect(() => {
    if (!isForeignLanguage) return;
    if (languageView !== "translated") return;
    if (translatedSections || translateError || cooldownEndsAt) return;
    if (originalSections.length === 0) return;

    const controller = new AbortController();
    const tabKey = currentTabKey;

    async function runTranslate() {
      setTranslatingTab(tabKey);
      try {
        const res = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sections: originalSections }),
          signal: controller.signal,
        });
        const data = (await res.json().catch(() => null)) as {
          sections?: TranslatableSection[];
          provider?: string;
          error?: string;
          retryAfterSeconds?: number;
        } | null;

        if (!res.ok || !data?.sections || data.sections.length === 0) {
          if (data?.retryAfterSeconds && data.retryAfterSeconds > 0) {
            setCooldownEndsAtByTab((prev) => ({
              ...prev,
              [tabKey]: Date.now() + data.retryAfterSeconds! * 1000,
            }));
          }
          setTranslateErrorByTab((prev) => ({
            ...prev,
            [tabKey]:
              data?.error ||
              "All free AI providers failed to respond. Showing original text.",
          }));
          return;
        }

        setCooldownEndsAtByTab((prev) => {
          const next = { ...prev };
          delete next[tabKey];
          return next;
        });
        setTranslatedByTab((prev) => ({
          ...prev,
          [tabKey]: data.sections,
        }));
        if (data.provider) {
          setProviderByTab((prev) => ({
            ...prev,
            [tabKey]: data.provider,
          }));
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setTranslateErrorByTab((prev) => ({
            ...prev,
            [tabKey]: "Network error while translating. Showing original text.",
          }));
        }
      } finally {
        if (!controller.signal.aborted) {
          setTranslatingTab((prev) => (prev === tabKey ? null : prev));
        }
      }
    }

    void runTranslate();
    return () => controller.abort();
  }, [
    isForeignLanguage,
    languageView,
    currentTabKey,
    originalSections,
    translatedSections,
    translateError,
    cooldownEndsAt,
  ]);

  if (!hasSkill && !hasReadme) return null;

  const showingTranslated =
    isForeignLanguage &&
    languageView === "translated" &&
    Boolean(translatedSections && translatedSections.length > 0);
  const sections = showingTranslated ? translatedSections! : originalSections;
  const sourceUrl = showingSkill ? skillDoc!.fileUrl : guide!.readmeUrl;
  const repoLabel = showingSkill ? skillDoc!.repo : guide!.repo;
  const docTitle = showingSkill ? "SKILL.md" : "README";
  const showToc = sections.length >= 3;

  return (
    <section
      aria-labelledby="install-guide-heading"
      className="space-y-5 border-t border-border/70 pt-6"
    >
      <div className="space-y-3 border-b border-border/70 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <BookOpen
              size={16}
              strokeWidth={1.75}
              className="text-primary"
              aria-hidden="true"
            />
            {hasSkill && hasReadme ? (
              <div
                role="tablist"
                aria-label="Document view"
                className="inline-flex items-center gap-0.5 rounded-[9px] border border-border bg-background p-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={showingSkill}
                  onClick={() => setActiveTab("skill")}
                  className={`pressable rounded-[7px] px-2.5 py-1 text-[12.5px] font-semibold transition-colors ${
                    showingSkill
                      ? "bg-surface text-foreground shadow-xs"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  SKILL.md
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={!showingSkill}
                  onClick={() => setActiveTab("readme")}
                  className={`pressable rounded-[7px] px-2.5 py-1 text-[12.5px] font-semibold transition-colors ${
                    !showingSkill
                      ? "bg-surface text-foreground shadow-xs"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  README
                </button>
              </div>
            ) : (
              <h2
                id="install-guide-heading"
                className="text-[16px] font-semibold text-foreground"
              >
                {docTitle}
              </h2>
            )}
            {hasSkill && hasReadme && (
              <h2 id="install-guide-heading" className="sr-only">
                {docTitle}
              </h2>
            )}
            {!showingSkill && guide?.source === "ai_summary" && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                AI summary of README
              </span>
            )}

            {/* AI Translated | Original toggle + inline status / model badge */}
            {isForeignLanguage && (
              <div className="inline-flex flex-wrap items-center gap-2">
                <div
                  role="tablist"
                  aria-label="Language view"
                  className="inline-flex items-center gap-0.5 rounded-[9px] border border-border bg-background p-0.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={languageView === "translated"}
                    onClick={() => setLanguageView("translated")}
                    className={`pressable inline-flex items-center gap-1.5 rounded-[7px] px-2.5 py-1 text-[12px] font-medium transition-colors ${
                      languageView === "translated"
                        ? "bg-surface text-foreground shadow-xs"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    {isTranslating && languageView === "translated" ? (
                      <Loader2
                        size={12}
                        className="animate-spin text-primary"
                        aria-hidden="true"
                      />
                    ) : (
                      <Languages
                        size={12}
                        strokeWidth={1.85}
                        className={
                          languageView === "translated"
                            ? "text-primary"
                            : "text-muted"
                        }
                        aria-hidden="true"
                      />
                    )}
                    <span>AI Translated</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={languageView === "original"}
                    onClick={() => setLanguageView("original")}
                    className={`pressable rounded-[7px] px-2.5 py-1 text-[12px] font-medium transition-colors ${
                      languageView === "original"
                        ? "bg-surface text-foreground shadow-xs"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    Original
                  </button>
                </div>

                {languageView === "translated" && isTranslating && (
                  <span className="text-[12px] text-muted">
                    Translating to English…
                  </span>
                )}
                {languageView === "translated" &&
                  !isTranslating &&
                  showingTranslated &&
                  providerLabel && (
                    <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-muted ring-1 ring-border/70">
                      via {providerLabel}
                    </span>
                  )}
                {languageView === "translated" &&
                  !isTranslating &&
                  translateError &&
                  (cooldownEndsAt && cooldownSecondsLeft > 0 ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-0.5 text-[11.5px] font-medium text-muted ring-1 ring-border/70">
                      <span>AI cooling down — retrying in</span>
                      <span className="font-semibold tabular-nums text-foreground">
                        {cooldownSecondsLeft}s
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2 text-[12px] text-muted">
                      <span>{translateError}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setTranslateErrorByTab((prev) => {
                            const next = { ...prev };
                            delete next[currentTabKey];
                            return next;
                          });
                        }}
                        className="font-medium text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary"
                      >
                        Retry
                      </button>
                    </span>
                  ))}
              </div>
            )}
          </div>

          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[12.5px] font-medium text-muted underline decoration-border underline-offset-4 hover:text-foreground"
          >
            <span>
              View {docTitle} on GitHub ({repoLabel})
            </span>
            <ArrowUpRight size={13} strokeWidth={1.75} aria-hidden="true" />
          </a>
        </div>

        {/* Quick-jump section pills for easy scanning */}
        {showToc && (
          <nav
            aria-label={`${docTitle} sections`}
            className="flex flex-wrap gap-1.5"
          >
            {sections.map((section, idx) => (
              <a
                key={`${activeTab}-${languageView}-${section.heading}-${idx}`}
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
        {sections.map((section, idx) => (
          <section
            key={`${activeTab}-${languageView}-${section.heading}-${idx}`}
            id={slugifyHeading(section.heading, idx)}
            className={`scroll-mt-20 space-y-3 ${
              idx === 0
                ? "pb-5"
                : idx === sections.length - 1
                  ? "pt-5"
                  : "py-5"
            }`}
          >
            <h3 className="text-[15px] font-semibold tracking-tight text-foreground">
              {section.heading}
            </h3>
            <div className="space-y-3">
              {renderSectionBody(section.body, sourceUrl)}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}

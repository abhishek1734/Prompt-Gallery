import type { SkillCategory } from "@/types/database";

interface CoverPalette {
  name: string;
  base: string;
  deep: string;
  mid: string;
  glow: string;
  accent: string;
}

const COVER_PALETTES: CoverPalette[] = [
  // Electric Indigo (ties to primary #3B46F2)
  {
    name: "indigo",
    base: "#080B18",
    deep: "#151F4E",
    mid: "#2C3CC9",
    glow: "#5B6CF9",
    accent: "#B8C2FF",
  },
  // Forest Moss (refined version of original moss palette)
  {
    name: "moss",
    base: "#081207",
    deep: "#183312",
    mid: "#3E6B24",
    glow: "#7BAE4B",
    accent: "#D9F2AC",
  },
  // Ocean Teal
  {
    name: "teal",
    base: "#061215",
    deep: "#0E333C",
    mid: "#1E6F7D",
    glow: "#4EB5BF",
    accent: "#BDEEF2",
  },
  // Deep Plum Dusk
  {
    name: "plum",
    base: "#120916",
    deep: "#2B1538",
    mid: "#5E3278",
    glow: "#9E63BF",
    accent: "#E3C8F5",
  },
  // Midnight Slate
  {
    name: "slate",
    base: "#0A0E14",
    deep: "#1B2533",
    mid: "#3B4D66",
    glow: "#738CA8",
    accent: "#D3DFED",
  },
  // Warm Copper Graphite
  {
    name: "copper",
    base: "#120D08",
    deep: "#2E1F13",
    mid: "#754C26",
    glow: "#BD8548",
    accent: "#F2D4AE",
  },
];

// Fine procedural film grain (zero network cost)
const NOISE_SVG_DATA_URI =
  "data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.65'/%3E%3C/svg%3E";

const ACRONYMS = new Set([
  "ai",
  "api",
  "cli",
  "css",
  "csv",
  "db",
  "dom",
  "gcp",
  "gpt",
  "html",
  "http",
  "ide",
  "ios",
  "js",
  "json",
  "llm",
  "mcp",
  "md",
  "ocr",
  "pdf",
  "pr",
  "qa",
  "sdk",
  "seo",
  "sql",
  "ssh",
  "svg",
  "ts",
  "ui",
  "url",
  "ux",
  "xml",
  "yaml",
]);

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededUnit(seed: number, offset: number): number {
  const x = Math.sin(seed * 0.0001 + offset * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Turns raw kebab-case or snake_case slugs (like "talking-head-recut" or "orca-cli")
 * into crisp editorial display titles ("Talking Head Recut", "Orca CLI").
 */
function formatDisplayTitle(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "Skill";
  // Only reformat if it looks like a slug (contains - or _ and no uppercase)
  const isSlugLike = /[-_]/.test(trimmed) && trimmed === trimmed.toLowerCase();
  if (!isSlugLike) return trimmed;

  return trimmed
    .split(/[-_]+/)
    .filter(Boolean)
    .map((word) => {
      if (ACRONYMS.has(word)) return word.toUpperCase();
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

function buildBackgroundLayers(
  palette: CoverPalette,
  seed: number,
  variant: number
): string {
  const x1 = Math.round(14 + seededUnit(seed, 1) * 72);
  const y1 = Math.round(18 + seededUnit(seed, 2) * 64);
  const x2 = Math.round(12 + seededUnit(seed, 3) * 76);
  const y2 = Math.round(22 + seededUnit(seed, 4) * 60);
  const angle = Math.round(115 + seededUnit(seed, 5) * 65);

  switch (variant) {
    case 0:
      // Aurora mesh: diagonal luminous pools
      return `
        radial-gradient(ellipse 78% 68% at ${x1}% 18%, ${palette.glow}66 0%, ${palette.mid}38 42%, transparent 74%),
        radial-gradient(ellipse 85% 70% at ${100 - x1}% 88%, ${palette.mid}80 0%, ${palette.deep}55 48%, transparent 80%),
        radial-gradient(ellipse 48% 42% at ${x2}% ${y2}%, ${palette.accent}26 0%, transparent 70%),
        linear-gradient(${angle}deg, ${palette.base} 0%, ${palette.deep} 58%, ${palette.base} 100%)
      `;
    case 1:
      // Luminous horizon sweep
      return `
        radial-gradient(ellipse 115% 68% at ${x1}% 102%, ${palette.glow}75 0%, ${palette.mid}55 38%, ${palette.deep}28 65%, transparent 84%),
        radial-gradient(ellipse 70% 50% at ${x2}% 12%, ${palette.mid}44 0%, transparent 70%),
        linear-gradient(180deg, ${palette.base} 0%, ${palette.deep}88 58%, ${palette.mid}40 100%)
      `;
    case 2:
      // Dual orb prism glow
      return `
        radial-gradient(circle at ${x1}% ${y1}%, ${palette.glow}62 0%, ${palette.mid}2E 40%, transparent 68%),
        radial-gradient(circle at ${100 - x1}% ${100 - y1}%, ${palette.accent}30 0%, ${palette.mid}44 35%, transparent 66%),
        linear-gradient(${angle}deg, ${palette.base} 0%, ${palette.deep} 50%, ${palette.base} 100%)
      `;
    default:
      // Soft diagonal silk band (no harsh SVG blur artifacts)
      return `
        linear-gradient(${angle}deg, transparent 18%, ${palette.mid}22 36%, ${palette.glow}45 48%, ${palette.accent}22 53%, ${palette.mid}18 60%, transparent 78%),
        radial-gradient(ellipse 80% 65% at ${x2}% 80%, ${palette.mid}6B 0%, ${palette.deep}40 50%, transparent 82%),
        radial-gradient(ellipse 65% 55% at ${x1}% 18%, ${palette.deep}CC 0%, transparent 75%),
        linear-gradient(160deg, ${palette.base} 0%, ${palette.deep} 65%, ${palette.base} 100%)
      `;
  }
}

function getTitleFontSize(displayTitle: string, size: "card" | "detail"): string {
  const len = displayTitle.length;
  const longestWord = displayTitle
    .split(/\s+/)
    .reduce((max, w) => Math.max(max, w.length), 1);

  if (size === "detail") {
    if (len <= 14 && longestWord <= 12) return "clamp(30px, 5.8cqw, 58px)";
    if (len <= 28 && longestWord <= 14) return "clamp(26px, 4.8cqw, 48px)";
    return "clamp(22px, 3.8cqw, 38px)";
  }

  if (len <= 12 && longestWord <= 10) return "clamp(20px, 8.8cqw, 32px)";
  if (len <= 22 && longestWord <= 12) return "clamp(18px, 7.2cqw, 26px)";
  return "clamp(16px, 6.2cqw, 22px)";
}

export interface SkillCoverArtProps {
  title: string;
  slug: string;
  description?: string;
  authorName?: string;
  category: SkillCategory;
  size?: "card" | "detail";
}

export function SkillCoverArt({
  title,
  slug,
  description,
  authorName,
  category,
  size = "card",
}: SkillCoverArtProps) {
  const seed = hashString(slug || title);
  const palette = COVER_PALETTES[seed % COVER_PALETTES.length];
  const variant = (seed >>> 3) % 4;
  const isDetail = size === "detail";

  const displayTitle = formatDisplayTitle(title);
  const shortDesc =
    description && description.length > 108
      ? `${description.slice(0, 108).trimEnd()}…`
      : description;

  return (
    <div
      className="skill-preview relative h-full w-full overflow-hidden select-none ring-1 ring-inset ring-white/10"
      style={{
        backgroundColor: palette.base,
        containerType: "inline-size",
      }}
    >
      {/* GPU-friendly layered mesh gradient */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: buildBackgroundLayers(palette, seed, variant),
        }}
        aria-hidden="true"
      />

      {/* Subtle architectural dot grid for tactile depth */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.14]"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.45) 0.75px, transparent 0.75px)",
          backgroundSize: "18px 18px",
          maskImage:
            "radial-gradient(ellipse 85% 75% at 50% 45%, rgba(0,0,0,0.85) 0%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 85% 75% at 50% 45%, rgba(0,0,0,0.85) 0%, transparent 100%)",
        }}
        aria-hidden="true"
      />

      {/* Soft top edge highlight for glass polish */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
        aria-hidden="true"
      />

      {/* Fine film grain */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.18] mix-blend-overlay"
        style={{
          backgroundImage: `url("${NOISE_SVG_DATA_URI}")`,
          backgroundSize: "180px 180px",
        }}
        aria-hidden="true"
      />

      {/* Gentle center vignette so white type pops cleanly without crushing colors */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 78% 60% at 50% 48%, rgba(5, 8, 12, 0.28) 0%, transparent 72%)",
        }}
        aria-hidden="true"
      />

      {/* Foreground centered layout */}
      <div
        className={`relative z-10 flex h-full w-full flex-col items-center ${
          isDetail
            ? "justify-between px-6 pt-10 pb-6 sm:px-12 sm:pt-14 sm:pb-7"
            : "justify-center px-6 py-7"
        }`}
      >
        <div className="flex w-full flex-1 flex-col items-center justify-center text-center">
          {/* Refined pill */}
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.08] px-3 py-1 text-[10.5px] font-medium tracking-[0.02em] text-white/90 backdrop-blur-sm sm:text-[11.5px]"
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: palette.accent }}
              aria-hidden="true"
            />
            <span>{category}</span>
          </span>

          {/* Crisp, readable title */}
          <span
            className={`mt-3 block max-w-[92%] font-semibold leading-[1.15] tracking-[-0.025em] text-white drop-shadow-[0_2px_14px_rgba(0,0,0,0.35)] ${
              isDetail ? "line-clamp-2 sm:mt-4" : "line-clamp-3"
            }`}
            style={{ fontSize: getTitleFontSize(displayTitle, size) }}
          >
            {displayTitle}
          </span>

          {/* Detail view: one-line description */}
          {isDetail && shortDesc && (
            <p className="mt-4 max-w-[76%] truncate text-[14px] font-normal leading-relaxed text-white/75 sm:text-[15.5px]">
              {shortDesc}
            </p>
          )}
        </div>

        {/* Detail view footer */}
        {isDetail && (
          <div className="mt-6 flex w-full items-center justify-between gap-4 border-t border-white/15 pt-4 text-[13px] text-white/75 sm:text-[14px]">
            <span className="truncate">
              {authorName ? `by ${authorName}` : "by Skills Gallery"}
            </span>
            <span className="shrink-0">{category}</span>
          </div>
        )}
      </div>
    </div>
  );
}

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
  // Obsidian (pure charcoal)
  {
    name: "obsidian",
    base: "#0E0E10",
    deep: "#1E1E22",
    mid: "#3A3A40",
    glow: "#686870",
    accent: "#D4D4D8",
  },
  // Cool Graphite (subtle steel undertone)
  {
    name: "graphite",
    base: "#0C0F14",
    deep: "#1B2029",
    mid: "#333C4A",
    glow: "#5E6B7E",
    accent: "#CBD5E1",
  },
  // Warm Stone (subtle sand/taupe undertone)
  {
    name: "stone",
    base: "#12100E",
    deep: "#24201C",
    mid: "#403932",
    glow: "#70655B",
    accent: "#DDD6CE",
  },
  // Ash Zinc (soft silver-grey)
  {
    name: "zinc",
    base: "#111113",
    deep: "#232327",
    mid: "#3E3E45",
    glow: "#6E6E78",
    accent: "#DCDCE0",
  },
  // Muted Pewter (faint cool sage-grey)
  {
    name: "pewter",
    base: "#0E1110",
    deep: "#1D2321",
    mid: "#343E3B",
    glow: "#5F6E6A",
    accent: "#CDD6D3",
  },
  // Soft Ink (quiet slate-neutral)
  {
    name: "ink",
    base: "#0D0E12",
    deep: "#1C1F28",
    mid: "#323747",
    glow: "#5B6278",
    accent: "#CED3E0",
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
        className={`relative z-10 flex h-full w-full flex-col items-center justify-center text-center ${
          isDetail
            ? "px-7 py-7 sm:px-10 sm:py-8"
            : "px-5 pt-10 pb-12 sm:px-6"
        }`}
      >
        {/* Small "{Category} Skill /" eyebrow in accent color */}
        <span
          className="text-[11px] font-semibold tracking-[0.04em] sm:text-[12px]"
          style={{ color: palette.accent }}
        >
          {category} Skill /
        </span>

        {/* Bold white name scaled to fit cleanly */}
        <span
          className={`mt-1.5 block max-w-full break-words font-bold leading-[1.08] tracking-[-0.03em] text-white drop-shadow-[0_2px_14px_rgba(0,0,0,0.38)] ${
            isDetail ? "line-clamp-2 sm:mt-2" : "line-clamp-3"
          }`}
          style={{ fontSize: getTitleFontSize(displayTitle, size) }}
        >
          {displayTitle}
        </span>

        {/* Detail view: one-line description */}
        {isDetail && shortDesc && (
          <p className="mt-2.5 max-w-[85%] truncate text-[13.5px] font-normal leading-relaxed text-white/75 sm:text-[14.5px]">
            {shortDesc}
          </p>
        )}

        {/* Detail view subtle author line */}
        {isDetail && (
          <p className="mt-3 text-[12px] font-medium text-white/60">
            {authorName ? `by ${authorName}` : "by Skills Gallery"}
          </p>
        )}
      </div>
    </div>
  );
}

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
  {
    name: "alabaster",
    base: "var(--cover-alabaster-base)",
    deep: "var(--cover-alabaster-deep)",
    mid: "var(--cover-alabaster-mid)",
    glow: "var(--cover-alabaster-glow)",
    accent: "var(--cover-alabaster-accent)",
  },
  {
    name: "mist",
    base: "var(--cover-mist-base)",
    deep: "var(--cover-mist-deep)",
    mid: "var(--cover-mist-mid)",
    glow: "var(--cover-mist-glow)",
    accent: "var(--cover-mist-accent)",
  },
  {
    name: "linen",
    base: "var(--cover-linen-base)",
    deep: "var(--cover-linen-deep)",
    mid: "var(--cover-linen-mid)",
    glow: "var(--cover-linen-glow)",
    accent: "var(--cover-linen-accent)",
  },
  {
    name: "zinc",
    base: "var(--cover-zinc-base)",
    deep: "var(--cover-zinc-deep)",
    mid: "var(--cover-zinc-mid)",
    glow: "var(--cover-zinc-glow)",
    accent: "var(--cover-zinc-accent)",
  },
  {
    name: "sage",
    base: "var(--cover-sage-base)",
    deep: "var(--cover-sage-deep)",
    mid: "var(--cover-sage-mid)",
    glow: "var(--cover-sage-glow)",
    accent: "var(--cover-sage-accent)",
  },
  {
    name: "cloud",
    base: "var(--cover-cloud-base)",
    deep: "var(--cover-cloud-deep)",
    mid: "var(--cover-cloud-mid)",
    glow: "var(--cover-cloud-glow)",
    accent: "var(--cover-cloud-accent)",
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

  const glowStrong = `color-mix(in srgb, ${palette.glow} 72%, transparent)`;
  const glowSoft = `color-mix(in srgb, ${palette.glow} 42%, transparent)`;
  const midStrong = `color-mix(in srgb, ${palette.mid} 55%, transparent)`;
  const midSoft = `color-mix(in srgb, ${palette.mid} 28%, transparent)`;
  const deepSoft = `color-mix(in srgb, ${palette.deep} 58%, transparent)`;
  const accentSoft = `color-mix(in srgb, ${palette.accent} 16%, transparent)`;

  switch (variant) {
    case 0:
      // Aurora mesh: diagonal luminous pools
      return `
        radial-gradient(ellipse 78% 68% at ${x1}% 18%, ${glowStrong} 0%, ${midSoft} 44%, transparent 76%),
        radial-gradient(ellipse 85% 70% at ${100 - x1}% 88%, ${midStrong} 0%, ${deepSoft} 50%, transparent 82%),
        radial-gradient(ellipse 48% 42% at ${x2}% ${y2}%, ${accentSoft} 0%, transparent 72%),
        linear-gradient(${angle}deg, ${palette.base} 0%, ${palette.deep} 58%, ${palette.base} 100%)
      `;
    case 1:
      // Luminous horizon sweep
      return `
        radial-gradient(ellipse 115% 68% at ${x1}% 102%, ${glowStrong} 0%, ${midSoft} 42%, transparent 84%),
        radial-gradient(ellipse 70% 50% at ${x2}% 12%, ${midSoft} 0%, transparent 72%),
        linear-gradient(180deg, ${palette.base} 0%, ${palette.deep} 62%, ${palette.base} 100%)
      `;
    case 2:
      // Dual orb prism glow
      return `
        radial-gradient(circle at ${x1}% ${y1}%, ${glowStrong} 0%, ${midSoft} 42%, transparent 70%),
        radial-gradient(circle at ${100 - x1}% ${100 - y1}%, ${accentSoft} 0%, ${midSoft} 38%, transparent 68%),
        linear-gradient(${angle}deg, ${palette.base} 0%, ${palette.deep} 52%, ${palette.base} 100%)
      `;
    default:
      // Soft diagonal silk band
      return `
        linear-gradient(${angle}deg, transparent 18%, ${midSoft} 36%, ${glowSoft} 48%, ${accentSoft} 54%, ${midSoft} 62%, transparent 78%),
        radial-gradient(ellipse 80% 65% at ${x2}% 80%, ${midStrong} 0%, ${deepSoft} 52%, transparent 82%),
        radial-gradient(ellipse 65% 55% at ${x1}% 18%, ${deepSoft} 0%, transparent 75%),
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
      className="skill-preview relative h-full w-full overflow-hidden select-none"
      style={{
        backgroundColor: palette.base,
        boxShadow: "inset 0 0 0 1px var(--card-ring)",
        containerType: "inline-size",
      }}
    >
      {/* GPU-friendly layered mesh gradient (adapts to light & dark theme) */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: buildBackgroundLayers(palette, seed, variant),
        }}
        aria-hidden="true"
      />

      {/* Subtle architectural dot grid for tactile depth */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.26]"
        style={{
          backgroundImage:
            "radial-gradient(var(--card-dot) 0.75px, transparent 0.75px)",
          backgroundSize: "18px 18px",
          maskImage:
            "radial-gradient(ellipse 85% 75% at 50% 45%, rgba(0,0,0,0.85) 0%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 85% 75% at 50% 45%, rgba(0,0,0,0.85) 0%, transparent 100%)",
        }}
        aria-hidden="true"
      />

      {/* Soft top specular highlight */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        style={{
          backgroundImage:
            "linear-gradient(to right, transparent, var(--card-sheen), transparent)",
        }}
        aria-hidden="true"
      />

      {/* Fine paper/obsidian grain */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `url("${NOISE_SVG_DATA_URI}")`,
          backgroundSize: "180px 180px",
          opacity: "var(--card-grain-opacity)",
          mixBlendMode:
            "var(--card-grain-blend)" as React.CSSProperties["mixBlendMode"],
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
        {/* Small "{Category} Skill /" eyebrow in subtle neutral accent */}
        <span
          className="text-[11px] font-semibold tracking-[0.04em] sm:text-[12px]"
          style={{ color: palette.accent }}
        >
          {category} Skill /
        </span>

        {/* Bold theme-reactive title scaled to fit cleanly */}
        <span
          className={`mt-1.5 block max-w-full break-words font-bold leading-[1.08] tracking-[-0.03em] ${
            isDetail ? "line-clamp-2 sm:mt-2" : "line-clamp-3"
          }`}
          style={{
            fontSize: getTitleFontSize(displayTitle, size),
            color: "var(--card-ink)",
          }}
        >
          {displayTitle}
        </span>

        {/* Detail view: one-line description */}
        {isDetail && shortDesc && (
          <p
            className="mt-2.5 max-w-[85%] truncate text-[13.5px] font-normal leading-relaxed sm:text-[14.5px]"
            style={{ color: "var(--card-muted)" }}
          >
            {shortDesc}
          </p>
        )}

        {/* Detail view subtle author line */}
        {isDetail && (
          <p
            className="mt-3 text-[12px] font-medium"
            style={{ color: "var(--card-subtle)" }}
          >
            {authorName ? `by ${authorName}` : "by Skills Gallery"}
          </p>
        )}
      </div>
    </div>
  );
}

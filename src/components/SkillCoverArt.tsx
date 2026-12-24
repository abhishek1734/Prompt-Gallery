import type { SkillCategory } from "@/types/database";

interface SilkPalette {
  name: string;
  base: string;
  deep: string;
  mid: string;
  light: string;
  highlight: string;
}

/**
 * Primary moss-green "silk" palette from the user's specification,
 * paired with matching dark muted teal, blue, forest, and olive palettes.
 */
const SILK_PALETTES: SilkPalette[] = [
  // Primary: Moss Green (exact user hex tokens)
  {
    name: "moss",
    base: "#050A03",
    deep: "#182D0A",
    mid: "#467024",
    light: "#8CBE58",
    highlight: "#E6FAC3",
  },
  // Deep Teal
  {
    name: "teal",
    base: "#03090A",
    deep: "#0A2529",
    mid: "#1D5A63",
    light: "#4F9FA8",
    highlight: "#C7F2F5",
  },
  // Deep Blue
  {
    name: "blue",
    base: "#04070D",
    deep: "#0E1A2E",
    mid: "#234070",
    light: "#5D87C7",
    highlight: "#D4E4FF",
  },
  // Teal-Moss blend
  {
    name: "teal-moss",
    base: "#040A07",
    deep: "#0F291E",
    mid: "#276447",
    light: "#62AD82",
    highlight: "#D2F7DC",
  },
  // Deep Slate-Blue
  {
    name: "slate-blue",
    base: "#05080B",
    deep: "#12212B",
    mid: "#2B5163",
    light: "#6898AA",
    highlight: "#D7EEF5",
  },
];

// Inline fractal noise texture (crisp grain, zero network cost)
const NOISE_SVG_DATA_URI =
  "data:image/svg+xml,%3Csvg viewBox='0 0 240 240' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.8'/%3E%3C/svg%3E";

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
 * Estimates a container-relative font size (in cqw) so the skill name
 * spans ~80% of the cover width (less for short names, capped cleanly).
 */
function getTitleSizeStyle(name: string, size: "card" | "detail"): string {
  const len = Math.max(name.trim().length, 1);
  const longestWord = name
    .trim()
    .split(/\s+/)
    .reduce((max, w) => Math.max(max, w.length), 1);

  // Use shorter scale for single short words so they feel bold without overflowing
  const target = len <= 12 ? Math.min(82 / Math.max(len * 0.62, 1), 16.5) : 78 / Math.max(longestWord * 0.62, 4.8);
  const clampedCard = Math.max(8.5, Math.min(target, 16));
  const clampedDetail = Math.max(6.2, Math.min(target * 0.9, 13.5));

  const cqw = size === "detail" ? clampedDetail : clampedCard;
  const maxPx = size === "detail" ? 92 : 52;
  const minPx = size === "detail" ? 28 : 19;

  return `clamp(${minPx}px, ${cqw.toFixed(2)}cqw, ${maxPx}px)`;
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
  const palette = SILK_PALETTES[seed % SILK_PALETTES.length];
  const uid = `silk-${seed.toString(36)}`;

  // Deterministic curve & glow positions unique to each skill
  const startY = 720 + Math.round(seededUnit(seed, 1) * 170 - 60); // left side lower-mid
  const endY = 60 + Math.round(seededUnit(seed, 2) * 260); // right side upper-mid
  const c1x = 260 + Math.round(seededUnit(seed, 3) * 180);
  const c1y = 660 - Math.round(seededUnit(seed, 4) * 180);
  const c2x = 760 + Math.round(seededUnit(seed, 5) * 200);
  const c2y = 320 + Math.round(seededUnit(seed, 6) * 220);

  const glowX = Math.round(18 + seededUnit(seed, 7) * 64);
  const glowY = Math.round(62 + seededUnit(seed, 8) * 24);
  const ambientX = Math.round(70 - seededUnit(seed, 9) * 35);
  const ambientY = Math.round(24 + seededUnit(seed, 10) * 30);

  const silkPath = `M -80 ${startY} C ${c1x} ${c1y}, ${c2x} ${c2y}, 1280 ${endY}`;
  const isDetail = size === "detail";
  const shortDesc =
    description && description.length > 96
      ? `${description.slice(0, 96).trimEnd()}…`
      : description;

  return (
    <div
      className="skill-preview relative h-full w-full overflow-hidden select-none"
      style={{
        backgroundColor: palette.base,
        containerType: "inline-size",
      }}
    >
      {/* Ambient deep glow gradients */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `
            radial-gradient(ellipse 85% 65% at ${glowX}% ${glowY}%, ${palette.mid}80 0%, ${palette.deep}66 42%, transparent 78%),
            radial-gradient(ellipse 75% 60% at ${ambientX}% ${ambientY}%, ${palette.deep}cc 0%, transparent 72%)
          `,
        }}
        aria-hidden="true"
      />

      {/* Procedural "silk" curved light streak */}
      <svg
        viewBox="0 0 1200 900"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-grad`} x1="0%" y1="90%" x2="100%" y2="10%">
            <stop offset="0%" stopColor={palette.highlight} stopOpacity="0.92" />
            <stop offset="28%" stopColor={palette.light} stopOpacity="0.85" />
            <stop offset="65%" stopColor={palette.mid} stopOpacity="0.65" />
            <stop offset="100%" stopColor={palette.deep} stopOpacity="0.1" />
          </linearGradient>
          <filter id={`${uid}-blur-wide`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="58" />
          </filter>
          <filter id={`${uid}-blur-mid`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="20" />
          </filter>
          <filter id={`${uid}-blur-core`} x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="4.5" />
          </filter>
        </defs>

        {/* Broad atmospheric wash under the silk streak */}
        <path
          d={silkPath}
          fill="none"
          stroke={`url(#${uid}-grad)`}
          strokeWidth="220"
          strokeLinecap="round"
          opacity="0.58"
          filter={`url(#${uid}-blur-wide)`}
        />

        {/* Soft mid silk ribbon */}
        <path
          d={silkPath}
          fill="none"
          stroke={`url(#${uid}-grad)`}
          strokeWidth="62"
          strokeLinecap="round"
          opacity="0.72"
          filter={`url(#${uid}-blur-mid)`}
        />

        {/* Crisp highlight filament */}
        <path
          d={silkPath}
          fill="none"
          stroke={palette.highlight}
          strokeWidth="12"
          strokeLinecap="round"
          opacity="0.55"
          filter={`url(#${uid}-blur-core)`}
        />
      </svg>

      {/* Darkened veil behind center text for crisp legibility */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 72% 52% at 50% 48%, rgba(3, 6, 3, 0.48) 0%, rgba(3, 6, 3, 0.16) 62%, transparent 100%)",
        }}
        aria-hidden="true"
      />

      {/* Fine tactile film grain */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.26] mix-blend-overlay"
        style={{
          backgroundImage: `url("${NOISE_SVG_DATA_URI}")`,
          backgroundSize: "190px 190px",
        }}
        aria-hidden="true"
      />

      {/* Foreground centered layout matching reference */}
      <div
        className={`relative z-10 flex h-full w-full flex-col items-center ${
          isDetail ? "justify-between px-6 pt-10 pb-6 sm:px-10 sm:pt-14 sm:pb-7" : "justify-center px-5 py-6"
        }`}
      >
        <div className={`flex flex-1 flex-col items-center justify-center text-center ${isDetail ? "w-full" : "w-full"}`}>
          {/* Small outlined "Skill /" pill */}
          <span className="inline-flex items-center rounded-full border border-white/25 bg-black/15 px-3 py-1 text-[11px] font-medium tracking-[0.01em] text-white/90 backdrop-blur-[2px] sm:px-3.5 sm:text-[12px]">
            Skill /
          </span>

          {/* Bold skill name (~80% cover width, smaller for short names, capped max size) */}
          <span
            className={`mt-3 block max-w-[90%] font-bold leading-[1.06] tracking-[-0.03em] text-white drop-shadow-[0_2px_18px_rgba(0,0,0,0.42)] sm:mt-4 ${
              isDetail ? "line-clamp-2" : "line-clamp-2"
            }`}
            style={{ fontSize: getTitleSizeStyle(title, size) }}
          >
            {title}
          </span>

          {/* Detail view: one-line description at 70% opacity */}
          {isDetail && shortDesc && (
            <p className="mt-4 max-w-[78%] truncate text-[14px] font-normal leading-relaxed text-white/70 sm:text-[16px]">
              {shortDesc}
            </p>
          )}
        </div>

        {/* Detail view footer: thin divider, author left, category right */}
        {isDetail && (
          <div className="mt-6 flex w-full items-center justify-between gap-4 border-t border-white/20 pt-4 text-[13px] text-white/75 sm:text-[14px]">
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

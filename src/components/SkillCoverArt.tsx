import type { SkillCategory } from "@/types/database";

interface SkillCoverArtProps {
  slug: string;
  category: SkillCategory;
  size?: "card" | "detail";
}

interface GradientRecipe {
  base: string;
  glow1: string;
  glow2: string;
}

const PALETTES: Record<SkillCategory, GradientRecipe[]> = {
  Writing: [
    {
      base: "linear-gradient(140deg, #1b1917 0%, #2c2520 50%, #141210 100%)",
      glow1: "radial-gradient(circle at 22% 24%, rgba(217, 155, 102, 0.52) 0%, transparent 56%)",
      glow2: "radial-gradient(circle at 78% 76%, rgba(120, 88, 68, 0.48) 0%, transparent 58%)",
    },
    {
      base: "linear-gradient(145deg, #1d1a1f 0%, #312529 52%, #151316 100%)",
      glow1: "radial-gradient(circle at 75% 22%, rgba(208, 138, 128, 0.45) 0%, transparent 54%)",
      glow2: "radial-gradient(circle at 20% 80%, rgba(114, 92, 106, 0.42) 0%, transparent 58%)",
    },
  ],
  Coding: [
    {
      base: "linear-gradient(140deg, #0d1418 0%, #14252c 50%, #0b1012 100%)",
      glow1: "radial-gradient(circle at 24% 28%, rgba(76, 158, 168, 0.48) 0%, transparent 56%)",
      glow2: "radial-gradient(circle at 80% 72%, rgba(44, 94, 118, 0.5) 0%, transparent 58%)",
    },
    {
      base: "linear-gradient(145deg, #111319 0%, #1c2233 52%, #0d0f14 100%)",
      glow1: "radial-gradient(circle at 76% 26%, rgba(110, 146, 198, 0.44) 0%, transparent 54%)",
      glow2: "radial-gradient(circle at 22% 76%, rgba(56, 86, 128, 0.46) 0%, transparent 58%)",
    },
  ],
  Design: [
    {
      base: "linear-gradient(140deg, #18141c 0%, #2d2133 52%, #121014 100%)",
      glow1: "radial-gradient(circle at 28% 22%, rgba(196, 138, 158, 0.46) 0%, transparent 54%)",
      glow2: "radial-gradient(circle at 76% 78%, rgba(132, 106, 156, 0.44) 0%, transparent 58%)",
    },
    {
      base: "linear-gradient(145deg, #151715 0%, #252b26 52%, #101210 100%)",
      glow1: "radial-gradient(circle at 72% 24%, rgba(162, 184, 150, 0.44) 0%, transparent 55%)",
      glow2: "radial-gradient(circle at 24% 78%, rgba(92, 114, 96, 0.45) 0%, transparent 58%)",
    },
  ],
  Research: [
    {
      base: "linear-gradient(140deg, #11171b 0%, #1d2b36 52%, #0e1216 100%)",
      glow1: "radial-gradient(circle at 25% 26%, rgba(126, 164, 186, 0.45) 0%, transparent 55%)",
      glow2: "radial-gradient(circle at 78% 76%, rgba(76, 102, 124, 0.48) 0%, transparent 58%)",
    },
    {
      base: "linear-gradient(145deg, #17161a 0%, #272530 52%, #111014 100%)",
      glow1: "radial-gradient(circle at 74% 28%, rgba(164, 158, 186, 0.42) 0%, transparent 55%)",
      glow2: "radial-gradient(circle at 22% 76%, rgba(98, 96, 120, 0.45) 0%, transparent 58%)",
    },
  ],
  Marketing: [
    {
      base: "linear-gradient(140deg, #1c1512 0%, #34211a 52%, #130f0d 100%)",
      glow1: "radial-gradient(circle at 26% 24%, rgba(214, 126, 92, 0.48) 0%, transparent 55%)",
      glow2: "radial-gradient(circle at 78% 78%, rgba(146, 86, 62, 0.44) 0%, transparent 58%)",
    },
    {
      base: "linear-gradient(145deg, #1a1712 0%, #30281b 52%, #12100d 100%)",
      glow1: "radial-gradient(circle at 74% 26%, rgba(206, 168, 104, 0.44) 0%, transparent 55%)",
      glow2: "radial-gradient(circle at 22% 76%, rgba(126, 102, 66, 0.44) 0%, transparent 58%)",
    },
  ],
  Productivity: [
    {
      base: "linear-gradient(140deg, #121716 0%, #1d2c28 52%, #0e1211 100%)",
      glow1: "radial-gradient(circle at 26% 28%, rgba(112, 168, 148, 0.46) 0%, transparent 56%)",
      glow2: "radial-gradient(circle at 78% 76%, rgba(64, 110, 96, 0.46) 0%, transparent 58%)",
    },
    {
      base: "linear-gradient(145deg, #161617 0%, #26262a 52%, #111112 100%)",
      glow1: "radial-gradient(circle at 74% 26%, rgba(168, 168, 178, 0.36) 0%, transparent 54%)",
      glow2: "radial-gradient(circle at 24% 78%, rgba(102, 102, 112, 0.42) 0%, transparent 58%)",
    },
  ],
};

// Lightweight inline fractal noise texture (zero network request, crisp on Retina)
const NOISE_SVG_DATA_URI =
  "data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.88' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E";

function pickRecipe(slug: string, category: SkillCategory): GradientRecipe {
  const list = PALETTES[category] ?? PALETTES.Design;
  let hash = 0;
  for (let i = 0; i < slug.length; i++) {
    hash = (hash * 31 + slug.charCodeAt(i)) | 0;
  }
  return list[Math.abs(hash) % list.length];
}

export function SkillCoverArt({
  slug,
  category,
  size = "card",
}: SkillCoverArtProps) {
  const recipe = pickRecipe(slug, category);

  return (
    <div
      className="skill-preview absolute inset-0 overflow-hidden"
      style={{ background: recipe.base }}
      aria-hidden="true"
    >
      {/* Multi-point soft light blooms */}
      <div
        className="absolute inset-0"
        style={{ backgroundImage: `${recipe.glow1}, ${recipe.glow2}` }}
      />

      {/* Fine film-grain noise texture */}
      <div
        className="pointer-events-none absolute inset-0 opacity-30 mix-blend-overlay"
        style={{
          backgroundImage: `url("${NOISE_SVG_DATA_URI}")`,
          backgroundSize: "180px 180px",
        }}
      />

      {/* Centered Skill/(skill-name) focal label */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 flex items-center justify-center px-5 text-center ${
          size === "detail" ? "bottom-24 sm:bottom-28" : "bottom-24"
        }`}
      >
        <span
          className={`max-w-full truncate font-medium tracking-[-0.015em] text-white/92 drop-shadow-[0_1px_12px_rgba(0,0,0,0.35)] ${
            size === "detail"
              ? "text-[16px] sm:text-[20px]"
              : "text-[14px] sm:text-[15px]"
          }`}
        >
          <span className="text-white/55">Skill/</span>
          {slug}
        </span>
      </div>
    </div>
  );
}

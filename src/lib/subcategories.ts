import type { SkillCategory } from "@/types/database";

export interface SubcategoryDef {
  slug: string;
  label: string;
  pattern: RegExp;
}

export const CATEGORY_SUBCATEGORIES: Record<SkillCategory, SubcategoryDef[]> = {
  Writing: [
    {
      slug: "copywriting",
      label: "Copywriting",
      pattern:
        /\b(copy|copywriting|headline|tagline|landing page|ad copy|brand voice|persuasive|cta|messaging)\b/i,
    },
    {
      slug: "docs",
      label: "Docs",
      pattern:
        /\b(docs?|documentation|readme|wiki|handbook|guide|manual|onboarding doc|notion|mintlify|docusaurus)\b/i,
    },
    {
      slug: "technical",
      label: "Technical",
      pattern:
        /\b(technical writing|rfc|adr|spec|specification|api doc|openapi|swagger|architecture doc|postmortem|runbook)\b/i,
    },
    {
      slug: "academic",
      label: "Academic",
      pattern:
        /\b(academic|paper|thesis|citation|bibtex|latex|manuscript|journal|peer review|dissertation|abstract)\b/i,
    },
    {
      slug: "changelogs",
      label: "Changelogs",
      pattern:
        /\b(changelog|release note|release notes|whats new|commit message|pr description|summary|digest|newsletter)\b/i,
    },
    {
      slug: "editing",
      label: "Editing",
      pattern:
        /\b(edit|editing|proofread|grammar|tone|rewrite|humanize|concise|clarity|style guide|plain language)\b/i,
    },
    {
      slug: "scripts",
      label: "Scripts",
      pattern:
        /\b(script|story|storytelling|screenplay|podcast|video script|youtube|speech|keynote|narrative|blog)\b/i,
    },
  ],
  Coding: [
    {
      slug: "frontend",
      label: "Frontend",
      pattern:
        /\b(frontend|react|next\.?js|vue|svelte|angular|tailwind|css|html|vite|astro|shadcn|ui component|browser)\b/i,
    },
    {
      slug: "backend",
      label: "Backend",
      pattern:
        /\b(backend|api|rest|graphql|grpc|node\.?js|express|fastify|django|flask|fastapi|rails|go|golang|rust|java|spring|server)\b/i,
    },
    {
      slug: "testing",
      label: "Testing",
      pattern:
        /\b(test|testing|tdd|jest|vitest|playwright|cypress|pytest|e2e|unit test|integration test|benchmark|coverage|qa)\b/i,
    },
    {
      slug: "debugging",
      label: "Debugging",
      pattern:
        /\b(debug|debugging|bug|fix|troubleshoot|trace|error|crash|incident|log|observability|sentry|profile|diagnos)\b/i,
    },
    {
      slug: "review",
      label: "Review",
      pattern:
        /\b(code review|pr review|review|refactor|lint|eslint|prettier|clean code|best practice|audit|simplify|architecture)\b/i,
    },
    {
      slug: "devops",
      label: "DevOps",
      pattern:
        /\b(devops|docker|kubernetes|k8s|ci\/cd|github actions|terraform|aws|gcp|azure|cloud|vercel|deploy|linux|helm|nginx)\b/i,
    },
    {
      slug: "databases",
      label: "Databases",
      pattern:
        /\b(database|sql|postgres|postgresql|mysql|sqlite|supabase|prisma|drizzle|mongo|mongodb|redis|migration|schema|query)\b/i,
    },
    {
      slug: "mobile",
      label: "Mobile",
      pattern:
        /\b(mobile|ios|android|swift|swiftui|kotlin|react native|expo|flutter|xcode|app store|play store)\b/i,
    },
    {
      slug: "security",
      label: "Security",
      pattern:
        /\b(security|auth|oauth|jwt|vuln|vulnerability|owasp|pentest|xss|csrf|sql injection|secret|encryption|threat|secure)\b/i,
    },
  ],
  Design: [
    {
      slug: "ui",
      label: "UI",
      pattern:
        /\b(ui|interface|layout|visual|typography|color|palette|icon|card|dashboard|landing page|tailwind|shadcn)\b/i,
    },
    {
      slug: "ux",
      label: "UX",
      pattern:
        /\b(ux|user experience|usability|heuristic|user flow|journey|information architecture|onboarding|wireframe|critique)\b/i,
    },
    {
      slug: "design-systems",
      label: "Design Systems",
      pattern:
        /\b(design system|design token|tokens|component library|storybook|figma|style guide|pattern library|theming)\b/i,
    },
    {
      slug: "motion",
      label: "Motion",
      pattern:
        /\b(motion|animation|animate|framer|gsap|spring|transition|gesture|micro-?interaction|scroll|keyframe|choreograph)\b/i,
    },
    {
      slug: "accessibility",
      label: "Accessibility",
      pattern:
        /\b(accessibility|a11y|wcag|aria|screen reader|contrast|keyboard|focus|inclusive)\b/i,
    },
    {
      slug: "branding",
      label: "Branding",
      pattern:
        /\b(brand|branding|logo|identity|svg|illustration|poster|graphic|image|art direction|aesthetic)\b/i,
    },
    {
      slug: "prototyping",
      label: "Prototyping",
      pattern:
        /\b(prototype|prototyping|mockup|wireframe|canvas|sketch|html|interactive|variant|demo)\b/i,
    },
    {
      slug: "video-editing",
      label: "Video Editing",
      pattern:
        /\b(video|video editing|remotion|hyperframes|ffmpeg|reel|shorts|youtube|edit video|timeline|motion graphics|caption)\b/i,
    },
    {
      slug: "image-editing",
      label: "Image & Graphics",
      pattern:
        /\b(image editing|graphic design|thumbnail|photoshop|lightroom|photo|retouch|banner|poster|cover image|canva|image generation|midjourney|flux)\b/i,
    },
  ],
  Research: [
    {
      slug: "web-search",
      label: "Web Search",
      pattern:
        /\b(web search|search|browse|scraper?|scraping|crawl|crawler|fetch|firecrawl|tavily|perplexity|exa|deep research)\b/i,
    },
    {
      slug: "competitive",
      label: "Competitive",
      pattern:
        /\b(competitive|competitor|market|landscape|benchmark|comparison|compare|swot|positioning|alternative)\b/i,
    },
    {
      slug: "academic",
      label: "Academic",
      pattern:
        /\b(academic|arxiv|paper|pubmed|literature|citation|scholar|systematic review|science|study|research paper)\b/i,
    },
    {
      slug: "data-analysis",
      label: "Data Analysis",
      pattern:
        /\b(data analysis|analytics|statistics|pandas|python|jupyter|csv|excel|sql|chart|visualiz|dataset|metric|insight)\b/i,
    },
    {
      slug: "audits",
      label: "Audits",
      pattern:
        /\b(audit|evaluation|eval|benchmark|review|check|assessment|report|due diligence|fact check|verify)\b/i,
    },
    {
      slug: "synthesis",
      label: "Synthesis",
      pattern:
        /\b(synthesis|summarize|summary|digest|brief|notes|extract|knowledge|distill|transcript|interview)\b/i,
    },
    {
      slug: "rag",
      label: "RAG",
      pattern:
        /\b(rag|embedding|vector|semantic search|index|chunk|retrieval|knowledge base|context|memory|graph)\b/i,
    },
  ],
  Marketing: [
    {
      slug: "seo",
      label: "SEO",
      pattern:
        /\b(seo|search engine|keyword|backlink|serp|sitemap|meta tag|schema\.?org|core web vitals|organic|geo|aeo)\b/i,
    },
    {
      slug: "cro",
      label: "CRO",
      pattern:
        /\b(cro|conversion|funnel|a\/b test|experiment|landing page|checkout|signup|retention|activation|onboarding|growth)\b/i,
    },
    {
      slug: "email",
      label: "Email",
      pattern:
        /\b(email|newsletter|drip|sequence|cold email|outreach|subject line|campaign|lifecycle|resend|mailchimp)\b/i,
    },
    {
      slug: "social",
      label: "Social",
      pattern:
        /\b(social|twitter|x\.com|linkedin|instagram|tiktok|youtube|thread|post|creator|community|viral|content calendar)\b/i,
    },
    {
      slug: "product-marketing",
      label: "Product Marketing",
      pattern:
        /\b(product marketing|gtm|go-to-market|launch|positioning|messaging|icp|persona|battlecard|value prop|case study)\b/i,
    },
    {
      slug: "pricing",
      label: "Pricing",
      pattern:
        /\b(pricing|monetiz|tier|packaging|subscription|saas|revenue|ltv|cac|paywall|upgrade)\b/i,
    },
    {
      slug: "analytics",
      label: "Analytics",
      pattern:
        /\b(analytics|attribution|utm|ga4|posthog|mixpanel|amplitude|tracking|event|cohort|kpi|roi|ads?)\b/i,
    },
  ],
  Productivity: [
    {
      slug: "workflows",
      label: "Workflows",
      pattern:
        /\b(workflow|pipeline|process|playbook|sop|checklist|template|routine|agentic|subagent|orchestrat)\b/i,
    },
    {
      slug: "automation",
      label: "Automation",
      pattern:
        /\b(automat|cron|webhook|zapier|n8n|make\.com|slack|discord|notion|linear|jira|github|mcp|integration)\b/i,
    },
    {
      slug: "git",
      label: "Git",
      pattern:
        /\b(git|github|gitlab|branch|worktree|commit|merge|rebase|pull request|pr|issue|changelog|release)\b/i,
    },
    {
      slug: "planning",
      label: "Planning",
      pattern:
        /\b(plan|planning|roadmap|prd|sprint|task|todo|kanban|priorit|estimate|brainstorm|spec|project management)\b/i,
    },
    {
      slug: "office-docs",
      label: "Office Docs",
      pattern:
        /\b(pdf|docx|word|pptx|powerpoint|slides?|presentation|xlsx|excel|spreadsheet|google docs|sheets|deck)\b/i,
    },
    {
      slug: "knowledge",
      label: "Knowledge",
      pattern:
        /\b(knowledge|obsidian|notion|notes?|wiki|second brain|bookmark|pkm|memory|learn|flashcard|study|organize)\b/i,
    },
    {
      slug: "cli",
      label: "CLI",
      pattern:
        /\b(cli|terminal|shell|bash|zsh|tmux|ffmpeg|jq|curl|script|command line|vim|neovim|ssh)\b/i,
    },
  ],
};

export function getSubcategoriesForCategory(
  category: SkillCategory
): SubcategoryDef[] {
  return CATEGORY_SUBCATEGORIES[category] ?? [];
}

export function matchesSubcategory(
  skill: {
    title: string;
    description: string;
    summary?: string | null;
    tags: string[];
  },
  category: SkillCategory,
  subcategorySlug: string
): boolean {
  const normalized = subcategorySlug.trim().toLowerCase();
  if (!normalized || normalized === "all") return true;

  if (skill.tags.some((t) => t.trim().toLowerCase() === normalized)) {
    return true;
  }

  const def = CATEGORY_SUBCATEGORIES[category]?.find(
    (s) => s.slug === normalized
  );
  if (!def) return false;

  const haystack = [
    skill.title,
    skill.summary ?? "",
    skill.description,
    skill.tags.join(" "),
  ].join(" ");

  return def.pattern.test(haystack);
}

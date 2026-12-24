# Skills Gallery

A curated gallery of reusable AI skills (`SKILL.md` instructions, prompts, and workflows) across coding agents — built with **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS v4**, **Framer Motion**, and **Supabase**.

**Live site:** https://skillsgallery.vercel.app/  
**Repository:** https://github.com/abhishek1734/Skills-Gallery

---

## Features

- **Curated Multi-Source Catalog**
  - Server-side sync from **[skills.sh](https://www.skills.sh/)** (primary, via Vercel OIDC Federation) and **[SkillsMP](https://skillsmp.com/)** (supplement, via `SKILLSMP_API_KEY`).
  - Deduplicated automatically by `source_repo + skill_path` and enriched with GitHub metadata (stars, SPDX license, last updated, author avatar, description).
  - License-gated display: full `SKILL.md` with attribution is shown only for permissive licenses (`MIT`, `Apache-2.0`, `BSD`, `ISC`, `Unlicense`, `CC0-1.0`, `CC-BY-4.0`); otherwise a short excerpt is shown with a link to the original repository.
  - Verbatim **Install & usage guide** extracted from each repo's `README.md` (with one-click copy buttons for commands) when a skill is CLI-only or not directly copyable.

- **Agent Compatibility Matrix**
  - Classifies compatibility for **Claude Code**, **Codex**, **GitHub Copilot**, **Cursor**, **Gemini CLI**, **OpenCode**, and **Windsurf** as `Confirmed`, `Likely`, `Needs changes`, or `Unknown` with explicit reasons (never guessed).
  - Compact agent badges on gallery cards and a full breakdown on every skill detail page.

- **Discovery, Filters & Sorting**
  - Sticky top bar with **Trending** (`Day` / `Week` / `Month`) and single-select AI agent logo pills.
  - URL-synced **Filters** bar: compatibility status, category, license, audit result, scripts/MCP requirement, last updated, and sort (`newest`, `installs`, `stars`, `trending`).
  - `Ctrl+S` (or `Cmd+S`) command search modal.
  - Smooth infinite vertical scrolling across the full catalog.

- **Accounts, Library & Community Submissions**
  - Google and GitHub OAuth sign-in via Supabase Auth.
  - Persistent **Likes** and **Saved** bookmarks in `/library`, plus a **My submissions** tab with status badges (`Pending`, `Approved`, `Rejected`).
  - `/submit` form with validation, optional PNG/JPG/WebP cover upload (max 2 MB, Supabase Storage `skill-previews`), and a **`+ Other`** option for custom agents (e.g., ChatGPT, Perplexity, Aider). Rate-limited to 5 submissions per user per 24 hours.
  - `/admin` review queue protected by `role = 'admin'` to approve, reject, or remove submissions with instant cache revalidation.

- **Launch Polish**
  - Light & dark mode, keyboard focus rings, responsive masonry layout, dynamic Open Graph share image (`/opengraph-image`), per-skill SEO metadata, `/about`, `/privacy`, and `/terms`.

---

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in your environment variables:
   ```bash
   cp .env.example .env.local
   ```
3. Start the dev server:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000).

### Environment Variables

| Variable | Scope | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase publishable/anon key |
| `NEXT_PUBLIC_SITE_URL` | Public | Canonical site URL (`https://skillsgallery.vercel.app`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only | Used by the daily catalog sync to upsert skills |
| `CRON_SECRET` | Server-only | Bearer token protecting `/api/cron/sync-skills` |
| `SKILLSMP_API_KEY` | Server-only (optional) | SkillsMP API key for supplemental skill discovery |
| `GITHUB_TOKEN` | Server-only (optional) | Read-only GitHub token to avoid the 60 req/hr rate limit |

---

## Database Setup (Supabase)

In your Supabase project's **SQL Editor**, run these scripts in order:

1. `supabase/migrations/0001_initial_schema.sql` — tables, RLS policies, column-protection triggers, like counter sync, and `public_profiles` view.
2. `supabase/migrations/0002_curated_catalog.sql` — curated catalog columns, unique `(source_repo, skill_path)` index, audit/compatibility JSONB fields, and `service_role` grant.
3. `supabase/migrations/0003_submissions_storage.sql` — `skill-previews` Storage bucket (2 MB PNG/JPG/WebP) and RLS upload/read/delete policies.
4. *(Optional)* `supabase/scripts/remove_samples.sql` — removes the initial sample rows (`is_sample = true`) without affecting synced or user-submitted skills.
5. *(Optional)* `supabase/seed.sql` and `supabase/tests/rls_checks.sql` — sample seed data and transactional RLS verification.

### Promoting your account to Admin

After signing in once, run in the Supabase SQL Editor:

```sql
update public.profiles
set role = 'admin'
where email = 'you@example.com';
```

---

## Automated Daily Sync

Skills stay fresh automatically via two schedules:

1. **GitHub Actions** (`.github/workflows/sync-skills.yml`) — runs daily at **03:00 UTC (8:30 AM IST)** across `all-time` (pages 1–5), `trending` (pages 1–2), and `hot` (pages 1–2).
   - Add `CRON_SECRET` in **GitHub → Settings → Secrets and variables → Actions**.
   - You can also trigger it manually anytime from **Actions → Daily Skills Sync → Run workflow**.
2. **Vercel Cron** (`vercel.json`) — runs daily at **04:00 UTC** against `/api/cron/sync-skills`.
   - Enable **OIDC Federation** (Team mode) in Vercel Project Settings so `skills.sh` authenticates automatically with `@vercel/oidc`.

---

## Build & Check

```bash
npm run lint
npx tsc --noEmit
npm run build
```

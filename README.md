# Prompt Gallery

A curated gallery of reusable AI skills (instructions and prompts), built with Next.js, TypeScript, Tailwind CSS, and Supabase.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in your Supabase keys:
   ```bash
   cp .env.example .env.local
   ```
3. Start the dev server:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000).

## Database Setup (Supabase)

In your Supabase project's **SQL Editor**, run these scripts in order:

1. `supabase/migrations/0001_initial_schema.sql` — tables, RLS policies, column-protection triggers, like counter sync, `public_profiles` view, and `skill-previews` storage bucket.
2. `supabase/seed.sql` — adds 8 sample skills clearly marked `is_sample = true`.
3. `supabase/tests/rls_checks.sql` — transactional verification script testing visitor, signed-in user, and admin permissions (rolls back automatically).

### Promoting your account to Admin

After you sign in once (Phase 5), run in the Supabase SQL Editor:

```sql
update public.profiles
set role = 'admin'
where email = 'you@example.com';
```

## Build & Check

```bash
npm run lint
npx tsc --noEmit
npm run build
```

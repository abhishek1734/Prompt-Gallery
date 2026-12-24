-- Optional cache columns for one-time AI-assisted README install/usage guides
alter table public.skills
  add column if not exists generated_guide text,
  add column if not exists generated_guide_source_url text,
  add column if not exists generated_guide_at timestamptz;

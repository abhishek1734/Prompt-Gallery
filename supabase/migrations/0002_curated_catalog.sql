-- Curated catalog metadata, license-gated display, and per-agent compatibility
alter table public.skills
  add column if not exists external_id text unique,
  add column if not exists source_repo text,
  add column if not exists skill_path text,
  add column if not exists author_name text,
  add column if not exists author_avatar_url text,
  add column if not exists summary text,
  add column if not exists use_cases text[] not null default '{}',
  add column if not exists requirements text[] not null default '{}',
  add column if not exists stars integer not null default 0,
  add column if not exists installs integer not null default 0,
  add column if not exists repo_updated_at timestamptz,
  add column if not exists audit_status text not null default 'unknown'
    check (audit_status in ('pass', 'warn', 'fail', 'unknown')),
  add column if not exists audit_details jsonb not null default '[]'::jsonb,
  add column if not exists license_allows_full boolean not null default false,
  add column if not exists agent_compatibility jsonb not null default '{}'::jsonb,
  add column if not exists needs_scripts boolean not null default false,
  add column if not exists needs_mcp boolean not null default false,
  add column if not exists catalog_source text not null default 'community',
  add column if not exists last_synced_at timestamptz;

create unique index if not exists idx_skills_repo_path_unique
  on public.skills (source_repo, skill_path)
  where source_repo is not null and skill_path is not null;

create index if not exists idx_skills_installs_desc on public.skills (installs desc);
create index if not exists idx_skills_stars_desc on public.skills (stars desc);
create index if not exists idx_skills_repo_updated_desc on public.skills (repo_updated_at desc nulls last);
create index if not exists idx_skills_audit_status on public.skills (audit_status);

grant select, insert, update, delete on public.skills to service_role;


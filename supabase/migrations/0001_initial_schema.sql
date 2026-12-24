-- Prompt Gallery: Initial Schema, Row-Level Security, and Storage
-- Run this migration in the Supabase SQL Editor or via `supabase db push`.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  email text not null default '',
  avatar text,
  provider text not null default 'unknown',
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description text not null check (char_length(description) between 10 and 500),
  category text not null check (
    category in ('Writing', 'Coding', 'Design', 'Research', 'Marketing', 'Productivity')
  ),
  tags text[] not null default '{}',
  instructions text not null check (char_length(instructions) >= 10),
  example_output text,
  preview_url text,
  preview_type text not null default 'typographic' check (
    preview_type in ('image', 'video', 'typographic', 'snippet', 'artwork')
  ),
  compatible_tools text[] not null default array['All AI Agents']::text[],
  author_id uuid references public.profiles(id) on delete set null,
  source_url text,
  license text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  like_count integer not null default 0 check (like_count >= 0),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_skills_status_created_at on public.skills (status, created_at desc);
create index if not exists idx_skills_category on public.skills (category);
create index if not exists idx_skills_author_id on public.skills (author_id);
create index if not exists idx_skills_tags on public.skills using gin (tags);

create table if not exists public.likes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, skill_id)
);

create index if not exists idx_likes_skill_id on public.likes (skill_id);

create table if not exists public.saves (
  user_id uuid not null references public.profiles(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, skill_id)
);

create index if not exists idx_saves_user_created_at on public.saves (user_id, created_at desc);

-- Public-safe author projection (never exposes email addresses)
create or replace view public.public_profiles
with (security_invoker = false) as
select
  id,
  name,
  avatar
from public.profiles;

grant select on public.public_profiles to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Helper Functions & Triggers
-- ---------------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- Create a profile automatically when a new Auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  display_name text;
  avatar_url text;
  auth_provider text;
begin
  display_name := coalesce(
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    new.raw_user_meta_data ->> 'user_name',
    split_part(coalesce(new.email, ''), '@', 1),
    'User'
  );
  avatar_url := coalesce(
    new.raw_user_meta_data ->> 'avatar_url',
    new.raw_user_meta_data ->> 'picture'
  );
  auth_provider := coalesce(new.raw_app_meta_data ->> 'provider', 'unknown');

  insert into public.profiles (id, name, email, avatar, provider, role)
  values (new.id, display_name, coalesce(new.email, ''), avatar_url, auth_provider, 'user')
  on conflict (id) do update
    set name = case when excluded.name <> '' then excluded.name else public.profiles.name end,
        email = case when excluded.email <> '' then excluded.email else public.profiles.email end,
        avatar = coalesce(excluded.avatar, public.profiles.avatar),
        provider = case when excluded.provider <> 'unknown' then excluded.provider else public.profiles.provider end;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Prevent non-admin users from changing their own role or protected identity fields
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('postgres', 'service_role', 'supabase_admin')
     and not public.is_admin() then
    if new.role is distinct from old.role then
      raise exception 'Only admins can change user roles.';
    end if;
    if new.id is distinct from old.id then
      raise exception 'Profile id cannot be changed.';
    end if;
    if new.email is distinct from old.email then
      raise exception 'Profile email cannot be changed directly.';
    end if;
    if new.created_at is distinct from old.created_at then
      raise exception 'Profile created_at cannot be changed.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_columns on public.profiles;
create trigger trg_protect_profile_columns
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- Prevent non-admin users from forging status, like_count, is_sample, or author_id
create or replace function public.protect_skill_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Internal like counter trigger update bypass
  if current_setting('app.updating_like_count', true) = 'true' then
    return new;
  end if;

  new.updated_at := now();

  if tg_op = 'INSERT' then
    if current_user not in ('postgres', 'service_role', 'supabase_admin')
       and not public.is_admin() then
      new.author_id := auth.uid();
      new.status := 'pending';
      new.like_count := 0;
      new.is_sample := false;
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if current_user not in ('postgres', 'service_role', 'supabase_admin')
       and not public.is_admin() then
      if new.status is distinct from old.status then
        raise exception 'Only admins can change skill status.';
      end if;
      if new.like_count is distinct from old.like_count then
        raise exception 'like_count is managed automatically.';
      end if;
      if new.is_sample is distinct from old.is_sample then
        raise exception 'Only admins can mark sample skills.';
      end if;
      if new.author_id is distinct from old.author_id then
        raise exception 'author_id cannot be changed.';
      end if;
    end if;
    return new;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_skill_columns on public.skills;
create trigger trg_protect_skill_columns
  before insert or update on public.skills
  for each row execute function public.protect_skill_columns();

-- Maintain skills.like_count atomically when likes are inserted or deleted
create or replace function public.sync_skill_like_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform set_config('app.updating_like_count', 'true', true);

  if tg_op = 'INSERT' then
    update public.skills
      set like_count = like_count + 1
      where id = new.skill_id;
  elsif tg_op = 'DELETE' then
    update public.skills
      set like_count = greatest(0, like_count - 1)
      where id = old.skill_id;
  end if;

  perform set_config('app.updating_like_count', 'false', true);
  return null;
end;
$$;

drop trigger if exists trg_likes_after_insert on public.likes;
create trigger trg_likes_after_insert
  after insert on public.likes
  for each row execute function public.sync_skill_like_count();

drop trigger if exists trg_likes_after_delete on public.likes;
create trigger trg_likes_after_delete
  after delete on public.likes
  for each row execute function public.sync_skill_like_count();

-- ---------------------------------------------------------------------------
-- 3. Row-Level Security (RLS)
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.skills enable row level security;
alter table public.likes enable row level security;
alter table public.saves enable row level security;

-- Explicit table-level privileges (RLS enforces which rows each role can access)
revoke all on public.profiles, public.likes, public.saves from anon;
revoke insert, update, delete on public.skills from anon;

grant select on public.skills to anon;
grant select, insert, update, delete on public.skills to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, delete on public.likes to authenticated;
grant select, insert, delete on public.saves to authenticated;

-- Profiles policies
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id or public.is_admin());

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

-- Skills policies
drop policy if exists "Public reads approved skills" on public.skills;
create policy "Public reads approved skills"
  on public.skills for select
  to anon, authenticated
  using (status = 'approved');

drop policy if exists "Authors read own submissions" on public.skills;
create policy "Authors read own submissions"
  on public.skills for select
  to authenticated
  using (author_id = auth.uid());

drop policy if exists "Admins read all skills" on public.skills;
create policy "Admins read all skills"
  on public.skills for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Users submit pending skills" on public.skills;
create policy "Users submit pending skills"
  on public.skills for insert
  to authenticated
  with check (
    (auth.uid() = author_id and status = 'pending' and like_count = 0 and is_sample = false)
    or public.is_admin()
  );

drop policy if exists "Authors edit own pending skills" on public.skills;
create policy "Authors edit own pending skills"
  on public.skills for update
  to authenticated
  using ((author_id = auth.uid() and status = 'pending') or public.is_admin())
  with check ((author_id = auth.uid() and status = 'pending') or public.is_admin());

drop policy if exists "Authors delete own pending skills or admins delete any" on public.skills;
create policy "Authors delete own pending skills or admins delete any"
  on public.skills for delete
  to authenticated
  using ((author_id = auth.uid() and status = 'pending') or public.is_admin());

-- Likes policies (one per user/skill pair via primary key)
drop policy if exists "Users read own likes" on public.likes;
create policy "Users read own likes"
  on public.likes for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users like approved skills" on public.likes;
create policy "Users like approved skills"
  on public.likes for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.skills s
      where s.id = skill_id and s.status = 'approved'
    )
  );

drop policy if exists "Users remove own likes" on public.likes;
create policy "Users remove own likes"
  on public.likes for delete
  to authenticated
  using (user_id = auth.uid());

-- Saves policies (private bookmarks)
drop policy if exists "Users read own saves" on public.saves;
create policy "Users read own saves"
  on public.saves for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users save approved skills" on public.saves;
create policy "Users save approved skills"
  on public.saves for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.skills s
      where s.id = skill_id and s.status = 'approved'
    )
  );

drop policy if exists "Users remove own saves" on public.saves;
create policy "Users remove own saves"
  on public.saves for delete
  to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 4. Storage Bucket for Skill Previews (prepared for Phase 7 uploads)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'skill-previews',
  'skill-previews',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm']
)
on conflict (id) do nothing;

drop policy if exists "Public reads skill previews" on storage.objects;
create policy "Public reads skill previews"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'skill-previews');

drop policy if exists "Authenticated users upload own previews" on storage.objects;
create policy "Authenticated users upload own previews"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'skill-previews'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users delete own previews or admins delete any" on storage.objects;
create policy "Users delete own previews or admins delete any"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'skill-previews'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

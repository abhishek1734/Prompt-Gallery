-- Prompt Gallery: Row-Level Security & Trigger Verification Script
-- Runs inside a transaction and rolls back at the end so no test data persists.
-- Run this in the Supabase SQL Editor AFTER 0001_initial_schema.sql.

begin;

-- Setup mock Auth users (automatically creates profiles via trigger)
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
values
  ('00000000-0000-0000-0000-000000000001', 'alice@example.test', '{"full_name":"Alice"}', '{"provider":"google"}'),
  ('00000000-0000-0000-0000-000000000002', 'bob@example.test',   '{"full_name":"Bob"}',   '{"provider":"github"}'),
  ('00000000-0000-0000-0000-000000000003', 'admin@example.test', '{"full_name":"Admin"}', '{"provider":"google"}')
on conflict (id) do nothing;

-- Promote only Admin user (running as postgres/service owner)
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000000003';

-- Seed one approved skill and one pending skill owned by Alice
insert into public.skills (id, title, slug, description, category, instructions, author_id, status, is_sample)
values
  ('10000000-0000-0000-0000-000000000001', 'RLS Approved Test', 'rls-approved-test', 'Approved skill used for RLS verification checks.', 'Coding', 'Return a concise verified response.', '00000000-0000-0000-0000-000000000001', 'approved', true),
  ('10000000-0000-0000-0000-000000000002', 'RLS Pending Test',  'rls-pending-test',  'Pending skill used for RLS verification checks.',  'Writing', 'Return a concise pending response.',  '00000000-0000-0000-0000-000000000001', 'pending',  true);

-- ---------------------------------------------------------------------------
-- 1. Visitor (anon): reads approved only, cannot read emails, cannot write
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{}', true);

do $$
declare
  v_count int;
begin
  select count(*) into v_count from public.skills where id = '10000000-0000-0000-0000-000000000001';
  assert v_count = 1, 'FAIL: anon should see approved skill';

  select count(*) into v_count from public.skills where id = '10000000-0000-0000-0000-000000000002';
  assert v_count = 0, 'FAIL: anon must NOT see pending skill';

  begin
    select count(*) into v_count from public.profiles;
    assert v_count = 0, 'FAIL: anon must NOT read profiles table directly';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.skills (title, slug, description, category, instructions)
    values ('Anon Hack', 'anon-hack', 'Unauthorized insert attempt by anon.', 'Coding', 'Should fail immediately.');
    raise exception 'FAIL: anon was able to insert a skill';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Signed-in user (Bob): cannot escalate role, forge status/like_count, or see Alice's pending skill
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}', true);

do $$
declare
  v_count int;
  v_likes int;
begin
  -- Cannot see Alice's pending skill
  select count(*) into v_count from public.skills where id = '10000000-0000-0000-0000-000000000002';
  assert v_count = 0, 'FAIL: Bob must NOT see Alice pending skill';

  -- Cannot promote self to admin
  begin
    update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000000002';
    raise exception 'FAIL: Bob was able to self-promote to admin';
  exception when others then
    assert sqlerrm like '%Only admins%', 'FAIL: unexpected error on role change: ' || sqlerrm;
  end;

  -- Cannot insert skill with approved status (trigger forces pending + RLS rejects check mismatch)
  insert into public.skills (id, title, slug, description, category, instructions, author_id, status, like_count)
  values ('10000000-0000-0000-0000-000000000003', 'Bob Submission', 'bob-submission', 'Testing forced pending status on insert.', 'Research', 'Summarize the provided text clearly.', '00000000-0000-0000-0000-000000000002', 'approved', 999);

  select count(*) into v_count from public.skills
  where id = '10000000-0000-0000-0000-000000000003' and status = 'pending' and like_count = 0;
  assert v_count = 1, 'FAIL: trigger must force pending status and 0 likes on user insert';

  -- Cannot approve own skill
  begin
    update public.skills set status = 'approved' where id = '10000000-0000-0000-0000-000000000003';
    raise exception 'FAIL: Bob was able to approve own skill';
  exception when others then
    assert sqlerrm like '%Only admins%', 'FAIL: unexpected error on status change: ' || sqlerrm;
  end;

  -- Liking an approved skill increments like_count by 1; duplicate is rejected
  insert into public.likes (user_id, skill_id)
  values ('00000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001');

  select like_count into v_likes from public.skills where id = '10000000-0000-0000-0000-000000000001';
  assert v_likes = 1, 'FAIL: like_count should be 1 after one like';

  begin
    insert into public.likes (user_id, skill_id)
    values ('00000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001');
    raise exception 'FAIL: duplicate like should be rejected';
  exception when unique_violation then null;
  end;

  -- Unliking decrements like_count back to 0
  delete from public.likes
  where user_id = '00000000-0000-0000-0000-000000000002'
    and skill_id = '10000000-0000-0000-0000-000000000001';

  select like_count into v_likes from public.skills where id = '10000000-0000-0000-0000-000000000001';
  assert v_likes = 0, 'FAIL: like_count should return to 0 after unlike';

  -- Cannot like a pending skill
  begin
    insert into public.likes (user_id, skill_id)
    values ('00000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002');
    raise exception 'FAIL: Bob was able to like a pending skill';
  exception when insufficient_privilege then null;
  end;

  -- Saving works on approved skill
  insert into public.saves (user_id, skill_id)
  values ('00000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001');
end $$;

-- ---------------------------------------------------------------------------
-- 3. Admin: can read pending submissions and approve them
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated"}', true);

do $$
declare
  v_count int;
begin
  select count(*) into v_count from public.skills where id = '10000000-0000-0000-0000-000000000002';
  assert v_count = 1, 'FAIL: admin should see pending skill';

  update public.skills set status = 'approved' where id = '10000000-0000-0000-0000-000000000002';

  select count(*) into v_count from public.skills
  where id = '10000000-0000-0000-0000-000000000002' and status = 'approved';
  assert v_count = 1, 'FAIL: admin should be able to approve pending skill';
end $$;

-- ---------------------------------------------------------------------------
-- 4. Visitor now sees newly approved skill
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{}', true);

do $$
declare
  v_count int;
begin
  select count(*) into v_count from public.skills where id = '10000000-0000-0000-0000-000000000002';
  assert v_count = 1, 'FAIL: anon should see skill after admin approval';
end $$;

rollback;

select 'ALL RLS CHECKS PASSED (rolled back cleanly)' as result;

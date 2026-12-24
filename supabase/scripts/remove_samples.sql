-- Optional Phase 8 launch script: run manually in Supabase SQL Editor
-- ONLY when you are ready to delete the 8 initial sample skills.
-- Real synced skills (is_sample = false) and user submissions are untouched.

delete from public.skills
where is_sample = true;

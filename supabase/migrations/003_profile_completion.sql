-- 003_profile_completion.sql
-- Migration to add profile completion flag and enforce constraints

alter table public.profiles add column if not exists is_complete boolean default false;

-- Update existing rows to false (default)
update public.profiles set is_complete = false where is_complete is null;

-- Add a check to ensure age is at least 18 (already present) and budget range makes sense
alter table public.profiles add constraint budget_range_check check (budget_min <= budget_max);

-- Row level security already enabled; add policy to allow users to update is_complete only via server logic
create policy "allow update own profile complete flag" on public.profiles
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Grant update permission to anon role for this column (already granted through table grant)
grant update(is_complete) on public.profiles to anon;

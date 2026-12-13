-- ============================================================
-- 004_profile_fixes.sql
-- Migration: helper function, profiles trigger, questionnaire uniq
-- ============================================================

/************************************************************
 * 1️⃣ Helper: auto‑update `updated_at` timestamp for any table
 *
 * The function is defined with CREATE OR REPLACE, so if a
 * function named public.set_updated_at() already exists it
 * will be overwritten with the same implementation – no
 * conflict or error is raised.
 ************************************************************/
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

/************************************************************
 * 2️⃣ Trigger for `public.profiles`
 *
 * The trigger fires BEFORE each UPDATE on the profiles table
 * and invokes the helper function defined above, ensuring
 * the `updated_at` column is always refreshed.
 *
 * It is safe to create because:
 *   • The table `public.profiles` already exists (created in
 *     migration 002).
 *   • The column `updated_at` is present in that table definition.
 *   • The trigger name `profiles_updated_at` does not exist yet,
 *     so CREATE TRIGGER will succeed.
 ************************************************************/
create trigger profiles_updated_at
  before update on public.profiles
  for each row execute procedure public.set_updated_at();

/************************************************************
 * 3️⃣ Enforce one‑answer‑per‑user for questionnaire_answers
 *
 * The app reads questionnaire answers with `.single()`,
 * which expects exactly one row per user. Adding a UNIQUE
 * constraint on `user_id` guarantees that invariant at the DB
 * level.
 *
 * The constraint is added with ALTER TABLE … ADD CONSTRAINT.
 * If duplicate user_id values already exist the statement
 * would fail; however:
 *
 *   • The remote database is currently empty (no rows), so no
 *     duplicates exist.
 *   • If you ever need to run this migration on a populated DB,
 *     run the following pre‑check query first:
 *
 *       SELECT user_id, COUNT(*)
 *       FROM public.questionnaire_answers
 *       GROUP BY user_id
 *       HAVING COUNT(*) > 1;
 *
 *   • If the query returns zero rows, the UNIQUE constraint can
 *     be added safely.
 *
 * The constraint does **not** drop or modify any existing data;
 * it only adds a uniqueness rule.
 ************************************************************/
alter table public.questionnaire_answers
  add constraint questionnaire_user_unique
  unique (user_id);

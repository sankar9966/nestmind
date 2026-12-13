-- 002_profile_schema.sql
-- Migration: create profiles and questionnaire tables

-- Enable extensions (if needed)
create extension if not exists "uuid-ossp";

-- Profiles table
create table public.profiles (
  id uuid primary key default extensions.uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  full_name text,
  age int check (age >= 18),
  photo_url text,
  occupation text,
  is_student boolean,
  city text,
  preferred_location text,
  budget_min int,
  budget_max int,
  move_in_date date,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Questionnaire answers (JSONB for flexibility)
create table public.questionnaire_answers (
  id uuid primary key default extensions.uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  answers jsonb not null,
  is_complete boolean default false,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);



-- Indexes for fast lookups
create index on public.profiles (user_id);
create index on public.questionnaire_answers (user_id);

-- Row Level Security
alter table public.profiles enable row level security;
alter table public.questionnaire_answers enable row level security;

-- Policies: users can select, insert, update their own rows
create policy "allow select own profile" on public.profiles
  for select using (auth.uid() = user_id);
create policy "allow insert own profile" on public.profiles
  for insert with check (auth.uid() = user_id);
create policy "allow update own profile" on public.profiles
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "allow select own answers" on public.questionnaire_answers
  for select using (auth.uid() = user_id);
create policy "allow insert own answers" on public.questionnaire_answers
  for insert with check (auth.uid() = user_id);
create policy "allow update own answers" on public.questionnaire_answers
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Grant the anon role usage on the tables (if using anon key)
grant select, insert, update on public.profiles to anon;
grant select, insert, update on public.questionnaire_answers to anon;

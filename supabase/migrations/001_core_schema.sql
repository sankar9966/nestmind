-- ============================================================
-- NestMind V2 — Migration 001: Core Schema
-- Run this in your Supabase SQL editor (Dashboard → SQL Editor)
-- ============================================================

-- Enable required extensions
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- Helper: auto‑update `updated_at` timestamp for any table
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;


-- ─── PROFILES ────────────────────────────────────────────────────────────────
-- NOTE: The original core schema created a `profiles` table that conflicts with the
-- Phase‑4 profile definition in migration 002. Since the application uses the
-- Phase‑4 schema (user_id column, extra fields, etc.), the core table and its
-- associated triggers/policies are *commented out* to avoid a name clash.
-- They can be re‑enabled later if a different design is needed.
/*
create table if not exists public.profiles (
  id            uuid primary key references auth.users on delete cascade,
  full_name     text,
  avatar_url    text,
  date_of_birth date,
  gender        text check (gender in ('male','female','non_binary','prefer_not_to_says')),
  bio           text,
  phone         text,
  is_verified   boolean not null default false,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Profiles policies
create policy "Users can view any active profile"
  on public.profiles for select
  using (is_active = true);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);

create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Auto-update updated_at
create or replace function public.set_updated_at()
returns trigger language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute procedure public.set_updated_at();
*/

-- ─── USER PREFERENCES ────────────────────────────────────────────────────────

create table if not exists public.user_preferences (
  id                uuid primary key default extensions.uuid_generate_v4(),
  user_id           uuid not null unique,
  -- Location & budget
  preferred_city    text,
  preferred_areas   text[],
  min_budget        integer,
  max_budget        integer,
  move_in_date      date,
  -- Lifestyle
  sleep_schedule    text check (sleep_schedule in ('early_bird','night_owl','flexible')),
  cleanliness       smallint check (cleanliness between 1 and 5),
  food_preference   text check (food_preference in ('veg','non_veg','vegan','no_preference')),
  smoking           text check (smoking in ('yes','no','outside_only')),
  drinking          text check (drinking in ('yes','no','occasionally')),
  pets              text check (pets in ('have_pets','no_pets','ok_with_pets','not_ok_with_pets')),
  guests            text check (guests in ('frequent','occasional','rarely','never')),
  noise_tolerance   smallint check (noise_tolerance between 1 and 5),
  -- Work & social
  work_schedule     text check (work_schedule in ('day_shift','night_shift','wfh','student','flexible')),
  social_habits     text check (social_habits in ('introvert','extrovert','ambivert')),
  chores_split      text check (chores_split in ('equally','by_preference','hired_help')),
  -- Roommate expectations
  roommate_gender   text check (roommate_gender in ('male','female','any')),
  roommate_age_min  smallint,
  roommate_age_max  smallint,
  updated_at        timestamptz not null default now()
);

alter table public.user_preferences enable row level security;

create policy "Users can view others' preferences for matching"
  on public.user_preferences for select
  using (true);

create policy "Users can manage their own preferences"
  on public.user_preferences for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create trigger user_preferences_updated_at
  before update on public.user_preferences
  for each row execute procedure public.set_updated_at();

-- ─── LISTINGS ────────────────────────────────────────────────────────────────

create table if not exists public.listings (
  id              uuid primary key default extensions.uuid_generate_v4(),
  owner_id        uuid not null,
  title           text not null,
  description     text,
  city            text not null,
  area            text not null,
  address         text,
  rent            integer not null,
  deposit         integer,
  room_type       text not null check (room_type in ('private','shared')),
  furnishing      text not null check (furnishing in ('furnished','semi_furnished','unfurnished')),
  available_from  date not null,
  images          text[] not null default '{}',
  amenities       text[] not null default '{}',
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

alter table public.listings enable row level security;

create policy "Anyone can view active listings"
  on public.listings for select
  using (is_active = true);

create policy "Owners can manage their own listings"
  on public.listings for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create trigger listings_updated_at
  before update on public.listings
  for each row execute procedure public.set_updated_at();

-- ─── FAVORITES ───────────────────────────────────────────────────────────────

create table if not exists public.favorites (
  id          uuid primary key default extensions.uuid_generate_v4(),
  user_id     uuid not null,
  target_user uuid,
  listing_id  uuid references public.listings(id) on delete cascade,
  created_at  timestamptz not null default now(),
  constraint favorites_one_target check (
    (target_user is not null)::int + (listing_id is not null)::int = 1
  ),
  unique (user_id, target_user),
  unique (user_id, listing_id)
);

alter table public.favorites enable row level security;

create policy "Users manage their own favorites"
  on public.favorites for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ─── CONNECTION REQUESTS ──────────────────────────────────────────────────────

create table if not exists public.connection_requests (
  id          uuid primary key default extensions.uuid_generate_v4(),
  from_user   uuid not null,
  to_user     uuid not null,
  status      text not null default 'pending'
                check (status in ('pending','accepted','rejected','withdrawn')),
  message     text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (from_user, to_user)
);

alter table public.connection_requests enable row level security;

create policy "Users see requests involving them"
  on public.connection_requests for select
  using (auth.uid() = from_user or auth.uid() = to_user);

create policy "Users send requests as themselves"
  on public.connection_requests for insert
  with check (auth.uid() = from_user);

create policy "Recipient can update status"
  on public.connection_requests for update
  using (auth.uid() = to_user or auth.uid() = from_user);

create trigger connection_requests_updated_at
  before update on public.connection_requests
  for each row execute procedure public.set_updated_at();

-- ─── CONVERSATIONS & MESSAGES ─────────────────────────────────────────────────

create table if not exists public.conversations (
  id            uuid primary key default extensions.uuid_generate_v4(),
  participant_a uuid not null,
  participant_b uuid not null,
  created_at    timestamptz not null default now(),
  unique (participant_a, participant_b)
);

alter table public.conversations enable row level security;

create policy "Participants can view their conversations"
  on public.conversations for select
  using (auth.uid() = participant_a or auth.uid() = participant_b);

create policy "Participants can create conversations"
  on public.conversations for insert
  with check (auth.uid() = participant_a or auth.uid() = participant_b);

create table if not exists public.messages (
  id              uuid primary key default extensions.uuid_generate_v4(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id       uuid not null,
  content         text not null,
  is_read         boolean not null default false,
  created_at      timestamptz not null default now()
);

alter table public.messages enable row level security;

create policy "Conversation participants read messages"
  on public.messages for select
  using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (c.participant_a = auth.uid() or c.participant_b = auth.uid())
    )
  );

create policy "Sender inserts their own messages"
  on public.messages for insert
  with check (auth.uid() = sender_id);

-- ─── NOTIFICATIONS ────────────────────────────────────────────────────────────

create table if not exists public.notifications (
  id         uuid primary key default extensions.uuid_generate_v4(),
  user_id    uuid not null,
  type       text not null,
  title      text not null,
  body       text,
  data       jsonb,
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.notifications enable row level security;

create policy "Users see their own notifications"
  on public.notifications for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ─── REPORTS ─────────────────────────────────────────────────────────────────

create table if not exists public.reports (
  id           uuid primary key default extensions.uuid_generate_v4(),
  reporter_id  uuid not null,
  reported_user uuid,
  reported_listing uuid references public.listings(id) on delete set null,
  reason       text not null,
  details      text,
  status       text not null default 'open'
                check (status in ('open','reviewed','resolved','dismissed')),
  created_at   timestamptz not null default now()
);

alter table public.reports enable row level security;

create policy "Reporters can submit and view their own reports"
  on public.reports for all
  using (auth.uid() = reporter_id)
  with check (auth.uid() = reporter_id);

-- ─── ADMIN ROLES ─────────────────────────────────────────────────────────────
-- Admin status is stored server-side; never trusted from client metadata.

create table if not exists public.admin_roles (
  user_id    uuid primary key,
  role       text not null default 'admin' check (role in ('admin','superadmin')),
  granted_at timestamptz not null default now(),
  granted_by uuid
);

alter table public.admin_roles enable row level security;

-- Only service-role functions can manage admin_roles; no client policies needed.
-- Admins verify their own status via a secure RPC function (added in Phase 7).

-- ─── BLOCKED USERS ───────────────────────────────────────────────────────────

create table if not exists public.blocked_users (
  id          uuid primary key default extensions.uuid_generate_v4(),
  blocker_id  uuid not null,
  blocked_id  uuid not null,
  created_at  timestamptz not null default now(),
  unique (blocker_id, blocked_id)
);

alter table public.blocked_users enable row level security;

create policy "Users manage their own blocks"
  on public.blocked_users for all
  using (auth.uid() = blocker_id)
  with check (auth.uid() = blocker_id);

-- ─── INDEXES ─────────────────────────────────────────────────────────────────

create index if not exists idx_listings_city on public.listings(city);
create index if not exists idx_listings_rent on public.listings(rent);
create index if not exists idx_listings_active on public.listings(is_active);
create index if not exists idx_messages_conversation on public.messages(conversation_id, created_at desc);
create index if not exists idx_notifications_user on public.notifications(user_id, is_read, created_at desc);
create index if not exists idx_user_preferences_city on public.user_preferences(preferred_city);
create index if not exists idx_connection_requests_to on public.connection_requests(to_user, status);

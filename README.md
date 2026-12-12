# NestMind V2

A React Native / Expo roommate-matching application.

## Setup

1. Copy `.env.example` to `.env.local` and fill in your Supabase credentials.
2. Run `npm install` to install dependencies.
3. Run `npm start` to start the development server.

## Environment Variables

- `EXPO_PUBLIC_SUPABASE_URL` — Your Supabase project URL (safe to expose)
- `EXPO_PUBLIC_SUPABASE_ANON_KEY` — Your Supabase anon/public key (safe to expose)

> **Never** commit `.env.local` or any file containing your Supabase service role key.

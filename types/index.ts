// Type definitions shared across the app

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

// ─── Auth ───────────────────────────────────────────────────────────────────

export interface AuthUser {
  id: string;
  email: string | null;
  email_confirmed_at: string | null;
  created_at: string;
}

// ─── Profile ─────────────────────────────────────────────────────────────────

export interface Profile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  date_of_birth: string | null;
  gender: 'male' | 'female' | 'non_binary' | 'prefer_not_to_say' | null;
  bio: string | null;
  phone: string | null;
  is_verified: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// ─── Preferences ─────────────────────────────────────────────────────────────

export interface UserPreferences {
  id: string;
  user_id: string;
  // Location & Budget
  preferred_city: string | null;
  preferred_areas: string[] | null;
  min_budget: number | null;
  max_budget: number | null;
  move_in_date: string | null;
  // Lifestyle
  sleep_schedule: 'early_bird' | 'night_owl' | 'flexible' | null;
  cleanliness: 1 | 2 | 3 | 4 | 5 | null;
  food_preference: 'veg' | 'non_veg' | 'vegan' | 'no_preference' | null;
  smoking: 'yes' | 'no' | 'outside_only' | null;
  drinking: 'yes' | 'no' | 'occasionally' | null;
  pets: 'have_pets' | 'no_pets' | 'ok_with_pets' | 'not_ok_with_pets' | null;
  guests: 'frequent' | 'occasional' | 'rarely' | 'never' | null;
  noise_tolerance: 1 | 2 | 3 | 4 | 5 | null;
  // Work & Social
  work_schedule: 'day_shift' | 'night_shift' | 'wfh' | 'student' | 'flexible' | null;
  social_habits: 'introvert' | 'extrovert' | 'ambivert' | null;
  chores_split: 'equally' | 'by_preference' | 'hired_help' | null;
  // Roommate expectations
  roommate_gender: 'male' | 'female' | 'any' | null;
  roommate_age_min: number | null;
  roommate_age_max: number | null;
  updated_at: string;
}

// ─── Listing ──────────────────────────────────────────────────────────────────

export interface Listing {
  id: string;
  owner_id: string;
  title: string;
  description: string | null;
  city: string;
  area: string;
  address: string | null;
  rent: number;
  deposit: number | null;
  room_type: 'private' | 'shared';
  furnishing: 'furnished' | 'semi_furnished' | 'unfurnished';
  available_from: string;
  images: string[];
  amenities: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// ─── Compatibility ────────────────────────────────────────────────────────────

export interface CompatibilityResult {
  score: number;           // 0–100
  matches: string[];       // Shared habits
  differences: string[];   // Areas of difference
  breakdown: Record<string, number>; // Category → sub-score
}

// ─── Navigation ───────────────────────────────────────────────────────────────

export type RootStackParamList = {
  '(auth)': undefined;
  '(tabs)': undefined;
};

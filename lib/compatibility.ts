import { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

// Types for profile and questionnaire
export interface Profile {
  id: string;
  user_id: string;
  full_name: string | null;
  age: number | null;
  photo_url: string | null;
  occupation: string | null;
  is_student: boolean | null;
  city: string | null;
  preferred_location: string | null;
  budget_min: number | null;
  budget_max: number | null;
  move_in_date: string | null; // ISO date
  is_complete: boolean;
}

export interface Questionnaire {
  id: string;
  user_id: string;
  answers: Record<string, any>;
}

// Compatibility calculation
export interface CompatibilityResult {
  score: number; // 0-100
  explanations: string[];
  incomplete: boolean;
}

// Define weights for each question (total 100)
const weights: Record<string, number> = {
  sleep: 15,
  cleanliness: 12,
  cooking: 10,
  food: 8,
  smoking: 12,
  drinking: 5,
  guests: 8,
  noise: 10,
  schedule: 8,
  ac: 4,
  pets: 6,
  responsibilities: 5,
  social: 5,
  roommate_traits: 2,
};

function compareAnswer(key: string, a: any, b: any): { match: boolean; partial?: boolean } {
  if (a == null || b == null) return { match: false };
  // Simple equality for most fields; handle arrays / ranges specially if needed
  if (Array.isArray(a) && Array.isArray(b)) {
    const intersect = a.filter(v => b.includes(v));
    const union = Array.from(new Set([...a, ...b]));
    const similarity = intersect.length / union.length;
    return { match: similarity === 1, partial: similarity > 0 && similarity < 1 };
  }
  return { match: a === b };
}

export async function calculateCompatibility(userIdA: string, userIdB: string): Promise<CompatibilityResult> {
  // Fetch questionnaire answers for both users
  const [{ data: qaA }, { data: qaB }, { data: profileA }, { data: profileB }] = await Promise.all([
    supabase.from('questionnaire_answers').select('answers').eq('user_id', userIdA).single(),
    supabase.from('questionnaire_answers').select('answers').eq('user_id', userIdB).single(),
    supabase.from('profiles').select('budget_min,budget_max').eq('user_id', userIdA).single(),
    supabase.from('profiles').select('budget_min,budget_max').eq('user_id', userIdB).single(),
  ]);

  if (!qaA?.answers || !qaB?.answers) {
    return { score: 0, explanations: ['One or both users have not completed the questionnaire.'], incomplete: true };
  }

  const answersA = qaA.answers as Record<string, any>;
  const answersB = qaB.answers as Record<string, any>;

  let totalWeight = 0;
  let matchedWeight = 0;
  const explanations: string[] = [];

  for (const key of Object.keys(weights)) {
    const w = weights[key];
    totalWeight += w;
    const a = answersA[key];
    const b = answersB[key];
    const cmp = compareAnswer(key, a, b);
    if (cmp.match) {
      matchedWeight += w;
      explanations.push(`${key}: matched`);
    } else if (cmp.partial) {
      const partialWeight = w * 0.5; // half credit for partial overlap
      matchedWeight += partialWeight;
      explanations.push(`${key}: partially matched`);
    } else {
      explanations.push(`${key}: different`);
    }
  }

  // Budget compatibility: overlap of ranges
  if (profileA && profileB) {
    const minA = profileA.budget_min as number | null;
    const maxA = profileA.budget_max as number | null;
    const minB = profileB.budget_min as number | null;
    const maxB = profileB.budget_max as number | null;
    if (minA != null && maxA != null && minB != null && maxB != null) {
      const overlapMin = Math.max(minA, minB);
      const overlapMax = Math.min(maxA, maxB);
      const overlap = Math.max(0, overlapMax - overlapMin);
      const avgRange = ((maxA - minA) + (maxB - minB)) / 2;
      const budgetScore = avgRange > 0 ? (overlap / avgRange) * 5 : 0; // give up to 5 points
      matchedWeight += budgetScore;
      totalWeight += 5;
      explanations.push(`budget: ${budgetScore > 0 ? 'compatible' : 'no overlap'}`);
    }
  }

  const score = totalWeight > 0 ? Math.round((matchedWeight / totalWeight) * 100) : 0;
  return { score, explanations, incomplete: false };
}

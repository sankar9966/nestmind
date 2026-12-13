import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'expo-router';

type Preferences = {
  preferred_city: string;
  preferred_areas: string;
  min_budget: string;
  max_budget: string;
  move_in_date: string;
  sleep_schedule: string;
  cleanliness: string;
  food_preference: string;
  smoking: string;
  drinking: string;
  pets: string;
  guests: string;
  noise_tolerance: string;
  work_schedule: string;
  social_habits: string;
  chores_split: string;
  roommate_gender: string;
  roommate_age_min: string;
  roommate_age_max: string;
};

const initialValues: Preferences = {
  preferred_city: '',
  preferred_areas: '',
  min_budget: '',
  max_budget: '',
  move_in_date: '',
  sleep_schedule: '',
  cleanliness: '',
  food_preference: '',
  smoking: '',
  drinking: '',
  pets: '',
  guests: '',
  noise_tolerance: '',
  work_schedule: '',
  social_habits: '',
  chores_split: '',
  roommate_gender: '',
  roommate_age_min: '',
  roommate_age_max: '',
};

type OptionItem = { label: string; value: string };

type FieldConfig =
  | {
      type: 'text';
      key: keyof Preferences;
      label: string;
      placeholder: string;
      numeric?: boolean;
    }
  | {
      type: 'options';
      key: keyof Preferences;
      label: string;
      options: OptionItem[];
    };

const RATING_OPTIONS: OptionItem[] = [
  { label: '1', value: '1' },
  { label: '2', value: '2' },
  { label: '3', value: '3' },
  { label: '4', value: '4' },
  { label: '5', value: '5' },
];

const fields: FieldConfig[] = [
  { type: 'text', key: 'preferred_city', label: 'Preferred City', placeholder: 'e.g. Chennai' },
  {
    type: 'text',
    key: 'preferred_areas',
    label: 'Preferred Areas',
    placeholder: 'Separate areas with commas',
  },
  { type: 'text', key: 'min_budget', label: 'Minimum Budget (₹)', placeholder: 'e.g. 5000', numeric: true },
  { type: 'text', key: 'max_budget', label: 'Maximum Budget (₹)', placeholder: 'e.g. 12000', numeric: true },
  { type: 'text', key: 'move_in_date', label: 'Move-in Date', placeholder: 'YYYY-MM-DD' },
  {
    type: 'options',
    key: 'sleep_schedule',
    label: 'Sleeping Habit',
    options: [
      { label: 'Early Bird', value: 'early_bird' },
      { label: 'Night Owl', value: 'night_owl' },
      { label: 'Flexible', value: 'flexible' },
    ],
  },
  {
    type: 'options',
    key: 'cleanliness',
    label: 'Cleanliness (1 = relaxed, 5 = very clean)',
    options: RATING_OPTIONS,
  },
  {
    type: 'options',
    key: 'food_preference',
    label: 'Food Preference',
    options: [
      { label: 'Vegetarian', value: 'veg' },
      { label: 'Non-Veg', value: 'non_veg' },
      { label: 'Vegan', value: 'vegan' },
      { label: 'No Preference', value: 'no_preference' },
    ],
  },
  {
    type: 'options',
    key: 'smoking',
    label: 'Smoking',
    options: [
      { label: 'No', value: 'no' },
      { label: 'Outside Only', value: 'outside_only' },
      { label: 'Yes', value: 'yes' },
    ],
  },
  {
    type: 'options',
    key: 'drinking',
    label: 'Drinking',
    options: [
      { label: 'No', value: 'no' },
      { label: 'Occasionally', value: 'occasionally' },
      { label: 'Yes', value: 'yes' },
    ],
  },
  {
    type: 'options',
    key: 'pets',
    label: 'Pets',
    options: [
      { label: 'No Pets', value: 'no_pets' },
      { label: 'OK with Pets', value: 'ok_with_pets' },
      { label: 'Have Pets', value: 'have_pets' },
      { label: 'Not OK with Pets', value: 'not_ok_with_pets' },
    ],
  },
  {
    type: 'options',
    key: 'guests',
    label: 'Guests',
    options: [
      { label: 'Never', value: 'never' },
      { label: 'Rarely', value: 'rarely' },
      { label: 'Occasional', value: 'occasional' },
      { label: 'Frequent', value: 'frequent' },
    ],
  },
  {
    type: 'options',
    key: 'noise_tolerance',
    label: 'Noise Tolerance (1 = quiet, 5 = high)',
    options: RATING_OPTIONS,
  },
  {
    type: 'options',
    key: 'work_schedule',
    label: 'Work Schedule',
    options: [
      { label: 'Day Shift', value: 'day_shift' },
      { label: 'Night Shift', value: 'night_shift' },
      { label: 'WFH', value: 'wfh' },
      { label: 'Student', value: 'student' },
      { label: 'Flexible', value: 'flexible' },
    ],
  },
  {
    type: 'options',
    key: 'social_habits',
    label: 'Social Habits',
    options: [
      { label: 'Introvert', value: 'introvert' },
      { label: 'Ambivert', value: 'ambivert' },
      { label: 'Extrovert', value: 'extrovert' },
    ],
  },
  {
    type: 'options',
    key: 'chores_split',
    label: 'Chores Sharing',
    options: [
      { label: 'Equally', value: 'equally' },
      { label: 'By Preference', value: 'by_preference' },
      { label: 'Hired Help', value: 'hired_help' },
    ],
  },
  {
    type: 'options',
    key: 'roommate_gender',
    label: 'Preferred Roommate Gender',
    options: [
      { label: 'Any', value: 'any' },
      { label: 'Male', value: 'male' },
      { label: 'Female', value: 'female' },
    ],
  },
  { type: 'text', key: 'roommate_age_min', label: 'Minimum Roommate Age (18+)', placeholder: 'e.g. 18', numeric: true },
  { type: 'text', key: 'roommate_age_max', label: 'Maximum Roommate Age', placeholder: 'e.g. 30', numeric: true },
];

export default function PreferencesScreen() {
  const router = useRouter();
  const [values, setValues] = useState<Preferences>(initialValues);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;

    const loadInitialPreferences = async () => {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (!active) return;

        if (authError || !user) {
          Alert.alert('Login required', 'Please log in to manage your preferences.');
          return;
        }

        const { data, error } = await supabase
          .from('user_preferences')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle();

        if (error) throw error;
        if (!active) return;

        if (data) {
          setValues({
            preferred_city: data.preferred_city ?? '',
            preferred_areas: Array.isArray(data.preferred_areas)
              ? data.preferred_areas.join(', ')
              : '',
            min_budget: data.min_budget?.toString() ?? '',
            max_budget: data.max_budget?.toString() ?? '',
            move_in_date: data.move_in_date ?? '',
            sleep_schedule: data.sleep_schedule ?? '',
            cleanliness: data.cleanliness?.toString() ?? '',
            food_preference: data.food_preference ?? '',
            smoking: data.smoking ?? '',
            drinking: data.drinking ?? '',
            pets: data.pets ?? '',
            guests: data.guests ?? '',
            noise_tolerance: data.noise_tolerance?.toString() ?? '',
            work_schedule: data.work_schedule ?? '',
            social_habits: data.social_habits ?? '',
            chores_split: data.chores_split ?? '',
            roommate_gender: data.roommate_gender ?? '',
            roommate_age_min: data.roommate_age_min?.toString() ?? '',
            roommate_age_max: data.roommate_age_max?.toString() ?? '',
          });
        }
      } catch (error: any) {
        if (active) {
          Alert.alert('Error', error.message ?? 'Could not load preferences.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void loadInitialPreferences();

    return () => {
      active = false;
    };
  }, []);

  function updateField(key: keyof Preferences, value: string) {
    setValues((previous) => ({ ...previous, [key]: value }));
  }

  async function savePreferences() {
    setSaving(true);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        Alert.alert('Login required', 'Please log in first.');
        return;
      }

      const minBudget = values.min_budget.trim() ? Number(values.min_budget.trim()) : null;
      const maxBudget = values.max_budget.trim() ? Number(values.max_budget.trim()) : null;
      const cleanliness = values.cleanliness.trim() ? Number(values.cleanliness.trim()) : null;
      const noiseTolerance = values.noise_tolerance.trim()
        ? Number(values.noise_tolerance.trim())
        : null;
      const ageMin = values.roommate_age_min.trim()
        ? Number(values.roommate_age_min.trim())
        : null;
      const ageMax = values.roommate_age_max.trim()
        ? Number(values.roommate_age_max.trim())
        : null;
      const date = values.move_in_date.trim() || null;

      if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        Alert.alert('Invalid date', 'Enter the date as YYYY-MM-DD.');
        return;
      }

      if (
        [minBudget, maxBudget, cleanliness, noiseTolerance, ageMin, ageMax].some(
          (num) => num !== null && (!Number.isFinite(num) || num < 0)
        )
      ) {
        Alert.alert('Invalid number', 'Please check the numeric fields.');
        return;
      }

      if (
        (cleanliness !== null && (!Number.isInteger(cleanliness) || cleanliness < 1 || cleanliness > 5)) ||
        (noiseTolerance !== null &&
          (!Number.isInteger(noiseTolerance) || noiseTolerance < 1 || noiseTolerance > 5))
      ) {
        Alert.alert('Invalid rating', 'Cleanliness and noise tolerance must be whole numbers from 1 to 5.');
        return;
      }

      if (minBudget !== null && maxBudget !== null && minBudget > maxBudget) {
        Alert.alert('Budget error', 'Minimum budget cannot exceed maximum budget.');
        return;
      }

      if (ageMin !== null && ageMin < 18) {
        Alert.alert('Age error', 'Minimum roommate age must be at least 18.');
        return;
      }

      if (ageMin !== null && ageMax !== null && ageMin > ageMax) {
        Alert.alert('Age range error', 'Minimum age cannot exceed maximum age.');
        return;
      }

      const payload = {
        user_id: user.id,
        preferred_city: values.preferred_city.trim() || null,
        preferred_areas: values.preferred_areas
          .split(',')
          .map((area) => area.trim())
          .filter(Boolean),
        min_budget: minBudget !== null ? Math.round(minBudget) : null,
        max_budget: maxBudget !== null ? Math.round(maxBudget) : null,
        move_in_date: date,
        sleep_schedule: values.sleep_schedule || null,
        cleanliness,
        food_preference: values.food_preference || null,
        smoking: values.smoking || null,
        drinking: values.drinking || null,
        pets: values.pets || null,
        guests: values.guests || null,
        noise_tolerance: noiseTolerance,
        work_schedule: values.work_schedule || null,
        social_habits: values.social_habits || null,
        chores_split: values.chores_split || null,
        roommate_gender: values.roommate_gender || null,
        roommate_age_min: ageMin !== null ? Math.round(ageMin) : null,
        roommate_age_max: ageMax !== null ? Math.round(ageMax) : null,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from('user_preferences')
        .upsert(payload, { onConflict: 'user_id' });

      if (error) throw error;

      Alert.alert('Success', 'Your preferences have been saved!', [
        {
          text: 'Continue',
          onPress: () => router.replace('/(tabs)/discover'),
        },
      ]);
    } catch (error: any) {
      Alert.alert('Save failed', error.message ?? 'Could not save preferences.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <Text style={styles.loadingText}>Loading your preferences...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <TouchableOpacity
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile'))}
        style={styles.backRow}
      >
        <Text style={styles.backText}>‹ Back</Text>
      </TouchableOpacity>

      <Text style={styles.title}>Your Preferences</Text>
      <Text style={styles.subtitle}>
        Tell us about your lifestyle so NestMind can find a suitable roommate.
      </Text>

      {fields.map((field) => (
        <View key={field.key} style={styles.field}>
          <Text style={styles.label}>{field.label}</Text>
          {field.type === 'text' ? (
            <TextInput
              value={values[field.key]}
              onChangeText={(value) => updateField(field.key, value)}
              placeholder={field.placeholder}
              placeholderTextColor="#888"
              keyboardType={field.numeric ? 'numeric' : 'default'}
              style={styles.input}
            />
          ) : (
            <View style={styles.optionsRow}>
              {field.options.map((opt) => {
                const selected = values[field.key] === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[styles.optionChip, selected && styles.optionChipSelected]}
                    onPress={() => updateField(field.key, selected ? '' : opt.value)}
                  >
                    <Text
                      style={[
                        styles.optionChipText,
                        selected && styles.optionChipTextSelected,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      ))}

      <TouchableOpacity
        style={[styles.button, saving && styles.disabledButton]}
        onPress={savePreferences}
        disabled={saving}
      >
        <Text style={styles.buttonText}>
          {saving ? 'Saving...' : 'Save Preferences'}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F8FC',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F7F8FC',
  },
  loadingText: {
    fontSize: 16,
    color: '#555',
  },
  backRow: {
    marginBottom: 12,
  },
  backText: {
    color: '#6558D3',
    fontSize: 16,
    fontWeight: '600',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#20233A',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: '#666',
    lineHeight: 22,
    marginBottom: 24,
  },
  field: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#30344B',
    marginBottom: 7,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E0E3EC',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
    color: '#20233A',
  },
  optionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D5D9E6',
    borderRadius: 18,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  optionChipSelected: {
    backgroundColor: '#6558D3',
    borderColor: '#6558D3',
  },
  optionChipText: {
    fontSize: 13,
    color: '#30344B',
    fontWeight: '500',
  },
  optionChipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  button: {
    backgroundColor: '#6558D3',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  disabledButton: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

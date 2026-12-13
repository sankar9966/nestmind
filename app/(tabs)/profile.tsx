import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Colors, FontSizes, FontWeights, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';

type ProfileForm = {
  full_name: string;
  age: string;
  occupation: string;
  city: string;
  preferred_location: string;
  budget_min: string;
  budget_max: string;
};

const emptyForm: ProfileForm = {
  full_name: '',
  age: '',
  occupation: '',
  city: '',
  preferred_location: '',
  budget_min: '',
  budget_max: '',
};

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const router = useRouter();

  const userId = user?.id;
  const metadataName =
    typeof user?.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name
      : '';

  const [form, setForm] = useState<ProfileForm>(emptyForm);
  const [loadingProfile, setLoadingProfile] = useState(Boolean(userId));
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!userId) {
      return;
    }

    let active = true;

    const loadProfile = async () => {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('full_name, age, occupation, city, preferred_location, budget_min, budget_max')
          .eq('user_id', userId)
          .maybeSingle();

        if (error) throw error;
        if (!active) return;

        setForm({
          full_name: data?.full_name ?? metadataName ?? '',
          age: data?.age != null ? String(data.age) : '',
          occupation: data?.occupation ?? '',
          city: data?.city ?? '',
          preferred_location: data?.preferred_location ?? '',
          budget_min: data?.budget_min != null ? String(data.budget_min) : '',
          budget_max: data?.budget_max != null ? String(data.budget_max) : '',
        });
      } catch (error: any) {
        console.error('Profile load error:', error?.message);
      } finally {
        if (active) {
          setLoadingProfile(false);
        }
      }
    };

    void loadProfile();

    return () => {
      active = false;
    };
  }, [userId, metadataName]);

  const handleSaveProfile = async () => {
    if (!userId) {
      Alert.alert('Login required', 'Please log in to update your profile.');
      return;
    }

    const trimmedName = form.full_name.trim();
    const ageNum = form.age.trim() ? Number(form.age.trim()) : null;
    const minBudget = form.budget_min.trim() ? Number(form.budget_min.trim()) : null;
    const maxBudget = form.budget_max.trim() ? Number(form.budget_max.trim()) : null;

    if (ageNum !== null && (!Number.isInteger(ageNum) || ageNum < 18)) {
      Alert.alert('Invalid age', 'Age must be a whole number of at least 18.');
      return;
    }

    if (
      (minBudget !== null && (!Number.isFinite(minBudget) || minBudget < 0)) ||
      (maxBudget !== null && (!Number.isFinite(maxBudget) || maxBudget < 0))
    ) {
      Alert.alert('Invalid budget', 'Budget values must be valid positive numbers.');
      return;
    }

    if (minBudget !== null && maxBudget !== null && minBudget > maxBudget) {
      Alert.alert('Budget error', 'Minimum budget cannot exceed maximum budget.');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from('profiles').upsert(
        {
          id: userId,
          user_id: userId,
          full_name: trimmedName || null,
          age: ageNum,
          occupation: form.occupation.trim() || null,
          city: form.city.trim() || null,
          preferred_location: form.preferred_location.trim() || null,
          budget_min: minBudget,
          budget_max: maxBudget,
          is_complete: Boolean(trimmedName && form.city.trim()),
        },
        { onConflict: 'user_id' }
      );

      if (error) throw error;

      if (trimmedName) {
        await supabase.auth.updateUser({
          data: { full_name: trimmedName },
        });
      }

      setEditing(false);
      Alert.alert('Profile updated', 'Your profile details have been saved.');
    } catch (error: any) {
      Alert.alert('Save failed', error?.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut();
      router.replace('/(auth)/welcome');
    } catch {
      Alert.alert('Logout failed', 'Please try again.');
    }
  };

  const handlePreferences = () => {
    router.push('/preferences');
  };

  const displayName = form.full_name.trim() || metadataName.trim() || 'NestMind User';
  const email = user?.email ?? 'No user signed in';
  const initials = displayName !== 'NestMind User'
    ? displayName.charAt(0).toUpperCase()
    : email !== 'No user signed in'
      ? email.charAt(0).toUpperCase()
      : 'N';

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <Text style={styles.eyebrow}>NESTMIND ACCOUNT</Text>
        <Text style={styles.title}>My Profile</Text>
        <Text style={styles.subtitle}>
          Manage your account and roommate preferences.
        </Text>
      </View>

      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>

        <View style={styles.profileInfo}>
          <Text style={styles.profileName} numberOfLines={1}>
            {loadingProfile ? 'Loading...' : displayName}
          </Text>
          <Text style={styles.email} numberOfLines={2}>
            {email}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.editBadge}
          onPress={() => setEditing((prev) => !prev)}
        >
          <Text style={styles.editBadgeText}>{editing ? 'Close' : 'Edit'}</Text>
        </TouchableOpacity>
      </View>

      {editing && (
        <View style={styles.editCard}>
          <Text style={styles.editTitle}>Edit Profile</Text>

          <Text style={styles.inputLabel}>Full Name</Text>
          <TextInput
            style={styles.input}
            value={form.full_name}
            onChangeText={(val) => setForm((p) => ({ ...p, full_name: val }))}
            placeholder="Your full name"
            placeholderTextColor="#64748B"
          />

          <Text style={styles.inputLabel}>Age (18+)</Text>
          <TextInput
            style={styles.input}
            value={form.age}
            onChangeText={(val) => setForm((p) => ({ ...p, age: val }))}
            placeholder="e.g. 24"
            placeholderTextColor="#64748B"
            keyboardType="numeric"
          />

          <Text style={styles.inputLabel}>Occupation</Text>
          <TextInput
            style={styles.input}
            value={form.occupation}
            onChangeText={(val) => setForm((p) => ({ ...p, occupation: val }))}
            placeholder="e.g. Software Engineer / Student"
            placeholderTextColor="#64748B"
          />

          <Text style={styles.inputLabel}>City</Text>
          <TextInput
            style={styles.input}
            value={form.city}
            onChangeText={(val) => setForm((p) => ({ ...p, city: val }))}
            placeholder="e.g. Chennai"
            placeholderTextColor="#64748B"
          />

          <Text style={styles.inputLabel}>Preferred Location</Text>
          <TextInput
            style={styles.input}
            value={form.preferred_location}
            onChangeText={(val) => setForm((p) => ({ ...p, preferred_location: val }))}
            placeholder="e.g. Adyar, Velachery"
            placeholderTextColor="#64748B"
          />

          <View style={styles.rowInputs}>
            <View style={styles.halfField}>
              <Text style={styles.inputLabel}>Min Budget (₹)</Text>
              <TextInput
                style={styles.input}
                value={form.budget_min}
                onChangeText={(val) => setForm((p) => ({ ...p, budget_min: val }))}
                placeholder="5000"
                placeholderTextColor="#64748B"
                keyboardType="numeric"
              />
            </View>
            <View style={styles.halfField}>
              <Text style={styles.inputLabel}>Max Budget (₹)</Text>
              <TextInput
                style={styles.input}
                value={form.budget_max}
                onChangeText={(val) => setForm((p) => ({ ...p, budget_max: val }))}
                placeholder="15000"
                placeholderTextColor="#64748B"
                keyboardType="numeric"
              />
            </View>
          </View>

          <TouchableOpacity
            style={[styles.saveButton, saving && styles.disabledButton]}
            onPress={handleSaveProfile}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.saveButtonText}>Save Profile</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      <Text style={styles.sectionTitle}>YOUR ACCOUNT</Text>

      <TouchableOpacity
        style={styles.menuCard}
        onPress={handlePreferences}
        activeOpacity={0.8}
      >
        <View style={styles.menuIcon}>
          <Text style={styles.iconText}>⚙️</Text>
        </View>
        <View style={styles.menuText}>
          <Text style={styles.menuTitle}>My Preferences</Text>
          <Text style={styles.menuSubtitle}>
            Lifestyle, habits and roommate preferences
          </Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </TouchableOpacity>

      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>Your NestMind profile</Text>
        <Text style={styles.infoText}>
          Keep your preferences up to date to help find a roommate who
          matches your lifestyle.
        </Text>
      </View>

      <Text style={styles.sectionTitle}>ACCOUNT ACTIONS</Text>

      <TouchableOpacity
        style={styles.logoutButton}
        onPress={handleLogout}
        activeOpacity={0.8}
      >
        <Text style={styles.logoutText}>Log out</Text>
      </TouchableOpacity>

      <Text style={styles.footer}>
        Find your space. Find your people.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: Spacing.lg,
    paddingBottom: 40,
  },
  header: {
    marginTop: Spacing.md,
    marginBottom: Spacing.lg,
  },
  eyebrow: {
    color: Colors.primary,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: Spacing.sm,
  },
  title: {
    color: Colors.textPrimary,
    fontSize: 30,
    fontWeight: FontWeights.bold,
    marginBottom: Spacing.xs,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: FontSizes.base,
    lineHeight: 22,
  },
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: '#ECEAF4',
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#E8E5FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  avatarText: {
    color: '#5144B8',
    fontSize: 26,
    fontWeight: '700',
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    color: Colors.textInverse,
    fontSize: 17,
    fontWeight: FontWeights.bold,
    marginBottom: 5,
  },
  email: {
    color: '#475569',
    fontSize: 13,
  },
  editBadge: {
    backgroundColor: '#F0EEFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    marginLeft: Spacing.sm,
  },
  editBadgeText: {
    color: '#5144B8',
    fontSize: 13,
    fontWeight: FontWeights.bold,
  },
  editCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
    borderWidth: 1,
    borderColor: '#ECEAF4',
  },
  editTitle: {
    color: Colors.textInverse,
    fontSize: 17,
    fontWeight: FontWeights.bold,
    marginBottom: Spacing.md,
  },
  inputLabel: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: Colors.textInverse,
    fontSize: 14,
    marginBottom: 12,
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 10,
  },
  halfField: {
    flex: 1,
  },
  saveButton: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  disabledButton: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: FontWeights.bold,
  },
  sectionTitle: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginBottom: Spacing.sm,
  },
  menuCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: '#ECEAF4',
  },
  menuIcon: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: '#F0EEFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  iconText: {
    fontSize: 20,
  },
  menuText: {
    flex: 1,
  },
  menuTitle: {
    color: Colors.textInverse,
    fontSize: 15,
    fontWeight: FontWeights.bold,
    marginBottom: 4,
  },
  menuSubtitle: {
    color: '#475569',
    fontSize: 12,
    lineHeight: 17,
  },
  chevron: {
    color: '#475569',
    fontSize: 28,
    marginLeft: Spacing.sm,
  },
  infoCard: {
    backgroundColor: '#F0EEFF',
    borderRadius: 16,
    padding: Spacing.md,
    marginBottom: Spacing.xl,
  },
  infoTitle: {
    color: '#5144B8',
    fontSize: 15,
    fontWeight: FontWeights.bold,
    marginBottom: Spacing.xs,
  },
  infoText: {
    color: '#5E587A',
    fontSize: 13,
    lineHeight: 20,
  },
  logoutButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F0CACA',
    borderRadius: 14,
    padding: Spacing.md,
    alignItems: 'center',
  },
  logoutText: {
    color: '#C24141',
    fontSize: FontSizes.base,
    fontWeight: FontWeights.bold,
  },
  footer: {
    color: Colors.textSecondary,
    fontSize: 12,
    textAlign: 'center',
    marginTop: Spacing.xl,
  },
});

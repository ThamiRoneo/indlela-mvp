import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, TouchableOpacity, KeyboardAvoidingView, ScrollView, Platform, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { AlertTriangle, Check } from 'lucide-react-native';
import { getCommuteContext, updateCommuteProfile } from '../../lib/api/commuteProfile';
import { supabase } from '../../lib/supabase';
import { messages } from '../../lib/messages';
import { tokens } from '../../theme/tokens';
import { Button } from '../../components/Button';
import { TextInput } from '../../components/TextInput';
import { TopAppBar } from '../../components/TopAppBar';
import { Spinner } from '../../components/Spinner';
import DeleteAccount from '../modals/delete-account';

type ProfileSettingsProps = {
  navigation?: { navigate: (screen: string) => void };
};

export default function ProfileSettings({ navigation }: ProfileSettingsProps = {}) {
  const [email, setEmailState] = useState<string>('');
  const [username, setUsername] = useState<string>('');
  const [budget, setBudget] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [success, setSuccess] = useState(false);
  const [rankName, setRankName] = useState<string>('Not set');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setOffline(false);
    const result = await getCommuteContext();
    if (!result.ok) {
      if (result.reason === 'offline') setOffline(true);
      else setLoadError(result.message);
      setLoading(false);
      return;
    }
    setEmailState(result.context.email || '');
    setUsername(result.context.username || '');
    setRankName(result.context.nearestRank?.name || 'Not set');
    setBudget(result.context.weeklyBudget != null ? String(result.context.weeklyBudget) : '');
    setLoading(false);
  }, []);

  useEffect(() => { void loadProfile(); }, [loadProfile]);

  const handleSave = useCallback(async () => {
    setError(null);
    setSuccess(false);
    const parsedBudget = budget.trim() ? Number.parseInt(budget.trim(), 10) : undefined;
    if (parsedBudget !== undefined && (!Number.isFinite(parsedBudget) || parsedBudget < 0)) {
      setError(messages.profile.invalidBudget);
      return;
    }
    setSaving(true);
    const result = await updateCommuteProfile({
      username: username.trim() || undefined,
      weeklyBudget: parsedBudget,
    });
    setSaving(false);
    if (!result.ok) {
      if (result.reason === 'offline') setOffline(true);
      else setError(result.message);
      return;
    }
    setSuccess(true);
  }, [username, budget]);

  const handleLogout = useCallback(async () => { await supabase.auth.signOut(); }, []);

  if (loading) {
    return <View style={styles.loadingContainer}><Spinner size="large" /></View>;
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <TopAppBar title="Profile & Settings" actionLabel="LM" />

        {offline && (
          <View style={styles.offlineBanner}>
            <AlertTriangle size={16} color="#b06000" strokeWidth={2} style={{ marginRight: 6 }} />
            <Text style={styles.offlineText}>{messages.profile.offline}</Text>
          </View>
        )}

        {loadError && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>(!) {loadError}</Text>
            <TouchableOpacity onPress={() => { void loadProfile(); }} style={styles.retryButton} accessibilityRole="button">
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {error && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>(!) {error}</Text>
            <TouchableOpacity onPress={handleSave} style={styles.retryButton} accessibilityRole="button">
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.sectionHeaderRow}><Text style={styles.sectionTitle}>Account</Text></View>
        <View style={styles.card}>
          <View style={styles.fieldRow}>
            <Text style={styles.label}>Email address</Text>
            <Text style={styles.emailValue}>{email}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.fieldRow}>
            <Text style={styles.label}>Username</Text>
            <Text style={styles.emailValue}>{username || 'Not set'}</Text>
          </View>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutRow} accessibilityRole="button">
            <Text style={styles.logoutText}>Log out</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.sectionHeaderRow}><Text style={styles.sectionTitle}>Transport</Text></View>
        <View style={styles.card}>
          <View style={styles.rankRow}>
            <View style={styles.rankInfo}>
              <Text style={styles.rankLabel}>Nearest rank</Text>
              <Text style={styles.rankValue}>{rankName}</Text>
              <Text style={styles.rankHelper}>Used for calculating daily commute routes</Text>
            </View>
            <TouchableOpacity
              onPress={() => { if (navigation?.navigate) { navigation.navigate('/set-nearest-rank'); return; } router.push('/set-nearest-rank'); }}
              style={styles.changeButton}
              accessibilityRole="button"
              accessibilityLabel="Change nearest rank"
            >
              <Text style={styles.changeLink}>Change</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.divider} />
          <View style={styles.budgetRow}><Text style={styles.label}>{messages.profile.budgetLabel}</Text></View>
          <TextInput value={budget} onChangeText={setBudget} editable={!offline && !saving} error={error ?? undefined} placeholder="R 500" />
          {error && <Text style={styles.errorInline}>{error}</Text>}
          <Text style={styles.budgetHelper}>Powers affordability filters in job searches</Text>
          <Button variant="primary" disabled={saving || offline} loading={saving} onPress={handleSave}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </View>

        <View style={styles.sectionHeaderRow}><Text style={styles.dangerTitle}>Danger zone</Text></View>
        <View style={styles.dangerCard}>
          <Text style={styles.dangerDescription}>Permanently remove saved ranks, fare history, and account profile.</Text>
          <TouchableOpacity onPress={() => setShowDeleteModal(true)} disabled={offline} style={[styles.deleteButton, offline && styles.disabledButton]} accessibilityRole="button">
            <Text style={[styles.deleteText, offline && styles.disabledText]}>{offline ? 'Delete account (Unavailable offline)' : 'Delete account'}</Text>
          </TouchableOpacity>
        </View>

        {success && (
          <View style={styles.toastContainer}>
            <View style={styles.toast}><Check size={16} color="#34a853" strokeWidth={2.5} style={{ marginRight: 6 }} /><Text style={styles.toastText}>Saved.</Text></View>
          </View>
        )}

        {showDeleteModal && <DeleteAccount onDismiss={() => setShowDeleteModal(false)} />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: tokens.color.background },
  scrollContent: { padding: tokens.space.md, paddingBottom: tokens.space.xl },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  offlineBanner: { padding: tokens.space.md, backgroundColor: '#fef7e0', borderColor: '#f9ab00', borderWidth: 1, borderRadius: 8, marginVertical: tokens.space.sm, flexDirection: 'row', alignItems: 'center' },
  offlineText: { fontSize: tokens.font.body.size, color: '#b06000', fontWeight: '500', flex: 1 },
  errorBanner: { padding: tokens.space.md, backgroundColor: '#fce8e6', borderRadius: 8, marginVertical: tokens.space.sm },
  errorText: { fontSize: tokens.font.body.size, color: '#d93025' },
  retryButton: { marginTop: 8 },
  retryText: { color: '#1a73e8', fontWeight: '600' },
  sectionHeaderRow: { marginTop: tokens.space.md, marginBottom: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: tokens.color.text },
  card: { backgroundColor: tokens.color.surface, borderWidth: 1, borderColor: tokens.color.border, borderRadius: 8, padding: tokens.space.md },
  fieldRow: { marginBottom: tokens.space.sm },
  label: { fontSize: 13, color: tokens.color.textSecondary, marginBottom: 4 },
  emailValue: { fontSize: 15, color: tokens.color.text },
  divider: { height: 1, backgroundColor: tokens.color.border, marginVertical: tokens.space.sm },
  logoutRow: { marginTop: 8 },
  logoutText: { color: '#d93025', fontWeight: '600' },
  rankRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  rankInfo: { flex: 1 },
  rankLabel: { fontSize: 13, color: tokens.color.textSecondary },
  rankValue: { fontSize: 15, color: tokens.color.text, marginTop: 4 },
  rankHelper: { fontSize: 12, color: tokens.color.textSecondary, marginTop: 4 },
  changeButton: { justifyContent: 'center' },
  changeLink: { color: '#1a73e8', fontWeight: '600' },
  budgetRow: { marginBottom: 4 },
  budgetHelper: { fontSize: 12, color: tokens.color.textSecondary, marginTop: 8, marginBottom: 12 },
  errorInline: { color: '#d93025', marginTop: 4 },
  dangerTitle: { fontSize: 16, fontWeight: '700', color: '#d93025' },
  dangerCard: { backgroundColor: '#fff8f7', borderWidth: 1, borderColor: '#f2d8d5', borderRadius: 8, padding: tokens.space.md },
  dangerDescription: { fontSize: 13, color: tokens.color.textSecondary, marginBottom: 12 },
  deleteButton: { paddingVertical: 10 },
  deleteText: { color: '#d93025', fontWeight: '600' },
  disabledButton: { opacity: 0.6 },
  disabledText: { color: tokens.color.textSecondary },
  toastContainer: { marginTop: 12 },
  toast: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#e6f4ea', padding: 10, borderRadius: 8 },
  toastText: { color: '#137333', fontWeight: '600' },
});

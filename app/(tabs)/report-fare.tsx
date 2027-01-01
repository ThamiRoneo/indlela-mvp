import React, { useState, useCallback, useEffect } from 'react';
import { View, FlatList, TextInput, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Bus, ChevronDown } from 'lucide-react-native';
import { getReportForm, submitReport } from '../../lib/api/fares';
import { messages } from '../../lib/messages';
import { tokens } from '../../theme/tokens';
import { Button } from '../../components/Button';
import { ListItem } from '../../components/ListItem';
import { TopAppBar } from '../../components/TopAppBar';
import { Spinner } from '../../components/Spinner';
import { Banner } from '../../components/Banner';
import ReportSuccess from '../modals/report-success';

type Rank = { id: string; name: string };
type Route = { id: string; destination: string };
type ReportFareProps = { navigation?: { navigate: (screen: string) => void } };

export default function ReportFare({ navigation }: ReportFareProps = {}) {
  const [ranks, setRanks] = useState<Rank[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [selectedRank, setSelectedRank] = useState<Rank | null>(null);
  const [selectedRoute, setSelectedRoute] = useState<Route | null>(null);
  const [amount, setAmount] = useState('');
  const [initialLoading, setInitialLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [success, setSuccess] = useState<{ route: string } | null>(null);
  const [dailyLimit, setDailyLimit] = useState(false);

  const applyLoadFailure = (result: { ok: false; reason: 'offline' | 'load_error'; message: string }) => {
    setOffline(result.reason === 'offline');
    setError(result.reason === 'load_error' ? result.message : null);
  };

  const loadRanks = useCallback(async () => {
    setInitialLoading(true);
    setError(null);
    setOffline(false);
    const result = await getReportForm();
    if (!result.ok) { applyLoadFailure(result); setInitialLoading(false); return; }
    setRanks(result.ranks);
    setInitialLoading(false);
  }, []);

  const loadRoutes = useCallback(async (rankId: string) => {
    setError(null);
    setOffline(false);
    setRoutes([]);
    const result = await getReportForm(rankId);
    if (!result.ok) { applyLoadFailure(result); return; }
    setRoutes(result.routes);
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!selectedRank || !selectedRoute || !amount) return;
    setError(null); setValidationError(null); setDailyLimit(false); setOffline(false); setSubmitting(true);
    const result = await submitReport({ rankId: selectedRank.id, routeId: selectedRoute.id, amountZar: parseInt(amount, 10), routeLabel: selectedRoute.destination });
    setSubmitting(false);
    if (!result.ok) {
      if (result.reason === 'offline') setOffline(true);
      else if (result.reason === 'daily_limit') setDailyLimit(true);
      else if (result.reason === 'validation_error') setValidationError(messages.fares.validationError);
      else setError(result.message);
      return;
    }
    setSuccess({ route: result.route });
  }, [selectedRank, selectedRoute, amount]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- async data load triggers state updates after awaits
  useEffect(() => { void loadRanks(); }, [loadRanks]);

  if (initialLoading) return <View style={styles.loadingContainer}><Spinner size="large" /></View>;

  return (
    <View style={styles.container}>
      <TopAppBar title="Report a fare" onBack={() => navigation?.navigate?.('fares')} actionLabel="👤" />
      <View style={styles.content}>
        {offline ? <Banner variant="error" icon="🛜" title={messages.fares.offlineSubmit}>Submissions require an active data connection to verify with the commuter network.</Banner> : null}
        {dailyLimit ? <Banner variant="alert" icon="⚠" title={messages.fares.reportLimit}>Daily limit of 5 reports reached to ensure community data integrity (BR3).</Banner> : null}
        {validationError ? <Banner variant="error" icon="!" title={validationError}>Check the fare amount and try again.</Banner> : null}
        {error ? (
          <View>
            <Banner variant="error" icon="!" title={error}>Could not load or submit right now.</Banner>
            <TouchableOpacity onPress={() => { if (!selectedRank) { void loadRanks(); } else if (!selectedRoute) { void loadRoutes(selectedRank.id); } else { void handleSubmit(); } }} accessibilityRole="button"><Text style={styles.retryText}>Retry</Text></TouchableOpacity>
          </View>
        ) : null}

        {selectedRank && (
          <View style={styles.rankCard}>
            <Bus size={20} color="#1a73e8" strokeWidth={2} style={styles.rankIcon} />
            <View style={styles.rankCardTextWrap}><Text style={styles.rankCardLabel}>Rank:</Text><Text style={styles.rankCardName}>{selectedRank.name}</Text></View>
            <TouchableOpacity onPress={() => { setSelectedRank(null); setSelectedRoute(null); }} style={styles.changeRankBtn}><Text style={styles.changeRankText}>Change</Text></TouchableOpacity>
          </View>
        )}

        <Text style={styles.instructions}>Report the current fare for a route from your rank.</Text>

        {!selectedRank && (
          <View style={styles.stepContainer}>
            <Text style={styles.label}>Select your rank</Text>
            <FlatList data={ranks} keyExtractor={(item) => item.id} renderItem={({ item }) => (<ListItem label={item.name} onPress={() => { setSelectedRank(item); void loadRoutes(item.id); }} />)} />
          </View>
        )}

        {selectedRank && !selectedRoute && (
          <View style={styles.stepContainer}>
            <Text style={styles.label}>Route</Text>
            <FlatList data={routes} keyExtractor={(item) => item.id} renderItem={({ item }) => (<ListItem label={item.destination} onPress={() => setSelectedRoute(item)} />)} />
            <Text style={styles.helper}>Tap to select from verified rank routes</Text>
          </View>
        )}

        {selectedRank && selectedRoute && (
          <View style={styles.formContainer}>
            <Text style={styles.label}>Route</Text>
            <TouchableOpacity style={styles.selectedRouteBox} onPress={() => setSelectedRoute(null)} accessibilityLabel="Change route">
              <Text style={styles.selectedRouteName}>{selectedRank.name.replace(/ Taxi Rank/i, '')} → {selectedRoute.destination}</Text>
              <ChevronDown size={18} color="#5f6368" strokeWidth={2} />
            </TouchableOpacity>
            <Text style={styles.helper}>Tap to select from verified rank routes</Text>
            <Text style={styles.label}>Fare amount (ZAR)</Text>
            <View style={[styles.inputWrap, offline && styles.inputDisabled]}>
              <Text style={styles.currencyPrefix}>R</Text>
              <TextInput style={styles.input} value={amount} onChangeText={(t) => setAmount(t.replace(/[^0-9]/g, ''))} placeholder="180" keyboardType="numeric" editable={!submitting && !offline && !dailyLimit} />
            </View>
            <Text style={styles.helper}>{messages.fares.amountHelper}</Text>
            <View style={styles.buttonWrap}>
              <Button variant="primary" disabled={!amount || submitting || offline || dailyLimit} loading={submitting} onPress={handleSubmit}>
                {submitting ? 'Submitting report...' : 'Submit report'}
              </Button>
            </View>
            <Text style={styles.footer}>{dailyLimit ? 'Daily quota: 5/5 reports completed today.' : offline ? 'Reporting disabled while offline.' : messages.fares.dailyLimitFooter}</Text>
          </View>
        )}
      </View>

      {success && <ReportSuccess route={success.route} onDismiss={() => { setSuccess(null); navigation?.navigate?.('fares'); }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: tokens.color.background },
  content: { flex: 1, padding: tokens.space.md },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  instructions: { fontSize: tokens.font.body.size, color: tokens.color.textSecondary, marginVertical: tokens.space.sm },
  stepContainer: { flex: 1 },
  formContainer: { flex: 1 },
  label: { fontSize: 13, fontWeight: '600', color: tokens.color.text, marginTop: tokens.space.md, marginBottom: 6 },
  rankCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8f9fa', borderWidth: 1, borderColor: '#dadce0', borderRadius: 8, padding: 12 },
  rankIcon: { marginRight: 10 },
  rankCardTextWrap: { flex: 1 },
  rankCardLabel: { fontSize: 12, color: tokens.color.textSecondary },
  rankCardName: { fontSize: 14, fontWeight: '600', color: tokens.color.text },
  changeRankBtn: { padding: 6 },
  changeRankText: { color: '#1a73e8', fontWeight: '600' },
  selectedRouteBox: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#dadce0', borderRadius: 8, padding: 12, backgroundColor: '#fff' },
  selectedRouteName: { fontSize: 14, color: tokens.color.text, flex: 1 },
  helper: { fontSize: 12, color: tokens.color.textSecondary, marginTop: 6 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#dadce0', borderRadius: 8, paddingHorizontal: 12, backgroundColor: '#fff' },
  inputDisabled: { backgroundColor: '#f1f3f4' },
  currencyPrefix: { fontSize: 16, color: tokens.color.textSecondary, marginRight: 8 },
  input: { flex: 1, minHeight: 44, fontSize: 16, color: tokens.color.text },
  buttonWrap: { marginTop: tokens.space.md },
  footer: { marginTop: tokens.space.sm, fontSize: 12, color: tokens.color.textSecondary },
  retryText: { color: '#1a73e8', fontWeight: '600', marginTop: 8 },
});

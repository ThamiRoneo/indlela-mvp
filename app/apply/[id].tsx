import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import {
  CheckCircle2,
  Info,
  ArrowLeft,
  WifiOff,
  AlertCircle,
  Building2,
  ShieldAlert,
} from 'lucide-react-native';
import { loadApplicationContext, submitApplication, type ApplicationJobSummary } from '../../lib/api/applications';
import { messages } from '../../lib/messages';
import { tokens } from '../../theme/tokens';
import { Button } from '../../components/Button';
import { TextInput } from '../../components/TextInput';
import { TopAppBar } from '../../components/TopAppBar';
import { Banner } from '../../components/Banner';
import { Spinner } from '../../components/Spinner';
import { EmptyState } from '../../components/EmptyState';

type ApplicationFlowProps = {
  jobId?: string;
  navigation?: {
    navigate: (screen: string, params?: Record<string, unknown>) => void;
    goBack?: () => void;
  };
};

type SubmitErrorState = { reason: string; message: string } | null;

export default function ApplicationFlow({ jobId: jobIdProp, navigation }: ApplicationFlowProps) {
  const [job, setJob] = useState<ApplicationJobSummary | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [contextLoading, setContextLoading] = useState(true);
  const [loadError, setLoadError] = useState<{ reason: string; message: string } | null>(null);
  const [submitError, setSubmitError] = useState<SubmitErrorState>(null);
  const [offline, setOffline] = useState(false);
  const [success, setSuccess] = useState<{ job: ApplicationJobSummary; applicantName: string } | null>(null);

  const goBack = () => navigation?.goBack?.() || navigation?.navigate?.('index');

  const load = useCallback(async () => {
    if (!jobIdProp) {
      setContextLoading(false);
      setLoadError({ reason: 'load_error', message: messages.jobs.applicationLoadError });
      return;
    }
    setContextLoading(true);
    setLoadError(null);
    const result = await loadApplicationContext(jobIdProp);
    if (!result.ok) {
      setJob(null);
      setOffline(result.reason === 'offline');
      setLoadError({ reason: result.reason, message: result.message });
      setContextLoading(false);
      return;
    }
    setJob(result.job);
    setOffline(false);
    setLoadError(null);
    setContextLoading(false);
  }, [jobIdProp]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const handleSubmit = useCallback(async () => {
    if (!jobIdProp) return;
    setSubmitError(null);
    setLoading(true);
    const result = await submitApplication({ jobId: jobIdProp, name, phone, email });
    setLoading(false);
    if (!result.ok) {
      setOffline(result.reason === 'offline');
      setSubmitError({ reason: result.reason, message: result.message });
      return;
    }
    setOffline(false);
    setSuccess({ job: result.job, applicantName: result.application.name });
  }, [jobIdProp, name, phone, email]);

  const title = job ? `Apply for ${job.title}` : 'Apply';

  if (contextLoading) {
    return (
      <View style={styles.container}>
        <TopAppBar title="Apply" onBack={goBack} />
        <View style={styles.loadingContainer}>
          <Spinner size="large" />
          <Text style={styles.loadingText}>Loading application...</Text>
        </View>
      </View>
    );
  }

  if (loadError && loadError.reason !== 'offline') {
    return (
      <View style={styles.container}>
        <TopAppBar title="Apply" onBack={goBack} />
        <EmptyState
          icon={
            <View style={styles.errorIconBadge}>
              <AlertCircle size={24} color="#ea4335" strokeWidth={2} />
            </View>
          }
          text={loadError.message}
          actionLabel="Retry"
          onAction={load}
        />
      </View>
    );
  }

  if (success) {
    const wageDisplay = success.job.wage_zar != null ? `R${success.job.wage_zar}/day` : messages.jobs.wageUnknown;
    return (
      <View style={styles.container}>
        <TopAppBar
          title={`Apply for ${success.job.title}`}
          onBack={goBack}
          actionLabel="✓"
        />
        <ScrollView style={styles.scroll} contentContainerStyle={styles.successContent}>
          <View style={styles.successBadgeWrap}>
            <View style={styles.successCheckBadge}>
              <CheckCircle2 size={36} color="#137333" strokeWidth={2.5} />
            </View>
          </View>

          <View style={styles.dispatchedPill}>
            <Text style={styles.dispatchedPillText}>APPLICATION DISPATCHED</Text>
          </View>

          <Text style={styles.successTitle}>{messages.jobs.submitSuccess}</Text>
          <Text style={styles.successSubtext}>
            Your profile has been forwarded to {success.job.company ?? 'the employer'} along with your commute cost estimate.
          </Text>

          <View style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Position</Text>
              <Text style={styles.summaryValue}>{success.job.title}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Employer</Text>
              <Text style={styles.summaryValue}>{success.job.company ?? '—'}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Wage Rate</Text>
              <Text style={styles.summaryValue}>{wageDisplay}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Applicant</Text>
              <Text style={styles.summaryValue}>{success.applicantName}</Text>
            </View>
          </View>

          <View style={styles.activityNoteCard}>
            <Info size={14} color="#174ea6" strokeWidth={2} style={{ marginRight: 6 }} />
            <Text style={styles.activityNoteText}>
              We will log this application under your Indlela Activity tab (S10).
            </Text>
          </View>

          <Button variant="primary" onPress={goBack}>
            <View style={styles.buttonContentRow}>
              <ArrowLeft size={16} color="#ffffff" strokeWidth={2} style={{ marginRight: 6 }} />
              <Text style={styles.buttonText}>Back to Job Details (S8)</Text>
            </View>
          </Button>
        </ScrollView>
      </View>
    );
  }

  const jobTitle = job?.title ?? 'Job';
  const companyName = job?.company ?? 'Employer';
  const wageDisplay = job?.wage_zar != null ? `R${job.wage_zar}/day` : messages.jobs.wageUnknown;

  return (
    <View style={styles.container}>
      <TopAppBar title={title} onBack={goBack} />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {offline && (
          <Banner
            variant="error"
            icon={<WifiOff size={18} color="#ea4335" strokeWidth={2} />}
            title={messages.jobs.offlineSubmit}
          >
            Network Required for Submission: Applications cannot be queued without a verified carrier connection.
          </Banner>
        )}

        {submitError && !offline && (
          <Banner
            variant="error"
            icon={<AlertCircle size={18} color="#ea4335" strokeWidth={2} />}
            title={submitError.message}
          >
            {submitError.reason === 'submit_error' ? 'Application payload timed out. Your information has been preserved.' : undefined}
          </Banner>
        )}

        {job && (
          <View style={styles.positionCard}>
            <Building2 size={20} color="#1a73e8" strokeWidth={2} style={styles.positionIcon} />
            <View style={styles.positionTextWrap}>
              <Text style={styles.positionTag}>POSITION SELECTED</Text>
              <Text style={styles.positionTitle}>
                {companyName} — {wageDisplay}
              </Text>
            </View>
          </View>
        )}

        <Text style={styles.instructions}>
          Complete your contact details below to send your application directly to the hiring manager.
        </Text>

        <View style={styles.form}>
          <Text style={styles.label}>Name</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Full name"
            editable={!loading && !offline}
          />

          <Text style={styles.label}>Phone</Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            placeholder="Phone number"
            editable={!loading && !offline}
          />

          <Text style={styles.label}>Email</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="Email address"
            editable={!loading && !offline}
          />

          <View style={styles.commuteNoticeCard}>
            <ShieldAlert size={16} color="#b06000" strokeWidth={2} style={styles.commuteNoticeIcon} />
            <Text style={styles.commuteNoticeText}>
              Your verified Rustenburg commute route and weekly fare budget will be attached.
            </Text>
          </View>

          <Button
            variant="primary"
            disabled={loading || offline || !job}
            loading={loading}
            onPress={handleSubmit}
          >
            {loading ? 'Submitting application...' : submitError?.reason === 'submit_error' ? 'Retry' : 'Apply'}
          </Button>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: tokens.color.background },
  scroll: { flex: 1 },
  content: { padding: tokens.space.md, paddingBottom: 40 },
  successContent: { padding: tokens.space.md, paddingBottom: 40, alignItems: 'center' },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: tokens.space.lg },
  loadingText: { marginTop: tokens.space.sm, color: tokens.color.textSecondary },
  errorIconBadge: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#fce8e6', alignItems: 'center', justifyContent: 'center' },
  instructions: {
    fontSize: tokens.font.caption.size,
    color: tokens.color.textSecondary,
    marginVertical: tokens.space.sm,
    lineHeight: 18,
  },
  positionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e8f0fe',
    borderWidth: 1,
    borderColor: '#d2e3fc',
    borderRadius: 8,
    padding: tokens.space.sm,
    marginVertical: tokens.space.xs,
  },
  positionIcon: { marginRight: 10 },
  positionTextWrap: { flex: 1 },
  positionTag: { fontSize: 10, fontWeight: '700', color: '#174ea6', marginBottom: 2 },
  positionTitle: { fontSize: tokens.font.body.size, fontWeight: '700', color: tokens.color.text },
  form: { marginTop: tokens.space.xs, gap: tokens.space.xs },
  label: {
    fontSize: tokens.font.caption.size,
    color: tokens.color.textSecondary,
    fontWeight: '600',
    marginTop: 6,
    marginBottom: 2,
  },
  commuteNoticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#dadce0',
    borderRadius: 6,
    padding: 10,
    marginVertical: tokens.space.sm,
  },
  commuteNoticeIcon: { marginRight: 8 },
  commuteNoticeText: {
    fontSize: 12,
    color: tokens.color.textSecondary,
    flex: 1,
    lineHeight: 16,
  },
  successBadgeWrap: { marginVertical: tokens.space.md, alignItems: 'center' },
  successCheckBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#e6f4ea',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#ceead6',
  },
  dispatchedPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    backgroundColor: '#e6f4ea',
    borderRadius: 12,
    marginBottom: tokens.space.sm,
  },
  dispatchedPillText: { fontSize: 10, fontWeight: '700', color: '#137333' },
  successTitle: {
    fontSize: tokens.font.h2.size,
    fontWeight: '700',
    color: tokens.color.text,
    marginBottom: 6,
    textAlign: 'center',
  },
  successSubtext: {
    fontSize: 13,
    color: tokens.color.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: tokens.space.md,
    paddingHorizontal: 12,
  },
  summaryCard: {
    width: '100%',
    backgroundColor: tokens.color.surface,
    borderWidth: 1,
    borderColor: tokens.color.border,
    borderRadius: 8,
    padding: tokens.space.md,
    marginBottom: tokens.space.md,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f3f4',
  },
  summaryLabel: { fontSize: tokens.font.caption.size, color: tokens.color.textSecondary },
  summaryValue: { fontSize: tokens.font.caption.size, fontWeight: '600', color: tokens.color.text },
  activityNoteCard: {
    width: '100%',
    backgroundColor: '#e8f0fe',
    borderRadius: 6,
    padding: 10,
    marginBottom: tokens.space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityNoteText: { fontSize: 12, color: '#174ea6', textAlign: 'center' },
  buttonContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: tokens.font.button.size,
    fontWeight: '600',
  },
});

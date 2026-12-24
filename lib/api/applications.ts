import { supabase } from '../supabase';
import NetInfo from '@react-native-community/netinfo';
import { messages } from '../messages';

export type ApplicationJobSummary = {
  id: string;
  title: string;
  company: string | null;
  wage_zar: number | null;
};

export type LoadApplicationContextResult =
  | { ok: true; job: ApplicationJobSummary }
  | { ok: false; reason: 'unauthenticated' | 'offline' | 'not_found' | 'load_error'; message: string };

export type SubmitApplicationInput = {
  jobId: string;
  name: string;
  phone: string;
  email: string;
};

export type SubmitApplicationSuccess = {
  ok: true;
  job: ApplicationJobSummary;
  application: { name: string; phone: string; email: string };
};

export type SubmitApplicationResult =
  | SubmitApplicationSuccess
  | { ok: false; reason: 'validation_error' | 'offline' | 'unauthenticated' | 'not_found' | 'load_error' | 'submit_error'; message: string };

export type JobApplicationAuth = {
  getCurrentUser: () => Promise<{ id: string } | null>;
};

export type JobApplicationRepo = {
  getJobSummary: (jobId: string) => Promise<ApplicationJobSummary | null>;
  insertApplication: (input: { jobId: string; name: string; phone: string; email: string }) => Promise<void>;
};

export type JobApplicationDeps = {
  auth: JobApplicationAuth;
  repo: JobApplicationRepo;
  isOnline: () => Promise<boolean>;
};

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validateInput(input: SubmitApplicationInput): { jobId: string; name: string; phone: string; email: string } | null {
  const jobId = input.jobId?.trim();
  const name = input.name?.trim();
  const phone = input.phone?.trim();
  const email = input.email?.trim();
  if (!jobId || !name || !phone || !email) return null;
  if (!isValidEmail(email)) return null;
  return { jobId, name, phone, email };
}

export function createJobApplication(deps: JobApplicationDeps) {
  async function loadApplicationContext(jobId: string): Promise<LoadApplicationContextResult> {
    try {
      const user = await deps.auth.getCurrentUser();
      if (!user) {
        return { ok: false, reason: 'unauthenticated', message: messages.navigation.loginExpired };
      }
      if (!(await deps.isOnline())) {
        return { ok: false, reason: 'offline', message: messages.jobs.offlineSubmit };
      }
      const job = await deps.repo.getJobSummary(jobId);
      if (!job) {
        return { ok: false, reason: 'not_found', message: messages.jobs.applicationNotFound };
      }
      return { ok: true, job };
    } catch {
      return { ok: false, reason: 'load_error', message: messages.jobs.applicationLoadError };
    }
  }

  async function submitApplication(input: SubmitApplicationInput): Promise<SubmitApplicationResult> {
    const validated = validateInput(input);
    if (!validated) {
      return { ok: false, reason: 'validation_error', message: messages.jobs.applicationValidationError };
    }

    try {
      if (!(await deps.isOnline())) {
        return { ok: false, reason: 'offline', message: messages.jobs.offlineSubmit };
      }
      const user = await deps.auth.getCurrentUser();
      if (!user) {
        return { ok: false, reason: 'unauthenticated', message: messages.navigation.loginExpired };
      }
      const job = await deps.repo.getJobSummary(validated.jobId);
      if (!job) {
        return { ok: false, reason: 'not_found', message: messages.jobs.applicationNotFound };
      }
      await deps.repo.insertApplication(validated);
      return {
        ok: true,
        job,
        application: { name: validated.name, phone: validated.phone, email: validated.email },
      };
    } catch {
      return { ok: false, reason: 'submit_error', message: messages.jobs.submitError };
    }
  }

  return { loadApplicationContext, submitApplication };
}

const defaultJobApplication = createJobApplication({
  auth: {
    async getCurrentUser() {
      const { data: { user } } = await supabase.auth.getUser();
      return user ? { id: user.id } : null;
    },
  },
  repo: {
    async getJobSummary(jobId: string) {
      const { data, error } = await supabase
        .from('job_listings')
        .select('id, title, company, wage_zar')
        .eq('id', jobId)
        .single();
      if (error || !data) return null;
      return {
        id: data.id,
        title: data.title,
        company: data.company ?? null,
        wage_zar: data.wage_zar ?? null,
      };
    },
    async insertApplication(input) {
      const { error } = await supabase.from('applications').insert({
        job_listing_id: input.jobId,
        name: input.name,
        phone: input.phone,
        email: input.email,
      });
      if (error) throw error;
    },
  },
  isOnline: async () => !!(await NetInfo.fetch()).isConnected,
});

export const loadApplicationContext = (jobId: string) => defaultJobApplication.loadApplicationContext(jobId);
export const submitApplication = (input: SubmitApplicationInput) => defaultJobApplication.submitApplication(input);

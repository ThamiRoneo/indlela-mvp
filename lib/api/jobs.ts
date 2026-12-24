import { supabase } from '../supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { messages } from '../messages';
import { isStale, daysAgo } from '../rules/fare';
import { netGain as calcNetGain, transportCostRoundTrip } from '../rules/netgain';
import { CACHE_TTL_MS } from '../rules/cache';

export interface JobFeedItem {
  id: string;
  title: string;
  company: string | null;
  wage_zar: number | null;
  location: string | null;
  description: string | null;
  source_url: string | null;
  rank_id: string | null;
  route_id: string | null;
  transportCost: number | null;
  netGain: number | null;
  fareSource?: string;
  stale?: boolean;
  daysAgo?: number;
  demoTransportEstimate?: boolean;
}

export type JobFeedResult =
  | { ok: true; jobs: JobFeedItem[]; budget: number | null; source: 'live' | 'cache' }
  | { ok: false; reason: 'unauthenticated' | 'load_error'; message: string };

export type JobDetailsResult =
  | { ok: true; job: JobFeedItem; source: 'live' | 'cache' }
  | { ok: false; reason: 'unauthenticated' | 'not_found' | 'load_error'; message: string };

type RawJob = {
  id: string;
  title: string;
  company: string | null;
  wage_zar: number | null;
  location: string | null;
  description: string | null;
  source_url: string | null;
  rank_id: string | null;
  route_id: string | null;
};

type FareRow = { route_id: string; amount_zar: number; created_at: string; rank_name?: string | null };

export type JobFeedRepo = {
  getCurrentUser: () => Promise<{ id: string } | null>;
  getCommuteContext: (userId: string) => Promise<{ nearestRankId: string | null; weeklyBudget: number | null }>;
  listJobs: () => Promise<RawJob[]>;
  listFaresForRank: (rankId: string) => Promise<FareRow[]>;
  getJob: (jobId: string) => Promise<RawJob | null>;
  listFaresForRankAndRoute: (rankId: string, routeId: string) => Promise<FareRow[]>;
};

export type JobFeedCacheStore = {
  read: () => Promise<{ jobs: JobFeedItem[]; cachedAt: number } | null>;
  write: (value: { jobs: JobFeedItem[]; cachedAt: number }) => Promise<void>;
};

type JobFeedDeps = {
  repo: JobFeedRepo;
  cache: JobFeedCacheStore;
  now: () => number;
  isOnline: () => Promise<boolean>;
};

const JOHANNESBURG_DEMO_RETURN_ESTIMATE_ZAR = 100;

function mapJob(j: RawJob, fareMap: Record<string, { amount: number; created_at: string; source: string }>): JobFeedItem {
  const fare = j.route_id ? fareMap[j.route_id] : undefined;
  const isJohannesburgDemo = fare == null && /johannesburg/i.test(j.location ?? '');
  const transportCost = fare != null
    ? transportCostRoundTrip(fare.amount)
    : isJohannesburgDemo
      ? JOHANNESBURG_DEMO_RETURN_ESTIMATE_ZAR
      : null;
  const wage = j.wage_zar ?? null;
  const netGain = calcNetGain(wage, transportCost);
  return {
    id: j.id,
    title: j.title,
    company: j.company,
    wage_zar: j.wage_zar,
    location: j.location,
    description: j.description,
    source_url: j.source_url,
    rank_id: j.rank_id,
    route_id: j.route_id,
    transportCost,
    netGain,
    ...(fare != null
      ? {
          fareSource: fare.source,
          stale: isStale(fare.created_at),
          daysAgo: daysAgo(fare.created_at),
          demoTransportEstimate: false,
        }
      : { demoTransportEstimate: isJohannesburgDemo }),
  };
}

function sortByNetGain(jobs: JobFeedItem[]): JobFeedItem[] {
  return jobs.slice().sort((a, b) => {
    if (a.netGain == null && b.netGain == null) return 0;
    if (a.netGain == null) return 1;
    if (b.netGain == null) return -1;
    return b.netGain - a.netGain;
  });
}

function isFresh(cachedAt: number, now: number): boolean {
  return now - cachedAt <= CACHE_TTL_MS;
}

function toFareMap(rows: FareRow[]): Record<string, { amount: number; created_at: string; source: string }> {
  const fareMap: Record<string, { amount: number; created_at: string; source: string }> = {};
  for (const f of rows) {
    if (!(f.route_id in fareMap)) {
      fareMap[f.route_id] = {
        amount: f.amount_zar,
        created_at: f.created_at,
        source: f.rank_name || 'Taxi rank',
      };
    }
  }
  return fareMap;
}

export function createJobFeed(deps: JobFeedDeps) {
  const { repo, cache, now, isOnline } = deps;

  async function loadJobFeed(): Promise<JobFeedResult> {
    try {
      const user = await repo.getCurrentUser();
      if (!user) return { ok: false, reason: 'unauthenticated', message: messages.jobs.loadError };

      const context = await repo.getCommuteContext(user.id);
      const budget = context.weeklyBudget ?? null;

      if (!(await isOnline())) {
        const cached = await cache.read();
        if (cached && isFresh(cached.cachedAt, now())) {
          return { ok: true, jobs: cached.jobs, budget, source: 'cache' };
        }
        return { ok: false, reason: 'load_error', message: messages.jobs.loadError };
      }

      const jobsData = await repo.listJobs();
      const fares = context.nearestRankId ? await repo.listFaresForRank(context.nearestRankId) : [];
      const fareMap = toFareMap(fares);
      const jobs = sortByNetGain(jobsData.map((j) => mapJob(j, fareMap)));
      try {
        await cache.write({ jobs, cachedAt: now() });
      } catch {
        // cache write failure is non-fatal
      }
      return { ok: true, jobs, budget, source: 'live' };
    } catch {
      return { ok: false, reason: 'load_error', message: messages.jobs.loadError };
    }
  }

  async function loadJob(jobId: string): Promise<JobDetailsResult> {
    try {
      const user = await repo.getCurrentUser();
      if (!user) return { ok: false, reason: 'unauthenticated', message: messages.jobs.detailsError };

      if (!(await isOnline())) {
        const cached = await cache.read();
        const job = cached?.jobs.find((j) => j.id === jobId);
        if (cached && isFresh(cached.cachedAt, now()) && job) {
          return { ok: true, job, source: 'cache' };
        }
        return { ok: false, reason: 'load_error', message: messages.jobs.detailsError };
      }

      const context = await repo.getCommuteContext(user.id);
      const job = await repo.getJob(jobId);
      if (!job) return { ok: false, reason: 'not_found', message: messages.jobs.detailsError };

      const fares = context.nearestRankId && job.route_id
        ? await repo.listFaresForRankAndRoute(context.nearestRankId, job.route_id)
        : [];
      const fareMap = toFareMap(fares);
      return { ok: true, job: mapJob(job, fareMap), source: 'live' };
    } catch {
      return { ok: false, reason: 'load_error', message: messages.jobs.detailsError };
    }
  }

  return { loadJobFeed, loadJob };
}

const JOBS_CACHE_KEY = 'indlela:jobs';

const prodRepo: JobFeedRepo = {
  async getCurrentUser() {
    const { data: { user } } = await supabase.auth.getUser();
    return user ? { id: user.id } : null;
  },
  async getCommuteContext(userId: string) {
    const { data: profile } = await supabase
      .from('users')
      .select('nearest_rank_id, weekly_transport_budget')
      .eq('id', userId)
      .single();
    return {
      nearestRankId: profile?.nearest_rank_id ?? null,
      weeklyBudget: profile?.weekly_transport_budget ?? null,
    };
  },
  async listJobs() {
    const nowIso = new Date().toISOString();
    const { data, error } = await supabase
      .from('job_listings')
      .select('*')
      .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []) as RawJob[];
  },
  async listFaresForRank(rankId: string) {
    const { data } = await supabase
      .from('fare_reports')
      .select('route_id, amount_zar, created_at, ranks (name)')
      .eq('rank_id', rankId)
      .order('created_at', { ascending: false });
    return (data || []).map((f: any) => {
      const ranks = Array.isArray(f.ranks) ? f.ranks[0] : f.ranks;
      return { route_id: f.route_id, amount_zar: f.amount_zar, created_at: f.created_at, rank_name: ranks?.name || 'Taxi rank' } as FareRow;
    });
  },
  async getJob(jobId: string) {
    const { data, error } = await supabase
      .from('job_listings')
      .select('*')
      .eq('id', jobId)
      .single();
    if (error) return null;
    return data as RawJob;
  },
  async listFaresForRankAndRoute(rankId: string, routeId: string) {
    const { data } = await supabase
      .from('fare_reports')
      .select('route_id, amount_zar, created_at, ranks (name)')
      .eq('rank_id', rankId)
      .eq('route_id', routeId)
      .order('created_at', { ascending: false })
      .limit(1);
    return (data || []).map((f: any) => {
      const ranks = Array.isArray(f.ranks) ? f.ranks[0] : f.ranks;
      return { route_id: f.route_id ?? routeId, amount_zar: f.amount_zar, created_at: f.created_at, rank_name: ranks?.name || 'Taxi rank' } as FareRow;
    });
  },
};

const prodCache: JobFeedCacheStore = {
  async read() {
    try {
      const raw = await AsyncStorage.getItem(JOBS_CACHE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },
  async write(value) {
    try {
      await AsyncStorage.setItem(JOBS_CACHE_KEY, JSON.stringify(value));
    } catch {
      // cache write failure is non-fatal
    }
  },
};

const defaultJobFeed = createJobFeed({
  repo: prodRepo,
  cache: prodCache,
  now: () => Date.now(),
  isOnline: async () => {
    const connected = await NetInfo.fetch();
    return !!connected.isConnected;
  },
});

export const loadJobFeed = () => defaultJobFeed.loadJobFeed();
export const loadJob = (jobId: string) => defaultJobFeed.loadJob(jobId);

// Compatibility wrappers for existing callers/tests not migrated in #21.
export async function viewJobFeed(): Promise<{ data: JobFeedItem[] | null; error: string | null }> {
  const result = await loadJobFeed();
  if (!result.ok) return { data: null, error: result.message };
  return { data: result.jobs, error: null };
}

export async function viewJobDetails(jobId: string): Promise<{ data: JobFeedItem | null; error: string | null }> {
  const result = await loadJob(jobId);
  if (!result.ok) return { data: null, error: result.message };
  return { data: result.job, error: null };
}

export async function submitApplication(
  jobId: string,
  name: string,
  phone: string,
  email: string,
): Promise<{ error: string | null }> {
  const { error } = await supabase.from('applications').insert({
    job_listing_id: jobId,
    name,
    phone,
    email,
  });
  if (error) return { error: messages.jobs.submitError };
  return { error: null };
}

export async function cacheJobs(jobs: JobFeedItem[]): Promise<void> {
  await prodCache.write({ jobs, cachedAt: Date.now() });
}

export async function getCachedJobs(): Promise<JobFeedItem[] | null> {
  const cached = await prodCache.read();
  if (!cached) return null;
  if (!isFresh(cached.cachedAt, Date.now())) return null;
  return cached.jobs;
}

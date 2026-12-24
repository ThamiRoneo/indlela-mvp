import { supabase } from '../supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { messages } from '../messages';
import { FARE_STALE_DAYS } from '../rules/fare';
import { CACHE_TTL_MS } from '../rules/cache';

export interface FareReport {
  id: string;
  route_id: string;
  destination: string;
  amount_zar: number;
  created_at: string;
  stale: boolean;
  days_ago: number;
}

export type ListFaresResult =
  | { ok: true; rankName: string; reports: FareReport[]; source: 'live' | 'cache'; fuelAlertActive: boolean }
  | { ok: false; reason: 'unauthenticated' | 'no_rank' | 'offline_no_cache' | 'load_error'; message: string };

export type ReportFormResult =
  | { ok: true; ranks: Array<{ id: string; name: string }>; routes: Array<{ id: string; destination: string }> }
  | { ok: false; reason: 'offline' | 'load_error'; message: string };

export type SubmitReportResult =
  | { ok: true; route: string }
  | { ok: false; reason: 'offline' | 'daily_limit' | 'validation_error' | 'submit_error'; message: string };

type RawFare = { id: string; route_id: string; destination: string; amount_zar: number; created_at: string };

export type FaresRepo = {
  getCurrentRank: (userId: string) => Promise<{ id: string; name: string; fuelAlertActive: boolean } | null>;
  listFares: (rankId: string) => Promise<RawFare[]>;
  listRanks: () => Promise<Array<{ id: string; name: string }>>;
  listRoutes: (rankId: string) => Promise<Array<{ id: string; destination: string }>>;
  submitFare: (rankId: string, routeId: string, amountZar: number) => Promise<{ error: { code?: string; message?: string } | null }>;
};

export type FaresCacheStore = {
  read: (rankId: string) => Promise<{ rankName: string; reports: FareReport[]; cachedAt: number } | null>;
  write: (rankId: string, value: { rankName: string; reports: FareReport[]; cachedAt: number }) => Promise<void>;
};

type FaresDeps = {
  auth: { getCurrentUser: () => Promise<{ id: string } | null> };
  repo: FaresRepo;
  cache: FaresCacheStore;
  now: () => number;
  isOnline: () => Promise<boolean>;
};

function isFresh(cachedAt: number, now: number) {
  return now - cachedAt <= CACHE_TTL_MS;
}

function mapReports(rows: RawFare[], nowMs: number): FareReport[] {
  const seenRoutes = new Set<string>();
  return rows.filter((r) => {
    if (seenRoutes.has(r.route_id)) return false;
    seenRoutes.add(r.route_id);
    return true;
  }).map((r) => {
    const created = new Date(r.created_at).getTime();
    const ageDays = Math.floor((nowMs - created) / (1000 * 60 * 60 * 24));
    return {
      id: r.id,
      route_id: r.route_id,
      destination: r.destination || 'Unknown route',
      amount_zar: r.amount_zar,
      created_at: r.created_at,
      stale: ageDays > FARE_STALE_DAYS,
      days_ago: ageDays,
    };
  });
}

export function createFares(deps: FaresDeps) {
  async function listFaresForCurrentRank(): Promise<ListFaresResult> {
    try {
      const user = await deps.auth.getCurrentUser();
      if (!user) return { ok: false, reason: 'unauthenticated', message: messages.fares.loadError };
      const rank = await deps.repo.getCurrentRank(user.id);
      if (!rank) return { ok: false, reason: 'no_rank', message: messages.fares.loadError };

      if (!(await deps.isOnline())) {
        const cached = await deps.cache.read(rank.id);
        if (cached && isFresh(cached.cachedAt, deps.now())) {
          return { ok: true, rankName: cached.rankName, reports: cached.reports, source: 'cache', fuelAlertActive: rank.fuelAlertActive ?? false };
        }
        return { ok: false, reason: 'offline_no_cache', message: messages.fares.offlineNoCache };
      }

      const rows = await deps.repo.listFares(rank.id);
      const reports = mapReports(rows, deps.now());
      try { await deps.cache.write(rank.id, { rankName: rank.name, reports, cachedAt: deps.now() }); } catch {}
      return { ok: true, rankName: rank.name, reports, source: 'live', fuelAlertActive: rank.fuelAlertActive };
    } catch {
      return { ok: false, reason: 'load_error', message: messages.fares.loadError };
    }
  }
  async function getReportForm(rankId?: string): Promise<ReportFormResult> {
    try {
      if (!(await deps.isOnline())) return { ok: false, reason: 'offline', message: messages.fares.offlineSubmit };
      if (rankId) {
        const routes = await deps.repo.listRoutes(rankId);
        return { ok: true, ranks: [], routes };
      }
      const ranks = await deps.repo.listRanks();
      return { ok: true, ranks, routes: [] };
    } catch {
      return { ok: false, reason: 'load_error', message: messages.fares.loadError };
    }
  }

  async function submitReport(input: { rankId: string; routeId: string; amountZar: number; routeLabel: string }): Promise<SubmitReportResult> {
    if (!input.rankId || !input.routeId || !Number.isFinite(input.amountZar) || input.amountZar <= 0) {
      return { ok: false, reason: 'validation_error', message: messages.fares.validationError };
    }
    if (!(await deps.isOnline())) return { ok: false, reason: 'offline', message: messages.fares.offlineSubmit };
    const { error } = await deps.repo.submitFare(input.rankId, input.routeId, input.amountZar);
    if (error) {
      const code = (error.code || error.message || '').toLowerCase();
      if (code.includes('rate_limit') || code.includes('daily')) return { ok: false, reason: 'daily_limit', message: messages.fares.reportLimit };
      return { ok: false, reason: 'submit_error', message: messages.fares.submitError };
    }
    return { ok: true, route: input.routeLabel };
  }

  return { listFaresForCurrentRank, getReportForm, submitReport };
}

const defaultFares = createFares({
  auth: { async getCurrentUser() { const { data: { user } } = await supabase.auth.getUser(); return user ? { id: user.id } : null; } },
  repo: {
    async getCurrentRank(userId: string) {
      const { data: profile } = await supabase.from('users').select('nearest_rank_id').eq('id', userId).single();
      const rankId = (profile as any)?.nearest_rank_id;
      if (!rankId) return null;
      const { data: rank } = await supabase.from('ranks').select('name, fuel_alert_active').eq('id', rankId).single();
      return { id: rankId, name: (rank as any)?.name || 'Rustenburg Taxi Rank', fuelAlertActive: !!(rank as any)?.fuel_alert_active };
    },
    async listFares(rankId: string) {
      const { data, error } = await supabase
        .from('fare_reports')
        .select(`id, route_id, amount_zar, created_at, routes (id, destination)`)
        .eq('rank_id', rankId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []).map((r: any) => ({ id: r.id, route_id: r.route_id, destination: r.routes?.destination || 'Unknown route', amount_zar: r.amount_zar, created_at: r.created_at }));
    },
    async listRanks() {
      const { data, error } = await supabase.from('ranks').select('id, name').order('name');
      if (error) throw error;
      return (data || []) as Array<{ id: string; name: string }>;
    },
    async listRoutes(rankId: string) {
      const { data, error } = await supabase.from('routes').select('id, destination').eq('rank_id', rankId);
      if (error) throw error;
      return (data || []) as Array<{ id: string; destination: string }>;
    },
    async submitFare(rankId: string, routeId: string, amountZar: number) {
      const { error } = await supabase.from('fare_reports').insert({ rank_id: rankId, route_id: routeId, amount_zar: amountZar });
      return { error: error ? { code: (error as any).code, message: (error as any).message } : null };
    },
  },
  cache: {
    async read(rankId: string) {
      try { const raw = await AsyncStorage.getItem(`indlela:fares:${rankId}`); return raw ? JSON.parse(raw) : null; } catch { return null; }
    },
    async write(rankId: string, value: any) {
      try { await AsyncStorage.setItem(`indlela:fares:${rankId}`, JSON.stringify(value)); } catch {}
    },
  },
  now: () => Date.now(),
  isOnline: async () => !!(await NetInfo.fetch()).isConnected,
});

export const listFaresForCurrentRank = () => defaultFares.listFaresForCurrentRank();
export const getReportForm = (rankId?: string) => defaultFares.getReportForm(rankId);
export const submitReport = (input: { rankId: string; routeId: string; amountZar: number; routeLabel: string }) => defaultFares.submitReport(input);

// Compat wrapper (legacy callers/tests)
export async function viewFares(rankId: string): Promise<{ data: FareReport[] | null; error: string | null }> {
  const { data, error } = await supabase
    .from('fare_reports')
    .select(`id, route_id, amount_zar, created_at, routes (id, destination)`)
    .eq('rank_id', rankId)
    .order('created_at', { ascending: false });
  if (error) return { data: null, error: messages.fares.loadError };
  return { data: mapReports((data || []).map((r: any) => ({ id: r.id, route_id: r.route_id, destination: r.routes?.destination || 'Unknown route', amount_zar: r.amount_zar, created_at: r.created_at })), Date.now()), error: null };
}

export async function getCachedFares(rankId: string): Promise<FareReport[] | null> {
  try {
    const raw = await AsyncStorage.getItem(`indlela:fares:${rankId}`);
    if (!raw) return null;
    const { reports, cachedAt } = JSON.parse(raw);
    if (!isFresh(cachedAt || 0, Date.now())) return null;
    return reports;
  } catch { return null; }
}

export async function reportFare(rankId: string, routeId: string, amountZar: number): Promise<{ error: string | null }> {
  const { error } = await supabase.from('fare_reports').insert({ rank_id: rankId, route_id: routeId, amount_zar: amountZar });
  if (error) return { error: messages.fares.submitError };
  return { error: null };
}

export async function viewFareAlerts(): Promise<{ data: { fuelAlert: boolean } | null; error: string | null }> {
  const { data: snapshots, error } = await supabase.from('fuel_price_snapshots').select('petrol_price_zar, date').order('date', { ascending: false });
  if (error) return { data: null, error: messages.alerts.loadError };
  if (!snapshots || snapshots.length === 0) return { data: { fuelAlert: false }, error: null };
  const latest = Number(snapshots[0].petrol_price_zar);
  const thirtyDaysAgo = new Date(); thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const recent = snapshots.filter((s: any) => new Date(s.date) >= thirtyDaysAgo);
  if (recent.length === 0) return { data: { fuelAlert: false }, error: null };
  const avg = recent.reduce((sum: number, s: any) => sum + Number(s.petrol_price_zar), 0) / recent.length;
  const fuelAlert = latest / avg >= 1.05;
  return { data: { fuelAlert }, error: null };
}

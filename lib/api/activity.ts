import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { supabase } from '../supabase';
import { messages } from '../messages';
import { CACHE_TTL_MS } from '../rules/cache';

export interface ActivityItem {
  id: string;
  type: string;
  description: string;
  created_at: string;
}

export type ActivityListKind = 'activity' | 'alerts';

export type ActivityResult =
  | { ok: true; items: ActivityItem[]; source: 'live' | 'cache' }
  | { ok: false; reason: 'offline_no_cache' | 'load_error' | 'unauthenticated'; message: string };

export type ActivityRepo = {
  listRecentActivity: (userId: string, sinceIso: string) => Promise<ActivityItem[]>;
  listFareAlerts: (userId: string) => Promise<ActivityItem[]>;
};

export type ActivityCacheStore = {
  read: (userId: string, kind: ActivityListKind) => Promise<{ items: ActivityItem[]; cachedAt: number } | null>;
  write: (userId: string, kind: ActivityListKind, value: { items: ActivityItem[]; cachedAt: number }) => Promise<void>;
};

type ActivityDeps = {
  auth: { getCurrentUser: () => Promise<{ id: string } | null> };
  repo: ActivityRepo;
  cache: ActivityCacheStore;
  now: () => number;
  isOnline: () => Promise<boolean>;
};

function isFresh(cachedAt: number, now: number): boolean {
  return now - cachedAt <= CACHE_TTL_MS;
}

function cacheKey(userId: string, kind: ActivityListKind): string {
  return `indlela:${kind}:${userId}`;
}

function thirtyDaysAgoIso(nowMs: number): string {
  const d = new Date(nowMs);
  d.setDate(d.getDate() - 30);
  return d.toISOString();
}

export function createActivity(deps: ActivityDeps) {
  async function load(
    kind: ActivityListKind,
    fetch: (userId: string) => Promise<ActivityItem[]>,
    offlineNoCacheMessage: string,
    loadErrorMessage: string,
  ): Promise<ActivityResult> {
    try {
      const user = await deps.auth.getCurrentUser();
      if (!user) return { ok: false, reason: 'unauthenticated', message: loadErrorMessage };

      if (!(await deps.isOnline())) {
        const cached = await deps.cache.read(user.id, kind);
        if (cached && isFresh(cached.cachedAt, deps.now())) {
          return { ok: true, items: cached.items, source: 'cache' };
        }
        return { ok: false, reason: 'offline_no_cache', message: offlineNoCacheMessage };
      }

      const items = await fetch(user.id);
      try {
        await deps.cache.write(user.id, kind, { items, cachedAt: deps.now() });
      } catch {
        // cache write failure is non-fatal
      }
      return { ok: true, items, source: 'live' };
    } catch {
      return { ok: false, reason: 'load_error', message: loadErrorMessage };
    }
  }

  async function listRecentActivity(): Promise<ActivityResult> {
    return load(
      'activity',
      (userId) => deps.repo.listRecentActivity(userId, thirtyDaysAgoIso(deps.now())),
      messages.activity.offlineNoCache,
      messages.activity.loadError,
    );
  }

  async function listFareAlerts(): Promise<ActivityResult> {
    return load(
      'alerts',
      (userId) => deps.repo.listFareAlerts(userId),
      messages.alerts.offlineNoCache,
      messages.alerts.loadError,
    );
  }

  return { listRecentActivity, listFareAlerts };
}

const defaultActivity = createActivity({
  auth: {
    async getCurrentUser() {
      const { data: { user } } = await supabase.auth.getUser();
      return user ? { id: user.id } : null;
    },
  },
  repo: {
    async listRecentActivity(userId: string, sinceIso: string) {
      const { data, error } = await supabase
        .from('user_activity')
        .select('id, type, description, created_at')
        .eq('user_id', userId)
        .gte('created_at', sinceIso)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []).map((row: any) => ({
        id: row.id,
        type: row.type,
        description: row.description,
        created_at: row.created_at,
      }));
    },
    async listFareAlerts(userId: string) {
      const { data, error } = await supabase
        .from('user_activity')
        .select('id, type, description, created_at')
        .eq('user_id', userId)
        .eq('type', 'alert_received')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []).map((row: any) => ({
        id: row.id,
        type: row.type,
        description: row.description,
        created_at: row.created_at,
      }));
    },
  },
  cache: {
    async read(userId: string, kind: ActivityListKind) {
      try {
        const raw = await AsyncStorage.getItem(cacheKey(userId, kind));
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    },
    async write(userId: string, kind: ActivityListKind, value: { items: ActivityItem[]; cachedAt: number }) {
      try {
        await AsyncStorage.setItem(cacheKey(userId, kind), JSON.stringify(value));
      } catch {
        // non-fatal
      }
    },
  },
  now: () => Date.now(),
  isOnline: async () => !!(await NetInfo.fetch()).isConnected,
});

export const listRecentActivity = () => defaultActivity.listRecentActivity();
export const listFareAlerts = () => defaultActivity.listFareAlerts();

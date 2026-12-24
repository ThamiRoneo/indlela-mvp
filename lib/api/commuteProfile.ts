import { supabase } from '../supabase';
import NetInfo from '@react-native-community/netinfo';
import * as Location from 'expo-location';
import { messages } from '../messages';

export type Rank = { id: string; name: string };
export type CommuteContext = {
  userId: string;
  email: string;
  username: string | null;
  nearestRank: { id: string; name: string } | null;
  weeklyBudget: number | null;
};

export type ListRanksResult =
  | { ok: true; ranks: Rank[] }
  | { ok: false; reason: 'offline' | 'load_error'; message: string };

export type ResolveNearestRankResult =
  | { ok: true; rank: Rank; message: string }
  | { ok: false; reason: 'permission_denied' | 'no_match' | 'error'; message: string; rank?: Rank };

export type SetNearestRankResult =
  | { ok: true }
  | { ok: false; reason: 'unauthenticated' | 'save_error'; message: string };

export type UpdateCommuteProfileResult =
  | { ok: true }
  | { ok: false; reason: 'unauthenticated' | 'offline' | 'validation_error' | 'save_error'; message: string };

export type CommuteProfileRepo = {
  listRanks: () => Promise<Rank[]>;
  getCommuteContext: (userId: string, email: string) => Promise<CommuteContext>;
  setNearestRank: (userId: string, rankId: string, username?: string) => Promise<void>;
  updateCommuteProfile: (userId: string, updates: { username?: string; weeklyBudget?: number | null }) => Promise<void>;
};

export type CommuteProfileDeps = {
  auth: { getCurrentUser: () => Promise<{ id: string; email: string } | null> };
  repo: CommuteProfileRepo;
  location: {
    requestPermission: () => Promise<'granted' | 'denied'>;
    getCurrentPosition: () => Promise<{ lat: number; lon: number }>;
  };
  resolver: { resolveNearestRank: (coords: { lat: number; lon: number }) => Promise<{ nearestRankId: string | null }> };
};

function johannesburgFallback(ranks: Rank[]): Rank | undefined {
  return ranks.find((rank) => /johannesburg/i.test(rank.name));
}

export function createCommuteProfile(deps: CommuteProfileDeps) {
  async function listRanks(): Promise<ListRanksResult> {
    try {
      const ranks = await deps.repo.listRanks();
      return { ok: true, ranks };
    } catch (e: any) {
      if (e?.message === 'offline') return { ok: false, reason: 'offline', message: messages.rank.offline };
      return { ok: false, reason: 'load_error', message: messages.rank.loadError };
    }
  }

  async function getCommuteContext() {
    const user = await deps.auth.getCurrentUser();
    if (!user) return { ok: false as const, reason: 'unauthenticated' as const, message: messages.navigation.loginExpired };
    try {
      const context = await deps.repo.getCommuteContext(user.id, user.email);
      return { ok: true as const, context };
    } catch (e: any) {
      if (e?.message === 'offline') return { ok: false as const, reason: 'offline' as const, message: messages.profile.offline };
      return { ok: false as const, reason: 'load_error' as const, message: messages.profile.loadError };
    }
  }

  async function resolveNearestRank(ranks: Rank[]): Promise<ResolveNearestRankResult> {
    const fallback = johannesburgFallback(ranks);
    try {
      const permission = await deps.location.requestPermission();
      if (permission !== 'granted') {
        if (fallback) return { ok: false, reason: 'permission_denied', rank: fallback, message: `Location unavailable. Using the Johannesburg demo rank: ${fallback.name}` };
        return { ok: false, reason: 'permission_denied', message: messages.rank.locationPermissionDenied };
      }
      const pos = await deps.location.getCurrentPosition();
      const result = await deps.resolver.resolveNearestRank(pos);
      const matched = ranks.find((rank) => rank.id === result.nearestRankId);
      if (!matched) {
        if (fallback) return { ok: false, reason: 'no_match', rank: fallback, message: `No nearby rank matched. Using the Johannesburg demo rank: ${fallback.name}` };
        return { ok: false, reason: 'no_match', message: messages.rank.locationNoRank };
      }
      return { ok: true, rank: matched, message: messages.rank.locationSelected(matched.name) };
    } catch {
      if (fallback) return { ok: false, reason: 'error', rank: fallback, message: `Location discovery unavailable. Using the Johannesburg demo rank: ${fallback.name}` };
      return { ok: false, reason: 'error', message: messages.rank.locationError };
    }
  }

  async function setNearestRank(rankId: string, username?: string): Promise<SetNearestRankResult> {
    const user = await deps.auth.getCurrentUser();
    if (!user) return { ok: false, reason: 'unauthenticated', message: messages.navigation.loginExpired };
    try {
      await deps.repo.setNearestRank(user.id, rankId, username);
      return { ok: true };
    } catch {
      return { ok: false, reason: 'save_error', message: messages.rank.loadError };
    }
  }

  async function updateCommuteProfile(updates: { username?: string; weeklyBudget?: number | null }): Promise<UpdateCommuteProfileResult> {
    const user = await deps.auth.getCurrentUser();
    if (!user) return { ok: false, reason: 'unauthenticated', message: messages.navigation.loginExpired };
    if (updates.weeklyBudget !== undefined && updates.weeklyBudget !== null && (!Number.isFinite(updates.weeklyBudget) || updates.weeklyBudget < 0)) {
      return { ok: false, reason: 'validation_error', message: messages.profile.invalidBudget };
    }
    try {
      await deps.repo.updateCommuteProfile(user.id, updates);
      return { ok: true };
    } catch (e: any) {
      if (e?.message === 'offline') return { ok: false, reason: 'offline', message: messages.profile.offline };
      return { ok: false, reason: 'save_error', message: messages.profile.saveError };
    }
  }

  return { listRanks, getCommuteContext, resolveNearestRank, setNearestRank, updateCommuteProfile };
}

const defaultCommuteProfile = createCommuteProfile({
  auth: {
    async getCurrentUser() {
      const { data: { user } } = await supabase.auth.getUser();
      return user ? { id: user.id, email: user.email || '' } : null;
    },
  },
  repo: {
    async listRanks() {
      const state = await NetInfo.fetch();
      if (!state.isConnected) throw new Error('offline');
      const { data, error } = await supabase.from('ranks').select('id, name').order('name');
      if (error) throw error;
      return (data || []) as Rank[];
    },
    async getCommuteContext(userId: string, email: string) {
      const state = await NetInfo.fetch();
      if (!state.isConnected) throw new Error('offline');
      const { data, error } = await supabase.from('users').select('username, weekly_transport_budget, nearest_rank_id, ranks (id, name)').eq('id', userId).single();
      if (error) throw error;
      const rankRel: any = (data as any)?.ranks;
      const nearestRank = rankRel ? (Array.isArray(rankRel) ? rankRel[0] : rankRel) : null;
      return {
        userId,
        email,
        username: (data as any)?.username ?? null,
        nearestRank: nearestRank ? { id: nearestRank.id, name: nearestRank.name } : null,
        weeklyBudget: (data as any)?.weekly_transport_budget ?? null,
      };
    },
    async setNearestRank(userId: string, rankId: string, username?: string) {
      const updates: any = { nearest_rank_id: rankId };
      if (username !== undefined) updates.username = username;
      const { error } = await supabase.from('users').update(updates).eq('id', userId);
      if (error) throw error;
    },
    async updateCommuteProfile(userId: string, updates: { username?: string; weeklyBudget?: number | null }) {
      const state = await NetInfo.fetch();
      if (!state.isConnected) throw new Error('offline');
      const payload: any = {};
      if (updates.username !== undefined) payload.username = updates.username;
      if (updates.weeklyBudget !== undefined) payload.weekly_transport_budget = updates.weeklyBudget;
      const { error } = await supabase.from('users').update(payload).eq('id', userId);
      if (error) throw error;
    },
  },
  location: {
    async requestPermission() {
      const permission = await Location.requestForegroundPermissionsAsync();
      return permission.status === 'granted' ? 'granted' : 'denied';
    },
    async getCurrentPosition() {
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      return { lat: position.coords.latitude, lon: position.coords.longitude };
    },
  },
  resolver: {
    async resolveNearestRank(coords) {
      const { data, error } = await supabase.functions.invoke('nearest-rank', { body: coords });
      if (error) throw error;
      return { nearestRankId: data?.nearest_rank_id ?? null };
    },
  },
});

export const listRanks = () => defaultCommuteProfile.listRanks();
export const getCommuteContext = () => defaultCommuteProfile.getCommuteContext();
export const resolveNearestRank = (ranks: Rank[]) => defaultCommuteProfile.resolveNearestRank(ranks);
export const setNearestRank = (rankId: string, username?: string) => defaultCommuteProfile.setNearestRank(rankId, username);
export const updateCommuteProfile = (updates: { username?: string; weeklyBudget?: number | null }) => defaultCommuteProfile.updateCommuteProfile(updates);

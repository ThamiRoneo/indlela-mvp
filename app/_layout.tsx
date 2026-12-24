import { Slot, useRouter, usePathname, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { isAuthRoute } from '../lib/navigation';
import { getCommuteContext } from '../lib/api/commuteProfile';
import { Spinner } from '../components/Spinner';
import { tokens } from '../theme/tokens';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

type Profile = {
  nearest_rank_id: string | null;
  username: string | null;
};

function Redirect({ to }: { to: Href }) {
  const router = useRouter();
  useEffect(() => {
    router.replace(to);
  }, [to, router]);
  return null;
}

export default function RootLayout() {
  const pathname = usePathname();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let mounted = true;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const loadProfile = async (): Promise<Profile | null> => {
      const result = await getCommuteContext();
      if (!result.ok) throw new Error(result.message);
      return {
        nearest_rank_id: result.context.nearestRank?.id ?? null,
        username: result.context.username ?? null,
      };
    };

    const init = async () => {
      const timeout = new Promise<never>((_resolve, reject) => {
        timeoutId = setTimeout(() => reject(new Error('Session check timed out')), 15000);
      });

      try {
        const { data } = await Promise.race([supabase.auth.getSession(), timeout]);
        if (!mounted) return;

        const sess = data.session;
        setSession(sess);

        if (sess?.user) {
          const prof = await loadProfile();
          if (mounted) setProfile(prof);
        }
        setError(null);
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Unable to load your session');
        }
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
        if (mounted) setLoading(false);
      }
    };

    init();

    const sub = supabase.auth.onAuthStateChange((_event, sess) => {
      if (!mounted) return;
      if (!sess?.user) {
        setSession(null);
        setProfile(null);
        return;
      }

      // Set session and profile together so sign-in never briefly redirects a
      // user with a complete profile to the nearest-rank screen.
      void loadProfile()
        .then((prof) => {
          if (!mounted) return;
          setProfile(prof);
          setSession(sess);
        })
        .catch((err) => {
          if (!mounted) return;
          setError(err instanceof Error ? err.message : 'Unable to load your session');
        });
    });

    return () => {
      mounted = false;
      if (timeoutId) clearTimeout(timeoutId);
      (sub as { data: { subscription: { unsubscribe: () => void } } }).data.subscription.unsubscribe();
    };
  }, [retryCount]);

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: tokens.color.background }]}>
        <Spinner size="large" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.centered, { backgroundColor: tokens.color.background }]}>
        <Text style={styles.errorTitle}>Could not load the app</Text>
        <Text style={styles.errorMessage}>{error}</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => {
            setLoading(true);
            setError(null);
            setRetryCount((n) => n + 1);
          }}
        >
          <Text style={styles.retryText}>Try again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const authRoute = isAuthRoute(pathname);
  const isSetRankRoute = pathname === '/set-nearest-rank';
  const isPrivacyRoute = pathname === '/privacy-policy';

  if (!session) {
    if (authRoute || isPrivacyRoute) return <Slot />;
    return <Redirect to="/welcome" />;
  }

  if (!profile?.nearest_rank_id || !profile?.username) {
    if (isSetRankRoute) return <Slot />;
    return <Redirect to="/set-nearest-rank" />;
  }

  if (authRoute) return <Redirect to="/" />;
  return <Slot />;
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: tokens.color.text,
    marginBottom: 8,
    textAlign: 'center',
  },
  errorMessage: {
    fontSize: 14,
    color: tokens.color.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: tokens.color.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryText: {
    color: '#fff',
    fontWeight: '600',
  },
});

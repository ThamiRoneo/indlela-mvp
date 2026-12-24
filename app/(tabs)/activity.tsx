import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import {
  FileCheck2,
  Bell,
  MessageSquare,
  Users,
  ClipboardList,
  Clock,
  Receipt,
  WifiOff,
  AlertCircle,
} from 'lucide-react-native';
import { listRecentActivity, type ActivityItem } from '../../lib/api/activity';
import { messages } from '../../lib/messages';
import { tokens } from '../../theme/tokens';
import { TopAppBar } from '../../components/TopAppBar';
import { Spinner } from '../../components/Spinner';
import { Button } from '../../components/Button';
import { Banner } from '../../components/Banner';

const formatTimestamp = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleDateString('en-ZA', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
};

const activityIcon = (type: string) => {
  switch (type) {
    case 'fare_report':
      return {
        bg: '#e6f4ea',
        icon: <FileCheck2 size={20} color="#137333" strokeWidth={2} />,
      };
    case 'alert_received':
      return {
        bg: '#fef7e0',
        icon: <Bell size={20} color="#b06000" strokeWidth={2} />,
      };
    case 'comment_received':
      return {
        bg: '#e8f0fe',
        icon: <MessageSquare size={20} color="#1a73e8" strokeWidth={2} />,
      };
    case 'follow':
      return {
        bg: '#f3e8fd',
        icon: <Users size={20} color="#9334e6" strokeWidth={2} />,
      };
    default:
      return {
        bg: '#f1f3f4',
        icon: <ClipboardList size={20} color="#5f6368" strokeWidth={2} />,
      };
  }
};

export default function Activity() {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [source, setSource] = useState<'live' | 'cache' | null>(null);
  const [offlineNoCache, setOfflineNoCache] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setOfflineNoCache(false);
    const result = await listRecentActivity();
    if (!result.ok) {
      if (result.reason === 'offline_no_cache') {
        setOfflineNoCache(true);
        setActivities([]);
        setSource(null);
      } else {
        setError(result.message);
      }
      setLoading(false);
      return;
    }
    setActivities(result.items);
    setSource(result.source);
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const renderActivityItem = (activity: ActivityItem) => {
    const { bg, icon } = activityIcon(activity.type);
    return (
      <View key={activity.id || activity.description} style={styles.card}>
        <View style={[styles.iconWrap, { backgroundColor: bg }]}>
          {icon}
        </View>
        <View style={styles.itemBody}>
          <Text style={styles.itemLabel}>{activity.description}</Text>
          <View style={styles.timeRow}>
            <Clock size={12} color={tokens.color.textSecondary} strokeWidth={2} style={{ marginRight: 4 }} />
            <Text style={styles.itemTime}>{formatTimestamp(activity.created_at)}</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconBadge}>
        <Receipt size={28} color="#1a73e8" strokeWidth={2} />
      </View>
      <Text style={styles.emptyTitle}>{messages.activity.empty}</Text>
      <Text style={styles.emptySubtitle}>
        When you report fares or receive alerts, you&apos;ll see them here.
      </Text>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.container}>
        <TopAppBar title="Activity" actionLabel="👤" />
        <View style={styles.loadingContainer}>
          <Spinner size="large" />
          <Text style={styles.loadingText}>Loading activity...</Text>
          <Text style={styles.loadingSubtitle}>Retrieving your recent reports and alerts</Text>
        </View>
      </View>
    );
  }

  if (offlineNoCache) {
    return (
      <View style={styles.container}>
        <TopAppBar title="Activity" actionLabel="👤" />
        <View style={styles.emptyContainer}>
          <View style={styles.offlineIconBadge}>
            <WifiOff size={28} color="#b06000" strokeWidth={2} />
          </View>
          <Text style={styles.emptyTitle}>{messages.activity.offlineNoCache}</Text>
          <Text style={styles.emptySubtitle}>
            Connect to the internet and try again.
          </Text>
          <View style={styles.refreshButton}>
            <Button variant="primary" onPress={load}>
              Retry
            </Button>
          </View>
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <TopAppBar title="Activity" actionLabel="👤" />
        <View style={styles.emptyContainer}>
          <View style={styles.errorIconBadge}>
            <AlertCircle size={28} color="#ea4335" strokeWidth={2} />
          </View>
          <Text style={styles.emptyTitle}>{error}</Text>
          <Text style={styles.emptySubtitle}>
            Please check your data connection and tap below to reload.
          </Text>
          <View style={styles.refreshButton}>
            <Button variant="primary" onPress={load}>
              Retry
            </Button>
          </View>
        </View>
      </View>
    );
  }

  if (activities.length === 0) {
    return (
      <View style={styles.container}>
        <TopAppBar title="Activity" actionLabel="👤" />
        {source === 'cache' && (
          <View style={styles.bannerContainer}>
            <Banner variant="alert" icon={<WifiOff size={18} color="#b06000" strokeWidth={2} />}>
              {messages.activity.offlineCached}
            </Banner>
          </View>
        )}
        {renderEmpty()}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <TopAppBar title="Activity" actionLabel="👤" />
      {source === 'cache' && (
        <View style={styles.bannerContainer}>
          <Banner variant="alert" icon={<WifiOff size={18} color="#b06000" strokeWidth={2} />}>
            {messages.activity.offlineCached}
          </Banner>
        </View>
      )}
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.recentHeader}>
          <Text style={styles.recentTitle}>Recent activity</Text>
          {source === 'cache' ? (
            <View style={styles.cachedBadge}>
              <Text style={styles.cachedBadgeText}>Cached ({activities.length})</Text>
            </View>
          ) : (
            <View style={styles.pillBadge}>
              <Text style={styles.pillText}>{activities.length} entries</Text>
            </View>
          )}
        </View>
        {activities.map((activity) => renderActivityItem(activity))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: tokens.color.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: tokens.space.lg,
  },
  bannerContainer: {
    paddingHorizontal: tokens.space.lg,
    paddingTop: tokens.space.md,
  },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: tokens.space.md,
    marginTop: tokens.space.xs,
  },
  recentTitle: {
    fontSize: tokens.font.h3.size,
    fontWeight: '700',
    color: tokens.color.text,
  },
  pillBadge: {
    backgroundColor: '#e8f0fe',
    paddingHorizontal: tokens.space.sm,
    paddingVertical: tokens.space.xs,
    borderRadius: 12,
  },
  pillText: {
    fontSize: tokens.font.caption.size,
    fontWeight: '600',
    color: '#1a73e8',
  },
  cachedBadge: {
    backgroundColor: '#fef7e0',
    paddingHorizontal: tokens.space.sm,
    paddingVertical: tokens.space.xs,
    borderRadius: 12,
  },
  cachedBadgeText: {
    fontSize: tokens.font.caption.size,
    fontWeight: '600',
    color: '#b06000',
  },
  card: {
    flexDirection: 'row',
    backgroundColor: tokens.color.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.color.border,
    padding: tokens.space.md,
    marginBottom: tokens.space.sm,
    alignItems: 'flex-start',
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: tokens.space.sm,
  },
  itemBody: {
    flex: 1,
  },
  itemLabel: {
    fontSize: tokens.font.body.size,
    color: tokens.color.text,
    marginBottom: 4,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemTime: {
    fontSize: tokens.font.caption.size,
    color: tokens.color.textSecondary,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: tokens.space.sm,
  },
  loadingText: {
    fontSize: tokens.font.body.size,
    fontWeight: '600',
    color: tokens.color.text,
  },
  loadingSubtitle: {
    fontSize: tokens.font.caption.size,
    color: tokens.color.textSecondary,
  },
  emptyContainer: {
    flex: 1,
    padding: tokens.space.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space.md,
  },
  emptyIconBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#e8f0fe',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: tokens.font.h3.size,
    fontWeight: '700',
    color: tokens.color.text,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: tokens.font.body.size,
    color: tokens.color.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  errorIconBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#fce8e6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  offlineIconBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#fef7e0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  refreshButton: {
    marginTop: tokens.space.sm,
    alignSelf: 'center',
  },
});

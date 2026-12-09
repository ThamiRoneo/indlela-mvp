import { Slot, useRouter, usePathname } from 'expo-router';
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { BottomNav } from '../../components/BottomNav';
import { tokens } from '../../theme/tokens';

const TABS = [
  { name: 'Home', href: '/' },
  { name: 'Fares', href: '/(tabs)/fares' },
  { name: 'Alerts', href: '/(tabs)/alerts' },
  { name: 'Activity', href: '/(tabs)/activity' },
  { name: 'Profile', href: '/(tabs)/profile' },
] as const;

// Match active tab by checking pathname against TABS href values.
// Handles format differences where usePathname() might return
// a different path structure than the hardcoded href values.
const getActiveTab = (pathname: string | null | undefined): string => {
  if (!pathname) return 'Home';

  // Direct equality check (original logic)
  const directMatch = TABS.find((t) => t.href === pathname);
  if (directMatch) return directMatch.name;

  // Strip slashes and try matching tab names or paths without prefix
  const clean = pathname.replace(/^\/+|\/+$/g, '');

  // Check if clean matches a tab name directly
  const byName = TABS.find((t) => t.name === clean);
  if (byName) return byName.name;

  // Check if clean matches a tab href without the "/(tabs)" prefix
  const withoutPrefix = TABS.find((t) => t.href === '/' + clean);
  if (withoutPrefix) return withoutPrefix.name;

  // Check if clean matches a tab href with the "/(tabs)" prefix
  const withTabsPrefix = TABS.find((t) => t.href === '/(tabs)/' + clean);
  if (withTabsPrefix) return withTabsPrefix.name;

  return 'Home';
};

export default function TabsLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const activeTab = getActiveTab(pathname);
  return (
    <View style={styles.container}>
      <Slot />
      <BottomNav activeTab={activeTab} onTabPress={(tab) => router.replace(TABS.find((t) => t.name === tab)?.href || '/')} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: tokens.color.background },
});
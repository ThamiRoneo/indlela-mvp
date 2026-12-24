import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, FlatList, StyleSheet, TextInput } from 'react-native';
import { messages } from '../lib/messages';
import { tokens } from '../theme/tokens';
import { Button } from '../components/Button';
import { ListItem } from '../components/ListItem';
import { EmptyState } from '../components/EmptyState';
import { TopAppBar } from '../components/TopAppBar';
import { Spinner } from '../components/Spinner';
import { listRanks, resolveNearestRank, setNearestRank, type Rank } from '../lib/api/commuteProfile';

type SetNearestRankProps = {
  navigation?: { navigate: (screen: string) => void };
  onBack?: () => void;
};

export default function SetNearestRank({ navigation, onBack }: SetNearestRankProps = {}) {
  const [ranks, setRanks] = useState<Rank[]>([]);
  const [selectedRankId, setSelectedRankId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [username, setUsername] = useState<string>('');
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationMessage, setLocationMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setOffline(false);
    const result = await listRanks();
    if (!result.ok) {
      if (result.reason === 'offline') setOffline(true);
      else setError(result.message);
      setLoading(false);
      return;
    }
    setRanks(result.ranks);
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const useMyLocation = useCallback(async () => {
    setLocationLoading(true);
    setLocationMessage(null);
    const result = await resolveNearestRank(ranks);
    if (result.rank) setSelectedRankId(result.rank.id);
    setLocationMessage(result.message);
    setLocationLoading(false);
  }, [ranks]);

  const handleConfirm = useCallback(async () => {
    if (!selectedRankId) return;
    const result = await setNearestRank(selectedRankId, username);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    void navigation?.navigate('/(tabs)/index');
  }, [selectedRankId, username, navigation]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Spinner size="large" />
      </View>
    );
  }

  if (offline) {
    return (
      <View style={styles.container}>
        <TopAppBar title="Set your nearest rank" onBack={onBack} />
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>{messages.rank.offline}</Text>
        </View>
        <Text style={styles.instructions}>
          Choose the taxi rank closest to you or use your location to find a nearby rank.
        </Text>
        <EmptyState text={messages.rank.offline} actionLabel="Retry" onAction={load} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <TopAppBar title="Set your nearest rank" onBack={onBack} />
        <Text style={styles.instructions}>
          Choose the taxi rank closest to you or use your location to find a nearby rank.
        </Text>
        <EmptyState text={error} actionLabel="Retry" onAction={load} />
      </View>
    );
  }

  if (ranks.length === 0) {
    return (
      <View style={styles.container}>
        <TopAppBar title="Set your nearest rank" onBack={onBack} />
        <Text style={styles.instructions}>
          Choose the taxi rank closest to you or use your location to find a nearby rank.
        </Text>
        <EmptyState text={messages.rank.empty} actionLabel="Retry" onAction={load} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <TopAppBar title="Set your nearest rank" onBack={onBack} />
      <Text style={styles.instructions}>
        Choose the taxi rank closest to you so we can show fares from your rank.
      </Text>
      {username && <Text style={styles.usernameDisplay}>Username: {username}</Text>}
      <TextInput
        style={styles.usernameInput}
        placeholder="Enter your username"
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
      />
      <FlatList
        data={ranks}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <ListItem
            label={item.name}
            state={selectedRankId === item.id ? 'selected' : 'default'}
            onPress={() => setSelectedRankId(item.id)}
          />
        )}
      />
      <View style={styles.locationContainer}>
        <Button
          variant="secondary"
          loading={locationLoading}
          disabled={locationLoading}
          onPress={useMyLocation}
        >
          Use my location
        </Button>
        <Text style={styles.locationPrivacy}>
          Your location is used to find a nearby rank and is not saved by this screen.
        </Text>
        {locationMessage && <Text style={styles.locationMessage}>{locationMessage}</Text>}
      </View>
      <View style={styles.confirmContainer}>
        <Button variant="primary" disabled={!selectedRankId || loading} onPress={handleConfirm}>
          Confirm
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: tokens.color.background, paddingHorizontal: tokens.space.md, paddingTop: tokens.space.md },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  instructions: { fontSize: tokens.font.body.size, lineHeight: 20, color: tokens.color.textSecondary, marginBottom: tokens.space.md, paddingHorizontal: tokens.space.xs },
  offlineBanner: { padding: tokens.space.md, backgroundColor: '#fce8e6', borderRadius: 8, marginBottom: tokens.space.md },
  offlineText: { fontSize: tokens.font.body.size, color: tokens.color.error, fontWeight: '600' },
  listContent: { paddingBottom: tokens.space.xl },
  usernameDisplay: { marginBottom: tokens.space.sm, color: tokens.color.textSecondary },
  usernameInput: { minHeight: tokens.size.touchMin, borderWidth: 1, borderColor: tokens.color.border, borderRadius: 4, paddingHorizontal: tokens.space.sm, paddingVertical: 10, marginBottom: tokens.space.md, width: '100%' },
  locationContainer: { paddingVertical: tokens.space.sm },
  locationPrivacy: { marginTop: 8, fontSize: 12, color: tokens.color.textSecondary },
  locationMessage: { marginTop: 8, fontSize: 13, color: tokens.color.text },
  confirmContainer: { paddingVertical: tokens.space.md },
});

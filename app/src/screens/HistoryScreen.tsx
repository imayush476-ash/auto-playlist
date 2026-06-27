import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Alert,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { historyApi } from '../services/apiService';
import { useStore, SongEntry } from '../store/useStore';
import SongCard from '../components/SongCard';
import { COLORS } from '../utils/constants';

export default function HistoryScreen() {
  const { history, setHistory, removeHistoryEntry } = useStore();
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    loadHistory(false);
  }, []);

  const loadHistory = useCallback(async (showLoader = true) => {
    if (showLoader) setIsLoading(true);
    try {
      const data = await historyApi.getHistory();
      setHistory(data);
    } catch {
      // silent fail, show stale data
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [setHistory]);

  const onRefresh = () => {
    setIsRefreshing(true);
    loadHistory(false);
  };

  const handleDelete = (entry: SongEntry) => {
    Alert.alert(
      'Remove Entry',
      `Remove "${entry.songTitle}" from history?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await historyApi.deleteEntry(entry.id);
              removeHistoryEntry(entry.id);
            } catch {
              Alert.alert('Error', 'Failed to delete entry');
            }
          },
        },
      ]
    );
  };

  const stats = {
    total: history.length,
    success: history.filter((e) => e.status === 'success').length,
    notFound: history.filter((e) => e.status === 'not_found').length,
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator color={COLORS.primary} size="large" />
          <Text style={styles.loadingText}>Loading history...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {history.length > 0 && (
        <View style={styles.statsBar}>
          <StatChip label="Total" value={stats.total} />
          <StatChip label="Added" value={stats.success} color={COLORS.success} />
          <StatChip label="Not Found" value={stats.notFound} color={COLORS.textSecondary} />
        </View>
      )}

      <FlatList
        data={history}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <SongCard
            song={item}
            onDelete={() => handleDelete(item)}
            showDelete
          />
        )}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>📋</Text>
            <Text style={styles.emptyTitle}>No History Yet</Text>
            <Text style={styles.emptySubtext}>
              Identified songs will appear here.{'\n'}
              Go to Home and tap "Identify Now" to start.
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

function StatChip({
  label,
  value,
  color = COLORS.text,
}: {
  label: string;
  value: number;
  color?: string;
}) {
  return (
    <View style={styles.statChip}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  statsBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  statChip: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
  },
  statLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  list: {
    padding: 16,
    gap: 8,
    paddingBottom: 40,
  },
  emptyState: {
    paddingTop: 80,
    alignItems: 'center',
    gap: 10,
  },
  emptyIcon: {
    fontSize: 56,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  emptySubtext: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
});

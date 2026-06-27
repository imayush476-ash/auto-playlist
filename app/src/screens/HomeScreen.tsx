import React, { useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
  SafeAreaView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Toast from 'react-native-toast-message';
import notifee, { AndroidImportance } from '@notifee/react-native';
import { useStore } from '../store/useStore';
import { useAudioCapture } from '../hooks/useAudioCapture';
import { useFloatingBubble } from '../hooks/useFloatingBubble';
import { historyApi } from '../services/apiService';
import SongCard from '../components/SongCard';
import { COLORS } from '../utils/constants';

export default function HomeScreen() {
  const navigation = useNavigation<any>();
  const { user, history, setHistory, isBubbleActive } = useStore();
  const { captureAndIdentify, isCapturing } = useAudioCapture();
  const { startBubble, stopBubble } = useFloatingBubble();

  useEffect(() => {
    loadHistory();
    if (Platform.OS === 'android') {
      setupForegroundService();
    }
  }, []);

  const loadHistory = async () => {
    try {
      const data = await historyApi.getHistory();
      setHistory(data);
    } catch {
      // ignore - show empty state
    }
  };

  const setupForegroundService = async () => {
    try {
      const channelId = await notifee.createChannel({
        id: 'autoplaylist_service',
        name: 'AutoPlaylist Service',
        importance: AndroidImportance.LOW,
      });

      await notifee.displayNotification({
        title: 'AutoPlaylist Active',
        body: 'Tap "Identify Now" to recognize the current song',
        android: {
          channelId,
          asForegroundService: true,
          ongoing: true,
          pressAction: { id: 'default' },
          actions: [
            {
              title: 'Identify Now',
              pressAction: { id: 'identify' },
            },
          ],
        },
      });
    } catch {
      // ignore notification setup errors
    }
  };

  const handleBubbleToggle = () => {
    if (isBubbleActive) {
      stopBubble();
    } else {
      startBubble();
    }
  };

  const recentSongs = history.slice(0, 5);
  const hasPlaylist = !!user?.targetPlaylistId;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>AutoPlaylist</Text>
            <Text style={styles.subtitle}>
              {hasPlaylist
                ? `Adding to: ${user.targetPlaylistName}`
                : 'Set up your playlist to get started'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.settingsButton}
            onPress={() => navigation.navigate('Settings')}
          >
            <Text style={styles.settingsIcon}>⚙️</Text>
          </TouchableOpacity>
        </View>

        {/* Setup Prompt */}
        {!hasPlaylist && (
          <TouchableOpacity
            style={styles.setupBanner}
            onPress={() => navigation.navigate('PlaylistSetup')}
          >
            <Text style={styles.setupBannerIcon}>▶️</Text>
            <View style={styles.setupBannerText}>
              <Text style={styles.setupBannerTitle}>Choose a YouTube Playlist</Text>
              <Text style={styles.setupBannerDesc}>Tap to select where songs get added →</Text>
            </View>
          </TouchableOpacity>
        )}

        {/* Main Capture Button */}
        <View style={styles.captureSection}>
          <TouchableOpacity
            style={[
              styles.captureButton,
              isCapturing && styles.captureButtonActive,
              !hasPlaylist && styles.captureButtonDisabled,
            ]}
            onPress={captureAndIdentify}
            disabled={isCapturing || !hasPlaylist}
            activeOpacity={0.8}
          >
            <Text style={styles.captureButtonIcon}>{isCapturing ? '⏳' : '🎵'}</Text>
            <Text style={styles.captureButtonText}>
              {isCapturing ? 'Identifying...' : 'Identify Now'}
            </Text>
            <Text style={styles.captureButtonSub}>
              {isCapturing ? 'Recording 5 seconds' : 'Tap to identify the song playing nearby'}
            </Text>
          </TouchableOpacity>

          {/* Android Floating Bubble Toggle */}
          {Platform.OS === 'android' && (
            <TouchableOpacity
              style={[styles.bubbleToggle, isBubbleActive && styles.bubbleToggleActive]}
              onPress={handleBubbleToggle}
              activeOpacity={0.8}
            >
              <Text style={styles.bubbleToggleText}>
                {isBubbleActive ? '● Floating Bubble ON' : '○ Enable Floating Bubble'}
              </Text>
              <Text style={styles.bubbleToggleSub}>
                {isBubbleActive
                  ? 'Tap the bubble while watching Reels/Shorts'
                  : 'Shows a tap button over Instagram & YouTube'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Recent Songs */}
        <View style={styles.recentSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent</Text>
            {history.length > 0 && (
              <TouchableOpacity onPress={() => navigation.navigate('History')}>
                <Text style={styles.seeAllText}>See all →</Text>
              </TouchableOpacity>
            )}
          </View>

          {recentSongs.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateIcon}>🎧</Text>
              <Text style={styles.emptyStateText}>No songs identified yet</Text>
              <Text style={styles.emptyStateSubtext}>
                Play music from Instagram or YouTube and tap "Identify Now"
              </Text>
            </View>
          ) : (
            recentSongs.map((song) => (
              <SongCard key={song.id} song={song} />
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  greeting: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  settingsButton: {
    padding: 8,
  },
  settingsIcon: {
    fontSize: 24,
  },
  setupBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A2A1A',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: COLORS.success,
    gap: 12,
  },
  setupBannerIcon: {
    fontSize: 28,
  },
  setupBannerText: {
    flex: 1,
  },
  setupBannerTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.success,
    marginBottom: 2,
  },
  setupBannerDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  captureSection: {
    marginBottom: 28,
    gap: 12,
  },
  captureButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  captureButtonActive: {
    backgroundColor: COLORS.primaryDark,
  },
  captureButtonDisabled: {
    backgroundColor: COLORS.surfaceLight,
  },
  captureButtonIcon: {
    fontSize: 48,
  },
  captureButtonText: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
  },
  captureButtonSub: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.75)',
    textAlign: 'center',
  },
  bubbleToggle: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
  },
  bubbleToggleActive: {
    borderColor: COLORS.primary,
    backgroundColor: '#1F0000',
  },
  bubbleToggleText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  bubbleToggleSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  recentSection: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  seeAllText: {
    fontSize: 13,
    color: COLORS.primary,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 8,
  },
  emptyStateIcon: {
    fontSize: 48,
  },
  emptyStateText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  emptyStateSubtext: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
});

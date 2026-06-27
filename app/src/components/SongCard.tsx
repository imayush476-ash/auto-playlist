import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Linking,
} from 'react-native';
import { SongEntry } from '../store/useStore';
import { COLORS } from '../utils/constants';

interface SongCardProps {
  song: SongEntry;
  showDelete?: boolean;
  onDelete?: () => void;
}

export default function SongCard({ song, showDelete, onDelete }: SongCardProps) {
  const handleOpenYouTube = () => {
    if (song.youtubeVideoId) {
      Linking.openURL(`https://www.youtube.com/watch?v=${song.youtubeVideoId}`);
    }
  };

  const timeAgo = formatTimeAgo(song.createdAt);
  const statusConfig = getStatusConfig(song.status);

  return (
    <View style={styles.card}>
      {/* Artwork */}
      <TouchableOpacity
        onPress={handleOpenYouTube}
        disabled={!song.youtubeVideoId}
        activeOpacity={0.8}
      >
        {song.artworkUrl ? (
          <Image source={{ uri: song.artworkUrl }} style={styles.artwork} />
        ) : (
          <View style={[styles.artwork, styles.artworkPlaceholder]}>
            <Text style={styles.artworkPlaceholderIcon}>🎵</Text>
          </View>
        )}
      </TouchableOpacity>

      {/* Info */}
      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={1}>
          {song.songTitle === 'Unknown' ? 'Unidentified Song' : song.songTitle}
        </Text>
        {song.artist && (
          <Text style={styles.artist} numberOfLines={1}>
            {song.artist}
          </Text>
        )}
        <View style={styles.meta}>
          <View style={[styles.statusBadge, { backgroundColor: statusConfig.bg }]}>
            <Text style={[styles.statusText, { color: statusConfig.color }]}>
              {statusConfig.label}
            </Text>
          </View>
          <Text style={styles.time}>{timeAgo}</Text>
        </View>
      </View>

      {/* Actions */}
      <View style={styles.actions}>
        {song.youtubeVideoId && (
          <TouchableOpacity onPress={handleOpenYouTube} style={styles.actionButton}>
            <Text style={styles.actionIcon}>▶️</Text>
          </TouchableOpacity>
        )}
        {showDelete && onDelete && (
          <TouchableOpacity onPress={onDelete} style={styles.actionButton}>
            <Text style={styles.deleteIcon}>🗑</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

function getStatusConfig(status: SongEntry['status']) {
  switch (status) {
    case 'success':
      return { label: '✓ Added', color: COLORS.success, bg: '#0D2B1A' };
    case 'not_found':
      return { label: '? Not Found', color: COLORS.textSecondary, bg: COLORS.surfaceLight };
    case 'failed':
      return { label: '✕ Error', color: COLORS.error, bg: '#2A1010' };
    default:
      return { label: '...', color: COLORS.textSecondary, bg: COLORS.surfaceLight };
  }
}

function formatTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = Date.now();
  const diffMs = now - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString();
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    padding: 10,
    gap: 12,
  },
  artwork: {
    width: 52,
    height: 52,
    borderRadius: 6,
  },
  artworkPlaceholder: {
    backgroundColor: COLORS.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artworkPlaceholderIcon: {
    fontSize: 22,
  },
  info: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  artist: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '600',
  },
  time: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  actions: {
    flexDirection: 'row',
    gap: 4,
  },
  actionButton: {
    padding: 6,
  },
  actionIcon: {
    fontSize: 16,
  },
  deleteIcon: {
    fontSize: 16,
  },
});

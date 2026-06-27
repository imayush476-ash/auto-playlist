import { useCallback } from 'react';
import { Platform } from 'react-native';
import Toast from 'react-native-toast-message';
import { recordAudio } from '../services/audioService';
import { recognizeApi } from '../services/apiService';
import { useStore } from '../store/useStore';

export function useAudioCapture() {
  const { isCapturing, setIsCapturing, user, addHistoryEntry } = useStore();

  const captureAndIdentify = useCallback(async () => {
    if (isCapturing) return;
    if (!user?.targetPlaylistId) {
      Toast.show({
        type: 'error',
        text1: 'No Playlist Selected',
        text2: 'Go to Settings to choose a target playlist.',
      });
      return;
    }

    setIsCapturing(true);

    try {
      Toast.show({
        type: 'info',
        text1: 'Listening...',
        text2: 'Recording 5 seconds of audio',
        autoHide: false,
      });

      const audioFile = await recordAudio();

      Toast.show({
        type: 'info',
        text1: 'Identifying song...',
        text2: 'Checking our music database',
        autoHide: false,
      });

      const result = await recognizeApi.identify(audioFile);

      Toast.hide();

      if (result.success && result.song) {
        addHistoryEntry({
          id: Date.now().toString(),
          songTitle: result.song.title,
          artist: result.song.artist,
          album: result.song.album,
          artworkUrl: result.song.artworkUrl,
          youtubeVideoId: result.song.youtubeVideoId,
          status: 'success',
          createdAt: new Date().toISOString(),
        });

        Toast.show({
          type: 'success',
          text1: `Added: ${result.song.title}`,
          text2: `by ${result.song.artist} → ${result.song.playlistName}`,
          visibilityTime: 5000,
        });
      } else {
        addHistoryEntry({
          id: Date.now().toString(),
          songTitle: 'Unknown',
          artist: null,
          album: null,
          artworkUrl: null,
          youtubeVideoId: null,
          status: 'not_found',
          createdAt: new Date().toISOString(),
        });

        Toast.show({
          type: 'error',
          text1: 'Song Not Recognized',
          text2: result.error || 'Try again in a quieter environment',
          visibilityTime: 4000,
        });
      }
    } catch (err) {
      Toast.hide();
      const message = err instanceof Error ? err.message : 'Unknown error';

      Toast.show({
        type: 'error',
        text1: 'Identification Failed',
        text2: message,
        visibilityTime: 4000,
      });
    } finally {
      setIsCapturing(false);
    }
  }, [isCapturing, user, setIsCapturing, addHistoryEntry]);

  return { captureAndIdentify, isCapturing };
}

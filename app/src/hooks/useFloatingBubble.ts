import { useEffect, useCallback, Platform } from 'react';
import { NativeModules, DeviceEventEmitter, Alert, Linking } from 'react-native';
import { useStore } from '../store/useStore';
import { useAudioCapture } from './useAudioCapture';

const { FloatingBubbleModule } = NativeModules;

export function useFloatingBubble() {
  const { isBubbleActive, setIsBubbleActive } = useStore();
  const { captureAndIdentify } = useAudioCapture();

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const subscription = DeviceEventEmitter.addListener(
      'onBubbleTap',
      () => {
        captureAndIdentify();
      }
    );

    return () => subscription.remove();
  }, [captureAndIdentify]);

  const startBubble = useCallback(async () => {
    if (Platform.OS !== 'android' || !FloatingBubbleModule) return;

    try {
      await FloatingBubbleModule.startBubble();
      setIsBubbleActive(true);
    } catch (err) {
      Alert.alert(
        'Permission Required',
        'AutoPlaylist needs "Draw over other apps" permission to show the floating button.\n\nGo to Settings → Apps → AutoPlaylist → Draw over other apps → Enable',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Open Settings',
            onPress: () => Linking.openSettings(),
          },
        ]
      );
    }
  }, [setIsBubbleActive]);

  const stopBubble = useCallback(() => {
    if (Platform.OS !== 'android' || !FloatingBubbleModule) return;
    FloatingBubbleModule.stopBubble();
    setIsBubbleActive(false);
  }, [setIsBubbleActive]);

  return { startBubble, stopBubble, isBubbleActive };
}

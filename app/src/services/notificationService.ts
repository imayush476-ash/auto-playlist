import notifee, {
  AndroidImportance,
  EventType,
  AndroidNotificationSetting,
} from '@notifee/react-native';
import { useAudioCapture } from '../hooks/useAudioCapture';

export const CHANNEL_ID = 'autoplaylist_identify';
export const SERVICE_CHANNEL_ID = 'autoplaylist_service';

export async function createNotificationChannels() {
  await notifee.createChannel({
    id: CHANNEL_ID,
    name: 'Song Identification',
    importance: AndroidImportance.HIGH,
    sound: 'default',
  });

  await notifee.createChannel({
    id: SERVICE_CHANNEL_ID,
    name: 'AutoPlaylist Service',
    importance: AndroidImportance.LOW,
  });
}

export async function showSuccessNotification(title: string, artist: string, playlistName: string) {
  await notifee.displayNotification({
    title: `✓ Added: ${title}`,
    body: `${artist} → ${playlistName}`,
    android: {
      channelId: CHANNEL_ID,
      pressAction: { id: 'default' },
      smallIcon: 'ic_notification',
    },
  });
}

export async function showErrorNotification(message: string) {
  await notifee.displayNotification({
    title: 'Song Not Recognized',
    body: message,
    android: {
      channelId: CHANNEL_ID,
      smallIcon: 'ic_notification',
    },
  });
}

/**
 * Register background event handler for notification action buttons.
 * The "Identify Now" action on the persistent notification calls captureAndIdentify.
 * This must be called at the app root level (App.tsx or index.js).
 */
export function registerBackgroundNotificationHandler(
  captureAndIdentify: () => Promise<void>
) {
  return notifee.onForegroundEvent(({ type, detail }) => {
    if (type === EventType.ACTION_PRESS && detail.pressAction?.id === 'identify') {
      captureAndIdentify();
    }
  });
}

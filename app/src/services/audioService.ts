import { Platform, PermissionsAndroid } from 'react-native';
import AudioRecord from 'react-native-audio-record';
import { check, request, PERMISSIONS, RESULTS } from 'react-native-permissions';
import { RECORDING_DURATION_MS } from '../utils/constants';

let isInitialized = false;

function initAudioRecord() {
  if (isInitialized) return;
  AudioRecord.init({
    sampleRate: 44100,
    channels: 1,
    bitsPerSample: 16,
    audioSource: 6, // MIC
    wavFile: 'autoplaylist_capture.wav',
  });
  isInitialized = true;
}

export async function requestMicPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      {
        title: 'Microphone Permission',
        message: 'AutoPlaylist needs microphone access to identify songs playing nearby.',
        buttonPositive: 'Allow',
        buttonNegative: 'Deny',
      }
    );
    return result === PermissionsAndroid.RESULTS.GRANTED;
  } else {
    const result = await request(PERMISSIONS.IOS.MICROPHONE);
    return result === RESULTS.GRANTED;
  }
}

export async function checkMicPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    const result = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
    );
    return result;
  } else {
    const result = await check(PERMISSIONS.IOS.MICROPHONE);
    return result === RESULTS.GRANTED;
  }
}

export async function recordAudio(): Promise<string> {
  const hasPermission = await checkMicPermission();
  if (!hasPermission) {
    const granted = await requestMicPermission();
    if (!granted) {
      throw new Error('Microphone permission denied');
    }
  }

  initAudioRecord();

  return new Promise((resolve, reject) => {
    try {
      AudioRecord.start();

      setTimeout(async () => {
        try {
          const audioFile = await AudioRecord.stop();
          resolve(audioFile);
        } catch (err) {
          reject(err);
        }
      }, RECORDING_DURATION_MS);
    } catch (err) {
      reject(err);
    }
  });
}

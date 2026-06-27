import {
  GoogleSignin,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { GOOGLE_WEB_CLIENT_ID } from '../utils/constants';
import { authApi } from './apiService';
import { useStore } from '../store/useStore';

export function configureGoogleSignIn() {
  GoogleSignin.configure({
    webClientId: GOOGLE_WEB_CLIENT_ID,
    scopes: [
      'https://www.googleapis.com/auth/youtube.force-ssl',
      'https://www.googleapis.com/auth/youtube',
    ],
    offlineAccess: true, // needed for serverAuthCode
  });
}

export async function signInWithGoogle(): Promise<void> {
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

  const userInfo = await GoogleSignin.signIn();

  if (!userInfo.data?.idToken || !userInfo.data?.serverAuthCode) {
    throw new Error('Failed to get idToken or serverAuthCode from Google');
  }

  const authResponse = await authApi.googleSignIn(
    userInfo.data.idToken,
    userInfo.data.serverAuthCode
  );

  await useStore.getState().setAuth(authResponse.token, authResponse.user);
}

export async function signOut(): Promise<void> {
  try {
    await GoogleSignin.signOut();
  } catch {
    // ignore sign out errors
  }
  await useStore.getState().clearAuth();
}

export function getGoogleSignInError(error: any): string {
  if (error.code === statusCodes.SIGN_IN_CANCELLED) {
    return 'Sign in cancelled';
  } else if (error.code === statusCodes.IN_PROGRESS) {
    return 'Sign in already in progress';
  } else if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
    return 'Google Play Services not available';
  }
  return error.message || 'Google Sign-In failed';
}

// Update API_BASE_URL to point to your running backend:
// - Android emulator: http://10.0.2.2:3000
// - Physical device (same network): http://YOUR_MACHINE_IP:3000
// - ngrok tunnel: https://xxxx.ngrok.io
export const API_BASE_URL = 'http://10.0.2.2:3000';

// From Google Cloud Console → OAuth 2.0 → Web application client ID
export const GOOGLE_WEB_CLIENT_ID = 'YOUR_WEB_CLIENT_ID.apps.googleusercontent.com';

export const COLORS = {
  primary: '#FF0000',       // YouTube red
  primaryDark: '#CC0000',
  background: '#0F0F0F',    // YouTube dark background
  surface: '#1A1A1A',
  surfaceLight: '#272727',
  text: '#FFFFFF',
  textSecondary: '#AAAAAA',
  success: '#2ECC71',
  error: '#E74C3C',
  warning: '#F39C12',
  border: '#333333',
};

export const FONTS = {
  regular: 'System',
  bold: 'System',
};

export const RECORDING_DURATION_MS = 5000;

export const STORAGE_KEYS = {
  AUTH_TOKEN: '@autoplaylist_auth_token',
  USER_DATA: '@autoplaylist_user_data',
};

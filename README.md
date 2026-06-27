# AutoPlaylist

Automatically identify songs playing in Instagram Reels or YouTube Shorts and add them to your YouTube playlist — without interrupting your viewing experience.

## How It Works

1. Open AutoPlaylist and sign in with your Google account
2. Select which YouTube playlist you want songs added to
3. Go back to Instagram or YouTube and start watching
4. **Tap the floating music bubble** that appears on your screen (Android)
5. The app records 5 seconds of audio, identifies the song using audio fingerprinting, and adds it to your playlist
6. You receive a notification confirming the song was added

> **iOS**: Tap "Identify Now" in the AutoPlaylist app (requires briefly switching apps).

---

## Requirements

- Android 8.0+ (API 26+) for full floating bubble experience
- iOS 14+ for basic identify flow
- Google account with YouTube access
- Node.js 18+ (for running the backend)
- React Native development environment

---

## Setup Guide

### 1. Clone the Repository

```bash
git clone https://github.com/imayush476-ash/auto-playlist.git
cd auto-playlist
```

### 2. Set Up Google Cloud Console

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project (or use existing)
3. Enable **YouTube Data API v3**
4. Create OAuth 2.0 credentials:
   - **Web Application** (for backend): Add `http://localhost:3000` to Authorized redirect URIs
   - **Android** (for the app): Add your app's SHA-1 fingerprint and package name `com.autoplaylist`
   - **iOS** (for the app): Add your bundle ID `com.autoplaylist`
5. Note down: `Web Client ID`, `Web Client Secret`, `Android Client ID`

### 3. Set Up AudD (Music Recognition)

1. Sign up at [audd.io](https://audd.io/)
2. Get your free API token (300 free requests included)

### 4. Set Up Supabase

1. Create a project at [supabase.com](https://supabase.com/)
2. In the SQL Editor, run this schema:

```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  google_id TEXT UNIQUE NOT NULL,
  email TEXT,
  display_name TEXT,
  avatar_url TEXT,
  access_token TEXT,
  refresh_token TEXT,
  token_expiry BIGINT,
  target_playlist_id TEXT,
  target_playlist_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE song_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  song_title TEXT NOT NULL,
  artist TEXT,
  album TEXT,
  artwork_url TEXT,
  youtube_video_id TEXT,
  youtube_playlist_item_id TEXT,
  status TEXT DEFAULT 'pending',
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX ON song_history(user_id, created_at DESC);
```

3. Go to **Settings → API** and note your `Project URL`, `anon key`, and `service_role key`

### 5. Configure the Backend

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env`:
```env
PORT=3000
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_KEY=your-service-role-key
AUDD_API_TOKEN=your-audd-token
GOOGLE_CLIENT_ID=your-web-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
JWT_SECRET=your-random-32-char-secret-string
```

Start the backend:
```bash
npm install
npm run dev
```

The backend runs on `http://localhost:3000`.

For testing on a physical device, expose it with:
```bash
# Option A: ngrok
ngrok http 3000

# Option B: adb reverse (Android USB debug)
adb reverse tcp:3000 tcp:3000
```

### 6. Configure the React Native App

```bash
cd app
```

Edit `src/utils/constants.ts`:
```typescript
export const API_BASE_URL = 'http://10.0.2.2:3000'; // Android emulator
// OR
export const API_BASE_URL = 'https://your-ngrok-url.ngrok.io'; // Physical device
export const GOOGLE_WEB_CLIENT_ID = 'your-web-client-id.apps.googleusercontent.com';
```

Edit `android/app/google-services.json` with your Firebase/Google config (download from Google Cloud Console).

### 7. Install Dependencies and Run

```bash
# Install app dependencies
npm install

# iOS only
cd ios && pod install && cd ..

# Run on Android
npx react-native run-android

# Run on iOS
npx react-native run-ios
```

---

## Android Permissions Required

The app will request these permissions on first launch:

| Permission | Purpose |
|---|---|
| `RECORD_AUDIO` | Record audio for song identification |
| `SYSTEM_ALERT_WINDOW` | Show floating bubble overlay on other apps |
| `POST_NOTIFICATIONS` | Show identification result notifications |
| `FOREGROUND_SERVICE` | Keep service running while using Instagram/YouTube |

---

## First Launch

1. Tap **Sign in with Google** and authorize YouTube access
2. Select your **target playlist** from the list of your YouTube playlists
3. Tap **Start Listening** to enable the floating bubble
4. Grant the `Draw Over Other Apps` permission when prompted
5. Open Instagram or YouTube — the floating bubble will appear

---

## Usage

### Identifying a Song (Android — Floating Bubble)

1. While watching a Reel or Short, tap the **floating music bubble**
2. Wait 5 seconds while it records
3. You'll receive a notification: "Added '[Song]' by [Artist] to playlist"

### Identifying a Song (In-App)

1. Open AutoPlaylist
2. Tap **Identify Now**
3. Play the song on your device (or have it playing nearby)
4. Wait for the result

### Viewing History

1. Tap the **History** tab
2. See all identified songs with their status (added / not found / error)

---

## Troubleshooting

**Floating bubble doesn't appear**
→ Go to Settings → Apps → AutoPlaylist → "Draw over other apps" → Enable

**Song not recognized**
→ Ensure the volume is audible; try in a quiet environment; only works with identifiable music

**YouTube playlist not updating**
→ Check that the correct playlist is selected in Settings; verify Google account has write access

**Backend connection error**
→ Ensure backend is running and the IP in `constants.ts` matches your backend's IP

**Google Sign-in fails**
→ Verify the SHA-1 fingerprint in Google Cloud Console matches your debug keystore

---

## Architecture

```
User taps bubble
      ↓
FloatingBubbleService (Java) emits event
      ↓
React Native JS receives "onBubbleTap"
      ↓
audioService.captureAndIdentify()
  → records 5s via microphone
  → POST /api/recognize (multipart audio + JWT)
      ↓
Express Backend
  → auddService: POST to api.audd.io
  → youtubeService: search YouTube for song
  → youtubeService: add to playlist
  → supabaseService: save to history
  → returns { title, artist, videoId }
      ↓
App shows toast + updates history
```

---

## Tech Stack

| Component | Technology |
|---|---|
| Mobile | React Native (TypeScript) |
| Backend | Express.js (TypeScript) |
| Database | Supabase (PostgreSQL) |
| Music ID | AudD API |
| YouTube | YouTube Data API v3 |
| Auth | Google OAuth 2.0 |
| Android Overlay | Custom Java Native Module |

---

## License

MIT

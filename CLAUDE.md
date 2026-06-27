# AutoPlaylist — Claude Session Instructions

## Project Overview
AutoPlaylist is a React Native app that identifies songs playing in Instagram Reels / YouTube Shorts (via microphone audio recognition) and adds them to the user's YouTube playlist — without interrupting the viewing experience.

## Repository Structure
```
auto-playlist/
├── app/                    # React Native CLI (TypeScript)
│   ├── android/            # Android-specific code + native modules
│   ├── ios/                # iOS code
│   └── src/
│       ├── screens/        # All screen components
│       ├── components/     # Reusable UI components
│       ├── services/       # API/audio/auth service layer
│       ├── navigation/     # React Navigation config
│       ├── hooks/          # Custom React hooks
│       └── store/          # Zustand state store
├── backend/                # Express.js + TypeScript API
│   └── src/
│       ├── routes/         # Express route handlers
│       ├── services/       # AudD, YouTube, Supabase services
│       └── middleware/     # Auth (JWT), error handler
├── CLAUDE.md               # This file
├── README.md               # User setup guide
└── design-doc.md           # Technical design documentation
```

## Critical Technical Decisions

### Music Recognition
- **AudD API** is used (not ACRCloud) — 300 free requests, simpler REST API
- Audio recorded at: `{ sampleRate: 44100, channels: 1, bitsPerSample: 16 }`
- Recording duration: 5 seconds
- Audio sent as `multipart/form-data` to backend `/api/recognize`

### Android Floating Bubble
- Uses `SYSTEM_ALERT_WINDOW` permission + `WindowManager`
- Custom Java native module at `app/android/app/src/main/java/com/autoplaylist/`
  - `FloatingBubbleService.java` — foreground service that renders overlay
  - `FloatingBubbleModule.java` — React Native bridge
  - `FloatingBubblePackage.java` — package registration
- Event emitted to JS: `"onBubbleTap"` triggers audio capture

### Foreground Service (Android)
- `@notifee/react-native` used for notification + foreground service
- Shows persistent notification with "Identify Now" action button
- `android:foregroundServiceType="microphone"` required in AndroidManifest.xml

### Authentication
- Google OAuth via `@react-native-google-signin/google-signin`
- App receives `idToken` + `serverAuthCode` 
- Backend exchanges `serverAuthCode` for YouTube `access_token` + `refresh_token`
- Backend returns app-level JWT stored in SecureStorage
- All backend requests: `Authorization: Bearer <JWT>`

### YouTube Flow
1. `GET /api/youtube/playlists` — list user playlists
2. `POST /api/youtube/set-playlist` — save target playlist
3. After recognition: `search.list` with `q="{title} {artist} topic"` to find official audio
4. `playlistItems.insert` to add video to playlist

## Key Environment Variables

### Backend (`backend/.env`)
```
PORT=3000
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_KEY=
AUDD_API_TOKEN=
GOOGLE_CLIENT_ID=        # Web app client ID from Google Cloud Console
GOOGLE_CLIENT_SECRET=    # Web app client secret
JWT_SECRET=              # Random 32+ char string
```

### App (`app/src/utils/constants.ts`)
```typescript
export const API_BASE_URL = 'http://YOUR_BACKEND_IP:3000';
export const GOOGLE_WEB_CLIENT_ID = ''; // Web app client ID
```

## Running the Project

### Backend
```bash
cd backend
npm install
npm run dev       # Development with ts-node-dev
npm run build     # Compile TypeScript
npm start         # Run compiled JS
```

### App (React Native)
```bash
cd app
npm install
cd ios && pod install && cd ..   # iOS only
npx react-native run-android     # Android
npx react-native run-ios         # iOS
```

## API Endpoints Summary
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | /api/auth/google | No | Exchange Google auth code → JWT |
| POST | /api/auth/refresh | JWT | Refresh YouTube token |
| POST | /api/recognize | JWT | Identify song + add to playlist |
| GET | /api/youtube/playlists | JWT | List user's YouTube playlists |
| POST | /api/youtube/set-playlist | JWT | Set target playlist |
| GET | /api/history | JWT | Get song history |
| DELETE | /api/history/:id | JWT | Delete history entry |

## Supabase Tables
- `users` — stores google_id, email, YouTube tokens, target_playlist_id
- `song_history` — stores identified songs with status (success/failed/not_found)

## Development Notes
- The backend must be deployed or accessible from the phone's network
- For local development: use `ngrok` or adb port forwarding
- Android emulator: use `10.0.2.2` instead of `localhost` to reach host machine
- The floating bubble requires `SYSTEM_ALERT_WINDOW` — cannot be tested in Expo Go
- Use a physical Android device or full Android Studio emulator for overlay testing

## Important: Do NOT
- Store API keys in the React Native app source code
- Commit `.env` files — they are git-ignored
- Request unnecessary permissions (only RECORD_AUDIO, SYSTEM_ALERT_WINDOW, POST_NOTIFICATIONS, FOREGROUND_SERVICE, INTERNET)

## Testing Checklist
- [ ] Backend `/api/recognize` with sample WAV file
- [ ] Google Sign-in flow on device
- [ ] Playlist selection and persistence
- [ ] Audio capture → backend → AudD → YouTube
- [ ] Floating bubble appears over other apps
- [ ] Bubble tap triggers recording
- [ ] Song added to YouTube playlist
- [ ] History screen shows results
- [ ] Notification "Identify Now" button works

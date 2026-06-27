# AutoPlaylist — Technical Design Document

**Version**: 1.0  
**Date**: 2026-06-27  
**Author**: AutoPlaylist Engineering Team

---

## 1. Problem Statement

When users watch Instagram Reels or YouTube Shorts, there is no frictionless way to save a background song to their YouTube playlist. Existing workflows require:
- Manually noting the song name
- Switching to YouTube Music / Spotify to search for it
- Adding it to a playlist manually

This takes ~2 minutes and interrupts the viewing experience. AutoPlaylist reduces this to a single tap with no interruption.

---

## 2. Goals

- **Primary**: Identify the song currently playing on the device with one tap
- **Primary**: Add the identified song to a user-specified YouTube playlist automatically
- **Primary**: Do not interrupt or close Instagram/YouTube during the process
- **Secondary**: Maintain a history of identified songs
- **Non-goal**: Build a music player or streaming service

---

## 3. System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Android Device                           │
│                                                                 │
│  ┌──────────────────┐         ┌──────────────────────────────┐  │
│  │  Instagram /     │         │    AutoPlaylist App           │  │
│  │  YouTube Shorts  │         │                               │  │
│  │                  │         │  ┌──────────────────────────┐ │  │
│  │  [song playing]  │         │  │  FloatingBubbleService   │ │  │
│  │                  │         │  │  (Java, SYSTEM_ALERT_    │ │  │
│  └──────────────────┘         │  │   WINDOW)                │ │  │
│           ↑                   │  │  [🎵 bubble on screen]   │ │  │
│     user watching             │  └────────────┬─────────────┘ │  │
│                               │               │ tap            │  │
│    ┌──────────────┐           │  ┌────────────▼─────────────┐ │  │
│    │ Microphone   │◄──────────┼──│  audioService.ts         │ │  │
│    └──────────────┘  record   │  │  (react-native-audio-    │ │  │
│                      5 sec    │  │   record)                │ │  │
│                               │  └────────────┬─────────────┘ │  │
│                               └───────────────┼───────────────┘  │
└───────────────────────────────────────────────┼─────────────────┘
                                                │ POST /api/recognize
                                                │ (multipart audio + JWT)
                                                ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Express.js Backend                         │
│                                                                 │
│  ┌──────────────┐   ┌──────────────┐   ┌──────────────────┐   │
│  │  auth.ts     │   │ recognize.ts  │   │  youtube.ts      │   │
│  │  (JWT verify)│   │  (main flow)  │   │  (playlists)     │   │
│  └──────────────┘   └──────┬───────┘   └──────────────────┘   │
│                            │                                     │
│              ┌─────────────┼─────────────┐                      │
│              │             │             │                       │
│         ┌────▼────┐  ┌─────▼───┐  ┌─────▼────┐                │
│         │  AudD   │  │YouTube  │  │Supabase  │                │
│         │ Service │  │Service  │  │Service   │                │
│         └────┬────┘  └─────┬───┘  └─────┬────┘                │
│              │             │             │                       │
└──────────────┼─────────────┼─────────────┼──────────────────────┘
               │             │             │
               ▼             ▼             ▼
          api.audd.io    YouTube       Supabase
                         Data API      PostgreSQL
                         v3
```

---

## 4. Component Details

### 4.1 Android Floating Bubble

**File**: `app/android/app/src/main/java/com/autoplaylist/FloatingBubbleService.java`

The floating bubble is implemented as an Android foreground service using `SYSTEM_ALERT_WINDOW`. This allows the bubble to appear on top of any app including Instagram and YouTube.

**Permission flow**:
```
1. App checks Settings.canDrawOverlays(context)
2. If false: opens ACTION_MANAGE_OVERLAY_PERMISSION intent for user to enable
3. Once granted: starts FloatingBubbleService
4. Service runs until app is killed or user disables via Settings screen
```

**Window setup**:
```java
WindowManager.LayoutParams params = new WindowManager.LayoutParams(
    WindowManager.LayoutParams.WRAP_CONTENT,
    WindowManager.LayoutParams.WRAP_CONTENT,
    WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,  // Android 8+
    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
    PixelFormat.TRANSLUCENT
);
params.gravity = Gravity.TOP | Gravity.LEFT;
params.x = 0;
params.y = 300;
windowManager.addView(bubbleView, params);
```

**Touch handling**: Supports both tap (trigger recognition) and drag (reposition bubble on screen).

**React Native Bridge** (`FloatingBubbleModule.java`):
```java
@ReactMethod
public void startBubble() { ... }

@ReactMethod
public void stopBubble() { ... }

// Emits to JS when bubble tapped
sendEvent(reactContext, "onBubbleTap", null);
```

**JS side** (`src/hooks/useFloatingBubble.ts`):
```typescript
DeviceEventEmitter.addListener('onBubbleTap', () => {
  audioService.captureAndIdentify();
});
```

### 4.2 Foreground Service & Notification

Uses `@notifee/react-native` to:
1. Create a notification channel (required Android 8+)
2. Show a persistent notification with title "AutoPlaylist Active"
3. Add an action button "Identify Now" that triggers audio capture
4. Start the foreground service type `microphone` (required Android 10+)

**Why foreground service**: Without it, Android kills the app within minutes when it's in the background. The foreground service + notification keeps it alive and allows microphone access.

### 4.3 Audio Recording

**Library**: `react-native-audio-record`

**Config**:
```typescript
AudioRecord.init({
  sampleRate: 44100,
  channels: 1,
  bitsPerSample: 16,
  audioSource: 6,         // MIC source
  wavFile: 'capture.wav'
});
```

**Recording flow**:
```typescript
AudioRecord.start();
await sleep(5000);
const audioFile = await AudioRecord.stop();
// audioFile is a path to the WAV file
```

**Why 5 seconds**: AudD documentation recommends 5-10 seconds for best accuracy. 5 seconds balances accuracy with wait time.

### 4.4 Music Recognition (AudD API)

**Endpoint**: `POST https://api.audd.io/`

**Request** (multipart/form-data):
```
api_token: <your-token>
file: <audio-file>
return: apple_music,spotify
```

**Response**:
```json
{
  "status": "success",
  "result": {
    "artist": "The Weeknd",
    "title": "Blinding Lights",
    "album": "After Hours",
    "release_date": "2019-11-29",
    "label": "Republic Records",
    "timecode": "00:01",
    "song_link": "https://lis.tn/BlindingLights",
    "apple_music": { ... },
    "spotify": { ... }
  }
}
```

**Error cases**:
- `result: null` → song not found in database
- Network timeout → retry once, then fail gracefully
- `status: "error"` → API error (quota exceeded, etc.)

### 4.5 YouTube Data API v3

**Authentication**: OAuth 2.0 with scopes:
- `https://www.googleapis.com/auth/youtube.force-ssl`

**Song Search** (`search.list`):
```
GET https://www.googleapis.com/youtube/v3/search
  ?part=snippet
  &q={title}+{artist}+topic
  &type=video
  &videoCategoryId=10   (Music category)
  &maxResults=1
  &key=...
Authorization: Bearer {access_token}
```

**Why "topic" in search**: YouTube auto-generates "Artist - Song Topic" channels for official audio. Searching for "topic" helps find the official audio version rather than covers.

**Add to Playlist** (`playlistItems.insert`):
```
POST https://www.googleapis.com/youtube/v3/playlistItems?part=snippet
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "snippet": {
    "playlistId": "PLxxxxxxxx",
    "resourceId": {
      "kind": "youtube#video",
      "videoId": "dQw4w9WgXcQ"
    }
  }
}
```

**Token refresh**: When `token_expiry < Date.now()`, call:
```
POST https://oauth2.googleapis.com/token
  grant_type=refresh_token
  client_id=...
  client_secret=...
  refresh_token=...
```

### 4.6 Authentication System

**Flow**:
```
Mobile App                    Backend                    Google
    │                            │                          │
    │──Google Sign-In──────────► │                          │
    │  (gets idToken +           │                          │
    │   serverAuthCode)          │                          │
    │                            │                          │
    │──POST /api/auth/google──►  │                          │
    │  {idToken,                 │──exchange code──────────►│
    │   serverAuthCode}          │                          │
    │                            │◄─ access_token ──────────│
    │                            │   refresh_token           │
    │                            │                          │
    │                            │──upsertUser(Supabase)    │
    │                            │                          │
    │◄─── JWT ───────────────────│                          │
    │                            │                          │
    │ (stores JWT in SecureStore)│                          │
```

**JWT payload**:
```json
{
  "sub": "user-uuid-from-supabase",
  "google_id": "1234567890",
  "email": "user@gmail.com",
  "iat": 1234567890,
  "exp": 1234567890  // 7 days
}
```

### 4.7 Backend API Specification

#### `POST /api/auth/google`
Request:
```json
{ "idToken": "...", "serverAuthCode": "..." }
```
Response (200):
```json
{ "token": "<JWT>", "user": { "id": "...", "email": "...", "displayName": "..." } }
```

#### `POST /api/recognize`
Request: `multipart/form-data` with `audio` field (WAV file)  
Headers: `Authorization: Bearer <JWT>`  
Response (200):
```json
{
  "success": true,
  "song": {
    "title": "Blinding Lights",
    "artist": "The Weeknd",
    "album": "After Hours",
    "artworkUrl": "https://...",
    "youtubeVideoId": "dQw4w9WgXcQ",
    "playlistItemId": "PLxxx_item_yyy"
  }
}
```
Response (404 — not found):
```json
{ "success": false, "error": "Song not recognized" }
```

#### `GET /api/youtube/playlists`
Response:
```json
{
  "playlists": [
    { "id": "PLxxxxxxxx", "title": "My Music", "thumbnailUrl": "...", "itemCount": 42 }
  ]
}
```

#### `POST /api/youtube/set-playlist`
Request:
```json
{ "playlistId": "PLxxxxxxxx", "playlistName": "My Music" }
```

#### `GET /api/history`
Response:
```json
{
  "history": [
    {
      "id": "uuid",
      "songTitle": "Blinding Lights",
      "artist": "The Weeknd",
      "artworkUrl": "...",
      "youtubeVideoId": "...",
      "status": "success",
      "createdAt": "2026-06-27T10:00:00Z"
    }
  ]
}
```

---

## 5. Database Schema

### `users` table

| Column | Type | Description |
|---|---|---|
| id | UUID PK | Internal user ID |
| google_id | TEXT UNIQUE | Google OAuth subject |
| email | TEXT | User's email |
| display_name | TEXT | Google display name |
| avatar_url | TEXT | Profile picture URL |
| access_token | TEXT | YouTube OAuth access token (encrypted at rest via Supabase) |
| refresh_token | TEXT | YouTube OAuth refresh token |
| token_expiry | BIGINT | Unix ms timestamp for access token expiry |
| target_playlist_id | TEXT | Selected YouTube playlist ID |
| target_playlist_name | TEXT | Playlist display name |
| created_at | TIMESTAMPTZ | Account creation time |
| updated_at | TIMESTAMPTZ | Last update time |

### `song_history` table

| Column | Type | Description |
|---|---|---|
| id | UUID PK | History entry ID |
| user_id | UUID FK → users | Owner |
| song_title | TEXT | Identified song title |
| artist | TEXT | Artist name |
| album | TEXT | Album name |
| artwork_url | TEXT | Album art URL |
| youtube_video_id | TEXT | YouTube video that was added |
| youtube_playlist_item_id | TEXT | ID of the playlist item created |
| status | TEXT | 'success', 'failed', 'not_found' |
| error_message | TEXT | Error detail if status ≠ success |
| created_at | TIMESTAMPTZ | When identification was attempted |

---

## 6. Security Considerations

- **API keys never in mobile app**: AudD token, YouTube API key, and Supabase service key are backend-only
- **JWT expiry**: 7-day tokens; refresh on each app open
- **YouTube token storage**: Stored in Supabase, encrypted at rest via Supabase's built-in encryption
- **Input validation**: Audio files validated for size (< 5MB) and MIME type before processing
- **Rate limiting**: 10 requests/minute per user on `/api/recognize` to prevent abuse
- **CORS**: Restricted to mobile app origin in production

---

## 7. Error Handling Strategy

| Scenario | Behavior |
|---|---|
| AudD song not found | Return 404, save history as 'not_found', show "Couldn't identify this song" |
| AudD API error | Return 503, retry once after 1s |
| YouTube search returns 0 results | Return 404, save as 'not_found' |
| YouTube playlist insert fails (auth) | Trigger token refresh, retry once |
| YouTube playlist insert fails (quota) | Return 429, show "YouTube quota exceeded" |
| Audio file too large | Reject with 413 before calling AudD |
| Microphone permission denied | Show settings prompt in app |
| No internet | Show offline toast, queue for retry |

---

## 8. iOS Limitations & Workaround

iOS does not allow arbitrary apps to record audio while another app is in the foreground. The iOS experience is therefore:

1. User sees "Identify Now" button in the app
2. User opens AutoPlaylist, taps the button
3. App records for 5 seconds (user can open Instagram/YouTube immediately after tapping — the recording continues in the brief background grace period)
4. Result appears as a notification

**Future iOS enhancement**: Investigate `AVAudioSession` `.ambient` category which may allow passive listening without interrupting other audio.

---

## 9. Performance Targets

| Metric | Target |
|---|---|
| Time from tap to "identifying..." feedback | < 300ms |
| Audio capture duration | 5 seconds |
| AudD API response time | < 3 seconds |
| YouTube search + insert | < 2 seconds |
| Total time from tap to "song added" notification | < 12 seconds |

---

## 10. Future Improvements

- **Spotify integration**: Also add to Spotify playlist
- **Apple Music integration**: iOS native playlist support
- **iOS Share Extension**: Process shared YouTube Short URLs directly
- **Multiple playlists**: Quick-select which playlist to add to
- **Offline queue**: Save unidentified songs when offline, process when connected
- **Duplicate detection**: Check if song is already in playlist before adding
- **Social sharing**: Share "I just added X to my playlist via AutoPlaylist"
- **Wearable trigger**: Use Android Wear / Apple Watch to trigger identification
- **Auto-identification**: Periodically check what's playing without manual tap

---

## 11. Open Source Dependencies

| Package | License | Purpose |
|---|---|---|
| react-native | MIT | Mobile framework |
| express | MIT | Backend framework |
| @supabase/supabase-js | MIT | Database client |
| @react-native-google-signin/google-signin | MIT | Google auth |
| react-native-audio-record | MIT | Audio recording |
| @notifee/react-native | Apache 2.0 | Notifications |
| jsonwebtoken | MIT | JWT auth |
| multer | MIT | File upload |
| axios | MIT | HTTP client |
| zustand | MIT | State management |
| react-native-permissions | MIT | Permission handling |

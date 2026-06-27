import { Router, Response } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { recognizeSong } from '../services/auddService';
import { searchSong, addToPlaylist, refreshAccessToken } from '../services/youtubeService';
import { getUserById, saveHistory } from '../services/supabaseService';

const router = Router();

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'audio/wav' || file.mimetype === 'audio/x-wav' || file.mimetype === 'audio/mpeg') {
      cb(null, true);
    } else {
      cb(new Error('Only WAV and MP3 audio files are accepted'));
    }
  },
});

const recognizeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  keyGenerator: (req) => (req as AuthenticatedRequest).user?.id ?? req.ip ?? 'unknown',
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many identification requests. Please wait a minute.' },
});

router.post(
  '/',
  authenticate,
  recognizeLimiter,
  upload.single('audio'),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    if (!req.file) {
      res.status(400).json({ error: 'Audio file is required' });
      return;
    }

    const userId = req.user!.id;

    try {
      const user = await getUserById(userId);
      if (!user) {
        res.status(401).json({ error: 'User not found' });
        return;
      }

      if (!user.target_playlist_id) {
        res.status(400).json({ error: 'No target playlist set. Please configure a playlist first.' });
        return;
      }

      // Step 1: Recognize the song
      const songResult = await recognizeSong(req.file.buffer, req.file.originalname || 'capture.wav');

      if (!songResult) {
        await saveHistory({
          userId,
          songTitle: 'Unknown',
          status: 'not_found',
          errorMessage: 'AudD could not identify the song',
        });
        res.status(404).json({ success: false, error: 'Song not recognized. Try recording in a quieter environment.' });
        return;
      }

      // Step 2: Ensure we have a valid YouTube access token
      let accessToken = user.access_token!;
      const now = Date.now();
      if (!user.token_expiry || user.token_expiry < now + 60000) {
        if (!user.refresh_token) {
          res.status(401).json({ error: 'YouTube authorization expired. Please sign in again.' });
          return;
        }
        accessToken = await refreshAccessToken(user.refresh_token, userId);
      }

      // Step 3: Find the song on YouTube
      const videoId = await searchSong(songResult.title, songResult.artist, accessToken);

      if (!videoId) {
        await saveHistory({
          userId,
          songTitle: songResult.title,
          artist: songResult.artist,
          album: songResult.album,
          artworkUrl: songResult.artworkUrl ?? undefined,
          status: 'not_found',
          errorMessage: 'Song identified but not found on YouTube',
        });
        res.status(404).json({
          success: false,
          error: 'Song identified but could not find it on YouTube',
          song: { title: songResult.title, artist: songResult.artist },
        });
        return;
      }

      // Step 4: Add to playlist
      const playlistItemId = await addToPlaylist(videoId, user.target_playlist_id, accessToken);

      await saveHistory({
        userId,
        songTitle: songResult.title,
        artist: songResult.artist,
        album: songResult.album,
        artworkUrl: songResult.artworkUrl ?? undefined,
        youtubeVideoId: videoId,
        youtubePlaylistItemId: playlistItemId,
        status: 'success',
      });

      res.json({
        success: true,
        song: {
          title: songResult.title,
          artist: songResult.artist,
          album: songResult.album,
          artworkUrl: songResult.artworkUrl,
          youtubeVideoId: videoId,
          playlistItemId,
          playlistName: user.target_playlist_name,
        },
      });
    } catch (err) {
      console.error('[Recognize] Error:', err);

      await saveHistory({
        userId,
        songTitle: 'Unknown',
        status: 'failed',
        errorMessage: err instanceof Error ? err.message : 'Unknown error',
      }).catch(() => {}); // don't throw if history save fails

      res.status(500).json({ success: false, error: 'Recognition failed. Please try again.' });
    }
  }
);

export default router;

import { Router, Response } from 'express';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { getUserById, updateUserPlaylist } from '../services/supabaseService';
import { getUserPlaylists, refreshAccessToken } from '../services/youtubeService';

const router = Router();

router.get('/playlists', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const user = await getUserById(req.user!.id);
    if (!user || !user.access_token) {
      res.status(401).json({ error: 'YouTube not authorized' });
      return;
    }

    let accessToken = user.access_token;
    const now = Date.now();
    if (!user.token_expiry || user.token_expiry < now + 60000) {
      if (!user.refresh_token) {
        res.status(401).json({ error: 'YouTube authorization expired. Please sign in again.' });
        return;
      }
      accessToken = await refreshAccessToken(user.refresh_token, user.id);
    }

    const playlists = await getUserPlaylists(accessToken);
    res.json({ playlists });
  } catch (err) {
    console.error('[YouTube] Get playlists error:', err);
    res.status(500).json({ error: 'Failed to fetch playlists' });
  }
});

router.post('/set-playlist', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { playlistId, playlistName } = req.body;

  if (!playlistId || !playlistName) {
    res.status(400).json({ error: 'playlistId and playlistName are required' });
    return;
  }

  try {
    await updateUserPlaylist(req.user!.id, playlistId, playlistName);
    res.json({ success: true, playlistId, playlistName });
  } catch (err) {
    console.error('[YouTube] Set playlist error:', err);
    res.status(500).json({ error: 'Failed to update playlist' });
  }
});

export default router;

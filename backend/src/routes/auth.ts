import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { upsertUser, getUserById, updateUserTokens } from '../services/supabaseService';
import { exchangeAuthCode, getGoogleUserInfo, refreshAccessToken } from '../services/youtubeService';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

router.post('/google', async (req: Request, res: Response): Promise<void> => {
  const { idToken, serverAuthCode } = req.body;

  if (!idToken || !serverAuthCode) {
    res.status(400).json({ error: 'idToken and serverAuthCode are required' });
    return;
  }

  try {
    const clientId = process.env.GOOGLE_CLIENT_ID!;
    const client = new OAuth2Client(clientId);

    const ticket = await client.verifyIdToken({
      idToken,
      audience: clientId,
    });
    const googlePayload = ticket.getPayload();
    if (!googlePayload) {
      res.status(401).json({ error: 'Invalid Google ID token' });
      return;
    }

    const tokens = await exchangeAuthCode(serverAuthCode);

    const userInfo = await getGoogleUserInfo(tokens.accessToken);

    const user = await upsertUser({
      googleId: userInfo.googleId,
      email: userInfo.email,
      displayName: userInfo.displayName,
      avatarUrl: userInfo.avatarUrl,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      tokenExpiry: tokens.tokenExpiry,
    });

    const jwtSecret = process.env.JWT_SECRET!;
    const appToken = jwt.sign(
      { sub: user.id, google_id: user.google_id, email: user.email },
      jwtSecret,
      { expiresIn: '7d' }
    );

    res.json({
      token: appToken,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.display_name,
        avatarUrl: user.avatar_url,
        targetPlaylistId: user.target_playlist_id,
        targetPlaylistName: user.target_playlist_name,
      },
    });
  } catch (err) {
    console.error('[Auth] Google auth error:', err);
    res.status(500).json({ error: 'Authentication failed' });
  }
});

router.post('/refresh', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const user = await getUserById(req.user!.id);
    if (!user || !user.refresh_token) {
      res.status(401).json({ error: 'No refresh token available' });
      return;
    }

    const now = Date.now();
    if (user.token_expiry && user.token_expiry > now + 60000) {
      res.json({ message: 'Token still valid', expiry: user.token_expiry });
      return;
    }

    const newAccessToken = await refreshAccessToken(user.refresh_token, user.id);
    res.json({ message: 'Token refreshed', accessToken: newAccessToken });
  } catch (err) {
    console.error('[Auth] Refresh error:', err);
    res.status(500).json({ error: 'Token refresh failed' });
  }
});

export default router;

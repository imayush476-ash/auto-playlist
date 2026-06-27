import axios from 'axios';
import { updateUserTokens } from './supabaseService';

const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';

export interface YouTubePlaylist {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string | null;
  itemCount: number;
}

export async function refreshAccessToken(
  refreshToken: string,
  userId: string
): Promise<string> {
  const clientId = process.env.GOOGLE_CLIENT_ID!;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET!;

  const response = await axios.post(GOOGLE_TOKEN_URL, null, {
    params: {
      grant_type: 'refresh_token',
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
    },
  });

  const { access_token, expires_in } = response.data;
  const expiry = Date.now() + expires_in * 1000;

  await updateUserTokens(userId, access_token, expiry);

  return access_token;
}

export async function exchangeAuthCode(serverAuthCode: string): Promise<{
  accessToken: string;
  refreshToken: string;
  tokenExpiry: number;
}> {
  const clientId = process.env.GOOGLE_CLIENT_ID!;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET!;

  const response = await axios.post(GOOGLE_TOKEN_URL, null, {
    params: {
      grant_type: 'authorization_code',
      client_id: clientId,
      client_secret: clientSecret,
      code: serverAuthCode,
      redirect_uri: 'postmessage',
    },
  });

  const { access_token, refresh_token, expires_in } = response.data;
  return {
    accessToken: access_token,
    refreshToken: refresh_token,
    tokenExpiry: Date.now() + expires_in * 1000,
  };
}

export async function getUserPlaylists(accessToken: string): Promise<YouTubePlaylist[]> {
  const response = await axios.get(`${YOUTUBE_API_BASE}/playlists`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    params: {
      part: 'snippet,contentDetails',
      mine: true,
      maxResults: 50,
    },
  });

  return (response.data.items ?? []).map((item: any) => ({
    id: item.id,
    title: item.snippet.title,
    description: item.snippet.description,
    thumbnailUrl: item.snippet.thumbnails?.default?.url ?? null,
    itemCount: item.contentDetails?.itemCount ?? 0,
  }));
}

export async function searchSong(
  title: string,
  artist: string,
  accessToken: string
): Promise<string | null> {
  // Search for "Artist - Title Topic" to find official audio channels
  const query = `${title} ${artist} topic`;

  const response = await axios.get(`${YOUTUBE_API_BASE}/search`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    params: {
      part: 'snippet',
      q: query,
      type: 'video',
      videoCategoryId: '10', // Music category
      maxResults: 5,
    },
  });

  const items: any[] = response.data.items ?? [];
  if (items.length === 0) return null;

  // Prefer "Topic" channel videos (official audio)
  const topicVideo = items.find((item) =>
    item.snippet.channelTitle?.includes('- Topic')
  );

  if (topicVideo) return topicVideo.id.videoId;
  return items[0].id.videoId ?? null;
}

export async function addToPlaylist(
  videoId: string,
  playlistId: string,
  accessToken: string
): Promise<string> {
  const response = await axios.post(
    `${YOUTUBE_API_BASE}/playlistItems`,
    {
      snippet: {
        playlistId,
        resourceId: {
          kind: 'youtube#video',
          videoId,
        },
      },
    },
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      params: { part: 'snippet' },
    }
  );

  return response.data.id as string;
}

export async function getGoogleUserInfo(accessToken: string): Promise<{
  googleId: string;
  email: string;
  displayName: string;
  avatarUrl: string;
}> {
  const response = await axios.get('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  return {
    googleId: response.data.id,
    email: response.data.email,
    displayName: response.data.name,
    avatarUrl: response.data.picture,
  };
}

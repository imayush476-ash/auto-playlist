import axios, { AxiosInstance } from 'axios';
import { API_BASE_URL } from '../utils/constants';
import { useStore } from '../store/useStore';

let apiInstance: AxiosInstance | null = null;

function getApi(): AxiosInstance {
  if (!apiInstance) {
    apiInstance = axios.create({ baseURL: API_BASE_URL, timeout: 30000 });

    apiInstance.interceptors.request.use((config) => {
      const token = useStore.getState().authToken;
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });

    apiInstance.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          useStore.getState().clearAuth();
        }
        return Promise.reject(error);
      }
    );
  }
  return apiInstance;
}

export interface AuthResponse {
  token: string;
  user: {
    id: string;
    email: string;
    displayName: string;
    avatarUrl: string;
    targetPlaylistId: string | null;
    targetPlaylistName: string | null;
  };
}

export interface RecognizeResponse {
  success: boolean;
  song?: {
    title: string;
    artist: string;
    album: string;
    artworkUrl: string | null;
    youtubeVideoId: string;
    playlistItemId: string;
    playlistName: string;
  };
  error?: string;
}

export interface Playlist {
  id: string;
  title: string;
  thumbnailUrl: string | null;
  itemCount: number;
}

export const authApi = {
  googleSignIn: async (idToken: string, serverAuthCode: string): Promise<AuthResponse> => {
    const res = await getApi().post('/api/auth/google', { idToken, serverAuthCode });
    return res.data;
  },
};

export const recognizeApi = {
  identify: async (audioFilePath: string): Promise<RecognizeResponse> => {
    const formData = new FormData();
    formData.append('audio', {
      uri: `file://${audioFilePath}`,
      name: 'capture.wav',
      type: 'audio/wav',
    } as any);

    const res = await getApi().post('/api/recognize', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 30000,
    });
    return res.data;
  },
};

export const youtubeApi = {
  getPlaylists: async (): Promise<Playlist[]> => {
    const res = await getApi().get('/api/youtube/playlists');
    return res.data.playlists;
  },

  setPlaylist: async (playlistId: string, playlistName: string): Promise<void> => {
    await getApi().post('/api/youtube/set-playlist', { playlistId, playlistName });
  },
};

export const historyApi = {
  getHistory: async () => {
    const res = await getApi().get('/api/history');
    return res.data.history;
  },

  deleteEntry: async (id: string): Promise<void> => {
    await getApi().delete(`/api/history/${id}`);
  },
};

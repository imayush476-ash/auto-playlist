import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../utils/constants';

export interface User {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string;
  targetPlaylistId: string | null;
  targetPlaylistName: string | null;
}

export interface SongEntry {
  id: string;
  songTitle: string;
  artist: string | null;
  album: string | null;
  artworkUrl: string | null;
  youtubeVideoId: string | null;
  status: 'success' | 'failed' | 'not_found';
  createdAt: string;
}

interface AppState {
  // Auth
  authToken: string | null;
  user: User | null;
  isAuthenticated: boolean;

  // UI
  isCapturing: boolean;
  isBubbleActive: boolean;

  // History
  history: SongEntry[];

  // Actions
  setAuth: (token: string, user: User) => Promise<void>;
  clearAuth: () => Promise<void>;
  loadPersistedAuth: () => Promise<void>;
  setUser: (user: User) => void;
  setIsCapturing: (value: boolean) => void;
  setIsBubbleActive: (value: boolean) => void;
  setHistory: (history: SongEntry[]) => void;
  addHistoryEntry: (entry: SongEntry) => void;
  removeHistoryEntry: (id: string) => void;
}

export const useStore = create<AppState>((set, get) => ({
  authToken: null,
  user: null,
  isAuthenticated: false,
  isCapturing: false,
  isBubbleActive: false,
  history: [],

  setAuth: async (token, user) => {
    await AsyncStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, token);
    await AsyncStorage.setItem(STORAGE_KEYS.USER_DATA, JSON.stringify(user));
    set({ authToken: token, user, isAuthenticated: true });
  },

  clearAuth: async () => {
    await AsyncStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
    await AsyncStorage.removeItem(STORAGE_KEYS.USER_DATA);
    set({ authToken: null, user: null, isAuthenticated: false, history: [] });
  },

  loadPersistedAuth: async () => {
    const token = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
    const userJson = await AsyncStorage.getItem(STORAGE_KEYS.USER_DATA);
    if (token && userJson) {
      const user = JSON.parse(userJson) as User;
      set({ authToken: token, user, isAuthenticated: true });
    }
  },

  setUser: (user) => set({ user }),

  setIsCapturing: (value) => set({ isCapturing: value }),

  setIsBubbleActive: (value) => set({ isBubbleActive: value }),

  setHistory: (history) => set({ history }),

  addHistoryEntry: (entry) =>
    set((state) => ({ history: [entry, ...state.history] })),

  removeHistoryEntry: (id) =>
    set((state) => ({ history: state.history.filter((e) => e.id !== id) })),
}));

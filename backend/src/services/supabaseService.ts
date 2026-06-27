import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY!;

export const supabase = createClient(supabaseUrl, supabaseServiceKey);

export interface User {
  id: string;
  google_id: string;
  email: string | null;
  display_name: string | null;
  avatar_url: string | null;
  access_token: string | null;
  refresh_token: string | null;
  token_expiry: number | null;
  target_playlist_id: string | null;
  target_playlist_name: string | null;
}

export interface SongHistoryEntry {
  id: string;
  user_id: string;
  song_title: string;
  artist: string | null;
  album: string | null;
  artwork_url: string | null;
  youtube_video_id: string | null;
  youtube_playlist_item_id: string | null;
  status: 'success' | 'failed' | 'not_found';
  error_message: string | null;
  created_at: string;
}

export async function upsertUser(params: {
  googleId: string;
  email: string;
  displayName: string;
  avatarUrl: string;
  accessToken: string;
  refreshToken: string;
  tokenExpiry: number;
}): Promise<User> {
  const { data, error } = await supabase
    .from('users')
    .upsert(
      {
        google_id: params.googleId,
        email: params.email,
        display_name: params.displayName,
        avatar_url: params.avatarUrl,
        access_token: params.accessToken,
        refresh_token: params.refreshToken,
        token_expiry: params.tokenExpiry,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'google_id' }
    )
    .select()
    .single();

  if (error) throw new Error(`Supabase upsertUser error: ${error.message}`);
  return data as User;
}

export async function getUserById(id: string): Promise<User | null> {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('id', id)
    .single();

  if (error) return null;
  return data as User;
}

export async function updateUserTokens(
  userId: string,
  accessToken: string,
  tokenExpiry: number
): Promise<void> {
  const { error } = await supabase
    .from('users')
    .update({ access_token: accessToken, token_expiry: tokenExpiry, updated_at: new Date().toISOString() })
    .eq('id', userId);

  if (error) throw new Error(`Supabase updateUserTokens error: ${error.message}`);
}

export async function updateUserPlaylist(
  userId: string,
  playlistId: string,
  playlistName: string
): Promise<void> {
  const { error } = await supabase
    .from('users')
    .update({
      target_playlist_id: playlistId,
      target_playlist_name: playlistName,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId);

  if (error) throw new Error(`Supabase updateUserPlaylist error: ${error.message}`);
}

export async function saveHistory(params: {
  userId: string;
  songTitle: string;
  artist?: string;
  album?: string;
  artworkUrl?: string;
  youtubeVideoId?: string;
  youtubePlaylistItemId?: string;
  status: 'success' | 'failed' | 'not_found';
  errorMessage?: string;
}): Promise<SongHistoryEntry> {
  const { data, error } = await supabase
    .from('song_history')
    .insert({
      user_id: params.userId,
      song_title: params.songTitle,
      artist: params.artist ?? null,
      album: params.album ?? null,
      artwork_url: params.artworkUrl ?? null,
      youtube_video_id: params.youtubeVideoId ?? null,
      youtube_playlist_item_id: params.youtubePlaylistItemId ?? null,
      status: params.status,
      error_message: params.errorMessage ?? null,
    })
    .select()
    .single();

  if (error) throw new Error(`Supabase saveHistory error: ${error.message}`);
  return data as SongHistoryEntry;
}

export async function getHistory(userId: string, limit = 50): Promise<SongHistoryEntry[]> {
  const { data, error } = await supabase
    .from('song_history')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw new Error(`Supabase getHistory error: ${error.message}`);
  return (data ?? []) as SongHistoryEntry[];
}

export async function deleteHistoryEntry(id: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('song_history')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);

  if (error) throw new Error(`Supabase deleteHistoryEntry error: ${error.message}`);
}

-- AutoPlaylist Supabase Schema
-- Run this in your Supabase SQL Editor before starting the backend

-- Users table: stores Google auth info and YouTube tokens
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  google_id TEXT UNIQUE NOT NULL,
  email TEXT,
  display_name TEXT,
  avatar_url TEXT,
  access_token TEXT,          -- YouTube OAuth access token
  refresh_token TEXT,         -- YouTube OAuth refresh token (long-lived)
  token_expiry BIGINT,        -- Unix ms timestamp when access_token expires
  target_playlist_id TEXT,    -- YouTube playlist ID to add songs to
  target_playlist_name TEXT,  -- Human-readable playlist name
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Song history: every identification attempt
CREATE TABLE IF NOT EXISTS song_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  song_title TEXT NOT NULL,
  artist TEXT,
  album TEXT,
  artwork_url TEXT,
  youtube_video_id TEXT,
  youtube_playlist_item_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('success', 'failed', 'not_found', 'pending')),
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for fast history lookups per user
CREATE INDEX IF NOT EXISTS idx_song_history_user_created
  ON song_history(user_id, created_at DESC);

-- Enable Row Level Security
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE song_history ENABLE ROW LEVEL SECURITY;

-- Service role (used by backend) bypasses RLS automatically
-- No additional policies needed for server-side usage with service_role key

-- Optional: Grant anon role read on nothing (all access through backend only)
-- This ensures data is only accessible via our authenticated backend API

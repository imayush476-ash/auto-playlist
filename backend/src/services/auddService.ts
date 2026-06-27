import axios from 'axios';
import FormData from 'form-data';

export interface AuddResult {
  title: string;
  artist: string;
  album: string;
  releaseDate: string;
  artworkUrl: string | null;
}

export async function recognizeSong(audioBuffer: Buffer, fileName: string): Promise<AuddResult | null> {
  const apiToken = process.env.AUDD_API_TOKEN;
  if (!apiToken) throw new Error('AUDD_API_TOKEN not configured');

  const form = new FormData();
  form.append('api_token', apiToken);
  form.append('return', 'apple_music,spotify');
  form.append('file', audioBuffer, {
    filename: fileName,
    contentType: 'audio/wav',
  });

  const response = await axios.post('https://api.audd.io/', form, {
    headers: form.getHeaders(),
    timeout: 15000,
  });

  const { status, result } = response.data;

  if (status !== 'success' || !result) {
    return null;
  }

  // Try to get artwork from apple_music or spotify
  let artworkUrl: string | null = null;
  if (result.apple_music?.artwork?.url) {
    artworkUrl = result.apple_music.artwork.url
      .replace('{w}', '300')
      .replace('{h}', '300');
  } else if (result.spotify?.album?.images?.[0]?.url) {
    artworkUrl = result.spotify.album.images[0].url;
  }

  return {
    title: result.title,
    artist: result.artist,
    album: result.album ?? '',
    releaseDate: result.release_date ?? '',
    artworkUrl,
  };
}

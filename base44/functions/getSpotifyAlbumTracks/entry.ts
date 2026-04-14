import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

async function refreshTokenIfNeeded(base44) {
  const { data } = await base44.functions.invoke('refreshSpotifyToken');
  return data.access_token;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user || !user.spotify_connected) {
      return Response.json({ error: 'Spotify not connected' }, { status: 401 });
    }

    const { album_id } = await req.json();
    let accessToken = user.spotify_access_token;

    let response = await fetch(
      `https://api.spotify.com/v1/albums/${album_id}`,
      {
        headers: { 'Authorization': `Bearer ${accessToken}` }
      }
    );

    // Refresh token if needed
    if (response.status === 401) {
      accessToken = await refreshTokenIfNeeded(base44);
      response = await fetch(
        `https://api.spotify.com/v1/albums/${album_id}`,
        {
          headers: { 'Authorization': `Bearer ${accessToken}` }
        }
      );
    }

    if (!response.ok) {
      return Response.json({ error: 'Failed to get album' }, { status: 400 });
    }

    const album = await response.json();
    
    const tracks = album.tracks.items.map((track, index) => ({
      number: index + 1,
      title: track.name,
      duration: `${Math.floor(track.duration_ms / 60000)}:${String(Math.floor((track.duration_ms % 60000) / 1000)).padStart(2, '0')}`
    }));

    const track_uris = album.tracks.items.map(track => track.uri);

    return Response.json({ tracks, track_uris });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
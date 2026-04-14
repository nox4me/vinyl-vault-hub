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

    let accessToken = user.spotify_access_token;

    // Test token
    let testResponse = await fetch('https://api.spotify.com/v1/me', {
      headers: { 'Authorization': `Bearer ${accessToken}` }
    });

    if (testResponse.status === 401) {
      accessToken = await refreshTokenIfNeeded(base44);
    }

    // Get user's playlists
    const response = await fetch('https://api.spotify.com/v1/me/playlists?limit=50', {
      headers: { 'Authorization': `Bearer ${accessToken}` }
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Spotify API error:', response.status, errorText);
      return Response.json({ 
        error: 'Failed to fetch playlists', 
        details: errorText,
        status: response.status
      }, { status: 400 });
    }

    const data = await response.json();
    
    const playlists = data.items.map(p => ({
      id: p.id,
      name: p.name,
      tracks_count: p.tracks.total,
      url: p.external_urls.spotify
    }));

    return Response.json({ playlists });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
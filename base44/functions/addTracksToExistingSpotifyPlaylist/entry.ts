import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

async function refreshTokenIfNeeded(base44, user) {
  const { data } = await base44.functions.invoke('refreshSpotifyToken');
  return data.access_token;
}

async function searchTrack(accessToken, artist, track) {
  try {
    // Strategy 1: Specific search
    let query = `artist:${artist} track:${track}`;
    let response = await fetch(
      `https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=track&limit=3`,
      { headers: { 'Authorization': `Bearer ${accessToken}` } }
    );
    
    if (response.ok) {
      const data = await response.json();
      if (data.tracks?.items?.[0]?.uri) {
        return data.tracks.items[0].uri;
      }
    }
    
    // Strategy 2: Simple search
    query = `${artist} ${track}`;
    response = await fetch(
      `https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=track&limit=3`,
      { headers: { 'Authorization': `Bearer ${accessToken}` } }
    );
    
    if (response.ok) {
      const data = await response.json();
      if (data.tracks?.items?.[0]?.uri) {
        return data.tracks.items[0].uri;
      }
    }
    
    return null;
  } catch (err) {
    console.error('Search error:', err);
    return null;
  }
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user || !user.spotify_connected) {
      return Response.json({ error: 'Spotify not connected' }, { status: 401 });
    }

    const { playlist_id, tracks } = await req.json();
    
    if (!playlist_id) {
      return Response.json({ error: 'Missing playlist_id' }, { status: 400 });
    }

    let accessToken = user.spotify_access_token;

    // Test token
    let testResponse = await fetch('https://api.spotify.com/v1/me', {
      headers: { 'Authorization': `Bearer ${accessToken}` }
    });

    if (testResponse.status === 401) {
      accessToken = await refreshTokenIfNeeded(base44, user);
    }

    // Search and add tracks one by one
    const results = [];
    for (const track of tracks) {
      const uri = await searchTrack(accessToken, track.artist, track.track);
      
      if (uri) {
        // Add track immediately
        const addResponse = await fetch(
          `https://api.spotify.com/v1/playlists/${playlist_id}/tracks`,
          {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${accessToken}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ uris: [uri] })
          }
        );
        
        if (addResponse.ok) {
          results.push({ track: track.track, artist: track.artist, added: true });
        } else {
          results.push({ track: track.track, artist: track.artist, added: false, error: 'Failed to add' });
        }
      } else {
        results.push({ track: track.track, artist: track.artist, added: false, error: 'Not found' });
      }
      
      // Small delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    const addedCount = results.filter(r => r.added).length;
    
    return Response.json({
      success: true,
      tracks_added: addedCount,
      tracks_requested: tracks.length,
      results
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
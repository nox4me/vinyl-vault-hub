import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

async function getValidAccessToken(base44, user) {
  // Try current token first
  let accessToken = user.spotify_access_token;

  const testRes = await fetch('https://api.spotify.com/v1/me', {
    headers: { 'Authorization': `Bearer ${accessToken}` }
  });

  if (testRes.status === 401) {
    // Refresh token
    const CLIENT_ID = Deno.env.get("SPOTIFY_CLIENT_ID");
    const CLIENT_SECRET = Deno.env.get("SPOTIFY_CLIENT_SECRET");

    const tokenResponse = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': 'Basic ' + btoa(`${CLIENT_ID}:${CLIENT_SECRET}`)
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: user.spotify_refresh_token
      })
    });

    if (!tokenResponse.ok) {
      throw new Error('Failed to refresh Spotify token. Please reconnect Spotify in Settings.');
    }

    const tokens = await tokenResponse.json();
    accessToken = tokens.access_token;
    await base44.auth.updateMe({ spotify_access_token: accessToken });
  }

  return accessToken;
}

async function searchTrack(accessToken, artist, track) {
  const query = `artist:${artist} track:${track}`;
  const response = await fetch(
    `https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=track&limit=1`,
    { headers: { 'Authorization': `Bearer ${accessToken}` } }
  );
  if (!response.ok) return null;
  const data = await response.json();
  return data.tracks?.items?.[0]?.uri || null;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user || !user.spotify_connected) {
      return Response.json({ error: 'Spotify not connected' }, { status: 401 });
    }

    const { name, description, tracks } = await req.json();

    const accessToken = await getValidAccessToken(base44, user);

    // Get Spotify user profile
    const profileResponse = await fetch('https://api.spotify.com/v1/me', {
      headers: { 'Authorization': `Bearer ${accessToken}` }
    });

    if (!profileResponse.ok) {
      return Response.json({ error: 'Failed to get Spotify profile' }, { status: 400 });
    }

    const profile = await profileResponse.json();

    // Create playlist
    const createResponse = await fetch(
      `https://api.spotify.com/v1/users/${profile.id}/playlists`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ name, description: description || '', public: false })
      }
    );

    if (!createResponse.ok) {
      const err = await createResponse.text();
      if (createResponse.status === 403) {
        return Response.json({
          error: 'אין הרשאה ליצור פלייליסט. נא להתנתק ולהתחבר מחדש ל-Spotify בהגדרות.',
          reconnect_required: true
        }, { status: 403 });
      }
      return Response.json({ error: 'Failed to create playlist: ' + err }, { status: 400 });
    }

    const playlist = await createResponse.json();

    // Search and add tracks (in batches of 100)
    const trackUris = [];
    for (const track of tracks) {
      const uri = await searchTrack(accessToken, track.artist, track.track || track.title);
      if (uri) trackUris.push(uri);
    }

    // Add tracks in batches of 100
    for (let i = 0; i < trackUris.length; i += 100) {
      const batch = trackUris.slice(i, i + 100);
      await fetch(`https://api.spotify.com/v1/playlists/${playlist.id}/tracks`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ uris: batch })
      });
    }

    return Response.json({
      playlist_url: playlist.external_urls.spotify,
      playlist_id: playlist.id,
      tracks_added: trackUris.length,
      tracks_requested: tracks.length
    });

  } catch (error) {
    console.error('createSpotifyPlaylist error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});
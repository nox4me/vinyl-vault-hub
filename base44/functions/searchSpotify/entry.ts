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

    const { query, artist, title, track_title, track_artist } = await req.json();
    let accessToken = user.spotify_access_token;

    // Build smart query based on context
    let spotifyQuery = query;
    if (title || artist) {
      const isVariousArtists = !artist || artist.toLowerCase().includes('various');
      if (track_title && track_artist) {
        // Specific track: search by track title + track artist
        spotifyQuery = `track:${track_title} artist:${track_artist}`;
      } else if (isVariousArtists) {
        // Various Artists: search only by album title
        spotifyQuery = `album:${title}`;
      } else {
        // Normal: artist + album
        spotifyQuery = `album:${title} artist:${artist}`;
      }
    }

    let response = await fetch(
      `https://api.spotify.com/v1/search?q=${encodeURIComponent(spotifyQuery)}&type=album&limit=20`,
      {
        headers: { 'Authorization': `Bearer ${accessToken}` }
      }
    );

    // Refresh token if needed
    if (response.status === 401) {
      accessToken = await refreshTokenIfNeeded(base44);
      response = await fetch(
        `https://api.spotify.com/v1/search?q=${encodeURIComponent(spotifyQuery)}&type=album&limit=20`,
        {
          headers: { 'Authorization': `Bearer ${accessToken}` }
        }
      );
    }

    if (!response.ok) {
      return Response.json({ error: 'Search failed' }, { status: 400 });
    }

    const data = await response.json();
    
    const albums = data.albums.items.map(album => ({
      id: album.id,
      title: album.name,
      artist: album.artists[0]?.name,
      year: album.release_date ? new Date(album.release_date).getFullYear() : null,
      cover_image: album.images[0]?.url,
      spotify_url: album.external_urls.spotify,
      total_tracks: album.total_tracks
    }));

    return Response.json({ albums });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
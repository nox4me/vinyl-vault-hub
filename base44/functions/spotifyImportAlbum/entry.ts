import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

async function getClientToken() {
  const clientId = Deno.env.get('SPOTIFY_CLIENT_ID');
  const clientSecret = Deno.env.get('SPOTIFY_CLIENT_SECRET');
  const creds = btoa(`${clientId}:${clientSecret}`);

  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${creds}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: 'grant_type=client_credentials'
  });

  const data = await res.json();
  return data.access_token;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { spotify_url } = await req.json();

    // Extract album ID from URL
    // Supports: https://open.spotify.com/album/ALBUM_ID or spotify:album:ALBUM_ID
    let albumId = null;
    const urlMatch = spotify_url.match(/album\/([a-zA-Z0-9]+)/);
    if (urlMatch) albumId = urlMatch[1];
    
    if (!albumId) {
      return Response.json({ error: 'קישור Spotify לא תקין' }, { status: 400 });
    }

    const token = await getClientToken();

    const albumRes = await fetch(`https://api.spotify.com/v1/albums/${albumId}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    if (!albumRes.ok) {
      return Response.json({ error: 'לא נמצא אלבום' }, { status: 404 });
    }

    const album = await albumRes.json();

    const tracks = album.tracks.items.map((track, index) => ({
      number: index + 1,
      title: track.name,
      duration: `${Math.floor(track.duration_ms / 60000)}:${String(Math.floor((track.duration_ms % 60000) / 1000)).padStart(2, '0')}`,
      side: index < Math.ceil(album.tracks.total / 2) ? 'A' : 'B',
      artist: track.artists.map(a => a.name).join(', ') !== album.artists[0]?.name
        ? track.artists.map(a => a.name).join(', ')
        : ''
    }));

    return Response.json({
      title: album.name,
      artist: album.artists.map(a => a.name).join(', '),
      year: album.release_date ? parseInt(album.release_date.substring(0, 4)) : null,
      label: album.label || '',
      cover_image: album.images?.[0]?.url || '',
      spotify_url: album.external_urls?.spotify || spotify_url,
      tracks,
      total_tracks: album.total_tracks,
      genres: album.genres || []
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
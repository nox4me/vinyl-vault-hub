import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { title, artist, year, cover_image, spotify_url, tracks, spotify_track_ids } = await req.json();

    // 1. Create the record in the collection
    const record = await base44.entities.Record.create({
      title,
      artist,
      year,
      cover_image,
      spotify_url,
      tracks: tracks || [],
      in_collection: true
    });

    // 2. Add tracks to Spotify playlist
    let playlistUrl = null;
    if (spotify_track_ids && spotify_track_ids.length > 0) {
      const accessToken = await base44.asServiceRole.connectors.getAccessToken('spotify');
      
      // Create playlist
      const playlistResponse = await fetch('https://api.spotify.com/v1/me/playlists', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: `${artist} - ${title}`,
          description: `Added from VinylVault collection`,
          public: false
        })
      });

      if (!playlistResponse.ok) {
        throw new Error('Failed to create Spotify playlist');
      }

      const playlist = await playlistResponse.json();
      playlistUrl = playlist.external_urls.spotify;

      // Add tracks to playlist
      const addTracksResponse = await fetch(
        `https://api.spotify.com/v1/playlists/${playlist.id}/tracks`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            uris: spotify_track_ids
          })
        }
      );

      if (!addTracksResponse.ok) {
        console.error('Failed to add tracks to Spotify playlist');
      }
    }

    return Response.json({
      success: true,
      record_id: record.id,
      playlist_url: playlistUrl
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
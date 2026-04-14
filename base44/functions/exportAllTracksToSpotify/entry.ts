import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!user.spotify_access_token) {
      return Response.json({ error: 'Spotify not connected' }, { status: 400 });
    }

    // Get all records
    const records = await base44.entities.Record.filter({ created_by: user.email });

    // Collect all tracks with their record info
    const allTracks = [];
    for (const record of records) {
      if (record.tracks && record.tracks.length > 0) {
        record.tracks.forEach(track => {
          allTracks.push({
            title: track.title,
            artist: record.artist,
            record: record.title
          });
        });
      }
    }

    if (allTracks.length === 0) {
      return Response.json({ error: 'No tracks found in collection' }, { status: 400 });
    }

    // Create playlist
    const playlistResponse = await fetch('https://api.spotify.com/v1/me/playlists', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${user.spotify_access_token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        name: 'My Vinyl Collection',
        description: `Created from VinylVault - ${allTracks.length} tracks from ${records.length} records`,
        public: false
      })
    });

    const playlist = await playlistResponse.json();

    if (!playlist.id) {
      return Response.json({ error: 'Failed to create playlist' }, { status: 400 });
    }

    // Search for each track on Spotify and add to playlist
    const spotifyTrackUris = [];

    for (const track of allTracks) {
      const query = encodeURIComponent(`${track.title} ${track.artist}`);
      const searchResponse = await fetch(`https://api.spotify.com/v1/search?q=${query}&type=track&limit=1`, {
        headers: {
          'Authorization': `Bearer ${user.spotify_access_token}`
        }
      });

      const searchData = await searchResponse.json();
      if (searchData.tracks && searchData.tracks.items.length > 0) {
        spotifyTrackUris.push(searchData.tracks.items[0].uri);
      }
    }

    // Add tracks to playlist in batches (max 100 per request)
    for (let i = 0; i < spotifyTrackUris.length; i += 100) {
      const batch = spotifyTrackUris.slice(i, i + 100);
      const addTracksResponse = await fetch(`https://api.spotify.com/v1/playlists/${playlist.id}/tracks`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${user.spotify_access_token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          uris: batch
        })
      });
      
      if (!addTracksResponse.ok) {
        const error = await addTracksResponse.json();
        console.error('Failed to add tracks batch:', error);
      }
    }

    return Response.json({
      success: true,
      playlist_id: playlist.id,
      playlist_url: playlist.external_urls.spotify,
      tracks_added: spotifyTrackUris.length,
      total_tracks: allTracks.length
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

// Soundiiz internal API endpoints (used by their webapp)
const SOUNDIIZ_BASE = 'https://api.soundiiz.com';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { playlist_name, tracks } = await req.json();
    if (!tracks || tracks.length === 0) return Response.json({ error: 'No tracks provided' }, { status: 400 });
    if (!playlist_name) return Response.json({ error: 'playlist_name required' }, { status: 400 });

    const apiKey = Deno.env.get('SOUNDIIZ_API_KEY');
    if (!apiKey) return Response.json({ error: 'SOUNDIIZ_API_KEY not set' }, { status: 500 });

    const headers = {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };

    // Step 1: Create a "text" platform playlist on Soundiiz
    // Format: "Artist - Title" per line
    const trackList = tracks.map(t => `${t.artist} - ${t.title}`).join('\n');

    // Create playlist from plain text
    const createRes = await fetch(`${SOUNDIIZ_BASE}/v1/platforms/text/playlists`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: playlist_name,
        content: trackList,
      }),
    });

    const createBody = await createRes.text();
    let createData;
    try { createData = JSON.parse(createBody); } catch { createData = { raw: createBody }; }

    console.log('Create playlist status:', createRes.status, JSON.stringify(createData));

    if (!createRes.ok) {
      return Response.json({
        error: `Soundiiz API error (${createRes.status})`,
        details: createData,
        // Fallback: return track list for manual copy
        track_list: trackList,
        track_count: tracks.length,
        playlist_name,
        fallback: true,
      }, { status: 200 }); // return 200 so frontend can handle gracefully
    }

    const playlistId = createData?.id || createData?.data?.id;

    if (!playlistId) {
      return Response.json({
        error: 'Could not get playlist ID from Soundiiz',
        details: createData,
        track_list: trackList,
        track_count: tracks.length,
        playlist_name,
        fallback: true,
      }, { status: 200 });
    }

    // Step 2: Transfer the playlist to Spotify
    const transferRes = await fetch(`${SOUNDIIZ_BASE}/v1/platforms/text/playlists/${playlistId}/transfer/spotify`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: playlist_name,
        confirm: true,
      }),
    });

    const transferBody = await transferRes.text();
    let transferData;
    try { transferData = JSON.parse(transferBody); } catch { transferData = { raw: transferBody }; }

    console.log('Transfer status:', transferRes.status, JSON.stringify(transferData));

    if (!transferRes.ok) {
      return Response.json({
        success: false,
        error: `Transfer to Spotify failed (${transferRes.status})`,
        details: transferData,
        playlist_created_on_soundiiz: true,
        playlist_id: playlistId,
        track_list: trackList,
        track_count: tracks.length,
        playlist_name,
        fallback: true,
      }, { status: 200 });
    }

    return Response.json({
      success: true,
      track_count: tracks.length,
      playlist_name,
      playlist_id: playlistId,
      transfer_data: transferData,
      message: `הפלייליסט "${playlist_name}" נוצר ב-Soundiiz ומועבר ל-Spotify!`,
    });

  } catch (error) {
    console.error('soundiizExport error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});
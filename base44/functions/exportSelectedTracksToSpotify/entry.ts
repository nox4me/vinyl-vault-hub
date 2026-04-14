import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

const CLIENT_ID = Deno.env.get("SPOTIFY_CLIENT_ID");
const CLIENT_SECRET = Deno.env.get("SPOTIFY_CLIENT_SECRET");

async function getValidAccessToken(base44, user) {
  let accessToken = user.spotify_access_token;
  
  // Test token validity
  const testResponse = await fetch('https://api.spotify.com/v1/me', {
    headers: { 'Authorization': `Bearer ${accessToken}` }
  });

  if (testResponse.status === 401) {
    // Token expired, refresh it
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
      throw new Error('Failed to refresh Spotify token');
    }

    const tokens = await tokenResponse.json();
    accessToken = tokens.access_token;
    
    // Update user's token
    await base44.auth.updateMe({
      spotify_access_token: tokens.access_token
    });
  }
  
  return accessToken;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!user.spotify_access_token || !user.spotify_refresh_token) {
      return Response.json({ error: 'Spotify not connected' }, { status: 400 });
    }

    let accessToken = await getValidAccessToken(base44, user);
  
  // Debug: Check token scopes
  const tokenCheckResponse = await fetch('https://api.spotify.com/v1/me', {
    headers: { 'Authorization': `Bearer ${accessToken}` }
  });
  const tokenCheck = await tokenCheckResponse.json();
  console.log('=== TOKEN DEBUG ===');
  console.log('Token valid:', tokenCheckResponse.ok);
  console.log('User:', tokenCheck);
  
  // Check what scopes we actually have
  const scopeCheckResponse = await fetch('https://accounts.spotify.com/api/token', {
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
  const newTokenData = await scopeCheckResponse.json();
  console.log('Token scope:', newTokenData.scope);
  console.log('==================');

    const body = await req.json();
    const trackIds = body.track_ids || [];

    console.log('=== EXPORT START ===');
    console.log('Track IDs received:', trackIds);
    console.log('Body:', body);

    if (!trackIds || trackIds.length === 0) {
      console.error('No tracks provided in request');
      return Response.json({ error: 'לא נבחרו שירים. אנא בחר לפחות שיר אחד.' }, { status: 400 });
    }

    // Parse track IDs and build track list
    const allTracks = [];
    const recordMap = new Map();

    // Fetch all necessary records first
    const uniqueRecordIds = [...new Set(trackIds.map(tid => tid.split('_')[0]))];

    for (const recordId of uniqueRecordIds) {
      try {
        const records = await base44.asServiceRole.entities.Record.filter({ id: recordId, created_by: user.email });
        if (records && records.length > 0) {
          recordMap.set(recordId, records[0]);
        }
      } catch (e) {
        console.error(`Failed to fetch record ${recordId}:`, e);
      }
    }

    // Build track list from selected track IDs
    for (const trackId of trackIds) {
      const [recordId, trackIndexStr] = trackId.split('_');
      const trackIndex = parseInt(trackIndexStr, 10);

      const record = recordMap.get(recordId);
      if (!record || !record.tracks || trackIndex < 0 || trackIndex >= record.tracks.length) {
        console.log(`Skipping invalid track: ${trackId}`);
        continue;
      }

      const track = record.tracks[trackIndex];
      if (!track || !track.title) {
        console.log(`Skipping track ${trackId} - missing track data`);
        continue;
      }
      
      allTracks.push({
        title: track.title,
        artist: track.artist || record.artist,
        recordArtist: record.artist
      });
      console.log(`Added to list: "${track.title}" by "${track.artist || record.artist}"`);
    }

    console.log(`Built track list with ${allTracks.length} tracks`);

    if (allTracks.length === 0) {
      return Response.json({ error: 'לא נמצאו שירים תקינים' }, { status: 400 });
    }

    // Search for tracks on Spotify
    const spotifyTracks = [];
    console.log(`=== STARTING SEARCH FOR ${allTracks.length} TRACKS ===`);

    for (let i = 0; i < allTracks.length; i++) {
      const track = allTracks[i];

      try {
        let title = track.title.trim();
        let artist = (track.artist || track.recordArtist).trim();

        console.log(`[${i+1}/${allTracks.length}] Original: "${title}" by "${artist}"`);

        if (!title || title.length < 1 || !artist || artist.length < 1) {
          console.log(`Skipped - empty title or artist`);
          continue;
        }

        // Clean Hebrew/English mix - keep only English unless it's a Hebrew record
        const hasHebrew = /[\u0590-\u05FF]/.test(title);
        const hasEnglish = /[a-zA-Z]/.test(title);

        if (hasHebrew && hasEnglish) {
          // Check if artist is Hebrew to determine if it's a Hebrew record
          const artistIsHebrew = /[\u0590-\u05FF]/.test(artist);

          if (artistIsHebrew) {
            // Keep only Hebrew
            title = title.replace(/[a-zA-Z0-9\s\-\(\)\[\]]+/g, '').trim();
            console.log(`Cleaned to Hebrew only: "${title}"`);
          } else {
            // Keep only English
            title = title.replace(/[\u0590-\u05FF\s]+/g, '').trim();
            console.log(`Cleaned to English only: "${title}"`);
          }
        }

        // Clean up extra punctuation at start/end
        title = title.replace(/^[\-\s]+|[\-\s]+$/g, '').trim();

        if (!title || title.length < 1) {
          console.log(`Skipped - title empty after cleaning`);
          continue;
        }

        // Try multiple search strategies
        let foundUri = null;
        
        // Strategy 1: Specific search with track: and artist:
        const query1 = encodeURIComponent(`track:${title} artist:${artist}`);
        console.log(`Strategy 1: ${decodeURIComponent(query1)}`);
        
        let searchResponse = await fetch(`https://api.spotify.com/v1/search?q=${query1}&type=track&limit=3`, {
          headers: { 'Authorization': `Bearer ${accessToken}` }
        });

        if (searchResponse.ok) {
          const searchData = await searchResponse.json();
          if (searchData.tracks?.items?.length > 0) {
            foundUri = searchData.tracks.items[0].uri;
            console.log(`✓ Found with strategy 1: "${searchData.tracks.items[0].name}"`);
          }
        }

        // Strategy 2: Simple search without prefixes
        if (!foundUri) {
          const query2 = encodeURIComponent(`${title} ${artist}`);
          console.log(`Strategy 2: ${decodeURIComponent(query2)}`);
          
          searchResponse = await fetch(`https://api.spotify.com/v1/search?q=${query2}&type=track&limit=3`, {
            headers: { 'Authorization': `Bearer ${accessToken}` }
          });

          if (searchResponse.ok) {
            const searchData = await searchResponse.json();
            if (searchData.tracks?.items?.length > 0) {
              foundUri = searchData.tracks.items[0].uri;
              console.log(`✓ Found with strategy 2: "${searchData.tracks.items[0].name}"`);
            }
          }
        }

        // Strategy 3: Just the track name (for cases where artist doesn't help)
        if (!foundUri) {
          const query3 = encodeURIComponent(title);
          console.log(`Strategy 3: ${decodeURIComponent(query3)}`);
          
          searchResponse = await fetch(`https://api.spotify.com/v1/search?q=${query3}&type=track&limit=5`, {
            headers: { 'Authorization': `Bearer ${accessToken}` }
          });

          if (searchResponse.ok) {
            const searchData = await searchResponse.json();
            if (searchData.tracks?.items?.length > 0) {
              foundUri = searchData.tracks.items[0].uri;
              console.log(`✓ Found with strategy 3: "${searchData.tracks.items[0].name}"`);
            }
          }
        }

        if (foundUri) {
          const trackId = foundUri.replace('spotify:track:', '');
          const trackUrl = `https://open.spotify.com/track/${trackId}`;
          spotifyTracks.push({
            title: track.title,
            artist: track.artist || track.recordArtist,
            uri: foundUri,
            url: trackUrl
          });
        } else {
          console.log(`✗ Not found on Spotify after 3 strategies`);
        }
      } catch (err) {
        console.error(`Error processing track:`, err.message);
      }

      await new Promise(resolve => setTimeout(resolve, 100));
    }

    console.log(`=== SEARCH COMPLETE ===`);
    console.log(`Found ${spotifyTracks.length} out of ${allTracks.length} tracks`);

    if (spotifyTracks.length === 0) {
      return Response.json({ 
        error: `לא נמצאו שירים בספוטיפיי. נבדקו ${allTracks.length} שירים אבל אף אחד לא נמצא.` 
      }, { status: 400 });
    }

    // Return the tracks for the user to open in Spotify
    return Response.json({
      success: true,
      tracks: spotifyTracks,
      message: `נמצאו ${spotifyTracks.length} מתוך ${allTracks.length} שירים בספוטיפיי`
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

const CLIENT_ID = Deno.env.get("SPOTIFY_CLIENT_ID");
const CLIENT_SECRET = Deno.env.get("SPOTIFY_CLIENT_SECRET");

async function getValidAccessToken(base44, user) {
  let accessToken = user.spotify_access_token;
  
  const testResponse = await fetch('https://api.spotify.com/v1/me', {
    headers: { 'Authorization': `Bearer ${accessToken}` }
  });

  if (testResponse.status === 401) {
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

    const accessToken = await getValidAccessToken(base44, user);

    // Get user's Spotify ID
    const userResponse = await fetch('https://api.spotify.com/v1/me', {
      headers: { 'Authorization': `Bearer ${accessToken}` }
    });
    const userData = await userResponse.json();
    const userId = userData.id;

    // Get all records in collection
    const records = await base44.asServiceRole.entities.Record.filter({
      created_by: user.email,
      in_collection: true
    });

    console.log(`Found ${records.length} records in collection`);

    // Build track list
    const allTracks = [];
    records.forEach(record => {
      if (record.tracks && record.tracks.length > 0) {
        record.tracks.forEach(track => {
          allTracks.push({
            title: track.title,
            artist: track.artist || record.artist,
            recordArtist: record.artist
          });
        });
      }
    });

    console.log(`Total tracks to search: ${allTracks.length}`);

    if (allTracks.length === 0) {
      return Response.json({ error: 'אין שירים באוסף' }, { status: 400 });
    }

    // Search for tracks on Spotify
    const spotifyUris = [];
    console.log('=== STARTING SPOTIFY SEARCH ===');
    
    for (let i = 0; i < allTracks.length; i++) {
      const track = allTracks[i];

      try {
        let title = track.title.trim();
        let artist = (track.artist || track.recordArtist).trim();

        console.log(`[${i+1}/${allTracks.length}] Searching: "${title}" by "${artist}"`);

        if (!title || !artist) {
          console.log('Skipped - empty title or artist');
          continue;
        }

        // Clean Hebrew/English mix
        const hasHebrew = /[\u0590-\u05FF]/.test(title);
        const hasEnglish = /[a-zA-Z]/.test(title);

        if (hasHebrew && hasEnglish) {
          const artistIsHebrew = /[\u0590-\u05FF]/.test(artist);
          if (artistIsHebrew) {
            title = title.replace(/[a-zA-Z0-9\s\-\(\)\[\]]+/g, '').trim();
            console.log(`Cleaned to Hebrew: "${title}"`);
          } else {
            title = title.replace(/[\u0590-\u05FF\s]+/g, '').trim();
            console.log(`Cleaned to English: "${title}"`);
          }
        }

        title = title.replace(/^[\-\s]+|[\-\s]+$/g, '').trim();
        if (!title) {
          console.log('Skipped - empty after cleaning');
          continue;
        }

        // Try multiple search strategies
        let foundUri = null;

        // Strategy 1: Specific search
        const query1 = encodeURIComponent(`track:${title} artist:${artist}`);
        let searchResponse = await fetch(`https://api.spotify.com/v1/search?q=${query1}&type=track&limit=3`, {
          headers: { 'Authorization': `Bearer ${accessToken}` }
        });

        if (searchResponse.ok) {
          const searchData = await searchResponse.json();
          if (searchData.tracks?.items?.length > 0) {
            foundUri = searchData.tracks.items[0].uri;
            console.log(`✓ Found with strategy 1`);
          }
        }

        // Strategy 2: Simple search
        if (!foundUri) {
          const query2 = encodeURIComponent(`${title} ${artist}`);
          searchResponse = await fetch(`https://api.spotify.com/v1/search?q=${query2}&type=track&limit=3`, {
            headers: { 'Authorization': `Bearer ${accessToken}` }
          });

          if (searchResponse.ok) {
            const searchData = await searchResponse.json();
            if (searchData.tracks?.items?.length > 0) {
              foundUri = searchData.tracks.items[0].uri;
              console.log(`✓ Found with strategy 2`);
            }
          }
        }

        // Strategy 3: Just track title
        if (!foundUri) {
          const query3 = encodeURIComponent(title);
          searchResponse = await fetch(`https://api.spotify.com/v1/search?q=${query3}&type=track&limit=5`, {
            headers: { 'Authorization': `Bearer ${accessToken}` }
          });

          if (searchResponse.ok) {
            const searchData = await searchResponse.json();
            if (searchData.tracks?.items?.length > 0) {
              foundUri = searchData.tracks.items[0].uri;
              console.log(`✓ Found with strategy 3`);
            }
          }
        }

        if (foundUri) {
          spotifyUris.push(foundUri);
        } else {
          console.log(`✗ Not found on Spotify`);
        }

        await new Promise(resolve => setTimeout(resolve, 100));
      } catch (err) {
        console.error(`Error searching track:`, err.message);
      }
    }

    console.log(`=== SEARCH COMPLETE: Found ${spotifyUris.length}/${allTracks.length} tracks ===`);

    if (spotifyUris.length === 0) {
      return Response.json({ error: 'לא נמצאו שירים בספוטיפיי' }, { status: 400 });
    }

    // Check if user has a collection playlist ID
    let playlistId = user.vinyl_collection_playlist_id;
    let playlistUrl;

    if (!playlistId) {
      // Create new playlist
      const playlistResponse = await fetch(`https://api.spotify.com/v1/users/${userId}/playlists`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: 'My Vinyl Collection',
          description: 'Created from VinylVault',
          public: false
        })
      });

      if (!playlistResponse.ok) {
        const errorText = await playlistResponse.text();
        console.error('Create playlist failed:', playlistResponse.status, errorText);
        
        // If 403, user needs to reconnect with proper scopes
        if (playlistResponse.status === 403) {
          return Response.json({ 
            error: 'אין הרשאה ליצור פלייליסט. נא להתנתק ולהתחבר מחדש ל-Spotify בהגדרות.',
            reconnect_required: true
          }, { status: 403 });
        }
        
        throw new Error(`Failed to create playlist: ${errorText}`);
      }

      const playlist = await playlistResponse.json();
      playlistId = playlist.id;
      playlistUrl = playlist.external_urls.spotify;

      // Save playlist ID
      await base44.auth.updateMe({
        vinyl_collection_playlist_id: playlistId
      });
    } else {
      // Get existing playlist URL
      const playlistResponse = await fetch(`https://api.spotify.com/v1/playlists/${playlistId}`, {
        headers: { 'Authorization': `Bearer ${accessToken}` }
      });

      if (playlistResponse.ok) {
        const playlist = await playlistResponse.json();
        playlistUrl = playlist.external_urls.spotify;

        // Clear existing tracks
        const tracksResponse = await fetch(`https://api.spotify.com/v1/playlists/${playlistId}/tracks`, {
          headers: { 'Authorization': `Bearer ${accessToken}` }
        });

        if (tracksResponse.ok) {
          const tracksData = await tracksResponse.json();
          if (tracksData.items && tracksData.items.length > 0) {
            const urisToRemove = tracksData.items.map(item => ({ uri: item.track.uri }));
            
            await fetch(`https://api.spotify.com/v1/playlists/${playlistId}/tracks`, {
              method: 'DELETE',
              headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({ tracks: urisToRemove })
            });
          }
        }
      }
    }

    // Add tracks in batches
    for (let i = 0; i < spotifyUris.length; i += 100) {
      const batch = spotifyUris.slice(i, i + 100);
      
      await fetch(`https://api.spotify.com/v1/playlists/${playlistId}/tracks`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ uris: batch })
      });
    }

    return Response.json({
      success: true,
      playlist_url: playlistUrl,
      tracks_added: spotifyUris.length,
      total_tracks: allTracks.length,
      message: `הפלייליסט עודכן עם ${spotifyUris.length} שירים`
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
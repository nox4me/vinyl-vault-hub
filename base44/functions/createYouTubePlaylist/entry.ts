import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

async function refreshTokenIfNeeded(base44, user) {
    const YOUTUBE_CLIENT_ID = Deno.env.get("YOUTUBE_CLIENT_ID");
    const YOUTUBE_CLIENT_SECRET = Deno.env.get("YOUTUBE_CLIENT_SECRET");

    const response = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
            grant_type: 'refresh_token',
            refresh_token: user.youtube_refresh_token,
            client_id: YOUTUBE_CLIENT_ID,
            client_secret: YOUTUBE_CLIENT_SECRET
        })
    });

    const data = await response.json();
    
    if (data.access_token) {
        await base44.asServiceRole.entities.User.update(user.id, {
            youtube_access_token: data.access_token
        });
        return data.access_token;
    }
    
    return user.youtube_access_token;
}

async function searchVideo(accessToken, artist, track) {
    const query = encodeURIComponent(`${artist} ${track}`);
    const response = await fetch(
        `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=1&q=${query}`,
        { headers: { 'Authorization': `Bearer ${accessToken}` } }
    );
    
    const data = await response.json();
    return data.items?.[0]?.id?.videoId;
}

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user || !user.youtube_connected) {
            return Response.json({ error: 'YouTube not connected' }, { status: 401 });
        }

        const { name, description, tracks } = await req.json();

        let accessToken = await refreshTokenIfNeeded(base44, user);

        // Create playlist
        const createResponse = await fetch(
            'https://www.googleapis.com/youtube/v3/playlists?part=snippet,status',
            {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    snippet: {
                        title: name,
                        description: description || 'נוצר מ-VinylVault'
                    },
                    status: { privacyStatus: 'private' }
                })
            }
        );
        
        const playlist = await createResponse.json();
        const playlistId = playlist.id;

        // Add videos to playlist
         let videosAdded = 0;
         for (const track of tracks) {
             // Support both track.track and track.title
             const trackTitle = track.track || track.title;
             // Support track.artist - if different artists for different tracks, use them separately
             const trackArtist = track.artist || track.artist;
             const videoId = await searchVideo(accessToken, trackArtist, trackTitle);
            
            if (videoId) {
                await fetch(
                    'https://www.googleapis.com/youtube/v3/playlistItems?part=snippet',
                    {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${accessToken}`,
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({
                            snippet: {
                                playlistId,
                                resourceId: {
                                    kind: 'youtube#video',
                                    videoId
                                }
                            }
                        })
                    }
                );
                videosAdded++;
            }
        }

        return Response.json({
            success: true,
            playlist_url: `https://www.youtube.com/playlist?list=${playlistId}`,
            tracks_added: videosAdded
        });
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});
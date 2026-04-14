import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { artist, title, track_title, track_artist } = await req.json();
        const DISCOGS_TOKEN = Deno.env.get("DISCOGS_API_TOKEN");

        // If searching for a specific track with its own artist, use track info
        // If Various Artists album, search only by title (not artist)
        const isVariousArtists = !artist || artist.toLowerCase().includes('various');
        
        let searchQuery;
        if (track_title && track_artist) {
            // Specific track search: use track title + track artist
            searchQuery = encodeURIComponent(`${track_artist} ${track_title}`);
        } else if (isVariousArtists) {
            // Various Artists album: search only by album title
            searchQuery = encodeURIComponent(title);
        } else {
            // Normal album search: artist + title
            searchQuery = encodeURIComponent(`${artist} ${title}`);
        }
        const searchResponse = await fetch(
            `https://api.discogs.com/database/search?q=${searchQuery}&type=release&token=${DISCOGS_TOKEN}`,
            {
                headers: {
                    'User-Agent': 'VinylVault/1.0'
                }
            }
        );

        const searchData = await searchResponse.json();
        
        console.log('Discogs search response:', searchData);

        if (!searchData.results || searchData.results.length === 0) {
            return Response.json({ 
                found: false,
                message: 'לא נמצא באתר Discogs',
                debug: searchData
            });
        }

        // Get first result details
        const release = searchData.results[0];
        const releaseId = release.id;

        // Get detailed release info
        const releaseResponse = await fetch(
            `https://api.discogs.com/releases/${releaseId}?token=${DISCOGS_TOKEN}`,
            {
                headers: {
                    'User-Agent': 'VinylVault/1.0'
                }
            }
        );

        const releaseData = await releaseResponse.json();

        // Get marketplace stats
        const statsResponse = await fetch(
            `https://api.discogs.com/marketplace/stats/${releaseId}?token=${DISCOGS_TOKEN}`,
            {
                headers: {
                    'User-Agent': 'VinylVault/1.0'
                }
            }
        );

        const statsData = await statsResponse.json();

        return Response.json({
            found: true,
            discogs_id: releaseId,
            discogs_url: releaseData.uri,
            web_url: `https://www.discogs.com/release/${releaseId}`,
            title: releaseData.title,
            year: releaseData.year,
            label: releaseData.labels?.[0]?.name,
            catalog_number: releaseData.labels?.[0]?.catno,
            genres: releaseData.genres,
            styles: releaseData.styles,
            cover_image: releaseData.images?.[0]?.uri,
            tracklist: releaseData.tracklist?.map(t => ({
                position: t.position,
                title: t.title,
                duration: t.duration
            })),
            marketplace: {
                lowest_price: statsData.lowest_price,
                num_for_sale: statsData.num_for_sale,
                num_have: releaseData.community?.have,
                num_want: releaseData.community?.want,
                rating: releaseData.community?.rating?.average,
                votes: releaseData.community?.rating?.count,
                currency: statsData.lowest_price?.currency || 'USD'
            }
        });
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});
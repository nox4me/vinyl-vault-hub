import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

const DISCOGS_API_TOKEN = Deno.env.get("DISCOGS_API_TOKEN");

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user || !user.discogs_username) {
            return Response.json({ error: 'Discogs not connected' }, { status: 401 });
        }

        const username = user.discogs_username;
        let page = 1;
        let allItems = [];

        // Fetch all wishlist pages
        while (true) {
            const response = await fetch(
                `https://api.discogs.com/users/${username}/wants?page=${page}&per_page=100`,
                {
                    headers: {
                        'Authorization': `Discogs token=${DISCOGS_API_TOKEN}`,
                        'User-Agent': 'VinylVault/1.0'
                    }
                }
            );

            if (!response.ok) {
                break;
            }

            const data = await response.json();
            allItems = allItems.concat(data.wants);

            if (!data.pagination.urls.next) {
                break;
            }
            page++;
        }

        // Import wishlist items as records
        const imported = [];
        for (const item of allItems) {
            const release = item.basic_information;
            
            const recordData = {
                title: release.title,
                artist: release.artists?.[0]?.name || 'Unknown',
                year: release.year,
                format: 'תקליט',
                discogs_id: release.id.toString(),
                discogs_url: `https://www.discogs.com${release.resource_url.replace('https://api.discogs.com', '')}`,
                cover_image: release.cover_image,
                label: release.labels?.[0]?.name,
                catalog_number: release.labels?.[0]?.catno,
                in_collection: false,
                notes: item.notes || ''
            };

            const created = await base44.entities.Record.create(recordData);
            imported.push(created);
        }

        return Response.json({ 
            success: true, 
            imported: imported.length,
            records: imported 
        });
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});
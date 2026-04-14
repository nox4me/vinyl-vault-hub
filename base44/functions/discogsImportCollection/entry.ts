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

        // Fetch all collection pages (Discogs limit: 60 req/min)
        while (true) {
            const response = await fetch(
                `https://api.discogs.com/users/${username}/collection/folders/0/releases?page=${page}&per_page=100`,
                {
                    headers: {
                        'Authorization': `Discogs token=${DISCOGS_API_TOKEN}`,
                        'User-Agent': 'VinylVault/1.0'
                    }
                }
            );

            if (!response.ok) {
                const errText = await response.text();
                console.error('Discogs API error:', response.status, errText);
                if (response.status === 429) {
                    // Rate limited - wait and retry
                    await new Promise(r => setTimeout(r, 2000));
                    continue;
                }
                break;
            }

            const data = await response.json();
            if (!data.releases || !Array.isArray(data.releases)) break;
            allItems = allItems.concat(data.releases);
            console.log(`Fetched page ${page}, total so far: ${allItems.length} / ${data.pagination?.items || '?'}`);

            if (!data.pagination?.urls?.next) {
                break;
            }
            page++;
            // Small delay to respect rate limits
            await new Promise(r => setTimeout(r, 1100));
        }

        // Import collection items as records
        const recordsToCreate = [];
        for (const item of allItems) {
            const release = item.basic_information;
            if (!release || !release.title) continue;

            const formatRaw = release.formats?.[0]?.name || '';
            let format = 'תקליט';
            if (formatRaw.toLowerCase().includes('cd')) format = 'CD';
            else if (formatRaw.toLowerCase().includes('cassette')) format = 'קלטת';

            recordsToCreate.push({
                title: release.title,
                artist: release.artists?.[0]?.name?.replace(/ \(\d+\)$/, '') || 'Unknown',
                year: release.year || null,
                format,
                discogs_id: String(release.id || ''),
                discogs_url: `https://www.discogs.com/release/${release.id}`,
                cover_image: release.cover_image || '',
                label: release.labels?.[0]?.name || '',
                catalog_number: release.labels?.[0]?.catno || '',
                in_collection: true,
                genre: release.genres?.[0] || '',
            });
        }

        // Bulk create in batches of 50 to avoid rate limits
        const imported = [];
        for (let i = 0; i < recordsToCreate.length; i += 50) {
            const batch = recordsToCreate.slice(i, i + 50);
            const created = await base44.entities.Record.bulkCreate(batch);
            imported.push(...created);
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
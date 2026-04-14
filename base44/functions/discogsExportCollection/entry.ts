import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

const DISCOGS_API_TOKEN = Deno.env.get("DISCOGS_API_TOKEN");

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user || !user.discogs_username) {
            return Response.json({ error: 'Discogs not connected' }, { status: 401 });
        }

        const { record_ids } = await req.json();

        if (!record_ids || !record_ids.length) {
            return Response.json({ error: 'No records to export' }, { status: 400 });
        }

        console.log('Exporting records:', record_ids);

        const records = await base44.entities.Record.filter({
            id: { $in: record_ids }
        });

        console.log(`Found ${records.length} records to export`);

        const exported = [];
        const failed = [];

        for (const record of records) {
            let discogsId = record.discogs_id;

            // If no discogs_id, search for it automatically
            if (!discogsId) {
                try {
                    const searchRes = await fetch(
                        `https://api.discogs.com/database/search?release_title=${encodeURIComponent(record.title)}&artist=${encodeURIComponent(record.artist)}&type=release&per_page=3`,
                        {
                            headers: {
                                'Authorization': `Discogs token=${DISCOGS_API_TOKEN}`,
                                'User-Agent': 'VinylVault/1.0'
                            }
                        }
                    );
                    if (searchRes.ok) {
                        const searchData = await searchRes.json();
                        if (searchData.results?.[0]?.id) {
                            discogsId = String(searchData.results[0].id);
                            // Save the discogs_id back to the record
                            await base44.entities.Record.update(record.id, { discogs_id: discogsId });
                        }
                    }
                    await new Promise(resolve => setTimeout(resolve, 500));
                } catch (e) {
                    console.error('Search failed for', record.title, e.message);
                }
            }

            if (!discogsId) {
                failed.push({ record: record.title, reason: 'אין מזהה Discogs - לא נמצא בחיפוש אוטומטי' });
                continue;
            }

            // Add to collection
            const response = await fetch(
                `https://api.discogs.com/users/${user.discogs_username}/collection/folders/1/releases/${discogsId}`,
                {
                    method: 'POST',
                    headers: {
                        'Authorization': `Discogs token=${DISCOGS_API_TOKEN}`,
                        'User-Agent': 'VinylVault/1.0',
                        'Content-Type': 'application/json'
                    }
                }
            );

            if (response.ok) {
                exported.push(record.title);
            } else {
                const errorText = await response.text();
                console.error(`Failed to export ${record.title}:`, response.status, errorText);
                failed.push({ record: record.title, reason: `${response.status}: ${errorText}` });
            }
            
            // Rate limiting
            await new Promise(resolve => setTimeout(resolve, 1000));
        }

        return Response.json({ 
            success: true, 
            exported: exported.length,
            failed: failed.length,
            details: { exported, failed }
        });
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});
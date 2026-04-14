import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { playlistId, playlistName, recordIds } = await req.json();

        // Get access token for Google Docs
        const accessToken = await base44.asServiceRole.connectors.getAccessToken("googledocs");

        // Get records
        const records = await Promise.all(
            recordIds.map(id => base44.entities.Record.get(id))
        );

        // Create Google Doc
        const createDocResponse = await fetch('https://docs.googleapis.com/v1/documents', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                title: `${playlistName} - VinylVault`
            })
        });

        const doc = await createDocResponse.json();
        const documentId = doc.documentId;

        // Build content
        let content = `${playlistName}\n\n`;
        let trackNumber = 1;

        records.forEach(record => {
            content += `${record.artist} - ${record.title} (${record.year || 'N/A'})\n`;
            
            if (record.tracks && record.tracks.length > 0) {
                record.tracks.forEach(track => {
                    content += `  ${trackNumber}. ${track.title}${track.duration ? ` (${track.duration})` : ''}\n`;
                    trackNumber++;
                });
            }
            content += '\n';
        });

        // Insert content into document
        await fetch(`https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                requests: [
                    {
                        insertText: {
                            location: { index: 1 },
                            text: content
                        }
                    }
                ]
            })
        });

        return Response.json({
            success: true,
            doc_url: `https://docs.google.com/document/d/${documentId}/edit`
        });
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

const DISCOGS_API_TOKEN = Deno.env.get("DISCOGS_API_TOKEN");

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { action, username } = await req.json();

        if (action === 'connect') {
            if (!username) {
                return Response.json({ error: 'Username required' }, { status: 400 });
            }

            // Verify the username exists
            const response = await fetch(`https://api.discogs.com/users/${username}`, {
                headers: {
                    'Authorization': `Discogs token=${DISCOGS_API_TOKEN}`,
                    'User-Agent': 'VinylVault/1.0'
                }
            });

            if (!response.ok) {
                return Response.json({ error: 'Invalid Discogs username' }, { status: 400 });
            }

            await base44.auth.updateMe({
                discogs_username: username,
                discogs_connected: true
            });

            return Response.json({ success: true });
        }

        if (action === 'disconnect') {
            await base44.auth.updateMe({
                discogs_username: null,
                discogs_connected: false
            });

            return Response.json({ success: true });
        }

        return Response.json({ error: 'Invalid action' }, { status: 400 });
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});
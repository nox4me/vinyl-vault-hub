import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

const YOUTUBE_CLIENT_ID = Deno.env.get("YOUTUBE_CLIENT_ID");
const YOUTUBE_CLIENT_SECRET = Deno.env.get("YOUTUBE_CLIENT_SECRET");

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();

        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { code, redirect_uri } = await req.json();

        if (!code || !redirect_uri) {
            return Response.json({ error: 'Missing code or redirect_uri' }, { status: 400 });
        }

        // Exchange code for tokens
        const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: new URLSearchParams({
                client_id: YOUTUBE_CLIENT_ID,
                client_secret: YOUTUBE_CLIENT_SECRET,
                code: code,
                grant_type: 'authorization_code',
                redirect_uri: redirect_uri
            })
        });

        const tokenData = await tokenResponse.json();

        if (!tokenResponse.ok || !tokenData.access_token) {
            console.error('YouTube token error:', tokenData);
            return Response.json({ error: 'Failed to exchange token', details: tokenData }, { status: 400 });
        }

        // Update user with tokens
        await base44.asServiceRole.entities.User.update(user.id, {
            youtube_access_token: tokenData.access_token,
            youtube_refresh_token: tokenData.refresh_token,
            youtube_connected: true
        });

        return Response.json({ success: true });
    } catch (error) {
        console.error('Exchange token error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});
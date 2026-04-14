import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

const CLIENT_ID = Deno.env.get("GOOGLE_OAUTH_CLIENT_ID");
const CLIENT_SECRET = Deno.env.get("GOOGLE_OAUTH_CLIENT_SECRET");

Deno.serve(async (req) => {
  try {
    if (!CLIENT_ID || !CLIENT_SECRET) {
      return Response.json({ error: 'Google credentials not configured' }, { status: 500 });
    }

    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { action, code, redirect_uri } = body;

    if (action === 'get_auth_url') {
      const state = 'google_' + Math.random().toString(36).substring(7);
      const redirectUri = redirect_uri || window?.location?.origin || 'http://localhost:3000';
      
      const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
        `client_id=${CLIENT_ID}&` +
        `response_type=code&` +
        `scope=${encodeURIComponent('openid profile email')}&` +
        `redirect_uri=${encodeURIComponent(redirectUri)}&` +
        `state=${state}`;

      return Response.json({ auth_url: authUrl });
    }

    if (action === 'exchange_token' && code) {
      const redirectUri = redirect_uri || 'http://localhost:3000';

      const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: CLIENT_ID,
          client_secret: CLIENT_SECRET,
          code,
          grant_type: 'authorization_code',
          redirect_uri: redirectUri
        })
      });

      const tokens = await tokenResponse.json();

      if (tokens.error) {
        return Response.json({ error: tokens.error_description }, { status: 400 });
      }

      // Save Google connection info to user
      await base44.auth.updateMe({
        google_access_token: tokens.access_token,
        google_refresh_token: tokens.refresh_token,
        google_connected: true
      });

      return Response.json({ success: true });
    }

    if (action === 'disconnect') {
      await base44.auth.updateMe({
        google_access_token: null,
        google_refresh_token: null,
        google_connected: false
      });

      return Response.json({ success: true });
    }

    return Response.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
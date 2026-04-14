import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

const CLIENT_ID = Deno.env.get("SPOTIFY_CLIENT_ID");
const SCOPES = [
  'user-read-private',
  'user-read-email',
  'playlist-modify-public',
  'playlist-modify-private',
  'playlist-read-private',
  'playlist-read-collaborative',
  'user-library-read'
].join(' ');

Deno.serve(async (req) => {
  try {
    if (!CLIENT_ID) {
      return Response.json({ error: 'SPOTIFY_CLIENT_ID not set' }, { status: 500 });
    }

    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { action, redirect_uri: bodyRedirectUri } = body;

    if (action === 'get_auth_url') {
      const state = 'spotify_' + Math.random().toString(36).substring(7);
      const redirect_uri = bodyRedirectUri || 'http://localhost:3000';
      const authUrl = `https://accounts.spotify.com/authorize?` +
        `client_id=${CLIENT_ID}&` +
        `response_type=code&` +
        `redirect_uri=${encodeURIComponent(redirect_uri)}&` +
        `scope=${encodeURIComponent(SCOPES)}&` +
        `state=${state}`;

      return Response.json({ auth_url: authUrl });
    }

    if (action === 'disconnect') {
      await base44.auth.updateMe({
        spotify_access_token: null,
        spotify_refresh_token: null,
        spotify_connected: false
      });

      return Response.json({ success: true });
    }

    return Response.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
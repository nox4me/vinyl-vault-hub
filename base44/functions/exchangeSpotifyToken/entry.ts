import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

const CLIENT_ID = Deno.env.get("SPOTIFY_CLIENT_ID");
const CLIENT_SECRET = Deno.env.get("SPOTIFY_CLIENT_SECRET");

Deno.serve(async (req) => {
  try {
    if (!CLIENT_ID || !CLIENT_SECRET) {
      return Response.json({ error: 'Missing Spotify credentials' }, { status: 500 });
    }

    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { code, redirect_uri } = await req.json();

    if (!code || !redirect_uri) {
      return Response.json({ error: 'Missing code or redirect_uri' }, { status: 400 });
    }

    console.log('DEBUG - code:', code.substring(0, 15) + '...');
    console.log('DEBUG - redirect_uri received:', redirect_uri);
    
    const tokenResponse = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': 'Basic ' + btoa(`${CLIENT_ID}:${CLIENT_SECRET}`)
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: code,
        redirect_uri: redirect_uri
      })
    });

    if (!tokenResponse.ok) {
      const error = await tokenResponse.text();
      console.error('Spotify token error:', error);
      console.error('Sent redirect_uri:', redirect_uri);
      console.error('Status code:', tokenResponse.status);
      console.error('Request body - code:', code.substring(0, 10) + '...');
      return Response.json({ 
        error: 'Token exchange failed', 
        details: error,
        redirect_uri: redirect_uri 
      }, { status: 400 });
    }

    const tokens = await tokenResponse.json();

    await base44.auth.updateMe({
      spotify_access_token: tokens.access_token,
      spotify_refresh_token: tokens.refresh_token,
      spotify_connected: true
    });

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
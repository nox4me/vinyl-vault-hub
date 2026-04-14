import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

const CLIENT_ID = Deno.env.get("SPOTIFY_CLIENT_ID");
const CLIENT_SECRET = Deno.env.get("SPOTIFY_CLIENT_SECRET");

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user || !user.spotify_refresh_token) {
      return Response.json({ error: 'No refresh token available' }, { status: 401 });
    }

    const tokenResponse = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': 'Basic ' + btoa(`${CLIENT_ID}:${CLIENT_SECRET}`)
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: user.spotify_refresh_token
      })
    });

    if (!tokenResponse.ok) {
      return Response.json({ error: 'Token refresh failed' }, { status: 400 });
    }

    const tokens = await tokenResponse.json();

    await base44.auth.updateMe({
      spotify_access_token: tokens.access_token
    });

    return Response.json({ access_token: tokens.access_token });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
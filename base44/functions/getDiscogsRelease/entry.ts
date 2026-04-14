import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const { title, artist } = await req.json();

    if (!title || !artist) {
      return Response.json({ error: 'Title and artist are required' }, { status: 400 });
    }

    const token = Deno.env.get('DISCOGS_API_TOKEN');
    if (!token) {
      return Response.json({ error: 'Discogs API token not configured' }, { status: 500 });
    }

    // Try exact search first, then fallback to partial search
    let searchUrl = `https://api.discogs.com/database/search?q="${encodeURIComponent(title)}" artist:"${encodeURIComponent(artist)}"&type=release&format=Vinyl&token=${token}`;
    
    let searchResponse = await fetch(searchUrl);
    let searchData = await searchResponse.json();

    // If no results, try with just the title and artist without quotes
    if (!searchData.results || searchData.results.length === 0) {
      searchUrl = `https://api.discogs.com/database/search?q=${encodeURIComponent(title + ' ' + artist)}&type=release&token=${token}`;
      searchResponse = await fetch(searchUrl);
      searchData = await searchResponse.json();
    }

    if (!searchData.results || searchData.results.length === 0) {
      return Response.json({ tracks: [] });
    }

    // Get the first result with a valid tracklist
    let release = null;
    let releaseDetails = null;

    for (const result of searchData.results) {
      const releaseUrl = result.resource_url;
      try {
        const response = await fetch(`${releaseUrl}?token=${token}`);
        const details = await response.json();
        
        if (details.tracklist && details.tracklist.length > 0) {
          release = result;
          releaseDetails = details;
          break;
        }
      } catch (e) {
        continue;
      }
    }

    if (!releaseDetails) {
      return Response.json({ tracks: [] });
    }

    // Extract tracklist
    const tracks = (releaseDetails.tracklist || []).map((track, index) => ({
      number: index + 1,
      title: track.title || '',
      duration: track.duration || '',
      side: track.position ? track.position.toString().charAt(0) : 'A'
    }));

    return Response.json({ 
      tracks: tracks.length > 0 ? tracks : [],
      discogs_url: releaseDetails?.uri || '',
      discogs_id: releaseDetails?.id || ''
    });
  } catch (error) {
    console.error('Error fetching Discogs release:', error);
    return Response.json({ 
      error: error.message,
      tracks: []
    }, { status: 500 });
  }
});
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

const TOKEN = () => Deno.env.get('DISCOGS_API_TOKEN');
const HEADERS = { 'User-Agent': 'VinylVault/1.0 +https://vinylvault.app' };

async function discogsGet(url) {
  const sep = url.includes('?') ? '&' : '?';
  const res = await fetch(`${url}${sep}token=${TOKEN()}`, { headers: HEADERS });
  if (!res.ok) return null;
  return res.json();
}

// Map Hebrew condition names to Discogs condition codes
const CONDITION_MAP = {
  'מצויין': 'M',
  'טוב מאוד': 'VG+',
  'טוב': 'VG',
  'סביר': 'G+',
  'לשיפוץ': 'G',
};

const VARIOUS_ARTISTS_NAMES = ['various artists', 'various', 'אמנים שונים', 'va', 'v.a.', 'v/a'];

function isVariousArtists(artist) {
  return VARIOUS_ARTISTS_NAMES.includes((artist || '').toLowerCase().trim());
}

async function findRelease(artist, title, discogsId) {
  // If we have a direct ID, use it
  if (discogsId) {
    const release = await discogsGet(`https://api.discogs.com/releases/${discogsId}`);
    if (release && release.id) return release;
  }

  const various = isVariousArtists(artist);

  // For Various Artists: search by title only
  // For regular artists: search by artist + title
  const queries = various
    ? [
        `title:"${title}"&type=release&format=Vinyl`,
        `${title}&type=release&format=Vinyl`,
        `${title}&type=release`,
      ]
    : [
        `artist:"${artist}" title:"${title}"&type=release&format=Vinyl`,
        `${artist} ${title}&type=release&format=Vinyl`,
        `${artist} ${title}&type=release`,
      ];

  for (const q of queries) {
    const searchData = await discogsGet(
      `https://api.discogs.com/database/search?q=${encodeURIComponent(q.split('&')[0])}&${q.split('&').slice(1).join('&')}`
    );
    if (!searchData?.results?.length) continue;

    // Score results by how well they match
    const scored = searchData.results.map(r => {
      let score = 0;
      // Discogs returns title as "Artist - Album", normalize
      const rFullTitle = (r.title || '').toLowerCase();
      const rTitle = rFullTitle.includes(' - ') ? rFullTitle.split(' - ').slice(1).join(' - ') : rFullTitle;
      const searchTitle = title.toLowerCase();
      const searchArtist = (artist || '').toLowerCase();

      if (rTitle.includes(searchTitle) || searchTitle.includes(rTitle)) score += 3;
      else if (rFullTitle.includes(searchTitle)) score += 2;

      if (!various) {
        const rArtist = rFullTitle.includes(' - ') ? rFullTitle.split(' - ')[0] : (r.artist || '').toLowerCase();
        if (rArtist.includes(searchArtist) || searchArtist.includes(rArtist)) score += 3;
      } else {
        if (r.genre?.some(g => g.toLowerCase().includes('compilation'))) score += 2;
        if ((r.title || '').toLowerCase().includes('various')) score += 2;
      }
      if (r.format?.some(f => f.toLowerCase().includes('vinyl') || f === 'LP' || f === 'EP')) score += 2;
      if (r.community?.have > 10) score += 1;
      return { ...r, score };
    });

    scored.sort((a, b) => b.score - a.score);
    const best = scored[0];

    if (best.score >= 2) {
      const release = await discogsGet(`https://api.discogs.com/releases/${best.id}`);
      if (release?.id) return release;
    }
  }
  return null;
}

async function getMarketStats(releaseId) {
  const [stats, suggestions] = await Promise.all([
    discogsGet(`https://api.discogs.com/marketplace/stats/${releaseId}`),
    discogsGet(`https://api.discogs.com/marketplace/price_suggestions/${releaseId}`)
  ]);
  return { stats, suggestions };
}

function conditionMultiplier(condition) {
  const multipliers = { 'M': 1.5, 'VG+': 1.0, 'VG': 0.65, 'G+': 0.4, 'G': 0.25 };
  const code = CONDITION_MAP[condition] || 'VG+';
  return multipliers[code] || 1.0;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { records } = await req.json();
    if (!records?.length) return Response.json({ error: 'No records provided' }, { status: 400 });

    const results = [];

    for (const record of records) {
      // Small delay to avoid Discogs rate limiting
      await new Promise(r => setTimeout(r, 600));

      const release = await findRelease(record.artist, record.title, record.discogs_id);

      if (!release) {
        results.push({
          title: record.title,
          artist: record.artist,
          year: record.year,
          condition: record.condition,
          found: false,
          value: null,
          note: 'לא נמצא ב-Discogs'
        });
        continue;
      }

      const { stats, suggestions } = await getMarketStats(release.id);

      // Build price data
      const have = release.community?.have || 0;
      const want = release.community?.want || 0;
      const numForSale = stats?.num_for_sale || 0;
      const lowestPrice = stats?.lowest_price?.value || null;
      const currency = stats?.lowest_price?.currency || 'USD';

      // Get condition-specific price from suggestions API
      const condCode = CONDITION_MAP[record.condition] || 'VG+';
      let suggestedPrice = null;
      if (suggestions && Object.keys(suggestions).length > 0) {
        // suggestions is like { "Mint (M)": { currency, value }, ... }
        const conditionKeys = {
          'M': 'Mint (M)',
          'VG+': 'Very Good Plus (VG+)',
          'VG': 'Very Good (VG)',
          'G+': 'Good Plus (G+)',
          'G': 'Good (G)'
        };
        const key = conditionKeys[condCode];
        suggestedPrice = suggestions[key]?.value || null;
      }

      // Calculate estimated value
      let estimatedValue = null;
      if (suggestedPrice) {
        estimatedValue = suggestedPrice;
      } else if (lowestPrice) {
        estimatedValue = lowestPrice * conditionMultiplier(record.condition);
      }

      results.push({
        title: release.title || record.title,
        artist: record.artist,
        year: release.year || record.year,
        condition: record.condition,
        found: true,
        discogs_id: release.id,
        discogs_url: `https://www.discogs.com/release/${release.id}`,
        currency,
        value: estimatedValue ? Math.round(estimatedValue * 100) / 100 : null,
        lowest_price: lowestPrice,
        suggested_price: suggestedPrice,
        num_for_sale: numForSale,
        community_have: have,
        community_want: want,
        rating: release.community?.rating?.average || null,
        label: release.labels?.[0]?.name || null,
        catalog_number: release.labels?.[0]?.catno || null,
        cover_image: release.images?.[0]?.uri || null,
        note: numForSale === 0 ? 'אין מוכרים פעילים כרגע' : null
      });
    }

    const foundRecords = results.filter(r => r.found && r.value !== null);
    const totalValue = foundRecords.reduce((sum, r) => sum + (r.value || 0), 0);

    return Response.json({
      records: results,
      total_value: Math.round(totalValue * 100) / 100,
      currency: results.find(r => r.currency)?.currency || 'USD',
      found_count: results.filter(r => r.found).length,
      not_found_count: results.filter(r => !r.found).length
    });

  } catch (error) {
    console.error('Valuation error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});
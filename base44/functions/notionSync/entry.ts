import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('notion');
    const body = await req.json();
    const { action } = body;

    const notionHeaders = {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'Notion-Version': '2022-06-28',
    };

    // ── SEARCH for existing databases ──────────────────────────────────
    if (action === 'search_databases') {
      const res = await fetch('https://api.notion.com/v1/search', {
        method: 'POST',
        headers: notionHeaders,
        body: JSON.stringify({ filter: { value: 'database', property: 'object' } }),
      });
      const data = await res.json();
      return Response.json({ databases: data.results || [] });
    }

    // Helper: get root page ID
    async function getRootPageId() {
      const searchRes = await fetch('https://api.notion.com/v1/search', {
        method: 'POST',
        headers: notionHeaders,
        body: JSON.stringify({ filter: { value: 'page', property: 'object' }, page_size: 1 }),
      });
      const searchData = await searchRes.json();
      return searchData.results?.[0]?.id;
    }

    // ── EXPORT records → Notion ────────────────────────────────────────
    if (action === 'export_records') {
      const { database_id, records } = body;

      let dbId = database_id;
      if (!dbId) {
        const parentPageId = await getRootPageId();
        if (!parentPageId) return Response.json({ error: 'לא נמצא עמוד שורש ב-Notion. צור עמוד ראשי ונסה שוב.' }, { status: 400 });

        const createDb = await fetch('https://api.notion.com/v1/databases', {
          method: 'POST',
          headers: notionHeaders,
          body: JSON.stringify({
            parent: { type: 'page_id', page_id: parentPageId },
            title: [{ type: 'text', text: { content: '🎵 VinylVault - אוסף תקליטים' } }],
            properties: {
              'שם': { title: {} },
              'אמן': { rich_text: {} },
              'שנה': { number: {} },
              'ז\'אנר': { select: {} },
              'פורמט': { select: {} },
              'מהירות': { select: {} },
              'מצב': { select: {} },
              'דירוג': { number: {} },
              'BPM': { number: {} },
              'תווית': { rich_text: {} },
              'מס\' שירים': { number: {} },
              'Spotify': { url: {} },
              'Discogs': { url: {} },
              'מספר תקליט': { rich_text: {} },
              'תגיות': { rich_text: {} },
              'הערות': { rich_text: {} },
              'VinylVault ID': { rich_text: {} },
            },
          }),
        });
        const dbData = await createDb.json();
        if (!dbData.id) return Response.json({ error: 'שגיאה ביצירת מסד נתונים: ' + JSON.stringify(dbData) }, { status: 500 });
        dbId = dbData.id;
      }

      // Fetch existing pages
      const existingRes = await fetch(`https://api.notion.com/v1/databases/${dbId}/query`, {
        method: 'POST',
        headers: notionHeaders,
        body: JSON.stringify({ page_size: 100 }),
      });
      const existingData = await existingRes.json();

      let added = 0, updated = 0, errors = 0;

      for (const record of records) {
        const props = {
          'שם': { title: [{ text: { content: record.title || '' } }] },
          'אמן': { rich_text: [{ text: { content: record.artist || '' } }] },
          'ז\'אנר': record.genre ? { select: { name: record.genre } } : { select: null },
          'פורמט': record.format ? { select: { name: record.format } } : { select: null },
          'מהירות': record.speed ? { select: { name: String(record.speed) } } : { select: null },
          'מצב': record.condition ? { select: { name: record.condition } } : { select: null },
          'תווית': { rich_text: [{ text: { content: record.label || '' } }] },
          'מספר תקליט': { rich_text: [{ text: { content: record.record_number || '' } }] },
          'הערות': { rich_text: [{ text: { content: (record.notes || '').substring(0, 2000) } }] },
          'תגיות': { rich_text: [{ text: { content: (record.tags || []).join(', ') } }] },
          'מס\' שירים': { number: record.tracks?.length || 0 },
          'VinylVault ID': { rich_text: [{ text: { content: record.id } }] },
        };
        if (record.year) props['שנה'] = { number: record.year };
        if (record.rating) props['דירוג'] = { number: record.rating };
        if (record.bpm) props['BPM'] = { number: record.bpm };
        if (record.spotify_url) props['Spotify'] = { url: record.spotify_url };
        if (record.discogs_url) props['Discogs'] = { url: record.discogs_url };

        // Build children blocks for tracklist
        const children = [];
        if (record.tracks?.length > 0) {
          children.push({
            object: 'block', type: 'heading_3',
            heading_3: { rich_text: [{ type: 'text', text: { content: '🎵 רשימת שירים' } }] }
          });
          for (const track of record.tracks.slice(0, 100)) {
            const line = `${track.side ? track.side + '. ' : ''}${track.number || ''}. ${track.title}${track.duration ? ' (' + track.duration + ')' : ''}${track.bpm ? ' · ' + track.bpm + ' BPM' : ''}`;
            children.push({
              object: 'block', type: 'bulleted_list_item',
              bulleted_list_item: { rich_text: [{ type: 'text', text: { content: line } }] }
            });
          }
        }

        const existingPage = (existingData.results || []).find(p =>
          p.properties?.['VinylVault ID']?.rich_text?.[0]?.text?.content === record.id
        );

        if (existingPage) {
          const upRes = await fetch(`https://api.notion.com/v1/pages/${existingPage.id}`, {
            method: 'PATCH',
            headers: notionHeaders,
            body: JSON.stringify({ properties: props }),
          });
          if (upRes.ok) updated++; else errors++;
        } else {
          const payload = { parent: { database_id: dbId }, properties: props };
          if (children.length > 0) payload.children = children;
          const crRes = await fetch('https://api.notion.com/v1/pages', {
            method: 'POST',
            headers: notionHeaders,
            body: JSON.stringify(payload),
          });
          if (crRes.ok) added++; else errors++;
        }
      }

      return Response.json({ success: true, database_id: dbId, added, updated, errors });
    }

    // ── EXPORT playlists → Notion ──────────────────────────────────────
    if (action === 'export_playlists') {
      const { database_id, playlists } = body;

      let dbId = database_id;
      if (!dbId) {
        const parentPageId = await getRootPageId();
        if (!parentPageId) return Response.json({ error: 'לא נמצא עמוד שורש ב-Notion.' }, { status: 400 });

        const createDb = await fetch('https://api.notion.com/v1/databases', {
          method: 'POST',
          headers: notionHeaders,
          body: JSON.stringify({
            parent: { type: 'page_id', page_id: parentPageId },
            title: [{ type: 'text', text: { content: '🎧 VinylVault - פלייליסטים' } }],
            properties: {
              'שם': { title: {} },
              'תיאור': { rich_text: {} },
              'מספר שירים': { number: {} },
              'VinylVault ID': { rich_text: {} },
            },
          }),
        });
        const dbData = await createDb.json();
        if (!dbData.id) return Response.json({ error: 'שגיאה ביצירת מסד נתונים' }, { status: 500 });
        dbId = dbData.id;
      }

      const existingRes = await fetch(`https://api.notion.com/v1/databases/${dbId}/query`, {
        method: 'POST',
        headers: notionHeaders,
        body: JSON.stringify({ page_size: 100 }),
      });
      const existingData = await existingRes.json();

      let added = 0, updated = 0, errors = 0;

      for (const pl of playlists) {
        const tracks = pl.tracks || [];

        const props = {
          'שם': { title: [{ text: { content: (pl.cover_emoji ? pl.cover_emoji + ' ' : '') + (pl.name || '') } }] },
          'תיאור': { rich_text: [{ text: { content: pl.description || '' } }] },
          'מספר שירים': { number: tracks.length },
          'VinylVault ID': { rich_text: [{ text: { content: pl.id } }] },
        };

        // Build children blocks with full tracklist
        const children = [];
        if (pl.description) {
          children.push({
            object: 'block', type: 'paragraph',
            paragraph: { rich_text: [{ type: 'text', text: { content: pl.description }, annotations: { italic: true, color: 'gray' } }] }
          });
        }
        if (tracks.length > 0) {
          children.push({
            object: 'block', type: 'heading_3',
            heading_3: { rich_text: [{ type: 'text', text: { content: `🎵 שירים (${tracks.length})` } }] }
          });
          tracks.slice(0, 100).forEach((track, i) => {
            const line = `${i + 1}. ${track.artist} – ${track.title}${track.album && track.album !== track.title ? ' · ' + track.album : ''}${track.duration ? ' (' + track.duration + ')' : ''}${track.bpm ? ' · ' + track.bpm + ' BPM' : ''}`;
            children.push({
              object: 'block', type: 'numbered_list_item',
              numbered_list_item: { rich_text: [{ type: 'text', text: { content: line } }] }
            });
          });
        }

        const existingPage = (existingData.results || []).find(p =>
          p.properties?.['VinylVault ID']?.rich_text?.[0]?.text?.content === pl.id
        );

        if (existingPage) {
          const upRes = await fetch(`https://api.notion.com/v1/pages/${existingPage.id}`, {
            method: 'PATCH',
            headers: notionHeaders,
            body: JSON.stringify({ properties: props }),
          });
          if (upRes.ok) updated++; else errors++;
        } else {
          const payload = { parent: { database_id: dbId }, properties: props };
          if (children.length > 0) payload.children = children;
          const crRes = await fetch('https://api.notion.com/v1/pages', {
            method: 'POST',
            headers: notionHeaders,
            body: JSON.stringify(payload),
          });
          if (crRes.ok) added++; else errors++;
        }
      }

      return Response.json({ success: true, database_id: dbId, added, updated, errors });
    }

    // ── IMPORT records ← Notion ────────────────────────────────────────
    if (action === 'import_records') {
      const { database_id } = body;

      const res = await fetch(`https://api.notion.com/v1/databases/${database_id}/query`, {
        method: 'POST',
        headers: notionHeaders,
        body: JSON.stringify({ page_size: 100 }),
      });
      const data = await res.json();

      const records = (data.results || []).map(page => {
        const p = page.properties;
        const get = (key, type) => {
          if (!p[key]) return null;
          if (type === 'title') return p[key].title?.[0]?.text?.content || null;
          if (type === 'rich_text') return p[key].rich_text?.[0]?.text?.content || null;
          if (type === 'number') return p[key].number ?? null;
          if (type === 'select') return p[key].select?.name || null;
          if (type === 'url') return p[key].url || null;
          return null;
        };
        return {
          notion_id: page.id,
          vinyl_vault_id: get('VinylVault ID', 'rich_text'),
          title: get('שם', 'title'),
          artist: get('אמן', 'rich_text'),
          year: get('שנה', 'number'),
          genre: get('ז\'אנר', 'select'),
          format: get('פורמט', 'select'),
          speed: get('מהירות', 'select'),
          condition: get('מצב', 'select'),
          label: get('תווית', 'rich_text'),
          record_number: get('מספר תקליט', 'rich_text'),
          rating: get('דירוג', 'number'),
          bpm: get('BPM', 'number'),
          spotify_url: get('Spotify', 'url'),
          discogs_url: get('Discogs', 'url'),
        };
      }).filter(r => r.title);

      return Response.json({ records });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });

  } catch (error) {
    console.error('notionSync error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});
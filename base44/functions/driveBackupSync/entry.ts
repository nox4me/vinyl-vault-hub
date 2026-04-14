import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const fileId = body.file_id || user.drive_backup_file_id;

    if (!fileId) {
      return Response.json({ error: 'לא נמצא מזהה קובץ גיבוי' }, { status: 400 });
    }

    // Save file_id to user profile if provided
    if (body.file_id && body.file_id !== user.drive_backup_file_id) {
      await base44.auth.updateMe({ drive_backup_file_id: body.file_id });
    }

    // Get Drive access token
    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');

    // Read file content from Google Drive
    const fileRes = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });

    if (!fileRes.ok) {
      return Response.json({ error: `שגיאה בקריאת קובץ: ${fileRes.statusText}` }, { status: 400 });
    }

    const backupData = await fileRes.json();

    // Support both {records: [...]} and direct array format
    const records = Array.isArray(backupData) ? backupData : backupData.records;
    if (!records || !Array.isArray(records)) {
      return Response.json({ error: 'פורמט קובץ גיבוי לא תקין - נדרש מערך records' }, { status: 400 });
    }

    // Get existing records for this user
    const existingRecords = await base44.entities.Record.filter({ created_by: user.email });
    const existingMap = {};
    for (const r of existingRecords) {
      const key = `${r.artist}__${r.title}`;
      existingMap[key] = r;
    }

    let created = 0, updated = 0, skipped = 0;

    for (const record of records) {
      if (!record.title || !record.artist) { skipped++; continue; }
      const { id, created_date, updated_date, created_by, ...data } = record;
      const key = `${data.artist}__${data.title}`;
      if (existingMap[key]) {
        await base44.entities.Record.update(existingMap[key].id, data);
        updated++;
      } else {
        await base44.entities.Record.create(data);
        created++;
      }
    }

    return Response.json({ success: true, created, updated, skipped, total: records.length });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
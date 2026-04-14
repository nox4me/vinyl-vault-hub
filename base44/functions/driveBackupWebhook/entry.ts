import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

// This function is called by the Google Drive webhook automation when the backup file changes
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));

    const resourceState = body?.data?._provider_meta?.['x-goog-resource-state'];
    // Only process actual file changes (not sync pings)
    if (!resourceState || resourceState === 'sync') {
      return Response.json({ ok: true, skipped: 'sync ping' });
    }

    // Find all users who have a drive_backup_file_id configured
    const allUsers = await base44.asServiceRole.entities.User.list();
    const matchingUsers = allUsers.filter(u => u.drive_backup_file_id);

    for (const user of matchingUsers) {
      try {
        const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
        const fileRes = await fetch(`https://www.googleapis.com/drive/v3/files/${user.drive_backup_file_id}?alt=media`, {
          headers: { Authorization: `Bearer ${accessToken}` }
        });
        if (!fileRes.ok) continue;

        const backupData = await fileRes.json();
        const records = Array.isArray(backupData) ? backupData : backupData.records;
        if (!records || !Array.isArray(records)) continue;

        const existingRecords = await base44.asServiceRole.entities.Record.filter({ created_by: user.email });
        const existingMap = {};
        for (const r of existingRecords) {
          existingMap[`${r.artist}__${r.title}`] = r;
        }

        for (const record of records) {
          if (!record.title || !record.artist) continue;
          const { id, created_date, updated_date, created_by, ...data } = record;
          const key = `${data.artist}__${data.title}`;
          if (existingMap[key]) {
            await base44.asServiceRole.entities.Record.update(existingMap[key].id, data);
          } else {
            await base44.asServiceRole.entities.Record.create({ ...data, created_by: user.email });
          }
        }
      } catch (e) {
        console.error(`Failed to sync for user ${user.email}:`, e.message);
      }
    }

    return Response.json({ ok: true, triggered: matchingUsers.length });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
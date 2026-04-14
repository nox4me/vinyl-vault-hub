import React, { useState, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Upload, Download, Database, ListMusic, Disc3, Loader2, CheckCircle2, AlertCircle, RefreshCw, Filter, Music2, ChevronDown, ChevronUp } from "lucide-react";

function StatusBadge({ result }) {
  if (!result) return null;
  if (result.error) return (
    <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 dark:bg-red-900/20 rounded-lg p-3">
      <AlertCircle className="w-4 h-4 flex-shrink-0" />
      {result.error}
    </div>
  );
  return (
    <div className="flex items-center gap-2 text-green-700 text-sm bg-green-50 dark:bg-green-900/20 rounded-lg p-3">
      <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
      <span>
        {result.added > 0 && `נוספו ${result.added} · `}
        {result.updated > 0 && `עודכנו ${result.updated} · `}
        {result.errors > 0 && <span className="text-amber-600">שגיאות: {result.errors} · </span>}
        הצלחה!
        {result.database_id && <span className="text-xs text-green-600 block mt-0.5">DB: {result.database_id.substring(0, 8)}...</span>}
      </span>
    </div>
  );
}

function FilterPanel({ records, filters, onChange }) {
  const genres = useMemo(() => [...new Set(records.map(r => r.genre).filter(Boolean))], [records]);
  const artists = useMemo(() => [...new Set(records.map(r => r.artist).filter(Boolean))].sort(), [records]);
  const formats = useMemo(() => [...new Set(records.map(r => r.format).filter(Boolean))], [records]);
  const conditions = useMemo(() => [...new Set(records.map(r => r.condition).filter(Boolean))], [records]);
  const years = useMemo(() => {
    const ys = [...new Set(records.map(r => r.year).filter(Boolean))].sort((a, b) => b - a);
    return ys;
  }, [records]);

  return (
    <div className="bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl p-3 space-y-2">
      <p className="text-xs font-bold text-stone-500 uppercase tracking-wider flex items-center gap-1">
        <Filter className="w-3 h-3" /> סינון תקליטים לייצוא
      </p>
      <div className="grid grid-cols-2 gap-2">
        <select value={filters.genre} onChange={e => onChange({ ...filters, genre: e.target.value })}
          className="text-xs border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1.5 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-200">
          <option value="">כל הז'אנרים</option>
          {genres.map(g => <option key={g} value={g}>{g}</option>)}
        </select>
        <select value={filters.artist} onChange={e => onChange({ ...filters, artist: e.target.value })}
          className="text-xs border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1.5 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-200">
          <option value="">כל האמנים</option>
          {artists.map(a => <option key={a} value={a}>{a}</option>)}
        </select>
        <select value={filters.format} onChange={e => onChange({ ...filters, format: e.target.value })}
          className="text-xs border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1.5 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-200">
          <option value="">כל הפורמטים</option>
          {formats.map(f => <option key={f} value={f}>{f}</option>)}
        </select>
        <select value={filters.condition} onChange={e => onChange({ ...filters, condition: e.target.value })}
          className="text-xs border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1.5 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-200">
          <option value="">כל המצבים</option>
          {conditions.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={filters.year} onChange={e => onChange({ ...filters, year: e.target.value })}
          className="text-xs border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1.5 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-200 col-span-2">
          <option value="">כל השנים</option>
          {years.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>
    </div>
  );
}

function PlaylistSelector({ playlists, records, selectedIds, onChange }) {
  const [expanded, setExpanded] = useState(null);

  const getPlaylistTracks = (pl) => {
    if (pl.track_ids?.length > 0) {
      return pl.track_ids.map(tid => {
        const [recordId, trackNum] = tid.split('_');
        const rec = records.find(r => r.id === recordId);
        if (!rec) return null;
        const track = rec.tracks?.find(t => t.number === parseInt(trackNum));
        return track ? { title: track.title, artist: rec.artist, album: rec.title } : null;
      }).filter(Boolean);
    }
    return pl.record_ids?.map(rid => {
      const rec = records.find(r => r.id === rid);
      return rec ? { title: rec.title, artist: rec.artist, album: rec.title } : null;
    }).filter(Boolean) || [];
  };

  return (
    <div className="space-y-1.5 max-h-48 overflow-y-auto">
      {playlists.map(pl => {
        const isSelected = selectedIds.includes(pl.id);
        const tracks = getPlaylistTracks(pl);
        const isExpanded = expanded === pl.id;
        return (
          <div key={pl.id} className={`border rounded-lg overflow-hidden transition-colors ${isSelected ? 'border-indigo-400 dark:border-indigo-600 bg-indigo-50 dark:bg-indigo-950/30' : 'border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900'}`}>
            <div className="flex items-center gap-2 p-2">
              <input type="checkbox" checked={isSelected}
                onChange={() => onChange(isSelected ? selectedIds.filter(id => id !== pl.id) : [...selectedIds, pl.id])}
                className="rounded" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-stone-900 dark:text-white truncate">{pl.name}</p>
                <p className="text-xs text-stone-400">{tracks.length} שירים</p>
              </div>
              {tracks.length > 0 && (
                <button onClick={() => setExpanded(isExpanded ? null : pl.id)}
                  className="text-stone-400 hover:text-stone-600 p-1">
                  {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
              )}
            </div>
            {isExpanded && tracks.length > 0 && (
              <div className="border-t border-stone-100 dark:border-stone-800 px-3 pb-2 pt-1 space-y-0.5">
                {tracks.map((t, i) => (
                  <p key={i} className="text-xs text-stone-500 dark:text-stone-400 truncate">
                    {i + 1}. {t.artist} – {t.title}
                  </p>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function NotionSyncDialog({ open, onClose }) {
  const [loading, setLoading] = useState(null);
  const [result, setResult] = useState(null);
  const [notionDbs, setNotionDbs] = useState([]);
  const [selectedRecordDb, setSelectedRecordDb] = useState('');
  const [selectedPlaylistDb, setSelectedPlaylistDb] = useState('');
  const [importResult, setImportResult] = useState(null);
  const [recordFilters, setRecordFilters] = useState({ genre: '', artist: '', format: '', condition: '', year: '' });
  const [selectedPlaylistIds, setSelectedPlaylistIds] = useState([]);
  const [showFilters, setShowFilters] = useState(false);

  const { data: records = [] } = useQuery({
    queryKey: ['records'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Record.filter({ created_by: user.email, in_collection: true });
    },
    enabled: open,
  });

  const { data: playlists = [] } = useQuery({
    queryKey: ['playlists'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Playlist.filter({ created_by: user.email });
    },
    enabled: open,
  });

  const filteredRecords = useMemo(() => records.filter(r => {
    if (recordFilters.genre && r.genre !== recordFilters.genre) return false;
    if (recordFilters.artist && r.artist !== recordFilters.artist) return false;
    if (recordFilters.format && r.format !== recordFilters.format) return false;
    if (recordFilters.condition && r.condition !== recordFilters.condition) return false;
    if (recordFilters.year && String(r.year) !== String(recordFilters.year)) return false;
    return true;
  }), [records, recordFilters]);

  const selectedPlaylists = useMemo(() =>
    selectedPlaylistIds.length === 0 ? playlists : playlists.filter(pl => selectedPlaylistIds.includes(pl.id)),
    [playlists, selectedPlaylistIds]
  );

  const getPlaylistTracks = (pl) => {
    if (pl.track_ids?.length > 0) {
      return pl.track_ids.map(tid => {
        const [recordId, trackNum] = tid.split('_');
        const rec = records.find(r => r.id === recordId);
        if (!rec) return null;
        const track = rec.tracks?.find(t => t.number === parseInt(trackNum));
        return track ? { title: track.title, artist: rec.artist, album: rec.title, bpm: track.bpm, duration: track.duration } : null;
      }).filter(Boolean);
    }
    return pl.record_ids?.map(rid => {
      const rec = records.find(r => r.id === rid);
      return rec ? { title: rec.title, artist: rec.artist, album: rec.title } : null;
    }).filter(Boolean) || [];
  };

  const searchDatabases = async () => {
    setLoading('search');
    setResult(null);
    const res = await base44.functions.invoke('notionSync', { action: 'search_databases' });
    setNotionDbs(res.data?.databases || []);
    setLoading(null);
  };

  const exportRecords = async () => {
    setLoading('export_records');
    setResult(null);
    const res = await base44.functions.invoke('notionSync', {
      action: 'export_records',
      database_id: selectedRecordDb || null,
      records: filteredRecords.map(r => ({
        id: r.id, title: r.title, artist: r.artist, year: r.year,
        genre: r.genre, format: r.format, speed: r.speed, condition: r.condition,
        label: r.label, record_number: r.record_number, rating: r.rating,
        bpm: r.bpm, spotify_url: r.spotify_url, discogs_url: r.discogs_url,
        notes: r.notes, tags: r.tags,
        tracks: r.tracks || [],
      })),
    });
    setResult(res.data);
    if (res.data?.database_id) setSelectedRecordDb(res.data.database_id);
    setLoading(null);
  };

  const exportPlaylists = async () => {
    setLoading('export_playlists');
    setResult(null);

    const playlistsToExport = selectedPlaylistIds.length > 0
      ? playlists.filter(pl => selectedPlaylistIds.includes(pl.id))
      : playlists;

    const playlistsWithTracks = playlistsToExport.map(pl => ({
      id: pl.id,
      name: pl.name,
      description: pl.description || '',
      cover_emoji: pl.cover_emoji || '',
      tracks: getPlaylistTracks(pl),
    }));

    const res = await base44.functions.invoke('notionSync', {
      action: 'export_playlists',
      database_id: selectedPlaylistDb || null,
      playlists: playlistsWithTracks,
    });
    setResult(res.data);
    if (res.data?.database_id) setSelectedPlaylistDb(res.data.database_id);
    setLoading(null);
  };

  const importRecords = async () => {
    if (!selectedRecordDb) return;
    setLoading('import_records');
    setImportResult(null);
    const res = await base44.functions.invoke('notionSync', {
      action: 'import_records',
      database_id: selectedRecordDb,
    });
    const imported = res.data?.records || [];
    let updated = 0;
    for (const rec of imported) {
      if (!rec.title || !rec.artist || !rec.vinyl_vault_id) continue;
      const updateData = {};
      ['title','artist','year','genre','condition','rating','bpm','record_number'].forEach(k => { if (rec[k]) updateData[k] = rec[k]; });
      await base44.entities.Record.update(rec.vinyl_vault_id, updateData);
      updated++;
    }
    setImportResult({ total: imported.length, updated });
    setLoading(null);
  };

  const hasActiveFilters = Object.values(recordFilters).some(Boolean);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <div className="w-8 h-8 bg-black rounded-lg flex items-center justify-center flex-shrink-0">
              <span className="text-white text-xs font-bold">N</span>
            </div>
            סנכרון עם Notion
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Stats */}
          <div className="flex gap-3">
            <div className="flex-1 bg-stone-50 dark:bg-stone-900 rounded-lg p-3 text-center border border-stone-200 dark:border-stone-800">
              <Disc3 className="w-5 h-5 mx-auto mb-1 text-stone-500" />
              <p className="text-xl font-bold text-stone-900 dark:text-white">
                {hasActiveFilters ? <><span className="text-indigo-600">{filteredRecords.length}</span><span className="text-sm text-stone-400">/{records.length}</span></> : records.length}
              </p>
              <p className="text-xs text-stone-500">תקליטים{hasActiveFilters ? ' (מסונן)' : ''}</p>
            </div>
            <div className="flex-1 bg-stone-50 dark:bg-stone-900 rounded-lg p-3 text-center border border-stone-200 dark:border-stone-800">
              <ListMusic className="w-5 h-5 mx-auto mb-1 text-stone-500" />
              <p className="text-xl font-bold text-stone-900 dark:text-white">
                {selectedPlaylistIds.length > 0 ? <><span className="text-indigo-600">{selectedPlaylistIds.length}</span><span className="text-sm text-stone-400">/{playlists.length}</span></> : playlists.length}
              </p>
              <p className="text-xs text-stone-500">פלייליסטים{selectedPlaylistIds.length > 0 ? ' (נבחרו)' : ''}</p>
            </div>
          </div>

          {/* Search DBs */}
          <div className="bg-indigo-50 dark:bg-indigo-950/30 rounded-xl p-3 border border-indigo-200 dark:border-indigo-800 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-indigo-800 dark:text-indigo-300 flex items-center gap-2">
                <Database className="w-4 h-4" /> מסדי נתונים ב-Notion
              </p>
              <Button size="sm" variant="outline" onClick={searchDatabases} disabled={loading === 'search'}
                className="h-7 text-xs gap-1.5">
                {loading === 'search' ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                חפש
              </Button>
            </div>
            {notionDbs.length > 0 && (
              <div className="space-y-2">
                <div>
                  <label className="text-xs text-indigo-600 dark:text-indigo-400 mb-1 block">מסד נתונים לתקליטים:</label>
                  <select value={selectedRecordDb} onChange={e => setSelectedRecordDb(e.target.value)}
                    className="w-full text-xs border border-indigo-200 dark:border-indigo-700 rounded-lg px-2 py-1.5 bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-200">
                    <option value="">צור חדש אוטומטית</option>
                    {notionDbs.map(db => <option key={db.id} value={db.id}>{db.title?.[0]?.text?.content || 'ללא שם'} ({db.id.substring(0, 8)}...)</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-indigo-600 dark:text-indigo-400 mb-1 block">מסד נתונים לפלייליסטים:</label>
                  <select value={selectedPlaylistDb} onChange={e => setSelectedPlaylistDb(e.target.value)}
                    className="w-full text-xs border border-indigo-200 dark:border-indigo-700 rounded-lg px-2 py-1.5 bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-200">
                    <option value="">צור חדש אוטומטית</option>
                    {notionDbs.map(db => <option key={db.id} value={db.id}>{db.title?.[0]?.text?.content || 'ללא שם'} ({db.id.substring(0, 8)}...)</option>)}
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Records Export with filters */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-stone-500 uppercase tracking-wider flex items-center gap-1">
                <Disc3 className="w-3 h-3" /> ייצוא תקליטים → Notion
              </p>
              <button onClick={() => setShowFilters(v => !v)}
                className={`text-xs flex items-center gap-1 px-2 py-1 rounded-lg border transition-colors ${showFilters || hasActiveFilters ? 'bg-indigo-100 dark:bg-indigo-900/40 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300' : 'border-stone-200 dark:border-stone-700 text-stone-500'}`}>
                <Filter className="w-3 h-3" />
                {hasActiveFilters ? 'סינון פעיל' : 'סינון'}
              </button>
            </div>
            {showFilters && (
              <FilterPanel records={records} filters={recordFilters} onChange={setRecordFilters} />
            )}
            {hasActiveFilters && (
              <p className="text-xs text-indigo-600 dark:text-indigo-400">
                {filteredRecords.length} תקליטים ייוצאו (מתוך {records.length})
              </p>
            )}
            <Button onClick={exportRecords} disabled={!!loading || filteredRecords.length === 0}
              className="w-full gap-2 bg-black hover:bg-stone-800 text-white">
              {loading === 'export_records' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              ייצא {hasActiveFilters ? filteredRecords.length : records.length} תקליטים
            </Button>
          </div>

          {/* Playlists Export with selection */}
          <div className="space-y-2">
            <p className="text-xs font-bold text-stone-500 uppercase tracking-wider flex items-center gap-1">
              <ListMusic className="w-3 h-3" /> ייצוא פלייליסטים → Notion
            </p>
            {playlists.length > 0 && (
              <>
                <div className="flex items-center justify-between">
                  <p className="text-xs text-stone-500">בחר פלייליסטים לייצוא (ריק = הכל)</p>
                  <div className="flex gap-1">
                    <button onClick={() => setSelectedPlaylistIds(playlists.map(p => p.id))}
                      className="text-xs text-indigo-600 hover:underline">הכל</button>
                    <span className="text-stone-300">|</span>
                    <button onClick={() => setSelectedPlaylistIds([])}
                      className="text-xs text-stone-400 hover:underline">נקה</button>
                  </div>
                </div>
                <PlaylistSelector
                  playlists={playlists}
                  records={records}
                  selectedIds={selectedPlaylistIds}
                  onChange={setSelectedPlaylistIds}
                />
              </>
            )}
            <Button onClick={exportPlaylists} disabled={!!loading || playlists.length === 0}
              className="w-full gap-2 bg-black hover:bg-stone-800 text-white">
              {loading === 'export_playlists' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              ייצא {selectedPlaylistIds.length > 0 ? selectedPlaylistIds.length : playlists.length} פלייליסטים
            </Button>
          </div>

          {/* Import */}
          <div className="space-y-2">
            <p className="text-xs font-bold text-stone-500 uppercase tracking-wider">יבוא ← Notion (עדכון תקליטים קיימים)</p>
            <Button onClick={importRecords} disabled={!!loading || !selectedRecordDb} variant="outline" className="w-full gap-2">
              {loading === 'import_records' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              יבא עדכונים מ-Notion
            </Button>
            {!selectedRecordDb && <p className="text-xs text-stone-400 text-center">בחר מסד נתונים תחילה (לחץ "חפש")</p>}
          </div>

          {/* Results */}
          {result && <StatusBadge result={result} />}
          {importResult && (
            <div className="flex items-center gap-2 text-green-700 text-sm bg-green-50 dark:bg-green-900/20 rounded-lg p-3">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              נמצאו {importResult.total} רשומות, עודכנו {importResult.updated} תקליטים
            </div>
          )}

          <p className="text-xs text-stone-400 text-center">
            הייצוא יוצר/מעדכן מסד נתונים ב-Notion עם כל פרטי השירים
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
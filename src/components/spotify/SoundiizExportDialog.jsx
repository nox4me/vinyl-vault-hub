import React, { useState } from 'react';
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, Music, ExternalLink, CheckCircle2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function SoundiizExportDialog({ open, onClose, records }) {
  const [playlistName, setPlaylistName] = useState('האוסף שלי');
  const [selectedRecords, setSelectedRecords] = useState(new Set());
  const [exporting, setExporting] = useState(false);
  const [result, setResult] = useState(null);

  // Initialize with all records selected when opening
  React.useEffect(() => {
    if (open) {
      setSelectedRecords(new Set(records.map(r => r.id)));
      setResult(null);
    }
  }, [open, records]);

  const toggleRecord = (id) => {
    setSelectedRecords(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => setSelectedRecords(new Set(records.map(r => r.id)));
  const clearAll = () => setSelectedRecords(new Set());

  const buildTracks = () => {
    const tracks = [];
    for (const record of records) {
      if (!selectedRecords.has(record.id)) continue;
      if (record.tracks && record.tracks.length > 0) {
        for (const track of record.tracks) {
          tracks.push({ title: track.title, artist: record.artist, album: record.title });
        }
      } else {
        // No tracklist — add album itself as a track
        tracks.push({ title: record.title, artist: record.artist, album: record.title });
      }
    }
    return tracks;
  };

  const handleExport = async () => {
    const tracks = buildTracks();
    if (tracks.length === 0) { alert('אין שירים לייצוא בתקליטים שנבחרו'); return; }
    setExporting(true);
    setResult(null);
    try {
      const { data } = await base44.functions.invoke('soundiizExport', {
        playlist_name: playlistName,
        tracks
      });
      setResult(data);
    } catch (error) {
      alert('שגיאה בייצוא: ' + (error.response?.data?.error || error.message));
    }
    setExporting(false);
  };

  const collectionRecords = records.filter(r => r.in_collection !== false);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Music className="w-5 h-5 text-[#1DB954]" />
            ייצוא לספוטיפיי דרך Soundiiz
          </DialogTitle>
        </DialogHeader>

        {result ? (
          <div className="space-y-4 py-4">
            <Alert className="border-green-300 bg-green-50 dark:bg-green-900/20">
              <CheckCircle2 className="w-4 h-4 text-green-600" />
              <AlertDescription className="text-green-800 dark:text-green-300">
                {result.message}<br />
                <span className="text-sm">{result.track_count} שירים נשלחו</span>
              </AlertDescription>
            </Alert>
            <p className="text-sm text-stone-600 dark:text-stone-400">
              הייצוא נשלח ל-Soundiiz. תוכל לראות את הסטטוס בלוח הבקרה של Soundiiz.
            </p>
            <div className="flex gap-3">
              <Button asChild className="gap-2">
                <a href={result.soundiiz_url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="w-4 h-4" />
                  פתח Soundiiz
                </a>
              </Button>
              <Button variant="outline" onClick={onClose}>סגור</Button>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium text-stone-700 dark:text-stone-300 mb-1 block">שם הפלייליסט בספוטיפיי</label>
                <Input
                  value={playlistName}
                  onChange={e => setPlaylistName(e.target.value)}
                  placeholder="שם הפלייליסט"
                />
              </div>

              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-stone-700 dark:text-stone-300">
                  בחר תקליטים ({selectedRecords.size} נבחרו)
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={selectAll} className="text-xs h-7">בחר הכל</Button>
                  <Button variant="outline" size="sm" onClick={clearAll} className="text-xs h-7">הסר הכל</Button>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1 border rounded-lg p-2 dark:border-stone-800 min-h-0 max-h-[300px]">
              {collectionRecords.length === 0 ? (
                <p className="text-center text-stone-500 py-4 text-sm">אין תקליטים באוסף</p>
              ) : (
                collectionRecords.map(record => (
                  <div
                    key={record.id}
                    className="flex items-center gap-3 p-2 hover:bg-stone-50 dark:hover:bg-stone-800 rounded cursor-pointer"
                    onClick={() => toggleRecord(record.id)}
                  >
                    <Checkbox checked={selectedRecords.has(record.id)} onCheckedChange={() => toggleRecord(record.id)} />
                    {record.cover_image && (
                      <img src={record.cover_image} alt={record.title} className="w-8 h-8 rounded object-cover shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-stone-900 dark:text-white truncate text-sm">{record.title}</p>
                      <p className="text-xs text-stone-500 dark:text-stone-400 truncate">{record.artist}
                        {record.tracks?.length > 0 && <span className="text-stone-400"> · {record.tracks.length} שירים</span>}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="flex gap-3 justify-end pt-2 border-t dark:border-stone-800">
              <Button variant="outline" onClick={onClose}>ביטול</Button>
              <Button
                onClick={handleExport}
                disabled={exporting || selectedRecords.size === 0 || !playlistName.trim()}
                className="gap-2 bg-[#1DB954] hover:bg-[#1ed760] text-white border-0"
              >
                {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Music className="w-4 h-4" />}
                {exporting ? 'מייצא...' : `ייצא ל-Soundiiz → Spotify`}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
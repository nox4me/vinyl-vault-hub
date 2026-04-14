import React, { useState } from 'react';
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Music, ExternalLink, CheckCircle2, AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useQuery } from "@tanstack/react-query";

export default function PlaylistSoundiizExport({ open, onClose, playlist }) {
  const [playlistName, setPlaylistName] = useState('');
  const [exporting, setExporting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const { data: records = [] } = useQuery({
    queryKey: ['records'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Record.filter({ created_by: user.email });
    },
    enabled: open,
  });

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
    enabled: open,
  });

  React.useEffect(() => {
    if (open && playlist) {
      setPlaylistName(playlist.name || '');
      setResult(null);
      setError(null);
    }
  }, [open, playlist]);

  const buildTracks = () => {
    if (!playlist) return [];
    const tracks = [];

    if (playlist.track_ids?.length > 0) {
      for (const trackId of playlist.track_ids) {
        const [recordId, trackNumber] = trackId.split('_');
        const record = records.find(r => r.id === recordId);
        if (!record) continue;
        const track = record.tracks?.find(t => t.number === parseInt(trackNumber));
        if (track) tracks.push({ title: track.title, artist: record.artist, track: track.title });
      }
    } else if (playlist.record_ids?.length > 0) {
      for (const recordId of playlist.record_ids) {
        const record = records.find(r => r.id === recordId);
        if (!record) continue;
        if (record.tracks?.length > 0) {
          for (const track of record.tracks) {
            tracks.push({ title: track.title, artist: record.artist, track: track.title });
          }
        } else {
          tracks.push({ title: record.title, artist: record.artist, track: record.title });
        }
      }
    }
    return tracks;
  };

  const handleExport = async () => {
    const tracks = buildTracks();
    if (tracks.length === 0) { alert('אין שירים לייצוא בפלייליסט'); return; }
    setExporting(true);
    setResult(null);
    setError(null);

    try {
      const { data } = await base44.functions.invoke('createSpotifyPlaylist', {
        name: playlistName,
        description: playlist?.description || '',
        tracks,
      });

      if (data.reconnect_required) {
        setError('נדרש חיבור מחדש ל-Spotify — עבור להגדרות ולחץ "התחבר מחדש"');
        setExporting(false);
        return;
      }

      setResult(data);
    } catch (err) {
      setError(err.message || 'שגיאה בייצוא');
    }
    setExporting(false);
  };

  const trackCount = buildTracks().length;
  const isSpotifyConnected = user?.spotify_connected;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Music className="w-5 h-5 text-[#1DB954]" />
            ייצוא לספוטיפיי
          </DialogTitle>
        </DialogHeader>

        {result ? (
          <div className="space-y-4 py-2">
            <Alert className="border-green-300 bg-green-50 dark:bg-green-900/20">
              <CheckCircle2 className="w-4 h-4 text-green-600" />
              <AlertDescription className="text-green-800 dark:text-green-300">
                ✅ הפלייליסט נוצר בהצלחה ב-Spotify!<br />
                <span className="text-xs">{result.tracks_added} מתוך {result.tracks_requested} שירים נמצאו ונוספו</span>
              </AlertDescription>
            </Alert>
            <div className="flex gap-3">
              <Button asChild className="gap-2 flex-1 bg-[#1DB954] hover:bg-[#1ed760] text-white border-0">
                <a href={result.playlist_url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="w-4 h-4" />
                  פתח בספוטיפיי
                </a>
              </Button>
              <Button variant="outline" onClick={onClose}>סגור</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {error && (
              <Alert className="border-red-300 bg-red-50 dark:bg-red-900/20">
                <AlertCircle className="w-4 h-4 text-red-600" />
                <AlertDescription className="text-red-800 dark:text-red-300 text-sm">{error}</AlertDescription>
              </Alert>
            )}

            {!isSpotifyConnected && (
              <Alert className="border-amber-300 bg-amber-50 dark:bg-amber-900/20">
                <AlertCircle className="w-4 h-4 text-amber-600" />
                <AlertDescription className="text-amber-800 dark:text-amber-300 text-sm">
                  עליך לחבר את חשבון Spotify בהגדרות לפני הייצוא
                </AlertDescription>
              </Alert>
            )}

            <div className="bg-stone-50 dark:bg-stone-900 rounded-lg p-3 border border-stone-200 dark:border-stone-800">
              <p className="font-semibold text-stone-900 dark:text-white text-sm">{playlist?.name}</p>
              <p className="text-xs text-stone-500 mt-0.5">{trackCount} שירים לייצוא</p>
            </div>

            <div>
              <label className="text-sm font-medium text-stone-700 dark:text-stone-300 mb-1 block">שם הפלייליסט בספוטיפיי</label>
              <Input
                value={playlistName}
                onChange={e => setPlaylistName(e.target.value)}
                placeholder="שם הפלייליסט"
              />
            </div>

            <div className="flex gap-3 justify-end pt-1 border-t dark:border-stone-800">
              <Button variant="outline" onClick={onClose}>ביטול</Button>
              <Button
                onClick={handleExport}
                disabled={exporting || trackCount === 0 || !playlistName.trim() || !isSpotifyConnected}
                className="gap-2 bg-[#1DB954] hover:bg-[#1ed760] text-white border-0"
              >
                {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Music className="w-4 h-4" />}
                {exporting ? 'מייצא...' : 'צור פלייליסט בספוטיפיי'}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
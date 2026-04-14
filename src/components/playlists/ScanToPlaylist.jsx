import React, { useState, useRef } from 'react';
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Camera, Upload, Loader2, CheckCircle2, AlertTriangle, Plus, X, Disc3 } from "lucide-react";

export default function ScanToPlaylist({ records, selectedTracks, onToggleTrack }) {
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(null); // { found: bool, record, tracks, message }
  const fileInputRef = useRef(null);

  const handleImageScan = async (file) => {
    if (!file) return;
    setScanning(true);
    setResult(null);

    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });

      const data = await base44.integrations.Core.InvokeLLM({
        prompt: `זהה את התקליט בתמונה. החזר את שם האמן ושם האלבום בדיוק. אם לא ניתן לזהות, החזר null.`,
        file_urls: [file_url],
        response_json_schema: {
          type: "object",
          properties: {
            artist: { type: "string" },
            album: { type: "string" },
            identified: { type: "boolean" }
          }
        }
      });

      if (!data.identified || !data.artist || !data.album) {
        setResult({ found: false, message: 'לא הצלחתי לזהות את התקליט מהתמונה. נסה תמונה ברורה יותר.' });
        setScanning(false);
        return;
      }

      // Search in user's collection
      const artistLower = data.artist.toLowerCase();
      const albumLower = data.album.toLowerCase();
      const matched = records.find(r =>
        r.artist?.toLowerCase().includes(artistLower) ||
        artistLower.includes(r.artist?.toLowerCase()) ||
        r.title?.toLowerCase().includes(albumLower) ||
        albumLower.includes(r.title?.toLowerCase())
      );

      if (matched) {
        setResult({
          found: true,
          record: matched,
          tracks: matched.tracks || [],
          message: `זוהה: ${matched.artist} - ${matched.title}`
        });
      } else {
        setResult({
          found: false,
          notInCollection: true,
          detectedArtist: data.artist,
          detectedAlbum: data.album,
          message: `זוהה "${data.artist} - ${data.album}" אך התקליט לא נמצא באוסף שלך.`
        });
      }
    } catch (err) {
      setResult({ found: false, message: 'שגיאה בזיהוי: ' + err.message });
    }
    setScanning(false);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) handleImageScan(file);
    e.target.value = '';
  };

  const toggleTrackFromScan = (track, record) => {
    const trackId = `${record.id}_${track.number}`;
    onToggleTrack({ ...track, trackId, recordId: record.id, recordTitle: record.title, recordArtist: record.artist, recordCover: record.cover_image });
  };

  return (
    <div className="space-y-4 p-3" dir="rtl">
      <div className="text-center space-y-2">
        <p className="text-sm text-stone-600 dark:text-stone-400">
          צלם או העלה תמונה של שער התקליט — המערכת תזהה אותו ותציג את שיריו לבחירה
        </p>
        <div className="flex gap-2 justify-center">
          <Button
            onClick={() => fileInputRef.current?.click()}
            disabled={scanning}
            className="gap-2 bg-stone-900 dark:bg-amber-600"
          >
            {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
            {scanning ? 'מזהה...' : 'צלם / העלה תמונה'}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>
      </div>

      {result && (
        <Card className={`border-2 ${result.found ? 'border-green-300 dark:border-green-700' : 'border-amber-300 dark:border-amber-700'}`}>
          <CardContent className="p-4 space-y-3">
            <div className={`flex items-center gap-2 text-sm font-medium ${result.found ? 'text-green-700 dark:text-green-400' : 'text-amber-700 dark:text-amber-400'}`}>
              {result.found ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
              {result.message}
            </div>

            {result.found && result.record && (
              <>
                {/* Record info */}
                <div className="flex items-center gap-3">
                  {result.record.cover_image ? (
                    <img src={result.record.cover_image} className="w-14 h-14 rounded-lg object-cover shadow-sm" alt={result.record.title} />
                  ) : (
                    <div className="w-14 h-14 rounded-lg bg-stone-100 dark:bg-stone-800 flex items-center justify-center">
                      <Disc3 className="w-7 h-7 text-stone-400" />
                    </div>
                  )}
                  <div>
                    <p className="font-semibold text-stone-900 dark:text-white">{result.record.title}</p>
                    <p className="text-sm text-stone-500 dark:text-stone-400">{result.record.artist}</p>
                  </div>
                </div>

                {/* Tracks */}
                {result.tracks.length > 0 ? (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-stone-500 dark:text-stone-400 mb-1">בחר שירים להוסיף:</p>
                    {result.tracks.map((track, idx) => {
                      const trackId = `${result.record.id}_${track.number}`;
                      const isSelected = selectedTracks.includes(trackId);
                      return (
                        <div
                          key={idx}
                          onClick={() => toggleTrackFromScan(track, result.record)}
                          className={`flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors text-sm ${
                            isSelected
                              ? 'bg-purple-100 dark:bg-purple-900/30 text-purple-800 dark:text-purple-200'
                              : 'hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200'
                          }`}
                        >
                          <span className="text-xs text-stone-400 w-4 font-mono">{track.number || idx + 1}</span>
                          <span className="flex-1 truncate">{track.title}</span>
                          {isSelected
                            ? <CheckCircle2 className="w-4 h-4 text-purple-500 flex-shrink-0" />
                            : <Plus className="w-4 h-4 text-stone-400 flex-shrink-0" />
                          }
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-stone-500 dark:text-stone-400">לתקליט זה אין רשימת שירים. הוסף שירים בעריכת התקליט.</p>
                )}
              </>
            )}

            {result.notInCollection && (
              <div className="bg-amber-50 dark:bg-amber-900/20 rounded-lg p-3 text-sm text-amber-800 dark:text-amber-300">
                <p className="font-medium mb-1">⚠️ התקליט לא נמצא באוסף שלך</p>
                <p className="text-xs">
                  זוהה: <strong>{result.detectedArtist} – {result.detectedAlbum}</strong>
                  <br />יתכן שחבר הביא את התקליט. אם ברצונך להשתמש בשיריו, הוסף אותו תחילה לאוסף.
                </p>
              </div>
            )}

            <Button
              variant="ghost"
              size="sm"
              className="w-full text-xs text-stone-400"
              onClick={() => setResult(null)}
            >
              <X className="w-3 h-3 ml-1" /> נקה תוצאה
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
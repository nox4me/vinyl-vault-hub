import React, { useState } from 'react';
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Disc3, AlertTriangle, Radio, Columns2, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import DeckTimer from "@/components/dj/DeckTimer";

function parseDuration(duration) {
  if (!duration) return null;
  const parts = duration.toString().split(':').map(Number);
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return null;
}

export default function PlaylistDJMode({ playlist }) {
  const [open, setOpen] = useState(false);
  const [expandedRecord, setExpandedRecord] = useState(null);
  const [dualMode, setDualMode] = useState(false);
  const [singleTrack, setSingleTrack] = useState(null);
  const [singleRecord, setSingleRecord] = useState(null);
  const [deckA, setDeckA] = useState({ track: null, record: null });
  const [deckB, setDeckB] = useState({ track: null, record: null });

  const { data: records = [] } = useQuery({
    queryKey: ['records'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Record.filter({ created_by: user.email }, '-created_date');
    },
    enabled: open,
  });

  // Get records that are in this playlist
  const playlistRecordIds = new Set(playlist?.record_ids || []);
  const playlistRecords = records.filter(r => playlistRecordIds.has(r.id) && r.tracks?.length > 0);

  // Parse track_ids: "recordId_trackNumber"
  const trackPairs = (playlist?.track_ids || []).map(tid => {
    const [recordId, trackNum] = tid.split('_');
    const record = records.find(r => r.id === recordId);
    const track = record?.tracks?.find(t => String(t.number) === String(trackNum));
    return track && record ? { track, record } : null;
  }).filter(Boolean);

  const displayItems = trackPairs.length > 0
    ? trackPairs
    : playlistRecords.flatMap(r => r.tracks.map(t => ({ track: t, record: r })));

  const groupedByRecord = playlistRecords.length > 0 && trackPairs.length === 0;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="p-2 text-amber-500 active:text-amber-600 rounded-lg active:bg-amber-50 dark:active:bg-amber-900/20 transition-colors"
        title="מצב DJ"
      >
        <Radio className="w-4 h-4" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl p-0 bg-stone-950 border-stone-800 max-h-[90vh] overflow-hidden flex flex-col" dir="rtl">
          {/* Single fullscreen timer inside dialog */}
          {!dualMode && singleTrack && singleRecord && (
            <div className="absolute inset-0 z-50 bg-stone-950 flex flex-col items-center justify-center p-6">
              <Button
                variant="outline"
                size="sm"
                onClick={() => { setSingleTrack(null); setSingleRecord(null); }}
                className="absolute top-4 right-4 border-stone-700 text-stone-300 hover:text-white gap-1.5"
              >
                <ChevronRight className="w-4 h-4" />
                חזרה לפלייליסט
              </Button>
              <DeckTimer track={singleTrack} record={singleRecord} />
            </div>
          )}

          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-stone-800 flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-600 rounded-xl">
                <Radio className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-white font-bold text-sm">מצב DJ</h2>
                <p className="text-stone-400 text-xs truncate max-w-[140px]">{playlist?.name}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant={dualMode ? "default" : "outline"}
                onClick={() => setDualMode(!dualMode)}
                className={`gap-1.5 text-xs ${dualMode ? 'bg-blue-600 hover:bg-blue-700 border-0' : 'border-stone-700 text-stone-300 hover:text-white'}`}
              >
                <Columns2 className="w-3.5 h-3.5" />
                2 דקים
              </Button>
            </div>
          </div>

          {/* Dual decks */}
          {dualMode && (
            <div className="grid grid-cols-2 gap-2 p-3 bg-stone-900/60 flex-shrink-0 border-b border-stone-800">
              <DeckTimer track={deckA.track} record={deckA.record} deckLabel="A" compact />
              <DeckTimer track={deckB.track} record={deckB.record} deckLabel="B" compact />
            </div>
          )}

          {/* Tracks list */}
          <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
            {displayItems.map(({ track, record }, idx) => {
              const hasDuration = !!parseDuration(track.duration);
              const isInA = dualMode && deckA.track === track && deckA.record?.id === record.id;
              const isInB = dualMode && deckB.track === track && deckB.record?.id === record.id;

              return (
                <div
                  key={idx}
                  className={`flex items-center gap-3 px-3 py-3 rounded-xl border transition-colors ${
                    isInA ? 'bg-blue-900/40 border-blue-700/50' : isInB ? 'bg-purple-900/40 border-purple-700/50' : 'bg-stone-900/80 border-stone-800 hover:bg-stone-800/80'
                  }`}
                >
                  <button
                    onClick={() => !dualMode && (setSingleTrack(track), setSingleRecord(record))}
                    className="flex items-center gap-3 flex-1 min-w-0 text-right"
                    disabled={dualMode}
                  >
                    <span className="text-xs text-stone-600 font-mono w-5 text-center flex-shrink-0">{idx + 1}</span>
                    {record.cover_image ? (
                      <img src={record.cover_image} className="w-10 h-10 rounded-lg object-cover flex-shrink-0" alt="" />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-stone-800 flex items-center justify-center flex-shrink-0">
                        <Disc3 className="w-5 h-5 text-stone-600" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-white text-sm font-semibold truncate">{track.title}</p>
                      <p className="text-stone-400 text-xs truncate">{record.artist}</p>
                    </div>
                    <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
                      {track.bpm && <span className="text-xs text-indigo-400 font-medium">{track.bpm} BPM</span>}
                      {hasDuration ? (
                        <span className="text-green-400 text-xs font-mono">{track.duration}</span>
                      ) : (
                        <AlertTriangle className="w-3 h-3 text-amber-600" />
                      )}
                    </div>
                  </button>

                  {dualMode && (
                    <div className="flex flex-col gap-1 flex-shrink-0">
                      <button
                        onClick={() => setDeckA({ track, record })}
                        className={`text-xs px-2.5 py-1 rounded-lg font-bold transition-colors ${isInA ? 'bg-blue-600 text-white' : 'bg-stone-800 text-blue-400 hover:bg-blue-900'}`}
                      >
                        A
                      </button>
                      <button
                        onClick={() => setDeckB({ track, record })}
                        className={`text-xs px-2.5 py-1 rounded-lg font-bold transition-colors ${isInB ? 'bg-purple-600 text-white' : 'bg-stone-800 text-purple-400 hover:bg-purple-900'}`}
                      >
                        B
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {displayItems.length === 0 && (
              <div className="text-center py-12 text-stone-500">
                <Radio className="w-10 h-10 mx-auto mb-2 text-stone-700" />
                <p className="text-sm">אין שירים בפלייליסט זה</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
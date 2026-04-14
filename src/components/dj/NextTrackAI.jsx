import React, { useState } from 'react';
import { base44 } from "@/api/base44Client";
import { Sparkles, Loader2, Disc3, Play, X, Music2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function NextTrackAI({ deckA, deckB, records, dualMode, onAssignDeck, onSinglePlay }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [vibe, setVibe] = useState('similar'); // similar, energy-up, energy-down, harmonic, surprise
  const [sourceDeck, setSourceDeck] = useState('both'); // A, B, both

  const vibeOptions = [
    { value: 'similar', label: 'דומה בסגנון' },
    { value: 'energy-up', label: 'עולה באנרגיה' },
    { value: 'energy-down', label: 'יורד באנרגיה' },
    { value: 'harmonic', label: 'תואם הרמונית (BPM)' },
    { value: 'surprise', label: 'הפתעה / ניגוד' },
  ];

  const getContextTracks = () => {
    const tracks = [];
    if ((sourceDeck === 'A' || sourceDeck === 'both') && deckA.track) {
      tracks.push({ deck: 'A', track: deckA.track, record: deckA.record });
    }
    if ((sourceDeck === 'B' || sourceDeck === 'both') && deckB.track) {
      tracks.push({ deck: 'B', track: deckB.track, record: deckB.record });
    }
    return tracks;
  };

  const buildLibrarySummary = () => {
    const allTracks = [];
    records.forEach(record => {
      (record.tracks || []).forEach(track => {
        allTracks.push({
          id: `${record.id}_${track.number}`,
          trackTitle: track.title,
          artist: record.artist,
          album: record.title,
          genre: record.genre,
          bpm: track.bpm || record.bpm,
          duration: track.duration,
          year: record.year,
          recordNumber: record.record_number,
        });
      });
    });
    return allTracks;
  };

  const handleGetSuggestions = async () => {
    const contextTracks = getContextTracks();
    if (contextTracks.length === 0) return;

    setLoading(true);
    setSuggestions([]);

    const library = buildLibrarySummary();
    const nowPlayingDesc = contextTracks.map(ct =>
      `דק ${ct.deck}: "${ct.track.title}" מאת ${ct.record.artist} (${ct.record.genre || 'ז׳אנר לא ידוע'}, BPM: ${ct.track.bpm || 'לא ידוע'}, אלבום: ${ct.record.title})`
    ).join('\n');

    const vibeDesc = vibeOptions.find(v => v.value === vibe)?.label || vibe;

    try {
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `אתה DJ מקצועי. עכשיו מתנגנות השירים הבאות:\n${nowPlayingDesc}\n\nהספרייה הזמינה (${library.length} שירים):\n${JSON.stringify(library.slice(0, 200))}\n\nהמלץ על 5 שירים שמתאים להתנגן הבא בוויב של: "${vibeDesc}"\n\nתסביר קצר לכל המלצה מדוע היא מתאימה לעכשיו (BPM, ז׳אנר, אנרגיה, וכו').`,
        response_json_schema: {
          type: "object",
          properties: {
            suggestions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  trackId: { type: "string" },
                  trackTitle: { type: "string" },
                  artist: { type: "string" },
                  album: { type: "string" },
                  reason: { type: "string" },
                  bpm: { type: "number" },
                  energy_match: { type: "string" }
                }
              }
            }
          }
        }
      });

      // Enrich with actual record/track references
      const enriched = (result.suggestions || []).map(s => {
        // Find matching track in records
        for (const record of records) {
          for (const track of (record.tracks || [])) {
            if (
              s.trackId === `${record.id}_${track.number}` ||
              (track.title?.toLowerCase() === s.trackTitle?.toLowerCase() && record.artist?.toLowerCase() === s.artist?.toLowerCase())
            ) {
              return { ...s, track, record };
            }
          }
        }
        return { ...s, track: null, record: null };
      }).filter(s => s.track && s.record);

      setSuggestions(enriched);
    } catch (e) {
      alert('שגיאה: ' + e.message);
    }
    setLoading(false);
  };

  const hasDecks = deckA.track || deckB.track;

  return (
    <>
      <Button
        size="sm"
        onClick={() => setOpen(true)}
        disabled={!hasDecks}
        className={`gap-1 text-xs border-stone-700 text-stone-300 hover:bg-stone-800 ${!hasDecks ? 'opacity-40' : ''}`}
        variant="outline"
      >
        <Sparkles className="w-3 h-3 text-amber-400" />
        AI הבא
      </Button>

      {open && (
        <div className="fixed inset-0 z-[60] bg-black/80 flex items-end sm:items-center justify-center p-4" onClick={() => setOpen(false)}>
          <div
            className="bg-stone-950 border border-stone-700 rounded-2xl w-full max-w-md max-h-[85vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
            dir="rtl"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-stone-800">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span className="font-bold text-white text-sm">המלצת AI – שיר הבא</span>
              </div>
              <button onClick={() => setOpen(false)} className="text-stone-500 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Now playing context */}
            <div className="p-4 border-b border-stone-800 space-y-2">
              <p className="text-xs text-stone-500 mb-2">מתנגן עכשיו:</p>
              {deckA.track && (
                <div className="flex items-center gap-2 bg-blue-900/30 border border-blue-800 rounded-lg p-2">
                  <span className="text-[10px] font-black text-white bg-blue-600 px-1.5 py-0.5 rounded">A</span>
                  {deckA.record?.cover_image && <img src={deckA.record.cover_image} className="w-7 h-7 rounded object-cover" alt="" />}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-white font-medium truncate">{deckA.track.title}</p>
                    <p className="text-[10px] text-stone-400 truncate">{deckA.record?.artist}</p>
                  </div>
                  {deckA.track.bpm && <span className="text-[10px] text-indigo-400 font-mono">{deckA.track.bpm}</span>}
                </div>
              )}
              {deckB.track && (
                <div className="flex items-center gap-2 bg-purple-900/30 border border-purple-800 rounded-lg p-2">
                  <span className="text-[10px] font-black text-white bg-purple-600 px-1.5 py-0.5 rounded">B</span>
                  {deckB.record?.cover_image && <img src={deckB.record.cover_image} className="w-7 h-7 rounded object-cover" alt="" />}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-white font-medium truncate">{deckB.track.title}</p>
                    <p className="text-[10px] text-stone-400 truncate">{deckB.record?.artist}</p>
                  </div>
                  {deckB.track.bpm && <span className="text-[10px] text-indigo-400 font-mono">{deckB.track.bpm}</span>}
                </div>
              )}
            </div>

            {/* Vibe + source deck controls */}
            <div className="p-4 border-b border-stone-800 space-y-3">
              <div>
                <label className="text-xs text-stone-500 mb-1 block">וויב / כיוון</label>
                <Select value={vibe} onValueChange={setVibe}>
                  <SelectTrigger className="bg-stone-800 border-stone-700 text-white h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-stone-800 border-stone-700 text-white">
                    {vibeOptions.map(v => (
                      <SelectItem key={v.value} value={v.value}>{v.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {dualMode && deckA.track && deckB.track && (
                <div>
                  <label className="text-xs text-stone-500 mb-1 block">על בסיס דק</label>
                  <Select value={sourceDeck} onValueChange={setSourceDeck}>
                    <SelectTrigger className="bg-stone-800 border-stone-700 text-white h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-stone-800 border-stone-700 text-white">
                      <SelectItem value="both">שניהם</SelectItem>
                      <SelectItem value="A">דק A בלבד</SelectItem>
                      <SelectItem value="B">דק B בלבד</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <Button
                onClick={handleGetSuggestions}
                disabled={loading}
                className="w-full bg-amber-600 hover:bg-amber-700 text-white gap-2 text-sm"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {loading ? 'מחפש...' : 'קבל המלצות'}
              </Button>
            </div>

            {/* Suggestions */}
            {suggestions.length > 0 && (
              <div className="p-4 space-y-3">
                <p className="text-xs text-stone-400 font-medium">המלצות ({suggestions.length}):</p>
                {suggestions.map((s, i) => (
                  <div key={i} className="bg-stone-900 border border-stone-800 rounded-xl p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-amber-500 font-bold w-5">#{i + 1}</span>
                      {s.record?.cover_image ? (
                        <img src={s.record.cover_image} className="w-9 h-9 rounded-lg object-cover flex-shrink-0" alt="" />
                      ) : (
                        <div className="w-9 h-9 rounded-lg bg-stone-800 flex items-center justify-center flex-shrink-0">
                          <Disc3 className="w-4 h-4 text-stone-600" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{s.track.title}</p>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs text-stone-400 truncate">{s.record.artist}</span>
                          {s.record.record_number && (
                            <span className="text-xs text-amber-500 font-mono">#{s.record.record_number}</span>
                          )}
                          {(s.track.bpm || s.bpm) && (
                            <span className="text-xs text-indigo-400 font-medium">{s.track.bpm || s.bpm} BPM</span>
                          )}
                        </div>
                      </div>
                    </div>
                    {s.reason && (
                      <p className="text-xs text-stone-400 leading-relaxed border-t border-stone-800 pt-2">{s.reason}</p>
                    )}
                    {/* Action buttons */}
                    <div className="flex gap-1.5 pt-1">
                      {!dualMode ? (
                        <button
                          onClick={() => { onSinglePlay(s.track, s.record); setOpen(false); }}
                          className="flex-1 flex items-center justify-center gap-1.5 py-1.5 bg-amber-600 hover:bg-amber-700 rounded-lg text-xs font-medium text-white transition-colors"
                        >
                          <Play className="w-3 h-3" /> הפעל
                        </button>
                      ) : (
                        <>
                          <button
                            onClick={() => { onAssignDeck('A', s.track, s.record); setOpen(false); }}
                            className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-blue-700 hover:bg-blue-600 rounded-lg text-xs font-bold text-white transition-colors"
                          >
                            דק A
                          </button>
                          <button
                            onClick={() => { onAssignDeck('B', s.track, s.record); setOpen(false); }}
                            className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-purple-700 hover:bg-purple-600 rounded-lg text-xs font-bold text-white transition-colors"
                          >
                            דק B
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!loading && suggestions.length === 0 && (
              <div className="p-6 text-center text-stone-600">
                <Music2 className="w-10 h-10 mx-auto mb-2 text-stone-800" />
                <p className="text-xs">לחץ "קבל המלצות" לקבלת הצעות מה-AI</p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
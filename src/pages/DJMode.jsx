import React, { useState, useMemo } from 'react';
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Disc3, Play, ChevronDown, ChevronUp, AlertTriangle, Music2, Search, Radio, SlidersHorizontal, Columns2, Sparkles, Loader2, ListMusic, Check } from "lucide-react";
import NextTrackAI from "@/components/dj/NextTrackAI";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import DeckTimer from "@/components/dj/DeckTimer";
import FloatingDeckMini from "@/components/dj/FloatingDeckMini";

function parseDuration(duration) {
  if (!duration) return null;
  const parts = duration.toString().split(':').map(Number);
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function DJMode({ preloadPlaylist = null }) {
  const [search, setSearch] = useState('');
  const [expandedRecord, setExpandedRecord] = useState(null);
  const [filterGenre, setFilterGenre] = useState('all');
  const [filterHasDuration, setFilterHasDuration] = useState('all');
  const [filterBpmMin, setFilterBpmMin] = useState('');
  const [filterBpmMax, setFilterBpmMax] = useState('');
  const [filterSpeed, setFilterSpeed] = useState('all');
  const [filterRecordNumber, setFilterRecordNumber] = useState('');
  const [filterArtist, setFilterArtist] = useState('');
  const [filterDurationMin, setFilterDurationMin] = useState('');
  const [filterDurationMax, setFilterDurationMax] = useState('');
  const [filterCondition, setFilterCondition] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [dualMode, setDualMode] = useState(false);
  const [activeTab, setActiveTab] = useState('records');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState(null);
  const [playlistSearch, setPlaylistSearch] = useState('');

  const [autoFillLoading, setAutoFillLoading] = useState(null);
  const [selectedForFill, setSelectedForFill] = useState([]);
  const [showBulkFill, setShowBulkFill] = useState(false);

  const [singleTrack, setSingleTrack] = useState(null);
  const [singleRecord, setSingleRecord] = useState(null);

  const [deckA, setDeckA] = useState({ track: null, record: null });
  const [deckB, setDeckB] = useState({ track: null, record: null });
  const [playedTrackIds, setPlayedTrackIds] = useState(new Set());

  const queryClient = useQueryClient();

  const { data: records = [], isLoading } = useQuery({
    queryKey: ['records'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Record.filter({ created_by: user.email, in_collection: true }, '-created_date');
    },
  });

  const { data: playlists = [] } = useQuery({
    queryKey: ['playlists'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Playlist.filter({ created_by: user.email }, '-created_date');
    },
  });

  const selectedPlaylist = playlists.find(p => p.id === selectedPlaylistId);
  const playlistTracks = useMemo(() => {
    if (!selectedPlaylist) return [];
    const trackIds = selectedPlaylist.track_ids || [];
    const result = [];
    trackIds.forEach(trackId => {
      const [recordId, trackNumber] = trackId.split('_');
      const record = records.find(r => r.id === recordId);
      if (!record?.tracks) return;
      const track = record.tracks.find(t => t.number === parseInt(trackNumber));
      if (!track) return;
      result.push({ track, record });
    });
    return result;
  }, [selectedPlaylist, records]);

  const genres = [...new Set(records.flatMap(r => r.genre ? [r.genre] : []))];
  const artists = [...new Set(records.map(r => r.artist).filter(Boolean))].sort();
  const conditions = [...new Set(records.map(r => r.condition).filter(Boolean))];

  const filtered = records.filter(r => {
    if (!r.tracks || r.tracks.length === 0) return false;
    const s = search.toLowerCase().trim();
    if (s && !r.title?.toLowerCase().includes(s) && !r.artist?.toLowerCase().includes(s)) return false;
    if (filterGenre !== 'all' && r.genre !== filterGenre) return false;
    if (filterSpeed !== 'all' && r.speed !== filterSpeed) return false;
    if (filterRecordNumber && !r.record_number?.toLowerCase().includes(filterRecordNumber.toLowerCase())) return false;
    if (filterArtist && r.artist !== filterArtist) return false;
    if (filterCondition !== 'all' && r.condition !== filterCondition) return false;
    if (filterHasDuration === 'with' && !r.tracks.some(t => parseDuration(t.duration))) return false;
    if (filterHasDuration === 'without' && r.tracks.every(t => parseDuration(t.duration))) return false;
    return true;
  });

  const bpmMin = filterBpmMin ? parseInt(filterBpmMin) : null;
  const bpmMax = filterBpmMax ? parseInt(filterBpmMax) : null;
  const durMin = filterDurationMin ? parseInt(filterDurationMin) * 60 : null;
  const durMax = filterDurationMax ? parseInt(filterDurationMax) * 60 : null;

  const recordsView = filtered.map(record => {
    if (!bpmMin && !bpmMax && !durMin && !durMax) return record;
    const filteredTracks = record.tracks.filter(t => {
      if (bpmMin && (!t.bpm || t.bpm < bpmMin)) return false;
      if (bpmMax && (!t.bpm || t.bpm > bpmMax)) return false;
      const secs = parseDuration(t.duration);
      if (durMin && (!secs || secs < durMin)) return false;
      if (durMax && (!secs || secs > durMax)) return false;
      return true;
    });
    if (filteredTracks.length === 0) return null;
    return { ...record, tracks: filteredTracks };
  }).filter(Boolean);

  const hasActiveFilters = filterGenre !== 'all' || filterHasDuration !== 'all' || filterBpmMin || filterBpmMax || filterSpeed !== 'all' || filterRecordNumber || filterArtist || filterCondition !== 'all' || filterDurationMin || filterDurationMax;

  const clearFilters = () => {
    setFilterGenre('all'); setFilterHasDuration('all'); setFilterBpmMin(''); setFilterBpmMax('');
    setFilterSpeed('all'); setFilterRecordNumber(''); setFilterArtist(''); setFilterCondition('all');
    setFilterDurationMin(''); setFilterDurationMax('');
  };

  const markPlayed = (track, record) => {
    const id = `${record.id}_${track.number}`;
    setPlayedTrackIds(prev => new Set([...prev, id]));
  };

  const isPlayed = (track, record) => playedTrackIds.has(`${record.id}_${track.number}`);

  const handleTrackClick = (track, record) => {
    if (dualMode) return;
    markPlayed(track, record);
    setSingleTrack(track);
    setSingleRecord(record);
  };

  const assignToDeck = (deck, track, record) => {
    markPlayed(track, record);
    if (deck === 'A') setDeckA({ track, record });
    else setDeckB({ track, record });
  };

  const handleAutoFill = async (record) => {
    setAutoFillLoading(record.id);
    try {
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `For the album "${record.title}" by "${record.artist}" (${record.year || ''}), provide accurate data for each track:
${record.tracks.map((t, i) => `${i + 1}. ${t.title}`).join('\n')}

Return the exact BPM, duration (MM:SS), and RPM (33 or 45) for each track from real data.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: "object",
          properties: {
            rpm: { type: "string" },
            tracks: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  number: { type: "number" },
                  bpm: { type: "number" },
                  duration: { type: "string" }
                }
              }
            }
          }
        }
      });

      const updatedTracks = record.tracks.map((t, i) => {
        const info = result.tracks?.[i];
        if (!info) return t;
        return {
          ...t,
          ...(info.bpm ? { bpm: info.bpm } : {}),
          ...(info.duration ? { duration: info.duration } : {})
        };
      });

      const updateData = { tracks: updatedTracks };
      if (result.rpm) updateData.speed = result.rpm;

      await base44.entities.Record.update(record.id, updateData);
    } catch (e) {
      alert('שגיאה: ' + e.message);
    }
    setAutoFillLoading(null);
  };

  const handleBulkAutoFill = async (recordIds) => {
    const label = recordIds.length === records.length ? 'all' : 'selected';
    setAutoFillLoading(label);
    const toFill = records.filter(r => recordIds.includes(r.id) && r.tracks?.length > 0);
    for (const record of toFill) {
      await handleAutoFill(record);
    }
    await queryClient.invalidateQueries({ queryKey: ['records'] });
    setAutoFillLoading(null);
    setShowBulkFill(false);
    setSelectedForFill([]);
  };

  const toggleSelectForFill = (id) => {
    setSelectedForFill(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  return (
    <div className="min-h-screen bg-stone-950 text-white" dir="rtl">

      {!dualMode && singleTrack && singleRecord && (
        <div className="fixed inset-0 z-50 bg-stone-950 flex flex-col items-center justify-center p-6">
          <button onClick={() => { setSingleTrack(null); setSingleRecord(null); }}
            className="absolute top-6 right-6 text-stone-400 hover:text-white text-sm">
            ✕ חזור
          </button>
          <DeckTimer track={singleTrack} record={singleRecord} />
        </div>
      )}

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-stone-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-600 rounded-xl">
              <Radio className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">מצב DJ</h1>
              <p className="text-stone-400 text-sm">בחר שיר להפעיל טיימר</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline"
              onClick={() => setShowBulkFill(v => !v)}
              className={`gap-1 text-xs ${showBulkFill ? 'bg-purple-700 border-purple-600 text-white' : 'border-stone-700 text-stone-300 hover:bg-stone-800'}`}>
              <Sparkles className="w-3 h-3" /> מלא AI
            </Button>
            <Button size="sm" variant={showFilters ? "default" : "outline"}
              onClick={() => setShowFilters(!showFilters)}
              className={`gap-1 text-xs ${showFilters ? 'bg-amber-600 hover:bg-amber-700 border-0' : 'border-stone-700 text-stone-300 hover:bg-stone-800'}`}>
              <SlidersHorizontal className="w-3 h-3" />
              פילטרים
              {hasActiveFilters && <span className="w-1.5 h-1.5 bg-amber-400 rounded-full" />}
            </Button>
            <Button size="sm" variant={dualMode ? "default" : "outline"}
              onClick={() => setDualMode(!dualMode)}
              className={`gap-1 text-xs ${dualMode ? 'bg-blue-600 hover:bg-blue-700 border-0' : 'border-stone-700 text-stone-300 hover:bg-stone-800'}`}>
              <Columns2 className="w-3 h-3" /> 2 דקים
            </Button>
            {playedTrackIds.size > 0 && (
              <button onClick={() => setPlayedTrackIds(new Set())}
                className="text-xs text-green-500 hover:text-green-400 border border-green-800 rounded-lg px-2 py-1 transition-colors flex items-center gap-1">
                <Check className="w-3 h-3" />{playedTrackIds.size}
              </button>
            )}
            <NextTrackAI
              deckA={deckA}
              deckB={deckB}
              records={records}
              dualMode={dualMode}
              onAssignDeck={assignToDeck}
              onSinglePlay={(track, record) => { setSingleTrack(track); setSingleRecord(record); }}
            />
          </div>
        </div>

        {/* Bulk Auto-fill panel */}
        {showBulkFill && (
          <div className="bg-stone-900 border border-purple-800 rounded-xl p-4 space-y-3">
            <p className="text-purple-300 text-sm font-medium flex items-center gap-2">
              <Sparkles className="w-4 h-4" /> מילוי אוטומטי עם AI
            </p>
            <p className="text-stone-400 text-xs">בחר תקליטים או מלא את כולם</p>
            <div className="max-h-48 overflow-y-auto space-y-1">
              {records.filter(r => r.tracks?.length > 0).map(r => (
                <button key={r.id} onClick={() => toggleSelectForFill(r.id)}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-right text-sm transition-colors ${
                    selectedForFill.includes(r.id) ? 'bg-purple-800/50 text-white' : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                  }`}>
                  <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${selectedForFill.includes(r.id) ? 'bg-purple-600 border-purple-600' : 'border-stone-600'}`}>
                    {selectedForFill.includes(r.id) && <Check className="w-3 h-3 text-white" />}
                  </div>
                  <span className="truncate flex-1">{r.title}</span>
                  <span className="text-stone-500 text-xs">{r.artist}</span>
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <Button size="sm"
                onClick={() => handleBulkAutoFill(records.filter(r => r.tracks?.length > 0).map(r => r.id))}
                disabled={!!autoFillLoading}
                className="flex-1 bg-purple-600 hover:bg-purple-700 text-white border-0 gap-1.5 text-xs">
                {autoFillLoading === 'all' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                מלא את כולם
              </Button>
              {selectedForFill.length > 0 && (
                <Button size="sm"
                  onClick={() => handleBulkAutoFill(selectedForFill)}
                  disabled={!!autoFillLoading}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white border-0 gap-1.5 text-xs">
                  {autoFillLoading === 'selected' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                  נבחרים ({selectedForFill.length})
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Dual Deck View */}
        {dualMode && (
          <div className="grid grid-cols-2 gap-3">
            {/* Deck A */}
            <div className="relative">
              <div className="absolute -top-2 right-2 z-10">
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-600 text-white shadow-lg tracking-widest">DECK A</span>
              </div>
              <div className="pt-2 rounded-2xl border-2 border-blue-800 bg-gradient-to-b from-blue-950/40 to-stone-900 shadow-lg shadow-blue-950/30">
                <DeckTimer track={deckA.track} record={deckA.record} deckLabel="A" compact />
              </div>
            </div>
            {/* Deck B */}
            <div className="relative">
              <div className="absolute -top-2 right-2 z-10">
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-purple-600 text-white shadow-lg tracking-widest">DECK B</span>
              </div>
              <div className="pt-2 rounded-2xl border-2 border-purple-800 bg-gradient-to-b from-purple-950/40 to-stone-900 shadow-lg shadow-purple-950/30">
                <DeckTimer track={deckB.track} record={deckB.record} deckLabel="B" compact />
              </div>
            </div>
          </div>
        )}

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="bg-stone-900 border border-stone-800 w-full">
            <TabsTrigger value="records" className="flex-1 data-[state=active]:bg-amber-600 data-[state=active]:text-white text-stone-400 gap-1.5">
              <Disc3 className="w-3.5 h-3.5" /> תקליטים
            </TabsTrigger>
            <TabsTrigger value="playlists" className="flex-1 data-[state=active]:bg-amber-600 data-[state=active]:text-white text-stone-400 gap-1.5">
              <ListMusic className="w-3.5 h-3.5" /> פלייליסטים
            </TabsTrigger>
          </TabsList>

          {/* RECORDS TAB */}
          <TabsContent value="records" className="mt-4 space-y-3">
            <div className="relative">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-500" />
              <Input placeholder="חפש תקליט, אמן..." value={search} onChange={(e) => setSearch(e.target.value)}
                className="pr-10 bg-stone-900 border-stone-700 text-white placeholder-stone-500 focus:border-amber-500" />
            </div>

            {showFilters && (
              <div className="bg-stone-900 border border-stone-800 rounded-xl p-4 space-y-3">
                <p className="text-stone-300 text-sm font-medium">סינון מתקדם</p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-stone-500 mb-1 block">ז'אנר</label>
                    <Select value={filterGenre} onValueChange={setFilterGenre}>
                      <SelectTrigger className="bg-stone-800 border-stone-700 text-white h-9"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-stone-800 border-stone-700 text-white">
                        <SelectItem value="all">כל הז'אנרים</SelectItem>
                        {genres.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs text-stone-500 mb-1 block">אמן</label>
                    <Select value={filterArtist} onValueChange={setFilterArtist}>
                      <SelectTrigger className="bg-stone-800 border-stone-700 text-white h-9"><SelectValue placeholder="כל האמנים" /></SelectTrigger>
                      <SelectContent className="bg-stone-800 border-stone-700 text-white">
                        <SelectItem value={null}>כל האמנים</SelectItem>
                        {artists.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs text-stone-500 mb-1 block">מהירות (RPM)</label>
                    <Select value={filterSpeed} onValueChange={setFilterSpeed}>
                      <SelectTrigger className="bg-stone-800 border-stone-700 text-white h-9"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-stone-800 border-stone-700 text-white">
                        <SelectItem value="all">כל המהירויות</SelectItem>
                        <SelectItem value="33">33 RPM</SelectItem>
                        <SelectItem value="45">45 RPM</SelectItem>
                        <SelectItem value="78">78 RPM</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs text-stone-500 mb-1 block">מצב תקליט</label>
                    <Select value={filterCondition} onValueChange={setFilterCondition}>
                      <SelectTrigger className="bg-stone-800 border-stone-700 text-white h-9"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-stone-800 border-stone-700 text-white">
                        <SelectItem value="all">כל המצבים</SelectItem>
                        {conditions.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs text-stone-500 mb-1 block">מספר תקליט</label>
                    <Input placeholder="001, A-12..." value={filterRecordNumber} onChange={e => setFilterRecordNumber(e.target.value)}
                      className="bg-stone-800 border-stone-700 text-white placeholder-stone-600 h-9" />
                  </div>
                  <div>
                    <label className="text-xs text-stone-500 mb-1 block">זמן שיר</label>
                    <Select value={filterHasDuration} onValueChange={setFilterHasDuration}>
                      <SelectTrigger className="bg-stone-800 border-stone-700 text-white h-9"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-stone-800 border-stone-700 text-white">
                        <SelectItem value="all">הכל</SelectItem>
                        <SelectItem value="with">עם זמן בלבד</SelectItem>
                        <SelectItem value="without">ללא זמן</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs text-stone-500 mb-1 block">BPM מינימום</label>
                    <Input type="number" placeholder="100" value={filterBpmMin} onChange={e => setFilterBpmMin(e.target.value)}
                      className="bg-stone-800 border-stone-700 text-white placeholder-stone-600 h-9" />
                  </div>
                  <div>
                    <label className="text-xs text-stone-500 mb-1 block">BPM מקסימום</label>
                    <Input type="number" placeholder="140" value={filterBpmMax} onChange={e => setFilterBpmMax(e.target.value)}
                      className="bg-stone-800 border-stone-700 text-white placeholder-stone-600 h-9" />
                  </div>
                  <div>
                    <label className="text-xs text-stone-500 mb-1 block">משך שיר מינ' (דקות)</label>
                    <Input type="number" placeholder="2" value={filterDurationMin} onChange={e => setFilterDurationMin(e.target.value)}
                      className="bg-stone-800 border-stone-700 text-white placeholder-stone-600 h-9" />
                  </div>
                  <div>
                    <label className="text-xs text-stone-500 mb-1 block">משך שיר מקס' (דקות)</label>
                    <Input type="number" placeholder="7" value={filterDurationMax} onChange={e => setFilterDurationMax(e.target.value)}
                      className="bg-stone-800 border-stone-700 text-white placeholder-stone-600 h-9" />
                  </div>
                </div>
                {hasActiveFilters && (
                  <Button size="sm" variant="ghost" onClick={clearFilters} className="text-amber-500 hover:text-amber-400 text-xs">
                    נקה פילטרים
                  </Button>
                )}
              </div>
            )}

            {!isLoading && (
              <div className="flex gap-2 text-xs text-stone-500 flex-wrap">
                <span>{recordsView.length} תקליטים</span>
                <span>·</span>
                <span>{recordsView.reduce((s, r) => s + r.tracks.length, 0)} שירים</span>
                <span>·</span>
                <span className="text-amber-500">
                  {recordsView.reduce((s, r) => s + r.tracks.filter(t => parseDuration(t.duration)).length, 0)} עם זמן
                </span>
              </div>
            )}

            {isLoading ? (
              <div className="flex items-center justify-center py-16">
                <Disc3 className="w-10 h-10 text-stone-600 animate-spin" />
              </div>
            ) : recordsView.length === 0 ? (
              <div className="text-center py-16 text-stone-500">
                <Music2 className="w-12 h-12 mx-auto mb-3 text-stone-700" />
                <p>אין תקליטים תואמים</p>
              </div>
            ) : (
              <div className="space-y-2">
                {recordsView.map(record => {
                  const isExpanded = expandedRecord === record.id;
                  const totalTime = record.tracks.reduce((s, t) => s + (parseDuration(t.duration) || 0), 0);
                  const tracksWithTime = record.tracks.filter(t => parseDuration(t.duration)).length;

                  return (
                    <div key={record.id} className="bg-stone-900 rounded-xl border border-stone-800 overflow-hidden">
                      <button className="w-full flex items-center gap-3 p-4 hover:bg-stone-800 transition-colors text-right"
                        onClick={() => setExpandedRecord(isExpanded ? null : record.id)}>
                        {record.cover_image ? (
                          <img src={record.cover_image} alt={record.title} className="w-12 h-12 rounded-lg object-cover flex-shrink-0" />
                        ) : (
                          <div className="w-12 h-12 rounded-lg bg-stone-800 flex items-center justify-center flex-shrink-0">
                            <Disc3 className="w-6 h-6 text-stone-600" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0 text-right">
                          <div className="font-semibold text-white truncate">{record.title}</div>
                          <div className="text-sm text-stone-400 truncate">{record.artist}</div>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <span className="text-xs text-stone-500">{record.tracks.length} שירים</span>
                            {totalTime > 0 && <span className="text-xs text-amber-500">{formatTime(totalTime)}</span>}
                            {tracksWithTime < record.tracks.length && (
                              <span className="text-xs text-amber-700">⚠️ {record.tracks.length - tracksWithTime} ללא זמן</span>
                            )}
                            {record.genre && <Badge className="bg-stone-700 text-stone-300 text-xs">{record.genre}</Badge>}
                            {record.record_number && <span className="text-xs text-stone-500 font-mono">#{record.record_number}</span>}
                            {record.bpm && <span className="text-xs text-indigo-400 font-medium">{record.bpm} BPM</span>}
                          </div>
                        </div>
                        {record.speed && <Badge className="bg-stone-700 text-stone-300 text-xs flex-shrink-0">{record.speed} RPM</Badge>}
                        {isExpanded ? <ChevronUp className="w-4 h-4 text-stone-500 flex-shrink-0" /> : <ChevronDown className="w-4 h-4 text-stone-500 flex-shrink-0" />}
                      </button>

                      {isExpanded && (
                        <div className="border-t border-stone-800">
                          <div className="px-4 py-2 flex justify-end border-b border-stone-800/50">
                            <Button size="sm"
                              onClick={() => handleAutoFill(record).then(() => queryClient.invalidateQueries({ queryKey: ['records'] }))}
                              disabled={autoFillLoading === record.id}
                              className="gap-1.5 text-xs h-7 bg-purple-600 hover:bg-purple-700 text-white border-0">
                              {autoFillLoading === record.id
                                ? <><Loader2 className="w-3 h-3 animate-spin" /> מחפש...</>
                                : <><Sparkles className="w-3 h-3" /> מלא אוטומטית</>}
                            </Button>
                          </div>
                          {record.tracks.map((track, idx) => {
                            const hasDuration = !!parseDuration(track.duration);
                            const isInA = dualMode && deckA.track === track && deckA.record?.id === record.id;
                            const isInB = dualMode && deckB.track === track && deckB.record?.id === record.id;
                            const played = isPlayed(track, record);
                            return (
                              <div key={idx} className={`flex items-center gap-3 px-4 py-3 border-b border-stone-800/50 last:border-0 ${isInA ? 'bg-blue-900/30' : isInB ? 'bg-purple-900/30' : played ? 'bg-green-950/20' : ''}`}>
                                <button onClick={() => !dualMode && handleTrackClick(track, record)}
                                  className="flex items-center gap-3 flex-1 min-w-0 text-right hover:opacity-80 transition-opacity" disabled={dualMode}>
                                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-stone-800 flex items-center justify-center">
                                    <Play className="w-3.5 h-3.5 text-amber-500" />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                   <div className="flex items-center gap-1.5">
                                     <span className={`font-medium text-sm truncate ${played ? 'text-green-400' : 'text-white'}`}>{track.title}</span>
                                     {played && <Check className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />}
                                   </div>
                                   <div className="flex items-center gap-1.5">
                                     {track.side && <span className="text-xs text-stone-500">צד {track.side}</span>}
                                     {record.record_number && <span className="text-xs text-amber-500/70 font-mono">#{record.record_number}</span>}
                                   </div>
                                  </div>
                                  <div className="flex-shrink-0 flex items-center gap-2">
                                    {track.bpm && <span className="text-xs text-indigo-400">{track.bpm} BPM</span>}
                                    {hasDuration ? (
                                      <span className="text-green-400 text-xs font-mono">{track.duration}</span>
                                    ) : (
                                      <span className="flex items-center gap-1 text-amber-600 text-xs">
                                        <AlertTriangle className="w-3 h-3" /> אין זמן
                                      </span>
                                    )}
                                  </div>
                                </button>
                                {dualMode && (
                                  <div className="flex gap-1 flex-shrink-0">
                                    <button onClick={() => assignToDeck('A', track, record)}
                                      className={`text-xs px-2 py-1 rounded font-bold transition-colors ${isInA ? 'bg-blue-600 text-white' : 'bg-stone-800 text-blue-400 hover:bg-blue-900'}`}>A</button>
                                    <button onClick={() => assignToDeck('B', track, record)}
                                      className={`text-xs px-2 py-1 rounded font-bold transition-colors ${isInB ? 'bg-purple-600 text-white' : 'bg-stone-800 text-purple-400 hover:bg-purple-900'}`}>B</button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* PLAYLISTS TAB */}
          <TabsContent value="playlists" className="mt-4 space-y-3">
            {/* Search + filters for playlists */}
            <div className="relative">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-500" />
              <Input placeholder="חפש פלייליסט..." value={playlistSearch} onChange={(e) => setPlaylistSearch(e.target.value)}
                className="pr-10 bg-stone-900 border-stone-700 text-white placeholder-stone-500 focus:border-amber-500" />
            </div>

            {showFilters && (
              <div className="bg-stone-900 border border-stone-800 rounded-xl p-4 space-y-3">
                <p className="text-stone-300 text-sm font-medium">סינון שירים בפלייליסט</p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-stone-500 mb-1 block">BPM מינימום</label>
                    <Input type="number" placeholder="100" value={filterBpmMin} onChange={e => setFilterBpmMin(e.target.value)}
                      className="bg-stone-800 border-stone-700 text-white placeholder-stone-600 h-9" />
                  </div>
                  <div>
                    <label className="text-xs text-stone-500 mb-1 block">BPM מקסימום</label>
                    <Input type="number" placeholder="140" value={filterBpmMax} onChange={e => setFilterBpmMax(e.target.value)}
                      className="bg-stone-800 border-stone-700 text-white placeholder-stone-600 h-9" />
                  </div>
                  <div>
                    <label className="text-xs text-stone-500 mb-1 block">זמן שיר</label>
                    <Select value={filterHasDuration} onValueChange={setFilterHasDuration}>
                      <SelectTrigger className="bg-stone-800 border-stone-700 text-white h-9"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-stone-800 border-stone-700 text-white">
                        <SelectItem value="all">הכל</SelectItem>
                        <SelectItem value="with">עם זמן בלבד</SelectItem>
                        <SelectItem value="without">ללא זמן</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {hasActiveFilters && (
                  <Button size="sm" variant="ghost" onClick={clearFilters} className="text-amber-500 hover:text-amber-400 text-xs">
                    נקה פילטרים
                  </Button>
                )}
              </div>
            )}

            {playlists.length === 0 && (
              <div className="text-center py-8 text-stone-500">
                <ListMusic className="w-10 h-10 mx-auto mb-2 text-stone-700" />
                <p>אין פלייליסטים</p>
              </div>
            )}

            {playlists.filter(pl => !playlistSearch || pl.name.toLowerCase().includes(playlistSearch.toLowerCase())).map(pl => {
              const isSelected = selectedPlaylistId === pl.id;
              const tracks = isSelected ? playlistTracks : [];
              return (
                <div key={pl.id} className={`rounded-xl border overflow-hidden transition-colors ${isSelected ? 'border-amber-500 bg-stone-900' : 'border-stone-800 bg-stone-900'}`}>
                  {/* Playlist header row */}
                  <button
                    onClick={() => setSelectedPlaylistId(pl.id === selectedPlaylistId ? null : pl.id)}
                    className={`w-full flex items-center gap-2 p-3 text-right transition-colors ${isSelected ? 'bg-amber-600 hover:bg-amber-700' : 'hover:bg-stone-800'}`}
                  >
                    <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 text-lg overflow-hidden"
                      style={{ background: pl.cover_color || '#6366f1' }}>
                      {pl.cover_emoji ? pl.cover_emoji : <ListMusic className="w-4 h-4 text-white/70" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`font-medium text-sm truncate ${isSelected ? 'text-white' : 'text-stone-300'}`}>{pl.name}</p>
                      <p className={`text-xs ${isSelected ? 'text-amber-100/70' : 'text-stone-500'}`}>{pl.track_ids?.length || 0} שירים</p>
                    </div>
                    <ChevronDown className={`w-4 h-4 flex-shrink-0 transition-transform ${isSelected ? 'rotate-180 text-white' : 'text-stone-500'}`} />
                  </button>

                  {/* Tracks list - only when selected */}
                  {isSelected && (
                    <div className="divide-y divide-stone-800/60">
                      {tracks.length === 0 ? (
                        <p className="text-stone-500 text-sm text-center py-4">אין שירים בפלייליסט</p>
                      ) : (
                        tracks.filter(({ track }) => {
                          if (filterHasDuration === 'with' && !parseDuration(track.duration)) return false;
                          if (filterHasDuration === 'without' && parseDuration(track.duration)) return false;
                          if (bpmMin && (!track.bpm || track.bpm < bpmMin)) return false;
                          if (bpmMax && (!track.bpm || track.bpm > bpmMax)) return false;
                          return true;
                        }).map(({ track, record }, idx) => {
                          const hasDuration = !!parseDuration(track.duration);
                          const isInA = dualMode && deckA.track === track && deckA.record?.id === record.id;
                          const isInB = dualMode && deckB.track === track && deckB.record?.id === record.id;
                          const played = isPlayed(track, record);
                          return (
                            <div key={idx} className={`flex items-center gap-2 px-3 py-2.5 ${isInA ? 'bg-blue-900/30' : isInB ? 'bg-purple-900/30' : played ? 'bg-green-950/20' : 'hover:bg-stone-800/50'} transition-colors`}>
                              <button onClick={() => !dualMode && handleTrackClick(track, record)}
                                className="flex items-center gap-2 flex-1 min-w-0 text-right" disabled={dualMode}>
                                {record.cover_image ? (
                                  <img src={record.cover_image} className="w-8 h-8 rounded object-cover flex-shrink-0" alt="" />
                                ) : (
                                  <div className="w-8 h-8 rounded bg-stone-800 flex items-center justify-center flex-shrink-0">
                                    <Disc3 className="w-3.5 h-3.5 text-stone-600" />
                                  </div>
                                )}
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className={`font-medium text-sm truncate ${played ? 'text-green-400' : 'text-white'}`}>{track.title}</span>
                                    {played && <Check className="w-3 h-3 text-green-500 flex-shrink-0" />}
                                  </div>
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-xs text-stone-500 truncate">{record.artist}</span>
                                    {record.record_number && (
                                      <span className="text-xs text-amber-500 font-mono font-bold">#{record.record_number}</span>
                                    )}
                                  </div>
                                </div>
                                <div className="flex-shrink-0 flex items-center gap-1.5">
                                  {track.bpm && <span className="text-xs text-indigo-400">{track.bpm}</span>}
                                  {hasDuration ? (
                                    <span className="text-green-400 text-xs font-mono">{track.duration}</span>
                                  ) : (
                                    <AlertTriangle className="w-3 h-3 text-amber-600" />
                                  )}
                                </div>
                              </button>
                              {dualMode && (
                                <div className="flex gap-1 flex-shrink-0">
                                  <button onClick={() => assignToDeck('A', track, record)}
                                    className={`text-xs px-2 py-1 rounded font-bold transition-colors ${isInA ? 'bg-blue-600 text-white' : 'bg-stone-800 text-blue-400 hover:bg-blue-900'}`}>A</button>
                                  <button onClick={() => assignToDeck('B', track, record)}
                                    className={`text-xs px-2 py-1 rounded font-bold transition-colors ${isInB ? 'bg-purple-600 text-white' : 'bg-stone-800 text-purple-400 hover:bg-purple-900'}`}>B</button>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </TabsContent>
        </Tabs>
      </div>

      {/* Floating mini deck - visible when dual mode and browsing */}
      <FloatingDeckMini deckA={deckA} deckB={deckB} visible={dualMode} />
    </div>
  );
}
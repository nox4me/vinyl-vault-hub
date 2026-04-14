import React, { useState } from 'react';
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTrigger, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sparkles, Loader2, Plus, Music2, RefreshCw, Clock, Sliders } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

const VIBES = [
  { id: 'road_trip', emoji: '🚗', label: 'נסיעה בדרך', desc: 'חופש ותנועה' },
  { id: 'late_night', emoji: '🌙', label: 'לילה מאוחר', desc: 'עמוק ומהורהר' },
  { id: 'party', emoji: '🎉', label: 'מסיבה', desc: 'אנרגיה גבוהה' },
  { id: 'chill', emoji: '☕', label: 'בוקר שקט', desc: 'נינוח ורגוע' },
  { id: 'focus', emoji: '🧠', label: 'ריכוז', desc: 'עבודה ולמידה' },
  { id: 'nostalgia', emoji: '📼', label: 'נוסטלגיה', desc: 'רגש וזיכרון' },
  { id: 'workout', emoji: '💪', label: 'אימון', desc: 'קצבי ומניע' },
  { id: 'romantic', emoji: '❤️', label: 'רומנטי', desc: 'חמים ואינטימי' },
  { id: 'custom', emoji: '✍️', label: 'בקשה חופשית', desc: 'אתה תכתוב' },
];

const VIBE_PROMPTS = {
  road_trip: 'שירים לנסיעה ארוכה — קצביים, מרגשים, כאלה שאפשר לשיר בקול עם החלון פתוח. תחושת חופש ותנועה.',
  late_night: 'אווירת לילה מאוחר — שירים עמוקים, מהורהרים, לא רועשים. כאלה שמלוים אותך כשאתה לבד עם המחשבות.',
  party: 'שירים לריקוד ומסיבה — אנרגיה גבוהה, בס, קצב. כאלה שגורמים לרגליים לזוז.',
  chill: 'בוקר שקט — שירים נינוחים, חמימים, כמו קפה ראשון של הבוקר. לא מהירים, לא רועשים.',
  focus: 'מוזיקה לריכוז — שירים שמאפשרים לחשוב, לא עם טקסט מסיח דעת, קצב יציב.',
  nostalgia: 'שירים שמחזירים אחורה ברגש — כאלה שיש להם סיפור, זיכרון, מגע של עבר.',
  workout: 'מוזיקה לאימון — קצב גבוה, אנרגיה, מוטיבציה. שירים שדוחפים אותך קדימה.',
  romantic: 'שירים רומנטיים — חמים, אינטימיים, כאלה שמרגישים כמו חיבוק.',
  custom: ''
};

const GENRES = ['רוק', "פופ", "ג'אז", 'קלאסי', 'היפ-הופ', 'אלקטרוני', 'ישראלי', 'עולמי', 'סול/פאנק', 'מטאל', 'אינדי'];
const ENERGY_LEVELS = [
  { id: 'low', label: '🔅 נמוכה', desc: 'שקט ורגוע' },
  { id: 'medium', label: '🔆 בינונית', desc: 'מאוזן' },
  { id: 'high', label: '⚡ גבוהה', desc: 'אנרגטי' },
];
const DECADES = ['60s', '70s', '80s', '90s', '00s', '10s', '20s'];
const SET_DURATIONS = [
  { id: '30', label: '30 דקות' },
  { id: '60', label: 'שעה' },
  { id: '90', label: 'שעה וחצי' },
  { id: '120', label: 'שעתיים' },
  { id: 'custom', label: 'מותאם' },
];
const TRACK_COUNTS = [5, 8, 10, 15, 20, 'מותאם'];

export default function AIPlaylistGenerator() {
  const [vibe, setVibe] = useState(null);
  const [customPrompt, setCustomPrompt] = useState('');
  const [trackCount, setTrackCount] = useState(10);
  const [customTrackCount, setCustomTrackCount] = useState('');
  const [selectedGenres, setSelectedGenres] = useState([]);
  const [energyLevel, setEnergyLevel] = useState(null);
  const [selectedDecades, setSelectedDecades] = useState([]);
  const [setDuration, setSetDuration] = useState(null);
  const [customDuration, setCustomDuration] = useState('');
  const [bpmMin, setBpmMin] = useState('');
  const [bpmMax, setBpmMax] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [open, setOpen] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const queryClient = useQueryClient();

  const { data: records = [] } = useQuery({
    queryKey: ['records'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Record.filter({ created_by: user.email }, '-created_date');
    },
  });

  const createPlaylistMutation = useMutation({
    mutationFn: (playlistData) => base44.entities.Playlist.create(playlistData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
    }
  });

  const buildTracksData = () => {
    const tracksData = [];
    records.forEach(record => {
      if (record.tracks && record.tracks.length > 0) {
        record.tracks.forEach(track => {
          tracksData.push({
            trackId: `${record.id}_${track.number}`,
            title: track.title,
            artist: record.artist,
            album: record.title,
            year: record.year,
            genre: record.genre,
            bpm: track.bpm || record.bpm,
            duration: track.duration
          });
        });
      } else {
        // No tracks listed — include the album itself as a single entry
        tracksData.push({
          trackId: `${record.id}_1`,
          title: record.title,
          artist: record.artist,
          album: record.title,
          year: record.year,
          genre: record.genre,
          bpm: record.bpm,
          duration: null
        });
      }
    });
    return tracksData;
  };

  const getFinalTrackCount = () => {
    if (trackCount === 'מותאם') return parseInt(customTrackCount) || 10;
    return trackCount;
  };

  const getFinalDuration = () => {
    if (!setDuration) return null;
    if (setDuration === 'custom') return customDuration ? `${customDuration} דקות` : null;
    return `${setDuration} דקות`;
  };

  const toggleGenre = (g) => {
    setSelectedGenres(prev => prev.includes(g) ? prev.filter(x => x !== g) : [...prev, g]);
  };
  const toggleDecade = (d) => {
    setSelectedDecades(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]);
  };

  const handleGenerate = async () => {
    const tracksData = buildTracksData();
    if (tracksData.length === 0) {
      alert('אין שירים באוסף — הוסף שירים לתקליטים שלך קודם');
      return;
    }

    const vibeDescription = vibe === 'custom' ? customPrompt : VIBE_PROMPTS[vibe];
    const finalCount = getFinalTrackCount();
    const finalDuration = getFinalDuration();

    const filters = [];
    if (selectedGenres.length > 0) filters.push(`ז'אנרים מועדפים: ${selectedGenres.join(', ')}`);
    if (energyLevel) filters.push(`רמת אנרגיה: ${ENERGY_LEVELS.find(e => e.id === energyLevel)?.label}`);
    if (selectedDecades.length > 0) filters.push(`עשורים: ${selectedDecades.join(', ')}`);
    if (bpmMin || bpmMax) filters.push(`טווח BPM: ${bpmMin || '0'}-${bpmMax || '∞'}`);
    if (finalDuration) filters.push(`משך סט: ${finalDuration}`);

    setAiLoading(true);
    try {
      const data = await base44.integrations.Core.InvokeLLM({
        model: 'claude_sonnet_4_6',
        prompt: `אתה DJ מקצועי ואוצר מוזיקה עם ידע עמוק. תפקידך לבנות פלייליסט שמספר סיפור מוזיקלי קוהרנטי.

הבקשה: ${vibeDescription || customPrompt}

כמות שירים נדרשת: ${finalCount}
${filters.length > 0 ? `\nמסננים נוספים:\n${filters.map(f => `• ${f}`).join('\n')}` : ''}
${finalDuration ? `\nחשוב: הפלייליסט צריך להיות בערך ${finalDuration}. אם יש מידע על אורך שירים, תתחשב בו בבחירה.` : ''}

רשימת השירים הזמינים באוסף:
${tracksData.map(t => `ID:${t.trackId} | ${t.artist} - "${t.title}" | אלבום: ${t.album} | שנה: ${t.year || '?'} | ז'אנר: ${t.genre || '?'}${t.bpm ? ` | BPM: ${t.bpm}` : ''}${t.duration ? ` | אורך: ${t.duration}` : ''}`).join('\n')}

הנחיות חשובות:
1. בחר בדיוק ${finalCount} שירים שמתאימים ביותר לבקשה ולמסננים — לא סתם לפי ז'אנר.
2. חשוב על רצף הפלייליסט: איך שיר אחד מוביל לשני. שים לב לאנרגיה, טמפו, ורגש.
3. אם יש מסנני ז'אנר/עשור/BPM — עדיפות לשירים שעומדים בקריטריונים, אך אל תכלול שיר שאינו מתאים ל-vibe.
4. שם הפלייליסט צריך להיות יצירתי, ספציפי, ומושך.
5. בתיאור — הסבר את הרעיון מאחורי הבחירה, כמו שDJ היה מסביר לקהל.
6. ב-highlights — 3-4 שירים מרכזיים ולמה הם חשובים.
7. השתמש ONLY ב-IDs שמופיעים ברשימה.
8. הכל בעברית.`,
        response_json_schema: {
          type: "object",
          properties: {
            playlist_name: { type: "string" },
            description: { type: "string" },
            track_ids: { type: "array", items: { type: "string" } },
            highlights: { type: "array", items: { type: "string" } },
            dj_note: { type: "string" },
            estimated_duration: { type: "string", description: "אורך משוער של הפלייליסט" }
          }
        }
      });

      console.log('AI returned track_ids:', data.track_ids);
      console.log('Available trackIds sample:', tracksData.slice(0, 5).map(t => t.trackId));
      
      const validIds = new Set(tracksData.map(t => t.trackId));
      let filteredIds = (data.track_ids || []).filter(id => validIds.has(id));
      let selectedTracks = filteredIds.map(id => tracksData.find(t => t.trackId === id)).filter(Boolean);

      // Fallback: if AI returned 0 valid IDs, try to match by title/artist
      if (selectedTracks.length === 0 && data.track_ids && data.track_ids.length > 0) {
        console.log('Fallback: matching by title/artist');
        selectedTracks = data.track_ids.map(idOrTitle => {
          // try exact ID first
          let found = tracksData.find(t => t.trackId === idOrTitle);
          if (!found) {
            // try matching by "artist - title" format
            found = tracksData.find(t => 
              idOrTitle.toLowerCase().includes(t.title.toLowerCase()) ||
              idOrTitle.toLowerCase().includes(t.artist.toLowerCase())
            );
          }
          return found;
        }).filter(Boolean);
        filteredIds = selectedTracks.map(t => t.trackId);
      }

      // Last resort: if still 0, just pick tracks randomly based on count
      if (selectedTracks.length === 0) {
        console.log('Last resort: picking random tracks');
        const shuffled = [...tracksData].sort(() => Math.random() - 0.5);
        selectedTracks = shuffled.slice(0, finalCount);
        filteredIds = selectedTracks.map(t => t.trackId);
      }

      setResult({
        name: data.playlist_name,
        description: data.description,
        highlights: data.highlights || [],
        djNote: data.dj_note,
        estimatedDuration: data.estimated_duration,
        track_ids: filteredIds,
        tracks: selectedTracks
      });
    } catch (error) {
      alert('שגיאה ביצירת הפלייליסט: ' + error.message);
    }
    setAiLoading(false);
  };

  const handleSave = async () => {
    if (!result) return;
    await createPlaylistMutation.mutateAsync({
      name: result.name,
      description: result.description,
      track_ids: result.track_ids
    });
    setResult(null);
    setVibe(null);
    setCustomPrompt('');
    setOpen(false);
  };

  const isValid = vibe && (vibe !== 'custom' || customPrompt.trim()) && 
    (trackCount !== 'מותאם' || (customTrackCount && parseInt(customTrackCount) > 0)) &&
    (setDuration !== 'custom' || customDuration);

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setResult(null); setVibe(null); } }}>
      <DialogTrigger asChild>
        <Button className="bg-gradient-to-r from-amber-500 to-amber-600 text-white border-0 hover:from-amber-600 hover:to-amber-700 gap-2">
          <Sparkles className="w-4 h-4" />
          AI Generator
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-500" />
            צור פלייליסט עם AI
          </DialogTitle>
        </DialogHeader>

        {!result ? (
          <div className="space-y-6">

            {/* Vibe */}
            <div>
              <label className="text-sm font-semibold text-stone-700 dark:text-stone-300 block mb-3">
                🎭 מה ה-vibe?
              </label>
              <div className="grid grid-cols-3 gap-2">
                {VIBES.map(v => (
                  <button
                    key={v.id}
                    onClick={() => setVibe(v.id)}
                    className={`p-2.5 rounded-xl border-2 transition-all text-right ${
                      vibe === v.id
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-900/30'
                        : 'border-stone-200 dark:border-stone-700 hover:border-stone-300 dark:hover:border-stone-600'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{v.emoji}</span>
                      <div>
                        <div className="font-semibold text-xs text-stone-900 dark:text-white">{v.label}</div>
                        <div className="text-[10px] text-stone-500 dark:text-stone-400">{v.desc}</div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {vibe === 'custom' && (
              <div className="space-y-1">
                <label className="text-sm font-medium">תאר מה אתה רוצה</label>
                <Textarea
                  placeholder="למשל: שירים עצובים לאחרי פרידה, מוזיקה לסעודת שבת..."
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  rows={3}
                  className="dark:bg-stone-800"
                />
              </div>
            )}

            {/* Track Count */}
            <div>
              <label className="text-sm font-semibold text-stone-700 dark:text-stone-300 block mb-2">
                🎵 כמה שירים?
              </label>
              <div className="flex flex-wrap gap-2">
                {TRACK_COUNTS.map(n => (
                  <button
                    key={n}
                    onClick={() => setTrackCount(n)}
                    className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
                      trackCount === n
                        ? 'bg-stone-900 dark:bg-amber-600 text-white border-transparent'
                        : 'border-stone-300 dark:border-stone-600 text-foreground hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              {trackCount === 'מותאם' && (
                <Input
                  type="number"
                  placeholder="כמות שירים..."
                  value={customTrackCount}
                  onChange={(e) => setCustomTrackCount(e.target.value)}
                  min={1} max={50}
                  className="mt-2 w-32 dark:bg-stone-800"
                />
              )}
            </div>

            {/* Set Duration */}
            <div>
              <label className="text-sm font-semibold text-stone-700 dark:text-stone-300 block mb-2">
                <Clock className="w-4 h-4 inline ml-1" />
                משך הסט (אופציונלי)
              </label>
              <div className="flex flex-wrap gap-2">
                {SET_DURATIONS.map(d => (
                  <button
                    key={d.id}
                    onClick={() => setSetDuration(setDuration === d.id ? null : d.id)}
                    className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
                      setDuration === d.id
                        ? 'bg-stone-900 dark:bg-amber-600 text-white border-transparent'
                        : 'border-stone-300 dark:border-stone-600 text-foreground hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              {setDuration === 'custom' && (
                <Input
                  type="number"
                  placeholder="דקות..."
                  value={customDuration}
                  onChange={(e) => setCustomDuration(e.target.value)}
                  min={1}
                  className="mt-2 w-32 dark:bg-stone-800"
                />
              )}
            </div>

            {/* Advanced Filters Toggle */}
            <div>
              <button
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="flex items-center gap-2 text-sm font-semibold text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white transition-colors"
              >
                <Sliders className="w-4 h-4" />
                מסננים מתקדמים
                <span className="text-xs">{showAdvanced ? '▲' : '▼'}</span>
                {(selectedGenres.length > 0 || energyLevel || selectedDecades.length > 0 || bpmMin || bpmMax) && (
                  <span className="bg-amber-500 text-white text-[10px] rounded-full px-1.5 py-0.5 font-bold">
                    {[selectedGenres.length > 0, energyLevel, selectedDecades.length > 0, bpmMin || bpmMax].filter(Boolean).length}
                  </span>
                )}
              </button>

              {showAdvanced && (
                <div className="mt-3 space-y-4 p-4 bg-stone-50 dark:bg-stone-800/50 rounded-xl border border-stone-200 dark:border-stone-700">
                  
                  {/* Genre */}
                  <div>
                    <label className="text-xs font-semibold text-stone-600 dark:text-stone-400 block mb-2">🎸 ז'אנר (אפשר לבחור כמה)</label>
                    <div className="flex flex-wrap gap-1.5">
                      {GENRES.map(g => (
                        <button
                          key={g}
                          onClick={() => toggleGenre(g)}
                          className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                            selectedGenres.includes(g)
                              ? 'bg-amber-500 text-white border-transparent'
                              : 'border-stone-300 dark:border-stone-600 text-foreground hover:bg-stone-100 dark:hover:bg-stone-700'
                          }`}
                        >
                          {g}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Energy */}
                  <div>
                    <label className="text-xs font-semibold text-stone-600 dark:text-stone-400 block mb-2">⚡ רמת אנרגיה</label>
                    <div className="flex gap-2">
                      {ENERGY_LEVELS.map(e => (
                        <button
                          key={e.id}
                          onClick={() => setEnergyLevel(energyLevel === e.id ? null : e.id)}
                          className={`flex-1 py-1.5 rounded-lg text-xs border transition-colors ${
                            energyLevel === e.id
                              ? 'bg-amber-500 text-white border-transparent'
                              : 'border-stone-300 dark:border-stone-600 text-foreground hover:bg-stone-100 dark:hover:bg-stone-700'
                          }`}
                        >
                          <div>{e.label}</div>
                          <div className="text-[10px] opacity-70">{e.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Decade */}
                  <div>
                    <label className="text-xs font-semibold text-stone-600 dark:text-stone-400 block mb-2">📅 עשור (אפשר כמה)</label>
                    <div className="flex flex-wrap gap-1.5">
                      {DECADES.map(d => (
                        <button
                          key={d}
                          onClick={() => toggleDecade(d)}
                          className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                            selectedDecades.includes(d)
                              ? 'bg-amber-500 text-white border-transparent'
                              : 'border-stone-300 dark:border-stone-600 text-foreground hover:bg-stone-100 dark:hover:bg-stone-700'
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* BPM Range */}
                  <div>
                    <label className="text-xs font-semibold text-stone-600 dark:text-stone-400 block mb-2">🥁 טווח BPM (אופציונלי)</label>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        placeholder="מ..."
                        value={bpmMin}
                        onChange={(e) => setBpmMin(e.target.value)}
                        className="w-20 h-8 text-sm dark:bg-stone-800"
                      />
                      <span className="text-stone-400">—</span>
                      <Input
                        type="number"
                        placeholder="עד..."
                        value={bpmMax}
                        onChange={(e) => setBpmMax(e.target.value)}
                        className="w-20 h-8 text-sm dark:bg-stone-800"
                      />
                      <span className="text-xs text-stone-500">BPM</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <Button
              onClick={handleGenerate}
              disabled={aiLoading || !isValid}
              className="w-full gap-2 bg-stone-900 dark:bg-amber-600 hover:bg-stone-800 dark:hover:bg-amber-700 h-12"
            >
              {aiLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  ה-AI בונה את הפלייליסט...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  בנה לי פלייליסט
                </>
              )}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-4 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 rounded-xl border border-amber-200 dark:border-amber-800">
              <h3 className="text-xl font-bold text-stone-900 dark:text-white mb-1">{result.name}</h3>
              {result.djNote && (
                <p className="text-sm text-amber-700 dark:text-amber-300 font-medium mb-2">🎧 {result.djNote}</p>
              )}
              {result.description && (
                <p className="text-sm text-stone-600 dark:text-stone-400">{result.description}</p>
              )}
              <div className="flex gap-3 mt-2 text-xs text-stone-500 dark:text-stone-400">
                <span>🎵 {result.tracks.length} שירים</span>
                {result.estimatedDuration && <span>⏱️ {result.estimatedDuration}</span>}
              </div>
            </div>

            {result.highlights.length > 0 && (
              <div className="p-3 bg-stone-50 dark:bg-stone-800 rounded-lg">
                <div className="text-xs font-semibold text-stone-600 dark:text-stone-400 mb-2">✨ שירים מרכזיים:</div>
                <div className="space-y-1">
                  {result.highlights.map((h, i) => (
                    <div key={i} className="text-sm text-stone-700 dark:text-stone-300">• {h}</div>
                  ))}
                </div>
              </div>
            )}

            <ScrollArea className="h-64">
              <div className="space-y-1">
                {result.tracks.map((track, idx) => (
                  <div key={track.trackId} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors">
                    <span className="text-xs text-stone-400 w-5 text-center font-mono">{idx + 1}</span>
                    <Music2 className="w-4 h-4 text-stone-400 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-stone-900 dark:text-white truncate">{track.title}</p>
                      <p className="text-xs text-stone-500 dark:text-stone-400 truncate">{track.artist} · {track.album}</p>
                    </div>
                    {track.bpm && <span className="text-xs text-stone-400">{track.bpm} BPM</span>}
                    {track.duration && <span className="text-xs text-stone-400">{track.duration}</span>}
                  </div>
                ))}
              </div>
            </ScrollArea>

            <div className="flex gap-2 pt-2">
              <Button
                onClick={handleSave}
                disabled={createPlaylistMutation.isPending}
                className="flex-1 gap-2 bg-stone-900 dark:bg-amber-600"
              >
                <Plus className="w-4 h-4" />
                שמור פלייליסט
              </Button>
              <Button variant="outline" onClick={() => setResult(null)} className="gap-2">
                <RefreshCw className="w-4 h-4" />
                נסה שוב
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
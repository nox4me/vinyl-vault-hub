import React, { useState, useMemo } from 'react';
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTrigger, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sparkles, Loader2, Plus } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

export default function SimilarRecordsRecommender({ playlist, tracks }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [recommendations, setRecommendations] = useState(null);
  const [filterType, setFilterType] = useState('mixed');
  const [searchMode, setSearchMode] = useState('playlist');
  const [selectedGenres, setSelectedGenres] = useState([]);
  const [selectedDecades, setSelectedDecades] = useState([]);
  const queryClient = useQueryClient();

  const { data: allRecords = [] } = useQuery({
    queryKey: ['records'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Record.filter({ created_by: user.email });
    },
  });

  const addToPlaylistMutation = useMutation({
    mutationFn: ({ playlistId, recordIds }) => 
      base44.entities.Playlist.update(playlistId, {
        record_ids: [...(playlist.record_ids || []), ...recordIds]
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
      alert('תקליטים נוספו לפלייליסט!');
      setOpen(false);
    }
  });

  // Extract genres, artists, and decades from playlist
  const playlistProfile = useMemo(() => {
    const genres = new Set();
    const artists = new Set();
    const decades = new Set();

    if (tracks && tracks.length > 0) {
      // For track-based playlists
      tracks.forEach(track => {
        if (track.recordArtist) artists.add(track.recordArtist);
        // We need to get genre from records
      });
    }

    // Add info from record_ids if available
    if (playlist?.record_ids && allRecords.length > 0) {
      playlist.record_ids.forEach(recordId => {
        const record = allRecords.find(r => r.id === recordId);
        if (record) {
          if (record.genre) genres.add(record.genre);
          if (record.artist) artists.add(record.artist);
          if (record.year) {
            const decade = Math.floor(record.year / 10) * 10;
            decades.add(decade);
          }
        }
      });
    }

    // Also extract from track_ids
    if (playlist?.track_ids && allRecords.length > 0) {
      playlist.track_ids.forEach(trackId => {
        const [recordId] = trackId.split('_');
        const record = allRecords.find(r => r.id === recordId);
        if (record) {
          if (record.genre) genres.add(record.genre);
          if (record.artist) artists.add(record.artist);
          if (record.year) {
            const decade = Math.floor(record.year / 10) * 10;
            decades.add(decade);
          }
        }
      });
    }

    return {
      genres: Array.from(genres),
      artists: Array.from(artists),
      decades: Array.from(decades)
    };
  }, [playlist, tracks, allRecords]);

  const getRecordsInPlaylist = () => {
    const ids = new Set();
    if (playlist?.record_ids) {
      playlist.record_ids.forEach(id => ids.add(id));
    }
    if (playlist?.track_ids) {
      playlist.track_ids.forEach(trackId => {
        const [recordId] = trackId.split('_');
        ids.add(recordId);
      });
    }
    return ids;
  };

  const handleFindSimilar = async () => {
    let searchGenres = [];
    let searchDecades = [];

    if (searchMode === 'playlist') {
      if (playlistProfile.genres.length === 0) {
        alert('הפלייליסט לא מכיל מספיק מידע (כדי לבחור תקליטים עם ז\'אנר)');
        return;
      }
      searchGenres = playlistProfile.genres;
      searchDecades = playlistProfile.decades;
    } else {
      if (selectedGenres.length === 0) {
        alert('בחר לפחות ז\'אנר אחד');
        return;
      }
      searchGenres = selectedGenres;
      searchDecades = selectedDecades.length > 0 ? selectedDecades : Array.from(new Set(allRecords.map(r => r.year ? Math.floor(r.year / 10) * 10 : null).filter(Boolean)));
    }

    setLoading(true);
    try {
      const recordsInPlaylist = getRecordsInPlaylist();

      const filterInstructions = {
        'wellknown': 'עדיפות גבוהה לתקליטים מוכרים וקלאסיים שחובה להכיר',
        'hidden': 'עדיפות גבוהה לתקליטים חדשים, משהו מוזר וגם יהלומים נסתרים שלא כל כך מוכרים',
        'mixed': 'תערובת בין תקליטים מוכרים וחדשים'
      };

       const result = await base44.integrations.Core.InvokeLLM({
         prompt: `אתה מומחה בספירלית מוזיקה. המלץ על תקליטים בהתאם לקריטריונים.

  סוג המלצה: ${filterInstructions[filterType]}

  קריטריונים חיפוש:
  - ז'אנרים: ${searchGenres.join(', ')}
  - עשורים: ${searchDecades.map(d => d + 's').join(', ')}

  רשימת תקליטים באוסף:
  ${allRecords.map(r => `- ID: ${r.id}, ${r.artist} - ${r.title} (${r.year}, ${r.genre})`).join('\n')}

  בחר עד 15 תקליטים מהרשימה שמתאימים לקריטריונים.
  עדיפות לתקליטים עם אותו ז'אנר או ז'אנרים קרובים מאוד.
  החזר JSON עם:
  - recommended_record_ids: רשימת IDs של התקליטים שבחרת
  - highlights: רשימת שירים מוכרים/חשובים מהתקליטים המומלצים
  - explanation: הסבר קצר לבחירה`,
         response_json_schema: {
           type: "object",
           properties: {
             recommended_record_ids: {
               type: "array",
               items: { type: "string" }
             },
             highlights: {
               type: "array",
               items: { type: "string" },
               description: "שירים מוכרים מהתקליטים המומלצים"
             },
             explanation: { type: "string" }
           }
         }
       });

      // Validate that recommended IDs exist
      const validRecommendations = result.recommended_record_ids.filter(id => 
        allRecords.some(r => r.id === id) && !recordsInPlaylist.has(id)
      );

      if (validRecommendations.length === 0) {
        alert('לא נמצאו תקליטים דומים שכבר לא בפלייליסט');
        setLoading(false);
        return;
      }

      const recommendedRecords = validRecommendations.map(id => 
        allRecords.find(r => r.id === id)
      ).filter(Boolean);

      setRecommendations({
        records: recommendedRecords,
        explanation: result.explanation,
        highlights: result.highlights || [],
        ids: validRecommendations
      });
    } catch (error) {
      alert('שגיאה בחיפוש תקליטים דומים: ' + error.message);
    }
    setLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <Sparkles className="w-4 h-4" />
          הצע דומים
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-500" />
            תקליטים דומים לפלייליסט
          </DialogTitle>
        </DialogHeader>

        {!recommendations ? (
          <div className="space-y-4">
            {/* Search Mode Selection */}
            <div>
              <label className="text-sm font-semibold text-stone-700 dark:text-stone-300 block mb-2">
                איך לחפש?
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    setSearchMode('playlist');
                    setSelectedGenres([]);
                    setSelectedDecades([]);
                  }}
                  className={`p-3 rounded-lg border-2 transition-all text-center ${
                    searchMode === 'playlist'
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/30'
                      : 'border-stone-200 dark:border-stone-700'
                  }`}
                >
                  <div className="font-semibold text-sm">🎵 לפי הפלייליסט</div>
                  <div className="text-xs text-stone-600 dark:text-stone-400">הפלייליסט הנוכחי</div>
                </button>
                <button
                  onClick={() => setSearchMode('custom')}
                  className={`p-3 rounded-lg border-2 transition-all text-center ${
                    searchMode === 'custom'
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/30'
                      : 'border-stone-200 dark:border-stone-700'
                  }`}
                >
                  <div className="font-semibold text-sm">🎯 בחירה חופשית</div>
                  <div className="text-xs text-stone-600 dark:text-stone-400">בחר ז'אנר</div>
                </button>
              </div>
            </div>

            {/* Profile Info or Custom Selection */}
            {searchMode === 'playlist' ? (
              <div className="p-4 bg-stone-50 dark:bg-stone-800 rounded-lg space-y-3">
                {playlistProfile.genres.length > 0 && (
                  <div>
                    <div className="text-sm font-semibold text-stone-700 dark:text-stone-300 mb-2">
                      ז'אנרים בפלייליסט:
                    </div>
                    <div className="flex gap-2 flex-wrap">
                      {playlistProfile.genres.map(genre => (
                        <div key={genre} className="px-3 py-1 bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded-full text-sm">
                          {genre}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {playlistProfile.decades.length > 0 && (
                  <div>
                    <div className="text-sm font-semibold text-stone-700 dark:text-stone-300 mb-2">
                      עשורים:
                    </div>
                    <div className="flex gap-2 flex-wrap">
                      {playlistProfile.decades.map(decade => (
                        <div key={decade} className="px-3 py-1 bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200 rounded-full text-sm">
                          {decade}s
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 bg-stone-50 dark:bg-stone-800 rounded-lg space-y-3">
                <div>
                  <label className="text-sm font-semibold text-stone-700 dark:text-stone-300 mb-2 block">
                    בחר ז'אנרים:
                  </label>
                  <div className="flex gap-2 flex-wrap">
                    {Array.from(new Set(allRecords.map(r => r.genre).filter(Boolean))).sort().map(genre => (
                      <button
                        key={genre}
                        onClick={() => setSelectedGenres(prev => 
                          prev.includes(genre) ? prev.filter(g => g !== genre) : [...prev, genre]
                        )}
                        className={`px-3 py-1 rounded-full text-sm transition-all ${
                          selectedGenres.includes(genre)
                            ? 'bg-blue-500 text-white'
                            : 'bg-stone-200 dark:bg-stone-700 text-stone-800 dark:text-stone-200'
                        }`}
                      >
                        {genre}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="text-sm font-semibold text-stone-700 dark:text-stone-300 mb-2 block">
                    עשורים (אופציונלי):
                  </label>
                  <div className="flex gap-2 flex-wrap">
                    {Array.from(new Set(allRecords.map(r => r.year ? Math.floor(r.year / 10) * 10 : null).filter(Boolean))).sort((a, b) => b - a).map(decade => (
                      <button
                        key={decade}
                        onClick={() => setSelectedDecades(prev => 
                          prev.includes(decade) ? prev.filter(d => d !== decade) : [...prev, decade]
                        )}
                        className={`px-3 py-1 rounded-full text-sm transition-all ${
                          selectedDecades.includes(decade)
                            ? 'bg-purple-500 text-white'
                            : 'bg-stone-200 dark:bg-stone-700 text-stone-800 dark:text-stone-200'
                        }`}
                      >
                        {decade}s
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Filter Options */}
            <div>
              <label className="text-sm font-semibold text-stone-700 dark:text-stone-300 block mb-3">
                מה אתה מחפש?
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'wellknown', label: '🌟 קלאסיקות', desc: 'מוכר ומוכח' },
                  { id: 'mixed', label: '🎲 תערובת', desc: 'קצת מהכל' },
                  { id: 'hidden', label: '💎 יהלומים', desc: 'משהו חדש' }
                ].map(option => (
                  <button
                    key={option.id}
                    onClick={() => setFilterType(option.id)}
                    className={`p-3 rounded-lg border-2 transition-all text-center ${
                      filterType === option.id
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-900/30'
                        : 'border-stone-200 dark:border-stone-700 hover:border-stone-300'
                    }`}
                  >
                    <div className="font-semibold text-sm">{option.label}</div>
                    <div className="text-xs text-stone-600 dark:text-stone-400">{option.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <Button
              onClick={handleFindSimilar}
              disabled={loading || (searchMode === 'playlist' && playlistProfile.genres.length === 0) || (searchMode === 'custom' && selectedGenres.length === 0)}
              className="w-full gap-2"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              חפש תקליטים דומים
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {recommendations.explanation && (
              <p className="text-sm text-stone-600 dark:text-stone-400">
                {recommendations.explanation}
              </p>
            )}

            {recommendations.highlights && recommendations.highlights.length > 0 && (
              <div className="p-3 bg-amber-50 dark:bg-amber-900/30 rounded-lg">
                <div className="text-xs font-semibold text-amber-900 dark:text-amber-200 mb-2">
                  🎵 שירים מוכרים:
                </div>
                <div className="text-sm text-amber-800 dark:text-amber-300 space-y-1">
                  {recommendations.highlights.map((song, idx) => (
                    <div key={idx}>• {song}</div>
                  ))}
                </div>
              </div>
            )}

            <ScrollArea className="h-96">
              <div className="space-y-2">
                {recommendations.records.map((record, idx) => (
                  <Card key={record.id} className="dark:bg-stone-900 border-0 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors">
                    <CardContent className="p-4">
                      <div className="flex items-start gap-4">
                        {record.cover_image ? (
                          <img 
                            src={record.cover_image}
                            alt={record.title}
                            className="w-20 h-20 rounded shadow-md object-cover flex-shrink-0"
                          />
                        ) : (
                          <div className="w-20 h-20 rounded shadow-md bg-gradient-to-br from-stone-200 to-stone-300 dark:from-stone-700 dark:to-stone-800 flex-shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <h3 className="font-bold text-stone-900 dark:text-white text-sm truncate">{record.artist}</h3>
                          <p className="text-sm text-stone-600 dark:text-stone-400 truncate">{record.title}</p>
                          <div className="flex gap-2 mt-2 flex-wrap">
                            <span className="px-2 py-1 bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded text-xs">
                              {record.genre}
                            </span>
                            <span className="px-2 py-1 bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200 rounded text-xs">
                              {record.year}
                            </span>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </ScrollArea>

            <div className="flex gap-2 pt-4">
              <Button
                onClick={() => addToPlaylistMutation.mutate({
                  playlistId: playlist.id,
                  recordIds: recommendations.ids
                })}
                disabled={addToPlaylistMutation.isPending}
                className="flex-1 gap-2"
              >
                <Plus className="w-4 h-4" />
                הוסף לפלייליסט
              </Button>
              <Button
                variant="outline"
                onClick={() => setRecommendations(null)}
              >
                חזור
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
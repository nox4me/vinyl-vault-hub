import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Music2, Disc3, Clock, X, GripVertical, ArrowUpDown, Save, ExternalLink, Shuffle, ListMusic, Trash2, Filter, Music } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import SimilarRecordsRecommender from "@/components/playlists/SimilarRecordsRecommender";
import PlaylistFilterPanel from "@/components/playlists/PlaylistFilterPanel";
import PlaylistSoundiizExport from "@/components/playlists/PlaylistSoundiizExport";

export default function PlaylistViewer({ playlist, onClose }) {
  const [isReordering, setIsReordering] = useState(false);
  const [showSoundiiz, setShowSoundiiz] = useState(false);
  const [orderedTracks, setOrderedTracks] = useState([]);
  const [viewFilter, setViewFilter] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    search: '', genre: '', artist: '', bpmMin: '', bpmMax: '',
    durationFilter: '', year: ''
  });
  const queryClient = useQueryClient();
  const { data: records = [] } = useQuery({
    queryKey: ['records'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Record.filter({ created_by: user.email });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data) => base44.entities.Playlist.update(playlist.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
      setIsReordering(false);
    }
  });

  // Get track objects
  const tracks = useMemo(() => {
    if (!playlist?.track_ids || playlist.track_ids.length === 0) {
      // Fallback to records if only record_ids exist
      if (playlist?.record_ids && playlist.record_ids.length > 0) {
        return playlist.record_ids
          .map(recordId => {
            const record = records.find(r => r.id === recordId);
            return record;
          })
          .filter(Boolean);
      }
      return [];
    }

    return playlist.track_ids
      .map(trackId => {
        const [recordId, trackNumber] = trackId.split('_');
        const record = records.find(r => r.id === recordId);
        if (!record?.tracks) return null;
        const track = record.tracks.find(t => t.number === parseInt(trackNumber));
        if (!track) return null;
        return {
          trackId,
          ...track,
          recordId,
          recordTitle: record.title,
          recordArtist: record.artist,
          recordCover: record.cover_image,
          recordYear: record.year,
          recordNumber: record.record_number,
          recordGenre: record.genre,
        };
      })
      .filter(Boolean);
  }, [playlist, records]);

  // Records in playlist (by record_ids)
  const playlistRecords = useMemo(() => {
    if (!playlist?.record_ids || playlist.record_ids.length === 0) return [];
    return playlist.record_ids.map(id => records.find(r => r.id === id)).filter(Boolean);
  }, [playlist, records]);

  const parseDurationToSecsInner = (dur) => {
    if (!dur) return null;
    const parts = dur.split(':');
    if (parts.length === 2) return parseInt(parts[0]) * 60 + parseInt(parts[1]);
    return null;
  };

  const filteredItems = useMemo(() => {
    let base = isReordering ? orderedTracks : tracks;
    if (viewFilter === 'tracks') base = base.filter(item => !!item.trackId);
    else if (viewFilter === 'records') return playlistRecords;

    return base.filter(item => {
      const title = (item.title || '').toLowerCase();
      const artist = (item.recordArtist || item.artist || '').toLowerCase();
      if (filters.search && !title.includes(filters.search.toLowerCase()) && !artist.includes(filters.search.toLowerCase())) return false;
      if (filters.genre && item.recordGenre !== filters.genre) return false;
      if (filters.artist && (item.recordArtist || item.artist) !== filters.artist) return false;
      if (filters.bpmMin && (!item.bpm || item.bpm < Number(filters.bpmMin))) return false;
      if (filters.bpmMax && (!item.bpm || item.bpm > Number(filters.bpmMax))) return false;
      if (filters.year && String(item.recordYear) !== String(filters.year)) return false;
      if (filters.durationFilter) {
        const secs = parseDurationToSecsInner(item.duration);
        if (filters.durationFilter === 'has' && !secs) return false;
        if (filters.durationFilter === 'none' && secs) return false;
        if (filters.durationFilter === 'short' && (!secs || secs > 180)) return false;
        if (filters.durationFilter === 'medium' && (!secs || secs <= 180 || secs > 300)) return false;
        if (filters.durationFilter === 'long' && (!secs || secs <= 300)) return false;
      }
      return true;
    });
  }, [viewFilter, isReordering, orderedTracks, tracks, playlistRecords, filters]);

  const displayTracks = filteredItems;

  const handleToggleReorder = () => {
    if (!isReordering) {
      setOrderedTracks(tracks);
    }
    setIsReordering(!isReordering);
  };

  const handleShuffle = () => {
    const shuffled = [...(isReordering ? orderedTracks : tracks)];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    setOrderedTracks(shuffled);
    setIsReordering(true);
  };

  const handleDragEnd = (result) => {
    if (!result.destination) return;
    
    const items = Array.from(orderedTracks);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);
    
    setOrderedTracks(items);
  };

  const handleSaveOrder = () => {
    const isTrackBased = playlist.track_ids && playlist.track_ids.length > 0;
    
    if (isTrackBased) {
      updateMutation.mutate({
        track_ids: orderedTracks.map(t => t.trackId)
      });
    } else {
      updateMutation.mutate({
        record_ids: orderedTracks.map(r => r.id)
      });
    }
  };

  const totalDuration = useMemo(() => {
    if (!playlist?.track_ids || playlist.track_ids.length === 0) return null;
    
    let totalSeconds = 0;
    tracks.forEach(track => {
      if (track.duration) {
        const parts = track.duration.split(':');
        if (parts.length === 2) {
          totalSeconds += parseInt(parts[0]) * 60 + parseInt(parts[1]);
        }
      }
    });
    
    if (totalSeconds === 0) return null;
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }, [tracks, playlist]);

  if (!playlist) return null;

  const isTrackBased = playlist.track_ids && playlist.track_ids.length > 0;

  const handleExportFiltered = () => {
    const filtered = displayTracks;
    let content = `פלייליסט: ${playlist.name}\n`;
    if (playlist.description) content += `תיאור: ${playlist.description}\n`;
    content += `שירים מוצגים: ${filtered.length} / ${tracks.length}\n`;
    content += `תאריך ייצוא: ${new Date().toLocaleDateString('he-IL')}\n`;
    content += '\n' + '='.repeat(125) + '\n';
    content += `${'#'.padEnd(4)} | ${'מס תקליט'.padEnd(10)} | ${'שיר'.padEnd(35)} | ${'אמן'.padEnd(25)} | ${'אלבום'.padEnd(25)} | ${'ז׳אנר'.padEnd(12)} | ${'שנה'.padEnd(5)} | ${'BPM'.padEnd(5)} | ${'זמן'.padEnd(6)}\n`;
    content += '-'.repeat(125) + '\n';
    filtered.forEach((item, idx) => {
      const num = String(idx + 1).padEnd(4);
      const recNum = (item.recordNumber || '—').substring(0, 10).padEnd(10);
      const title = (item.title || '—').substring(0, 35).padEnd(35);
      const artist = (item.recordArtist || item.artist || '—').substring(0, 25).padEnd(25);
      const album = (item.recordTitle || '—').substring(0, 25).padEnd(25);
      const genre = (item.recordGenre || '—').substring(0, 12).padEnd(12);
      const year = String(item.recordYear || '—').padEnd(5);
      const bpm = String(item.bpm || '—').padEnd(5);
      const duration = (item.duration || '—').padEnd(6);
      content += `${num} | ${recNum} | ${title} | ${artist} | ${album} | ${genre} | ${year} | ${bpm} | ${duration}\n`;
    });
    content += '='.repeat(125);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${playlist.name}_מסונן.txt`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    a.remove();
  };

  const handleExportToSoundiiz = () => {
    // Create playlist in Soundiiz format (Artist - Title)
    const trackList = isTrackBased 
      ? displayTracks.map(track => `${track.recordArtist || track.artist} - ${track.title}`).join('\n')
      : displayTracks.map(record => `${record.artist} - ${record.title}`).join('\n');
    
    // Create downloadable file
    const blob = new Blob([trackList], { type: 'text/plain;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${playlist.name}_soundiiz.txt`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    a.remove();

    // Also copy to clipboard
    navigator.clipboard.writeText(trackList);

    alert(`הורד קובץ "${playlist.name}_soundiiz.txt" והועתק ללוח.\n\nעכשיו:\n1. היכנס ל-Soundiiz\n2. בחר "Import Playlist" ← "From Plain Text"\n3. הדבק את הרשימה או העלה את הקובץ\n4. בחר ייצוא ל-Spotify`);
  };

  const handleExportToSpotify = async () => {
    try {
      const user = await base44.auth.me();
      if (!user?.spotify_connected) {
        if (confirm('עליך לחבר את חשבון הספוטיפיי שלך בהגדרות. האם לעבור להגדרות?')) {
          window.location.hash = '/Settings';
        }
        return;
      }

      if (displayTracks.length === 0) {
        alert('אין שירים בפלייליסט לייצוא');
        return;
      }

      // Get user's Spotify playlists
      const playlistsResponse = await base44.functions.invoke('getSpotifyPlaylists');
      const playlists = playlistsResponse.data?.playlists || [];

      if (playlists.length === 0) {
        alert('לא נמצאו פלייליסטים בחשבון Spotify שלך. אנא צור פלייליסט ב-Spotify ונסה שוב.');
        return;
      }

      // Show playlists to user
      const playlistOptions = playlists.map((p, i) => `${i + 1}. ${p.name} (${p.tracks_count} שירים)`).join('\n');
      const choice = prompt(`בחר פלייליסט להוסיף אליו את השירים:\n\n${playlistOptions}\n\nהכנס מספר:`);
      
      if (!choice) return;
      
      const index = parseInt(choice) - 1;
      if (index < 0 || index >= playlists.length) {
        alert('בחירה לא חוקית');
        return;
      }

      const selectedPlaylist = playlists[index];

      // Build tracks list
      const tracks = isTrackBased 
        ? displayTracks.map(track => ({ artist: track.recordArtist || track.artist, track: track.title }))
        : displayTracks.map(record => ({ artist: record.artist, track: record.title }));

      alert(`מוסיף ${tracks.length} שירים לפלייליסט "${selectedPlaylist.name}"...\n\nזה עלול לקחת זמן, אנא המתן.`);

      // Add tracks to playlist
      const response = await base44.functions.invoke('addTracksToExistingSpotifyPlaylist', {
        playlist_id: selectedPlaylist.id,
        tracks
      });

      if (response.data?.success) {
        alert(`✅ הצלחה!\n\nנוספו ${response.data.tracks_added} שירים מתוך ${response.data.tracks_requested} לפלייליסט "${selectedPlaylist.name}"`);
        window.open(selectedPlaylist.url, '_blank');
      }
    } catch (error) {
      console.error('Spotify export error:', error);
      alert('שגיאה בייצוא: ' + (error.response?.data?.error || error.message));
    }
  };

  const handleExportToYouTube = async () => {
    const tracks = isTrackBased 
      ? displayTracks.map(track => ({ artist: track.recordArtist, track: track.title }))
      : displayTracks.map(record => ({ artist: record.artist, track: record.title }));
    
    try {
      const { data } = await base44.functions.invoke('createYouTubePlaylist', {
        name: playlist.name,
        description: playlist.description || '',
        tracks
      });
      
      if (data.playlist_url) {
        alert(`נוצר פלייליסט ביוטיוב עם ${data.tracks_added} שירים!`);
        window.open(data.playlist_url, '_blank');
      }
    } catch (error) {
      if (error.message?.includes('not connected')) {
        if (confirm('עליך לחבר את חשבון היוטיוב שלך בהגדרות. האם לעבור להגדרות?')) {
          window.location.href = '/Settings';
        }
      } else {
        alert('שגיאה ביצירת פלייליסט: ' + error.message);
      }
    }
  };

  const handleExportToAppleMusic = () => {
    const trackList = isTrackBased 
      ? displayTracks.map((track, i) => `${i + 1}. ${track.recordArtist} - ${track.title}`).join('\n')
      : displayTracks.map((record, i) => `${i + 1}. ${record.artist} - ${record.title}`).join('\n');
    
    if (confirm('Apple Music לא מאפשר יצירת פלייליסט אוטומטית. האם להעתיק את רשימת השירים ללוח?')) {
      navigator.clipboard.writeText(trackList);
      alert('הרשימה הועתקה ללוח! עכשיו תועבר ל-Apple Music לחיפוש ידני.');
      window.open('https://music.apple.com/il/', '_blank');
    }
  };

  const handleDeleteTrack = (trackId) => {
    const newTrackIds = playlist.track_ids.filter(id => id !== trackId);
    updateMutation.mutate({ track_ids: newTrackIds });
  };

  const handleDeleteRecord = (recordId) => {
    const newRecordIds = playlist.record_ids.filter(id => id !== recordId);
    // Also remove all tracks from this record
    const newTrackIds = playlist.track_ids.filter(id => !id.startsWith(recordId + '_'));
    updateMutation.mutate({ 
      record_ids: newRecordIds,
      track_ids: newTrackIds 
    });
  };

  const handleDeleteAllTracksFromRecord = (recordId) => {
    const newTrackIds = playlist.track_ids.filter(id => !id.startsWith(recordId + '_'));
    updateMutation.mutate({ track_ids: newTrackIds });
  };

  return (
    <div className="flex flex-col h-full overflow-hidden" dir="rtl">
      {/* Header */}
      <div className="p-4 border-b border-stone-200 dark:border-stone-700 flex-shrink-0">
        <div className="flex items-start gap-3">
          {/* Cover */}
          <div
            className="w-14 h-14 rounded-xl flex items-center justify-center text-3xl flex-shrink-0 shadow"
            style={{ background: playlist.cover_color || '#6366f1' }}
          >
            {playlist.cover_emoji || <Music2 className="w-7 h-7 text-white/70" />}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-bold text-stone-900 dark:text-white leading-tight truncate">{playlist.name}</h2>
            {playlist.description && <p className="text-xs text-stone-500 dark:text-stone-400 truncate">{playlist.description}</p>}
            <div className="flex items-center gap-3 mt-1 text-xs text-stone-400">
              <span className="flex items-center gap-1">
                <Music2 className="w-3 h-3" />
                {displayTracks.length < tracks.length
                  ? <span className="text-indigo-500 font-medium">{displayTracks.length} / {tracks.length}</span>
                  : tracks.length
                } שירים
              </span>
              {totalDuration && <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{totalDuration}</span>}
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8 flex-shrink-0">
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Action bar - two rows on mobile */}
        <div className="mt-3 space-y-2">
        {/* Row 1: Export buttons */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <Button size="sm" variant="outline" onClick={() => setShowSoundiiz(true)} className="gap-1.5 h-8 text-xs text-white border-0 bg-[#1DB954] hover:bg-[#1ed760] flex-1 min-w-[70px]">
            <Music className="w-3 h-3" />Spotify
          </Button>
          <Button size="sm" variant="outline" onClick={handleExportToYouTube} className="gap-1.5 h-8 text-xs text-red-700 border-red-200 bg-red-50 hover:bg-red-100 flex-1 min-w-[70px]">
            <ExternalLink className="w-3 h-3" />YouTube
          </Button>
          <Button size="sm" variant="outline" onClick={handleExportToAppleMusic} className="gap-1.5 h-8 text-xs text-pink-700 border-pink-200 bg-pink-50 hover:bg-pink-100 flex-1 min-w-[70px]">
            <ExternalLink className="w-3 h-3" />Apple
          </Button>
        </div>
          {/* Row 2: Reorder/shuffle/filter/similar */}
          <div className="flex items-center gap-1.5">
            <Button size="sm" variant={showFilters ? "default" : "outline"} onClick={() => setShowFilters(v => !v)} className="gap-1.5 h-8 text-xs flex-1">
              <Filter className="w-3 h-3" />סינון
            </Button>
            <Button size="sm" variant="outline" onClick={handleShuffle} className="gap-1.5 h-8 text-xs flex-1">
              <Shuffle className="w-3 h-3" />אקראי
            </Button>
            <Button size="sm" variant={isReordering ? "destructive" : "outline"} onClick={handleToggleReorder} className="gap-1.5 h-8 text-xs flex-1">
              <ArrowUpDown className="w-3 h-3" />{isReordering ? 'ביטול' : 'סדר'}
            </Button>
            {isReordering && (
              <Button size="sm" onClick={handleSaveOrder} disabled={updateMutation.isPending} className="h-8 text-xs gap-1.5 flex-1">
                <Save className="w-3 h-3" />שמור
              </Button>
            )}
            <SimilarRecordsRecommender playlist={playlist} tracks={tracks} />
          </div>
        </div>
      </div>

      {/* Filter Panel */}
      {showFilters && (
        <PlaylistFilterPanel
          filters={filters}
          onChange={setFilters}
          tracks={tracks}
          onExportFiltered={handleExportFiltered}
        />
      )}

      {/* View filter tabs */}
      {(tracks.length > 0 && playlistRecords.length > 0) && (
        <div className="px-4 pt-2 pb-1 flex gap-1 border-b border-stone-100 dark:border-stone-800 flex-shrink-0">
          {[
            { id: 'all', label: 'הכל', icon: ListMusic },
            { id: 'tracks', label: 'שירים', icon: Music2 },
            { id: 'records', label: 'תקליטים', icon: Disc3 },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setViewFilter(id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                viewFilter === id
                  ? 'bg-stone-900 dark:bg-amber-600 text-white'
                  : 'text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              <Icon className="w-3 h-3" />
              {label}
            </button>
          ))}
        </div>
      )}

      {/* Column Headers */}
      {displayTracks.length > 0 && !isReordering && (
        <div className="px-4 py-2 border-b border-stone-100 dark:border-stone-800 flex-shrink-0 hidden sm:flex items-center gap-3 text-[10px] font-bold uppercase tracking-widest text-stone-400 dark:text-stone-600 select-none">
          <span className="w-7 text-center">#</span>
          <span className="w-10 flex-shrink-0" />
          <span className="flex-1 min-w-0">שיר / אמן</span>
          <span className="w-28 hidden md:block truncate">אלבום</span>
          <span className="w-12 text-center">BPM</span>
          <span className="w-12 text-center">זמן</span>
          <span className="w-8 text-center"></span>
        </div>
      )}

      {/* Track list */}
      <ScrollArea className="flex-1">
        <div className="divide-y divide-stone-100 dark:divide-stone-800/80">
          {displayTracks.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-16 h-16 rounded-full bg-stone-100 dark:bg-stone-800 flex items-center justify-center mx-auto mb-3">
                <Music2 className="w-8 h-8 text-stone-300 dark:text-stone-600" />
              </div>
              <p className="text-sm font-medium text-stone-500 dark:text-stone-400">הפלייליסט ריק</p>
            </div>
          ) : isReordering ? (
            <DragDropContext onDragEnd={handleDragEnd}>
              <Droppable droppableId="tracks">
                {(provided) => (
                  <div {...provided.droppableProps} ref={provided.innerRef}>
                    {displayTracks.map((item, index) => {
                      const isTrack = !!item.trackId;
                      const cover = isTrack ? item.recordCover : item.cover_image;
                      const title = item.title;
                      const artist = isTrack ? item.recordArtist : item.artist;
                      return (
                        <Draggable key={isTrack ? item.trackId : item.id} draggableId={isTrack ? item.trackId : item.id} index={index}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              className={`flex items-center gap-3 px-4 py-3 transition-colors ${
                                snapshot.isDragging
                                  ? 'bg-indigo-50 dark:bg-indigo-900/30 shadow-xl rounded-xl'
                                  : 'bg-white dark:bg-transparent hover:bg-stone-50 dark:hover:bg-stone-800/40'
                              }`}
                            >
                              <div {...provided.dragHandleProps} className="text-stone-300 dark:text-stone-600 flex-shrink-0 cursor-grab active:cursor-grabbing">
                                <GripVertical className="w-4 h-4" />
                              </div>
                              <span className="text-xs font-mono text-stone-300 dark:text-stone-600 w-5 text-center flex-shrink-0">{index + 1}</span>
                              {cover
                                ? <img src={cover} className="w-9 h-9 rounded-lg object-cover flex-shrink-0 shadow-sm" alt={title} />
                                : <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-stone-200 to-stone-300 dark:from-stone-700 dark:to-stone-800 flex items-center justify-center flex-shrink-0"><Disc3 className="w-4 h-4 text-stone-400" /></div>
                              }
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-stone-900 dark:text-white truncate">{title}</p>
                                <p className="text-xs text-stone-400 dark:text-stone-500 truncate">{artist}</p>
                              </div>
                            </div>
                          )}
                        </Draggable>
                      );
                    })}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </DragDropContext>
          ) : (
            displayTracks.map((item, index) => {
              const isTrack = !!item.trackId;
              const cover = isTrack ? item.recordCover : item.cover_image;
              const title = item.title;
              const artist = isTrack ? item.recordArtist : item.artist;
              const album = isTrack ? item.recordTitle : null;
              const trackCount = !isTrack && item.tracks?.length ? `${item.tracks.length} שירים` : null;
              const isEven = index % 2 === 0;
              return (
                <div
                  key={isTrack ? item.trackId : item.id}
                  className={`flex items-center gap-3 px-4 py-3 transition-colors group hover:bg-indigo-50/60 dark:hover:bg-stone-800/60 ${
                    isEven ? 'bg-white dark:bg-transparent' : 'bg-stone-50/60 dark:bg-stone-900/30'
                  }`}
                >
                  {/* # */}
                  <span className="text-xs font-mono text-stone-300 dark:text-stone-600 w-7 text-center flex-shrink-0 group-hover:text-indigo-400 transition-colors">
                    {index + 1}
                  </span>

                  {/* Cover */}
                  {cover
                    ? <img src={cover} className="w-10 h-10 rounded-lg object-cover flex-shrink-0 shadow-md group-hover:shadow-lg transition-shadow" alt={title} />
                    : (
                      <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-indigo-100 to-purple-100 dark:from-stone-700 dark:to-stone-800 flex items-center justify-center flex-shrink-0">
                        <Disc3 className="w-5 h-5 text-indigo-300 dark:text-stone-500" />
                      </div>
                    )
                  }

                  {/* Title + Artist */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-stone-900 dark:text-white truncate leading-tight">{title}</p>
                    <p className="text-xs text-stone-400 dark:text-stone-500 truncate mt-0.5">{artist}</p>
                  </div>

                  {/* Album - hidden on mobile */}
                  <div className="w-28 hidden md:block flex-shrink-0">
                    {album
                      ? <p className="text-xs text-stone-400 dark:text-stone-500 truncate italic">{album}</p>
                      : trackCount
                        ? <span className="text-xs text-stone-300 dark:text-stone-600">{trackCount}</span>
                        : null
                    }
                  </div>

                  {/* BPM - hidden on mobile */}
                  <div className="w-12 flex-shrink-0 text-center hidden sm:block">
                    {isTrack && item.bpm ? (
                      <span className="inline-block text-xs font-bold text-indigo-500 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 rounded-md px-1.5 py-0.5">
                        {item.bpm}
                      </span>
                    ) : (
                      <span className="text-stone-200 dark:text-stone-800">—</span>
                    )}
                  </div>

                  {/* Duration - shown on mobile too but compact */}
                  <div className="flex-shrink-0 text-center">
                    {isTrack && item.duration ? (
                      <span className="text-xs font-mono font-semibold text-stone-500 dark:text-stone-400">
                        {item.duration}
                      </span>
                    ) : null}
                  </div>

                  {/* Delete button - always visible on mobile */}
                  <div className="flex-shrink-0 text-center sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isTrack) {
                          if (confirm(`מחיקת השיר "${item.title}"?`)) {
                            handleDeleteTrack(item.trackId);
                          }
                        } else {
                          if (confirm(`מחיקת האלבום "${item.title}" וכל השירים שלו?`)) {
                            handleDeleteRecord(item.id);
                          }
                        }
                      }}
                      className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded transition-colors"
                      title={isTrack ? 'מחיקת שיר' : 'מחיקת אלבום'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  </div>
                  );
                  })
                  )}
                  </div>
                  </ScrollArea>
    <PlaylistSoundiizExport
      playlist={playlist}
      open={showSoundiiz}
      onClose={() => setShowSoundiiz(false)}
    />
    </div>
  );
}
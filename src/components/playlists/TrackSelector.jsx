import React, { useState, useMemo, useEffect } from 'react';
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Search, Music2, Filter, ChevronDown, ChevronUp, Disc3, CheckSquare, Square } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function TrackSelector({ records, selectedTracks, onToggleTrack }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterArtist, setFilterArtist] = useState('all');
  const [filterGenre, setFilterGenre] = useState('all');
  const [filterYear, setFilterYear] = useState('all');
  const [collapsedAlbums, setCollapsedAlbums] = useState({});
  const [allCollapsed, setAllCollapsed] = useState(false);

  const allTracks = useMemo(() => {
    const tracks = [];
    records.forEach(record => {
      if (record.tracks && record.tracks.length > 0) {
        record.tracks.forEach(track => {
          tracks.push({
            ...track,
            trackId: `${record.id}_${track.number}`,
            recordId: record.id,
            recordTitle: record.title,
            recordArtist: record.artist,
            recordYear: record.year,
            recordGenre: record.genre,
            recordCover: record.cover_image,
            recordNumber: record.record_number
          });
        });
      }
    });
    return tracks;
  }, [records]);

  const artists = useMemo(() =>
    [...new Set(records.map(r => r.artist).filter(Boolean))].sort(), [records]);
  const genres = useMemo(() =>
    [...new Set(records.map(r => r.genre).filter(Boolean))].sort(), [records]);
  const years = useMemo(() =>
    [...new Set(records.map(r => r.year).filter(Boolean))].sort((a, b) => b - a), [records]);

  const filteredTracks = useMemo(() => {
    return allTracks.filter(track => {
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const trackTitle = (track.title || track.name || '').toLowerCase();
        const recNum = (track.recordNumber || '').toLowerCase();
        if (
          !trackTitle.includes(q) &&
          !track.recordArtist?.toLowerCase().includes(q) &&
          !track.recordTitle?.toLowerCase().includes(q) &&
          !recNum.includes(q)
        ) return false;
      }
      if (filterArtist !== 'all' && track.recordArtist !== filterArtist) return false;
      if (filterGenre !== 'all' && track.recordGenre !== filterGenre) return false;
      if (filterYear !== 'all' && track.recordYear !== parseInt(filterYear)) return false;
      return true;
    });
  }, [allTracks, searchQuery, filterArtist, filterGenre, filterYear]);

  const groupedTracks = useMemo(() => {
    const grouped = {};
    filteredTracks.forEach(track => {
      if (!grouped[track.recordId]) {
        grouped[track.recordId] = {
          record: {
            id: track.recordId,
            title: track.recordTitle,
            artist: track.recordArtist,
            cover_image: track.recordCover,
            record_number: track.recordNumber,
            year: track.recordYear
          },
          tracks: []
        };
      }
      grouped[track.recordId].tracks.push(track);
    });
    return Object.values(grouped);
  }, [filteredTracks]);

  // Initialize new albums as expanded (only add entries not already tracked)
  React.useEffect(() => {
    setCollapsedAlbums(prev => {
      const updated = { ...prev };
      groupedTracks.forEach(({ record }) => {
        if (!(record.id in updated)) {
          updated[record.id] = false; // expanded by default
        }
      });
      return updated;
    });
  }, [groupedTracks.length]);

  const toggleCollapse = (recordId) => {
    setCollapsedAlbums(prev => ({ ...prev, [recordId]: !prev[recordId] }));
  };

  const toggleAllCollapse = () => {
    const next = !allCollapsed;
    setAllCollapsed(next);
    const updated = {};
    groupedTracks.forEach(({ record }) => { updated[record.id] = next; });
    setCollapsedAlbums(updated);
  };

  const toggleAllAlbumTracks = (tracks) => {
    const allSelected = tracks.every(t => selectedTracks.includes(t.trackId));
    if (allSelected) {
      // Deselect all
      tracks.forEach(track => {
        if (selectedTracks.includes(track.trackId)) onToggleTrack(track);
      });
    } else {
      // Select all
      tracks.forEach(track => {
        if (!selectedTracks.includes(track.trackId)) onToggleTrack(track);
      });
    }
  };

  const [showFilters, setShowFilters] = useState(false);
  const hasFilters = searchQuery || filterArtist !== 'all' || filterGenre !== 'all' || filterYear !== 'all';

  return (
    <div className="flex flex-col h-full gap-2 overflow-hidden" dir="rtl">
      {/* Search + filter toggle row */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <div className="relative flex-1">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
          <Input placeholder="חפש שיר, אמן, אלבום..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pr-10 h-9 text-sm" />
        </div>
        <Button variant={showFilters ? 'default' : 'outline'} size="sm" className="h-9 gap-1 px-2.5 flex-shrink-0" onClick={() => setShowFilters(v => !v)}>
          <Filter className="w-3.5 h-3.5" />
        </Button>
        {groupedTracks.length > 0 && (
          <Button variant="outline" size="sm" className="text-xs h-9 gap-1 px-2.5 flex-shrink-0" onClick={toggleAllCollapse}>
            {allCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </Button>
        )}
        {hasFilters && (
          <Button variant="ghost" size="sm" className="text-xs h-9 px-2 flex-shrink-0" onClick={() => { setSearchQuery(''); setFilterArtist('all'); setFilterGenre('all'); setFilterYear('all'); }}>
            נקה
          </Button>
        )}
      </div>

      {/* Collapsible filter dropdowns */}
      {showFilters && (
        <div className="grid grid-cols-3 gap-2 flex-shrink-0">
          <Select value={filterArtist} onValueChange={setFilterArtist}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="אמן" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">כל האמנים</SelectItem>
              {artists.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterGenre} onValueChange={setFilterGenre}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="ז'אנר" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">כל הז'אנרים</SelectItem>
              {genres.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterYear} onValueChange={setFilterYear}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="שנה" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">כל השנים</SelectItem>
              {years.map(y => <SelectItem key={y} value={y.toString()}>{y}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Albums list */}
      <div className="space-y-2 flex-1 overflow-y-auto pr-1" style={{ minHeight: 0 }}>
        {groupedTracks.length === 0 ? (
          <div className="text-center py-10">
            <Music2 className="w-10 h-10 text-stone-300 dark:text-stone-600 mx-auto mb-2" />
            <p className="text-sm text-stone-500 dark:text-stone-400">לא נמצאו שירים</p>
          </div>
        ) : (
          groupedTracks.map(({ record, tracks }) => {
            const isCollapsed = collapsedAlbums[record.id];
            const selectedCount = tracks.filter(t => selectedTracks.includes(t.trackId)).length;
            const allSelected = selectedCount === tracks.length;

            return (
              <div key={record.id} className="border border-stone-200 dark:border-stone-700 rounded-xl overflow-hidden bg-white dark:bg-stone-900 shadow-sm">
                {/* Album header */}
                <div
                  className="flex items-center gap-3 p-3 cursor-pointer hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors select-none"
                  onClick={() => toggleCollapse(record.id)}
                >
                  {record.cover_image ? (
                    <img src={record.cover_image} className="w-11 h-11 rounded-lg object-cover flex-shrink-0 shadow-sm" alt={record.title} />
                  ) : (
                    <div className="w-11 h-11 rounded-lg bg-stone-100 dark:bg-stone-800 flex items-center justify-center flex-shrink-0">
                      <Disc3 className="w-6 h-6 text-stone-400" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-stone-900 dark:text-white truncate">{record.title}</p>
                    <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                      {record.artist}{record.year ? ` • ${record.year}` : ''}{record.record_number ? ` • #${record.record_number}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {selectedCount > 0 && (
                      <span className="text-xs bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 font-semibold px-2 py-0.5 rounded-full">
                        {selectedCount}/{tracks.length}
                      </span>
                    )}
                    <button
                      onClick={(e) => { e.stopPropagation(); toggleAllAlbumTracks(tracks); }}
                      className="p-1 rounded hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors"
                      title={allSelected ? 'בטל הכל' : 'בחר הכל'}
                    >
                      {allSelected
                        ? <CheckSquare className="w-4 h-4 text-purple-500" />
                        : <Square className="w-4 h-4 text-stone-400" />
                      }
                    </button>
                    {isCollapsed
                      ? <ChevronDown className="w-4 h-4 text-stone-400" />
                      : <ChevronUp className="w-4 h-4 text-stone-400" />
                    }
                  </div>
                </div>

                {/* Tracks */}
                {!isCollapsed && (
                  <div className="border-t border-stone-100 dark:border-stone-800">
                    {tracks.map((track, idx) => {
                      const trackName = track.title || track.name || `שיר ${track.number || idx + 1}`;
                      const isSelected = selectedTracks.includes(track.trackId);
                      return (
                        <div
                          key={track.trackId}
                          onClick={() => onToggleTrack(track)}
                          className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors border-b border-stone-50 dark:border-stone-800 last:border-0 ${
                            isSelected
                              ? 'bg-purple-50 dark:bg-purple-900/20'
                              : 'hover:bg-stone-50 dark:hover:bg-stone-800/50'
                          }`}
                        >
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => onToggleTrack(track)}
                            onClick={(e) => e.stopPropagation()}
                            className="flex-shrink-0"
                          />
                          {track.side && (
                            <span className="text-xs font-bold text-stone-400 bg-stone-100 dark:bg-stone-700 w-6 h-6 flex items-center justify-center rounded flex-shrink-0">
                              {track.side}
                            </span>
                          )}
                          <span className="text-xs text-stone-400 w-5 text-center flex-shrink-0 font-mono">
                            {track.number || idx + 1}
                          </span>
                          <p className={`flex-1 text-sm truncate ${isSelected ? 'font-semibold text-purple-700 dark:text-purple-300' : 'text-stone-800 dark:text-stone-100'}`}>
                            {trackName}
                          </p>
                          {track.artist && track.artist !== record.artist && (
                            <span className="text-xs text-stone-400 dark:text-stone-500 truncate max-w-[100px]">{track.artist}</span>
                          )}
                          {track.duration && (
                            <span className="text-xs text-stone-400 flex-shrink-0">{track.duration}</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
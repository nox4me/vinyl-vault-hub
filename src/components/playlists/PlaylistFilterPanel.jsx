import React, { useState } from 'react';
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, X, ChevronDown, ChevronUp, Download } from "lucide-react";

export default function PlaylistFilterPanel({ filters, onChange, tracks, onExportFiltered }) {
  const [expanded, setExpanded] = useState(false);

  const genres = [...new Set(tracks.map(t => t.recordGenre).filter(Boolean))];
  const artists = [...new Set(tracks.map(t => t.recordArtist || t.artist).filter(Boolean))].sort();

  const hasActiveFilters = filters.search || filters.genre || filters.artist ||
    filters.bpmMin || filters.bpmMax || filters.durationFilter || filters.year;

  const activeCount = [filters.genre, filters.artist, filters.bpmMin, filters.bpmMax, filters.durationFilter, filters.year]
    .filter(Boolean).length;

  const reset = () => onChange({
    search: '', genre: '', artist: '', bpmMin: '', bpmMax: '',
    durationFilter: '', durationMin: '', durationMax: '', year: ''
  });

  return (
    <div className="border-b border-stone-200 dark:border-stone-700 bg-stone-50/80 dark:bg-stone-900/50 flex-shrink-0">
      {/* Search row - always visible */}
      <div className="flex items-center gap-2 px-4 py-2">
        <div className="relative flex-1">
          <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-400" />
          <Input
            value={filters.search}
            onChange={e => onChange({ ...filters, search: e.target.value })}
            placeholder="חיפוש שיר / אמן..."
            className="pr-8 h-8 text-sm bg-white dark:bg-stone-800"
          />
        </div>

        {/* Toggle more filters */}
        <button
          onClick={() => setExpanded(v => !v)}
          className={`flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs transition-colors flex-shrink-0 ${
            activeCount > 0
              ? 'bg-indigo-50 border-indigo-300 text-indigo-700 dark:bg-indigo-900/30 dark:border-indigo-700 dark:text-indigo-400'
              : 'border-stone-200 dark:border-stone-700 text-stone-500 dark:text-stone-400 bg-white dark:bg-stone-800'
          }`}
        >
          {activeCount > 0 && <span className="bg-indigo-600 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-bold">{activeCount}</span>}
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        {hasActiveFilters && (
          <button onClick={reset} className="h-8 w-8 flex items-center justify-center text-stone-400 hover:text-red-500 transition-colors flex-shrink-0">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Expanded filters */}
      {expanded && (
        <div className="px-4 pb-3 space-y-2">
          {/* Genre + Artist */}
          <div className="grid grid-cols-2 gap-2">
            {genres.length > 0 && (
              <div>
                <label className="text-[10px] text-stone-400 mb-1 block">ז׳אנר</label>
                <Select value={filters.genre || '__all__'} onValueChange={v => onChange({ ...filters, genre: v === '__all__' ? '' : v })}>
                  <SelectTrigger className="h-8 text-xs w-full"><SelectValue placeholder="כל הז׳אנרים" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">כל הז׳אנרים</SelectItem>
                    {genres.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            {artists.length > 1 && (
              <div>
                <label className="text-[10px] text-stone-400 mb-1 block">אמן</label>
                <Select value={filters.artist || '__all__'} onValueChange={v => onChange({ ...filters, artist: v === '__all__' ? '' : v })}>
                  <SelectTrigger className="h-8 text-xs w-full"><SelectValue placeholder="כל האמנים" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">כל האמנים</SelectItem>
                    {artists.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* BPM + Duration */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-stone-400 mb-1 block">BPM</label>
              <div className="flex items-center gap-1">
                <Input value={filters.bpmMin} onChange={e => onChange({ ...filters, bpmMin: e.target.value })} placeholder="מ-" className="h-8 text-xs" type="number" />
                <span className="text-stone-300 text-xs">–</span>
                <Input value={filters.bpmMax} onChange={e => onChange({ ...filters, bpmMax: e.target.value })} placeholder="עד" className="h-8 text-xs" type="number" />
              </div>
            </div>
            <div>
              <label className="text-[10px] text-stone-400 mb-1 block">משך שיר</label>
              <Select value={filters.durationFilter || '__all__'} onValueChange={v => onChange({ ...filters, durationFilter: v === '__all__' ? '' : v })}>
                <SelectTrigger className="h-8 text-xs w-full"><SelectValue placeholder="כל האורכים" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">כל האורכים</SelectItem>
                  <SelectItem value="short">קצר (עד 3 דק׳)</SelectItem>
                  <SelectItem value="medium">בינוני (3–5 דק׳)</SelectItem>
                  <SelectItem value="long">ארוך (מעל 5 דק׳)</SelectItem>
                  <SelectItem value="has">יש זמן</SelectItem>
                  <SelectItem value="none">אין זמן</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Year + Export */}
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label className="text-[10px] text-stone-400 mb-1 block">שנה</label>
              <Input value={filters.year} onChange={e => onChange({ ...filters, year: e.target.value })} placeholder="שנה" className="h-8 text-xs" type="number" />
            </div>
            <Button size="sm" variant="outline" onClick={onExportFiltered} className="h-8 text-xs gap-1.5 flex-shrink-0">
              <Download className="w-3 h-3" />
              ייצוא מסונן
            </Button>
          </div>
        </div>
      )}

      {hasActiveFilters && !expanded && (
        <p className="text-xs text-indigo-500 font-medium px-4 pb-2">מציג שירים מסוננים</p>
      )}
    </div>
  );
}
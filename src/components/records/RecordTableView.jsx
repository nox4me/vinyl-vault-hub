import React, { useState, useMemo } from 'react';
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Disc3, ChevronUp, ChevronDown, ChevronsUpDown, Star, Check, Heart, Filter, X, Music2 } from "lucide-react";

const COLUMNS = [
  { key: 'cover', label: '', sortable: false, width: 'w-12' },
  { key: 'title', label: 'שם אלבום', sortable: true },
  { key: 'artist', label: 'אמן', sortable: true },
  { key: 'year', label: 'שנה', sortable: true, width: 'w-20' },
  { key: 'genre', label: "ז'אנר", sortable: true, width: 'w-28' },
  { key: 'format', label: 'פורמט', sortable: true, width: 'w-24' },
  { key: 'condition', label: 'מצב', sortable: true, width: 'w-28' },
  { key: 'rating', label: 'דירוג', sortable: true, width: 'w-28' },
  { key: 'speed', label: 'RPM', sortable: true, width: 'w-20' },
  { key: 'tracks', label: 'שירים', sortable: true, width: 'w-20' },
  { key: 'status', label: 'סטטוס', sortable: true, width: 'w-28' },
];

const genreColors = {
  "רוק": "bg-red-100 text-red-700",
  "פופ": "bg-pink-100 text-pink-700",
  "ג'אז": "bg-amber-100 text-amber-700",
  "קלאסי": "bg-violet-100 text-violet-700",
  "היפ-הופ": "bg-orange-100 text-orange-700",
  "אלקטרוני": "bg-cyan-100 text-cyan-700",
  "ישראלי": "bg-blue-100 text-blue-700",
  "עולמי": "bg-green-100 text-green-700",
  "סול/פאנק": "bg-yellow-100 text-yellow-700",
  "מטאל": "bg-slate-100 text-slate-700",
  "אינדי": "bg-purple-100 text-purple-700",
  "אחר": "bg-gray-100 text-gray-700",
};

const conditionColors = {
  "מצוין": "bg-green-100 text-green-700",
  "טוב מאוד": "bg-emerald-100 text-emerald-700",
  "טוב": "bg-yellow-100 text-yellow-700",
  "סביר": "bg-orange-100 text-orange-700",
  "לשיפוץ": "bg-red-100 text-red-700",
};

function SortIcon({ column, sortKey, sortDir }) {
  if (sortKey !== column) return <ChevronsUpDown className="w-3.5 h-3.5 text-stone-300 dark:text-stone-600" />;
  return sortDir === 'asc'
    ? <ChevronUp className="w-3.5 h-3.5 text-stone-700 dark:text-stone-200" />
    : <ChevronDown className="w-3.5 h-3.5 text-stone-700 dark:text-stone-200" />;
}

export default function RecordTableView({ records, onRecordClick }) {
  const [sortKey, setSortKey] = useState('title');
  const [sortDir, setSortDir] = useState('asc');
  const [tableFilters, setTableFilters] = useState({
    artist: 'all',
    genre: 'all',
    format: 'all',
    condition: 'all',
    status: 'all',
    rating: 'all',
    yearFrom: '',
    yearTo: '',
  });
  const [showFilters, setShowFilters] = useState(false);

  // Unique values for filter dropdowns
  const uniqueArtists = useMemo(() => ['all', ...new Set(records.map(r => r.artist).filter(Boolean))].sort(), [records]);
  const uniqueGenres = useMemo(() => ['all', ...new Set(records.map(r => r.genre).filter(Boolean))].sort(), [records]);
  const uniqueFormats = useMemo(() => ['all', ...new Set(records.map(r => r.format).filter(Boolean))].sort(), [records]);
  const uniqueConditions = useMemo(() => ['all', ...new Set(records.map(r => r.condition).filter(Boolean))].sort(), [records]);

  const filtered = useMemo(() => {
    return records.filter(r => {
      if (tableFilters.artist !== 'all' && r.artist !== tableFilters.artist) return false;
      if (tableFilters.genre !== 'all' && r.genre !== tableFilters.genre) return false;
      if (tableFilters.format !== 'all' && r.format !== tableFilters.format) return false;
      if (tableFilters.condition !== 'all' && r.condition !== tableFilters.condition) return false;
      if (tableFilters.status === 'owned' && !r.in_collection) return false;
      if (tableFilters.status === 'wishlist' && r.in_collection) return false;
      if (tableFilters.rating !== 'all' && r.rating !== parseInt(tableFilters.rating)) return false;
      if (tableFilters.yearFrom && r.year && r.year < parseInt(tableFilters.yearFrom)) return false;
      if (tableFilters.yearTo && r.year && r.year > parseInt(tableFilters.yearTo)) return false;
      return true;
    });
  }, [records, tableFilters]);

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      let aVal = a[sortKey];
      let bVal = b[sortKey];
      if (sortKey === 'tracks') { aVal = a.tracks?.length || 0; bVal = b.tracks?.length || 0; }
      if (sortKey === 'status') { aVal = a.in_collection ? 1 : 0; bVal = b.in_collection ? 1 : 0; }
      if (aVal == null) return 1;
      if (bVal == null) return -1;
      if (typeof aVal === 'string') return sortDir === 'asc' ? aVal.localeCompare(bVal, 'he') : bVal.localeCompare(aVal, 'he');
      return sortDir === 'asc' ? aVal - bVal : bVal - aVal;
    });
  }, [filtered, sortKey, sortDir]);

  const handleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('asc'); }
  };

  const activeFilterCount = Object.entries(tableFilters).filter(([k, v]) => v !== 'all' && v !== '').length;

  const clearFilters = () => setTableFilters({ artist: 'all', genre: 'all', format: 'all', condition: 'all', status: 'all', rating: 'all', yearFrom: '', yearTo: '' });

  return (
    <div className="space-y-3" dir="rtl">
      {/* Table Filter Bar */}
      <div className="flex items-center gap-2 flex-wrap">
        <Button
          variant={showFilters ? 'default' : 'outline'}
          size="sm"
          className="gap-1.5 h-8"
          onClick={() => setShowFilters(v => !v)}
        >
          <Filter className="w-3.5 h-3.5" />
          סינון טבלה
          {activeFilterCount > 0 && (
            <span className="bg-amber-500 text-white text-xs rounded-full px-1.5 py-0 leading-tight">{activeFilterCount}</span>
          )}
        </Button>
        {activeFilterCount > 0 && (
          <Button variant="ghost" size="sm" className="h-8 text-stone-400 gap-1" onClick={clearFilters}>
            <X className="w-3 h-3" /> נקה
          </Button>
        )}
        <span className="text-xs text-stone-400 dark:text-stone-500 mr-auto">
          {sorted.length} מתוך {records.length} תקליטים
        </span>
      </div>

      {/* Filter Panel */}
      {showFilters && (
        <div className="bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          <div>
            <label className="text-xs text-stone-500 mb-1 block">אמן</label>
            <Select value={tableFilters.artist} onValueChange={v => setTableFilters(f => ({ ...f, artist: v }))}>
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">כולם</SelectItem>
                {uniqueArtists.filter(a => a !== 'all').map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs text-stone-500 mb-1 block">ז'אנר</label>
            <Select value={tableFilters.genre} onValueChange={v => setTableFilters(f => ({ ...f, genre: v }))}>
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">כולם</SelectItem>
                {uniqueGenres.filter(g => g !== 'all').map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs text-stone-500 mb-1 block">פורמט</label>
            <Select value={tableFilters.format} onValueChange={v => setTableFilters(f => ({ ...f, format: v }))}>
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">כולם</SelectItem>
                {uniqueFormats.filter(f => f !== 'all').map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs text-stone-500 mb-1 block">מצב</label>
            <Select value={tableFilters.condition} onValueChange={v => setTableFilters(f => ({ ...f, condition: v }))}>
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">כולם</SelectItem>
                {uniqueConditions.filter(c => c !== 'all').map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs text-stone-500 mb-1 block">סטטוס</label>
            <Select value={tableFilters.status} onValueChange={v => setTableFilters(f => ({ ...f, status: v }))}>
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">הכל</SelectItem>
                <SelectItem value="owned">באוסף</SelectItem>
                <SelectItem value="wishlist">ברשימת משאלות</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs text-stone-500 mb-1 block">דירוג</label>
            <Select value={tableFilters.rating} onValueChange={v => setTableFilters(f => ({ ...f, rating: v }))}>
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">הכל</SelectItem>
                {[5,4,3,2,1].map(r => <SelectItem key={r} value={String(r)}>{'★'.repeat(r)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs text-stone-500 mb-1 block">שנה מ-</label>
            <Input
              type="number"
              placeholder="1950"
              value={tableFilters.yearFrom}
              onChange={e => setTableFilters(f => ({ ...f, yearFrom: e.target.value }))}
              className="h-8 text-xs"
            />
          </div>
          <div>
            <label className="text-xs text-stone-500 mb-1 block">שנה עד</label>
            <Input
              type="number"
              placeholder="2024"
              value={tableFilters.yearTo}
              onChange={e => setTableFilters(f => ({ ...f, yearTo: e.target.value }))}
              className="h-8 text-xs"
            />
          </div>
        </div>
      )}

      {/* Table */}
      <div className="rounded-xl border border-stone-200 dark:border-stone-800 overflow-hidden overflow-x-auto bg-white dark:bg-stone-900 shadow-sm">
        <table className="w-full min-w-[800px] text-sm">
          <thead>
            <tr className="bg-stone-50 dark:bg-stone-800/60 border-b border-stone-200 dark:border-stone-700">
              {COLUMNS.map(col => (
                <th
                  key={col.key}
                  className={`px-3 py-2.5 text-right font-semibold text-stone-600 dark:text-stone-300 text-xs ${col.width || ''} ${col.sortable ? 'cursor-pointer hover:bg-stone-100 dark:hover:bg-stone-700 select-none' : ''}`}
                  onClick={() => col.sortable && handleSort(col.key)}
                >
                  <div className="flex items-center gap-1">
                    {col.label}
                    {col.sortable && <SortIcon column={col.key} sortKey={sortKey} sortDir={sortDir} />}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={COLUMNS.length} className="text-center py-16 text-stone-400 dark:text-stone-600">
                  <Disc3 className="w-10 h-10 mx-auto mb-2 animate-pulse" />
                  לא נמצאו תקליטים
                </td>
              </tr>
            ) : sorted.map((record, idx) => (
              <tr
                key={record.id}
                onClick={() => onRecordClick(record)}
                className={`border-b border-stone-100 dark:border-stone-800 last:border-0 cursor-pointer transition-colors hover:bg-amber-50 dark:hover:bg-stone-800/70 active:bg-amber-100 ${idx % 2 === 0 ? '' : 'bg-stone-50/50 dark:bg-stone-900/50'}`}
              >
                {/* Cover */}
                <td className="px-3 py-2">
                  {record.cover_image ? (
                    <img src={record.cover_image} alt={record.title} className="w-9 h-9 rounded-lg object-cover shadow-sm" />
                  ) : (
                    <div className="w-9 h-9 rounded-lg bg-stone-100 dark:bg-stone-800 flex items-center justify-center">
                      <Disc3 className="w-4 h-4 text-stone-400" />
                    </div>
                  )}
                </td>
                {/* Title */}
                <td className="px-3 py-2">
                  <p className="font-semibold text-stone-900 dark:text-white truncate max-w-[200px]">{record.title}</p>
                  {record.label && <p className="text-xs text-stone-400 dark:text-stone-500 truncate">{record.label}</p>}
                </td>
                {/* Artist */}
                <td className="px-3 py-2">
                  <p className="text-stone-700 dark:text-stone-300 truncate max-w-[150px]">{record.artist}</p>
                </td>
                {/* Year */}
                <td className="px-3 py-2 text-stone-500 dark:text-stone-400 font-mono text-xs">{record.year || '—'}</td>
                {/* Genre */}
                <td className="px-3 py-2">
                  {record.genre ? (
                    <Badge className={`text-xs border-0 ${genreColors[record.genre] || genreColors['אחר']}`}>
                      {record.genre}
                    </Badge>
                  ) : <span className="text-stone-300">—</span>}
                </td>
                {/* Format */}
                <td className="px-3 py-2">
                  {record.format ? (
                    <span className="text-xs bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 px-2 py-0.5 rounded-full">{record.format}</span>
                  ) : <span className="text-stone-300">—</span>}
                </td>
                {/* Condition */}
                <td className="px-3 py-2">
                  {record.condition ? (
                    <Badge className={`text-xs border-0 ${conditionColors[record.condition] || ''}`}>
                      {record.condition}
                    </Badge>
                  ) : <span className="text-stone-300">—</span>}
                </td>
                {/* Rating */}
                <td className="px-3 py-2">
                  {record.rating ? (
                    <div className="flex items-center gap-0.5">
                      {[1,2,3,4,5].map(s => (
                        <Star key={s} className={`w-3 h-3 ${s <= record.rating ? 'text-amber-400 fill-amber-400' : 'text-stone-200 dark:text-stone-700'}`} />
                      ))}
                    </div>
                  ) : <span className="text-stone-300">—</span>}
                </td>
                {/* Speed */}
                <td className="px-3 py-2 text-xs font-mono text-amber-600 dark:text-amber-400 font-bold">
                  {record.speed ? `${record.speed}` : '—'}
                </td>
                {/* Tracks */}
                <td className="px-3 py-2">
                  {record.tracks?.length > 0 ? (
                    <span className="flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                      <Music2 className="w-3 h-3" />{record.tracks.length}
                    </span>
                  ) : <span className="text-stone-300">—</span>}
                </td>
                {/* Status */}
                <td className="px-3 py-2">
                  {record.in_collection ? (
                    <span className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400 font-medium">
                      <Check className="w-3 h-3" /> באוסף
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400 font-medium">
                      <Heart className="w-3 h-3" /> משאלות
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
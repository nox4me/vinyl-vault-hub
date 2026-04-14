import React, { useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, FileText, Filter } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import jsPDF from 'jspdf';

export default function PlaylistExportDialog({ playlist, open, onClose }) {
  const [filterGenre, setFilterGenre] = useState('all');
  const [filterArtist, setFilterArtist] = useState('all');
  const [filterBpmMin, setFilterBpmMin] = useState('');
  const [filterBpmMax, setFilterBpmMax] = useState('');
  const [filterYear, setFilterYear] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const { data: records = [] } = useQuery({
    queryKey: ['records'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Record.filter({ created_by: user.email });
    },
    enabled: open
  });

  const tracks = useMemo(() => {
    if (!playlist?.track_ids || playlist.track_ids.length === 0) {
      if (playlist?.record_ids && playlist.record_ids.length > 0) {
        return playlist.record_ids
          .map(recordId => {
            const record = records.find(r => r.id === recordId);
            return record ? { ...record, isRecord: true } : null;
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
          recordGenre: record.genre,
          recordYear: record.year,
          recordLabel: record.label,
          isRecord: false
        };
      })
      .filter(Boolean);
  }, [playlist, records]);

  const genres = [...new Set(tracks.map(t => t.recordGenre).filter(Boolean))];
  const artists = [...new Set(tracks.map(t => t.recordArtist || t.artist).filter(Boolean))].sort();
  const years = [...new Set(tracks.map(t => t.recordYear).filter(Boolean))].sort((a, b) => b - a);

  const filteredTracks = tracks.filter(t => {
    if (filterGenre !== 'all' && t.recordGenre !== filterGenre) return false;
    if (filterArtist !== 'all' && (t.recordArtist || t.artist) !== filterArtist) return false;
    if (filterBpmMin && (!t.bpm || t.bpm < Number(filterBpmMin))) return false;
    if (filterBpmMax && (!t.bpm || t.bpm > Number(filterBpmMax))) return false;
    if (filterYear && String(t.recordYear) !== filterYear) return false;
    return true;
  });

  const hasFilters = filterGenre !== 'all' || filterArtist !== 'all' || filterBpmMin || filterBpmMax || filterYear;

  const clearFilters = () => {
    setFilterGenre('all'); setFilterArtist('all');
    setFilterBpmMin(''); setFilterBpmMax(''); setFilterYear('');
  };

  const exportToTxt = () => {
    const exportList = filteredTracks;
    let content = `Playlist: ${playlist.name}\n`;
    if (playlist.description) content += `Description: ${playlist.description}\n`;
    content += `Tracks: ${exportList.length}${hasFilters ? ` (filtered from ${tracks.length})` : ''}\n`;
    content += `Exported: ${new Date().toLocaleDateString('he-IL')}\n`;
    content += '\n' + '='.repeat(110) + '\n';
    content += `${'#'.padEnd(4)} | ${'Track'.padEnd(35)} | ${'Artist'.padEnd(25)} | ${'Album'.padEnd(25)} | ${'Genre'.padEnd(12)} | ${'Year'.padEnd(5)} | ${'BPM'.padEnd(5)} | ${'Time'.padEnd(6)}\n`;
    content += '-'.repeat(110) + '\n';
    exportList.forEach((track, idx) => {
      const num = String(idx + 1).padEnd(4);
      const title = (track.title || '-').substring(0, 35).padEnd(35);
      const artist = (track.recordArtist || track.artist || '-').substring(0, 25).padEnd(25);
      const album = (track.recordTitle || '-').substring(0, 25).padEnd(25);
      const genre = (track.recordGenre || '-').substring(0, 12).padEnd(12);
      const year = String(track.recordYear || '-').padEnd(5);
      const bpm = String(track.bpm || '-').padEnd(5);
      const duration = (track.duration || '-').padEnd(6);
      content += `${num} | ${title} | ${artist} | ${album} | ${genre} | ${year} | ${bpm} | ${duration}\n`;
    });
    content += '='.repeat(110);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${playlist.name}.txt`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    a.remove();
    onClose();
  };

  // jsPDF doesn't support Hebrew - strip/transliterate Hebrew text
  const safeText = (str) => {
    if (!str) return '-';
    // Remove Hebrew characters (replace with transliterated or leave as-is for latin)
    const hebrew = /[\u0590-\u05FF]/g;
    const cleaned = str.replace(hebrew, '').trim();
    return cleaned || '[Hebrew]';
  };

  const exportToPdf = () => {
    const exportList = filteredTracks;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 12;
    let y = margin;

    // Title
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text(safeText(playlist.name), margin, y);
    y += 7;

    // Subtitle
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 100, 100);
    const subtitle = `Tracks: ${exportList.length}${hasFilters ? ` / ${tracks.length}` : ''} | Date: ${new Date().toLocaleDateString()}`;
    doc.text(subtitle, margin, y);
    y += 8;

    // Column definitions [label, x, width]
    const cols = [
      { label: '#',      x: margin,      w: 10 },
      { label: 'Track',  x: margin + 10, w: 60 },
      { label: 'Artist', x: margin + 70, w: 50 },
      { label: 'Album',  x: margin + 120, w: 50 },
      { label: 'Genre',  x: margin + 170, w: 30 },
      { label: 'Year',   x: margin + 200, w: 18 },
      { label: 'BPM',    x: margin + 218, w: 16 },
      { label: 'Time',   x: margin + 234, w: 18 },
    ];

    const rowH = 6;

    const drawHeader = () => {
      doc.setFillColor(40, 40, 40);
      doc.rect(margin, y, pageWidth - 2 * margin, rowH, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      cols.forEach(col => {
        doc.text(col.label, col.x + 1, y + 4);
      });
      y += rowH;
    };

    drawHeader();

    doc.setFont('helvetica', 'normal');
    exportList.forEach((track, idx) => {
      if (y + rowH > pageHeight - margin) {
        doc.addPage();
        y = margin;
        drawHeader();
      }
      const bg = idx % 2 === 0 ? [255, 255, 255] : [245, 245, 245];
      doc.setFillColor(...bg);
      doc.rect(margin, y, pageWidth - 2 * margin, rowH, 'F');
      doc.setTextColor(30, 30, 30);
      doc.setFontSize(7.5);

      const cells = [
        String(idx + 1),
        safeText(track.title).substring(0, 40),
        safeText(track.recordArtist || track.artist).substring(0, 30),
        safeText(track.recordTitle).substring(0, 30),
        safeText(track.recordGenre).substring(0, 18),
        String(track.recordYear || '-'),
        String(track.bpm || '-'),
        (track.duration || '-'),
      ];
      cols.forEach((col, i) => {
        doc.text(cells[i], col.x + 1, y + 4);
      });
      y += rowH;
    });

    doc.save(`${safeText(playlist.name) || 'playlist'}.pdf`);
    onClose();
  };



  if (!playlist) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Download className="w-5 h-5" />
            הוצא פלייליסט
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          {/* Summary */}
          <div className="bg-stone-50 dark:bg-stone-900 rounded-lg p-3 border border-stone-200 dark:border-stone-800">
            <p className="font-semibold text-stone-900 dark:text-white text-sm">{playlist.name}</p>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              {hasFilters
                ? <span><span className="text-indigo-600 font-medium">{filteredTracks.length}</span> / {tracks.length} שירים (מסונן)</span>
                : <span>{tracks.length} שירים</span>
              }
            </p>
          </div>

          {/* Filters toggle */}
          <button
            onClick={() => setShowFilters(v => !v)}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-sm transition-colors ${showFilters ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-900/20 dark:border-indigo-800 dark:text-indigo-400' : 'border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-400 hover:bg-stone-50 dark:hover:bg-stone-800'}`}
          >
            <span className="flex items-center gap-2"><Filter className="w-4 h-4" /> סינון לפני ייצוא</span>
            {hasFilters && <span className="text-xs bg-indigo-600 text-white rounded-full px-2 py-0.5">{filteredTracks.length}</span>}
          </button>

          {showFilters && (
            <div className="bg-stone-50 dark:bg-stone-900 rounded-lg p-3 border border-stone-200 dark:border-stone-800 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-stone-500 mb-1 block">ז'אנר</label>
                  <Select value={filterGenre} onValueChange={setFilterGenre}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">כל הז'אנרים</SelectItem>
                      {genres.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs text-stone-500 mb-1 block">אמן</label>
                  <Select value={filterArtist} onValueChange={setFilterArtist}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="כולם" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">כל האמנים</SelectItem>
                      {artists.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs text-stone-500 mb-1 block">BPM מינ'</label>
                  <Input type="number" placeholder="80" value={filterBpmMin} onChange={e => setFilterBpmMin(e.target.value)} className="h-8 text-xs" />
                </div>
                <div>
                  <label className="text-xs text-stone-500 mb-1 block">BPM מקס'</label>
                  <Input type="number" placeholder="140" value={filterBpmMax} onChange={e => setFilterBpmMax(e.target.value)} className="h-8 text-xs" />
                </div>
                <div>
                  <label className="text-xs text-stone-500 mb-1 block">שנה</label>
                  <Select value={filterYear || 'all'} onValueChange={v => setFilterYear(v === 'all' ? '' : v)}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="כל השנים" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">כל השנים</SelectItem>
                      {years.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {hasFilters && (
                <button onClick={clearFilters} className="text-xs text-red-500 hover:text-red-600 mt-1">נקה סינונים</button>
              )}
            </div>
          )}

          {/* Preview */}
          {filteredTracks.length > 0 && (
            <div className="max-h-48 overflow-y-auto rounded-lg border border-stone-200 dark:border-stone-800 text-xs">
              <table className="w-full">
                <thead className="bg-stone-100 dark:bg-stone-800 sticky top-0">
                  <tr>
                    <th className="text-right px-2 py-1.5 text-stone-500 font-medium w-8">#</th>
                    <th className="text-right px-2 py-1.5 text-stone-500 font-medium">שיר</th>
                    <th className="text-right px-2 py-1.5 text-stone-500 font-medium hidden sm:table-cell">אמן</th>
                    <th className="text-center px-2 py-1.5 text-stone-500 font-medium w-14">BPM</th>
                    <th className="text-center px-2 py-1.5 text-stone-500 font-medium w-12">זמן</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                  {filteredTracks.map((track, idx) => (
                    <tr key={idx} className={idx % 2 === 0 ? '' : 'bg-stone-50 dark:bg-stone-900/50'}>
                      <td className="px-2 py-1 text-stone-400 text-center">{idx + 1}</td>
                      <td className="px-2 py-1 text-stone-800 dark:text-stone-200 font-medium max-w-[120px] truncate">{track.title || track.name || '—'}</td>
                      <td className="px-2 py-1 text-stone-500 hidden sm:table-cell truncate max-w-[100px]">{track.recordArtist || track.artist || '—'}</td>
                      <td className="px-2 py-1 text-center text-indigo-500 font-medium">{track.bpm || '—'}</td>
                      <td className="px-2 py-1 text-center text-green-600 font-mono">{track.duration || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Export buttons */}
          <div className="space-y-2 pt-2 border-t border-stone-200 dark:border-stone-800">
            <Button onClick={exportToTxt} variant="outline" className="w-full justify-start gap-3 h-10">
              <FileText className="w-4 h-4" />
              <div className="text-right flex-1">
                <p className="text-sm font-medium">TXT</p>
                <p className="text-xs text-stone-500">קובץ טקסט מסודר בטבלה</p>
              </div>
            </Button>
            <Button onClick={exportToPdf} variant="outline" className="w-full justify-start gap-3 h-10">
              <Download className="w-4 h-4" />
              <div className="text-right flex-1">
                <p className="text-sm font-medium">PDF</p>
                <p className="text-xs text-stone-500">מסמך מעוצב לתדפיס</p>
              </div>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FileText, Download, Copy, Check } from "lucide-react";

function buildText(records) {
  const lines = [];
  const date = new Date().toLocaleDateString('he-IL');

  lines.push('═══════════════════════════════════════════════════════');
  lines.push(`       📀 האוסף שלי — VinylVault`);
  lines.push(`       יוצא בתאריך: ${date}`);
  lines.push(`       סה"כ: ${records.length} תקליטים`);
  lines.push('═══════════════════════════════════════════════════════');
  lines.push('');

  records.forEach((record, idx) => {
    lines.push(`${idx + 1}. ${record.title}`);
    lines.push(`   אמן/להקה:       ${record.artist || '—'}`);
    if (record.year)           lines.push(`   שנה:            ${record.year}`);
    if (record.genre)          lines.push(`   ז'אנר:          ${record.genre}`);
    if (record.format)         lines.push(`   פורמט:          ${record.format}`);
    if (record.speed)          lines.push(`   מהירות:         ${record.speed} RPM`);
    if (record.label)          lines.push(`   חברת תקליטים:   ${record.label}`);
    if (record.catalog_number) lines.push(`   מספר קטלוג:     ${record.catalog_number}`);
    if (record.record_number)  lines.push(`   מספר תקליט:     ${record.record_number}`);
    if (record.condition)      lines.push(`   מצב פיזי:       ${record.condition}`);
    if (record.bpm)            lines.push(`   BPM:             ${record.bpm}`);
    if (record.rating)         lines.push(`   דירוג:          ${'★'.repeat(record.rating)}${'☆'.repeat(5 - record.rating)}`);
    if (record.in_collection === false) lines.push(`   סטטוס:          📋 רשימת משאלות`);
    else                       lines.push(`   סטטוס:          ✅ באוסף`);
    if (record.tags && record.tags.length > 0)
                               lines.push(`   תגיות:          ${record.tags.join(', ')}`);
    if (record.spotify_url)    lines.push(`   Spotify:         ${record.spotify_url}`);
    if (record.discogs_url)    lines.push(`   Discogs:         ${record.discogs_url}`);
    if (record.notes)          lines.push(`   הערות:          ${record.notes}`);

    if (record.tracks && record.tracks.length > 0) {
      lines.push(`   ──── רשימת שירים (${record.tracks.length}) ────`);
      record.tracks.forEach(track => {
        const side = track.side ? `[${track.side}] ` : '';
        const num  = track.number ? `${track.number}. ` : '';
        const dur  = track.duration ? `  (${track.duration})` : '';
        const bpm  = track.bpm ? `  ${track.bpm} BPM` : '';
        lines.push(`   ${side}${num}${track.title || '—'}${dur}${bpm}`);
      });
    }

    lines.push('───────────────────────────────────────────────────────');
    lines.push('');
  });

  return lines.join('\n');
}

export default function ExportToTextDialog({ records }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const text = buildText(records);

  const handleDownload = () => {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vinylvault-collection-${new Date().toISOString().slice(0,10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      <Button variant="outline" className="gap-2" onClick={() => setOpen(true)}>
        <FileText className="w-4 h-4" />
        ייצא לטקסט
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5" />
              ייצוא אוסף לקובץ טקסט
            </DialogTitle>
          </DialogHeader>

          <div className="text-sm text-stone-500 dark:text-stone-400">
            {records.length} תקליטים · {records.reduce((s, r) => s + (r.tracks?.length || 0), 0)} שירים
          </div>

          <pre className="flex-1 overflow-y-auto text-xs bg-stone-50 dark:bg-stone-900 rounded-xl p-4 border border-stone-200 dark:border-stone-700 font-mono leading-relaxed whitespace-pre-wrap text-stone-800 dark:text-stone-200 min-h-0">
            {text}
          </pre>

          <div className="flex gap-2 justify-end pt-2 border-t border-stone-100 dark:border-stone-800 flex-shrink-0">
            <Button variant="outline" className="gap-2" onClick={handleCopy}>
              {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
              {copied ? 'הועתק!' : 'העתק'}
            </Button>
            <Button className="gap-2" onClick={handleDownload}>
              <Download className="w-4 h-4" />
              הורד קובץ
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
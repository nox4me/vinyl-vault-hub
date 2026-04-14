import React from 'react';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Disc3, Music, FileText, Loader2 } from "lucide-react";

export default function DetailsPanel({ coverColor, coverEmoji, coverTab, setCoverTab, setCoverEmoji, setCoverColor, name, setName, description, setDescription, selectedTracks, selectedTrackObjects, handleExportToGoogleDocs, isExporting }) {
  return (
    <>
      {/* Cover preview */}
      <div
        className="w-full aspect-square rounded-2xl flex items-center justify-center text-6xl shadow-lg flex-shrink-0"
        style={{ background: coverColor }}
      >
        {coverEmoji || <Disc3 className="w-16 h-16 text-white/70" />}
      </div>

      {/* Name & description */}
      <div className="space-y-2.5">
        <div>
          <Label className="text-xs text-stone-500 mb-1 block">שם</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="הפלייליסט שלי..." className="h-9 text-sm" />
        </div>
        <div>
          <Label className="text-xs text-stone-500 mb-1 block">תיאור</Label>
          <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="תיאור קצר..." className="h-9 text-sm" />
        </div>
      </div>

      {/* Cover customizer */}
      <div className="space-y-2">
        <div className="flex gap-1 bg-stone-100 dark:bg-stone-800 rounded-xl p-1">
          <button onClick={() => setCoverTab('emoji')} className={`flex-1 text-xs py-1.5 rounded-lg transition-colors font-medium ${coverTab === 'emoji' ? 'bg-white dark:bg-stone-700 shadow-sm text-stone-900 dark:text-white' : 'text-stone-500'}`}>
            אמוג'י
          </button>
          <button onClick={() => setCoverTab('color')} className={`flex-1 text-xs py-1.5 rounded-lg transition-colors font-medium ${coverTab === 'color' ? 'bg-white dark:bg-stone-700 shadow-sm text-stone-900 dark:text-white' : 'text-stone-500'}`}>
            צבע
          </button>
        </div>

        {coverTab === 'emoji' && (
          <div className="space-y-2">
            <Input value={coverEmoji} onChange={(e) => setCoverEmoji(e.target.value)} placeholder="🎵" className="h-9 text-center text-xl" maxLength={4} />
            <div className="grid grid-cols-8 gap-1">
              {['🎵','🎸','🎷','🥁','🎹','🎺','🎻','🎤','🔥','⭐','💿','🎶','🌙','☀️','❤️','🎉'].map(e => (
                <button key={e} onClick={() => setCoverEmoji(e)} className={`text-lg p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors ${coverEmoji === e ? 'bg-purple-100 dark:bg-purple-900/40 ring-1 ring-purple-400' : ''}`}>{e}</button>
              ))}
            </div>
          </div>
        )}

        {coverTab === 'color' && (
          <div className="grid grid-cols-6 gap-1.5">
            {['#6366f1','#ec4899','#f97316','#22c55e','#06b6d4','#f59e0b','#8b5cf6','#ef4444','#14b8a6','#64748b','#1e293b','#fbbf24'].map(c => (
              <button
                key={c}
                onClick={() => setCoverColor(c)}
                className={`w-full aspect-square rounded-xl transition-all ${coverColor === c ? 'ring-2 ring-offset-1 ring-stone-400 scale-110' : 'hover:scale-105'}`}
                style={{ background: c }}
              />
            ))}
            <input type="color" value={coverColor} onChange={(e) => setCoverColor(e.target.value)} className="w-full aspect-square rounded-xl cursor-pointer border-0 p-0.5" />
          </div>
        )}
      </div>

      {/* Export */}
      {selectedTracks.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t border-stone-200 dark:border-stone-700">
          <p className="text-xs text-stone-400 font-medium">ייצוא מהיר</p>
          <Button onClick={handleExportToGoogleDocs} disabled={isExporting} variant="outline" size="sm" className="w-full gap-1.5 text-xs justify-start h-8">
            {isExporting ? <Loader2 className="w-3 h-3 animate-spin" /> : <FileText className="w-3 h-3" />}
            Google Docs
          </Button>
          <Button onClick={() => { const t = selectedTrackObjects.map((t,i)=>`${i+1}. ${t.recordArtist} - ${t.title}`).join('\n'); navigator.clipboard.writeText(t); window.open('https://music.apple.com/il/','_blank'); }} variant="outline" size="sm" className="w-full gap-1.5 text-xs justify-start h-8 bg-gradient-to-r from-pink-500 to-red-500 text-white border-0">
            <Music className="w-3 h-3" />Apple Music
          </Button>
          <Button onClick={() => { const t = selectedTrackObjects.map((t,i)=>`${i+1}. ${t.recordArtist} - ${t.title}`).join('\n'); navigator.clipboard.writeText(t); window.open('https://music.youtube.com/','_blank'); }} variant="outline" size="sm" className="w-full gap-1.5 text-xs justify-start h-8 bg-[#FF0000] hover:bg-[#CC0000] text-white border-0">
            <Music className="w-3 h-3" />YouTube Music
          </Button>
        </div>
      )}
    </>
  );
}
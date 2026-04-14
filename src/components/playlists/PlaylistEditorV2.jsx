import React, { useState } from 'react';
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Save, Loader2, X, Music2, Sparkles, Disc3 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import TrackSelector from './TrackSelector';
import DetailsPanel from './DetailsPanel';
import OrderPanel from './OrderPanel';
import ScanToPlaylist from './ScanToPlaylist';
import { Camera } from "lucide-react";

export default function PlaylistEditorV2({ playlist, onClose }) {
  const [name, setName] = useState(playlist?.name || '');
  const [description, setDescription] = useState(playlist?.description || '');
  const [coverEmoji, setCoverEmoji] = useState(playlist?.cover_emoji || '');
  const [coverColor, setCoverColor] = useState(playlist?.cover_color || '#6366f1');
  const [coverTab, setCoverTab] = useState('emoji'); // 'emoji' | 'color'
  const [selectedTracks, setSelectedTracks] = useState(playlist?.track_ids || []);
  const [isSaving, setIsSaving] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [showAiSuggestions, setShowAiSuggestions] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [suggestedTracks, setSuggestedTracks] = useState([]);

  const queryClient = useQueryClient();

  const { data: records = [] } = useQuery({
    queryKey: ['records'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Record.filter({ created_by: user.email, in_collection: true });
    },
  });

  const { data: user } = useQuery({
    queryKey: ['user'],
    queryFn: () => base44.auth.me(),
  });

  const saveMutation = useMutation({
    mutationFn: (data) => {
      if (playlist?.id) {
        return base44.entities.Playlist.update(playlist.id, data);
      }
      return base44.entities.Playlist.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
      onClose();
    }
  });

  const handleSave = () => {
    if (!name.trim()) {
      alert('נא להזין שם לפלייליסט');
      return;
    }
    setIsSaving(true);
    // Derive record_ids from selected tracks
    const recordIds = [...new Set(selectedTracks.map(tid => tid.split('_')[0]))];
    saveMutation.mutate({
      name,
      description,
      track_ids: selectedTracks,
      record_ids: recordIds,
      cover_emoji: coverEmoji,
      cover_color: coverColor
    });
  };

  const toggleTrack = (track) => {
    setSelectedTracks(prev =>
      prev.includes(track.trackId)
        ? prev.filter(id => id !== track.trackId)
        : [...prev, track.trackId]
    );
  };

  const handleDragEnd = (result) => {
    if (!result.destination) return;
    
    const items = Array.from(selectedTracks);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);
    
    setSelectedTracks(items);
  };

  // Get selected track objects
  const selectedTrackObjects = selectedTracks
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
        recordCover: record.cover_image
      };
    })
    .filter(Boolean);



  const handleExportToGoogleDocs = async () => {
    if (!name.trim() || selectedTracks.length === 0) {
      alert('נא להזין שם ולבחור שירים');
      return;
    }
    setIsExporting(true);
    try {
      const { data } = await base44.functions.invoke('exportToGoogleDocs', {
        playlistName: name,
        tracks: selectedTrackObjects.map(t => ({
          title: t.title,
          artist: t.recordArtist,
          album: t.recordTitle,
          duration: t.duration
        }))
      });
      alert('הפלייליסט יוצא בהצלחה לגוגל דוקס!');
      window.open(data.doc_url, '_blank');
    } catch (error) {
      alert('שגיאה בייצוא: ' + error.message);
    }
    setIsExporting(false);
  };

  const handleAiSuggestions = async () => {
    if (selectedTracks.length === 0) {
      alert('נא לבחור לפחות שיר אחד כדי לקבל המלצות');
      return;
    }
    
    setAiLoading(true);
    setShowAiSuggestions(true);
    
    try {
      // Build current tracks list
      const currentTracksInfo = selectedTrackObjects.map(t => ({
        title: t.title,
        artist: t.recordArtist,
        album: t.recordTitle,
        genre: t.recordGenre || '',
        year: t.recordYear || ''
      }));

      // Build all available tracks
      const allAvailableTracks = [];
      records.forEach(record => {
        if (record.tracks && record.tracks.length > 0) {
          record.tracks.forEach(track => {
            const trackId = `${record.id}_${track.number}`;
            if (!selectedTracks.includes(trackId)) {
              allAvailableTracks.push({
                trackId,
                title: track.title,
                artist: record.artist,
                album: record.title,
                genre: record.genre || '',
                year: record.year || ''
              });
            }
          });
        }
      });

      const data = await base44.integrations.Core.InvokeLLM({
        prompt: `אתה עוזר להמליץ על שירים לפלייליסט. הפלייליסט הנוכחי מכיל:
${currentTracksInfo.map(t => `- ${t.artist} - ${t.title} (${t.album}, ${t.year}, ${t.genre})`).join('\n')}

הנה רשימת שירים זמינים שעדיין לא בפלייליסט:
${allAvailableTracks.map(t => `- ID: ${t.trackId}, ${t.artist} - ${t.title} (${t.album}, ${t.year}, ${t.genre})`).join('\n')}

המלץ על עד 10 שירים מהרשימה הזמינה שישתלבו היטב בפלייליסט הקיים.
חשוב: השתמש רק ב-IDs שמופיעים ברשימת השירים הזמינים.
תשובה בעברית עם הסבר קצר למה כל שיר מתאים.`,
        response_json_schema: {
          type: "object",
          properties: {
            suggestions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  trackId: { type: "string" },
                  reason: { type: "string" }
                }
              }
            }
          }
        }
      });

      if (data.suggestions && data.suggestions.length > 0) {
        const suggestionsWithDetails = data.suggestions.map(s => {
          const [recordId, trackNumber] = s.trackId.split('_');
          const record = records.find(r => r.id === recordId);
          if (!record?.tracks) return null;
          const track = record.tracks.find(t => t.number === parseInt(trackNumber));
          if (!track) return null;
          return {
            trackId: s.trackId,
            title: track.title,
            artist: record.artist,
            album: record.title,
            cover: record.cover_image,
            reason: s.reason,
            track
          };
        }).filter(Boolean);
        
        setSuggestedTracks(suggestionsWithDetails);
      } else {
        setSuggestedTracks([]);
      }
    } catch (error) {
      alert('שגיאה בקבלת המלצות: ' + error.message);
      setShowAiSuggestions(false);
    }
    
    setAiLoading(false);
  };

  const addSuggestedTrack = (track) => {
    if (!selectedTracks.includes(track.trackId)) {
      setSelectedTracks([...selectedTracks, track.trackId]);
    }
    setSuggestedTracks(suggestedTracks.filter(t => t.trackId !== track.trackId));
  };

  return (
    <div className="flex flex-col h-full overflow-hidden" style={{ minHeight: 0, maxHeight: '100%' }} dir="rtl">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-stone-200 dark:border-stone-700 flex-shrink-0">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8">
            <X className="w-4 h-4" />
          </Button>
          <div>
            <h2 className="text-base font-bold text-stone-900 dark:text-white">
              {playlist ? 'עריכת פלייליסט' : 'פלייליסט חדש'}
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">{selectedTracks.length} שירים נבחרו</p>
          </div>
        </div>
        <Button onClick={handleSave} disabled={isSaving || saveMutation.isPending} className="gap-1.5 bg-stone-900 dark:bg-amber-600 hover:bg-stone-800 dark:hover:bg-amber-700">
          {(isSaving || saveMutation.isPending) ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          שמור
        </Button>
      </div>

      {/* Body - tab-based layout for mobile, side-by-side for desktop */}
      <Tabs defaultValue="tracks" className="flex flex-col flex-1" style={{ minHeight: 0, overflow: 'hidden' }}>
        {/* Mobile tab switcher */}
        <div className="flex items-center gap-2 px-4 pt-2 pb-1 border-b border-stone-100 dark:border-stone-800 flex-shrink-0 md:hidden">
          <TabsList className="h-8 flex-1">
            <TabsTrigger value="details" className="flex-1 text-xs h-7">פרטים</TabsTrigger>
            <TabsTrigger value="tracks" className="flex-1 text-xs h-7">שירים ({selectedTracks.length})</TabsTrigger>
            <TabsTrigger value="scan" className="flex-1 text-xs h-7">סרוק</TabsTrigger>
            <TabsTrigger value="order" className="flex-1 text-xs h-7">סדר</TabsTrigger>
          </TabsList>
          <Button onClick={handleAiSuggestions} size="icon" variant="outline" className="h-8 w-8 bg-gradient-to-br from-purple-500 to-pink-500 border-0 text-white flex-shrink-0">
            <Sparkles className="w-3.5 h-3.5" />
          </Button>
        </div>

        {/* Mobile: Details tab */}
        <TabsContent value="details" className="m-0 p-4 space-y-4 md:hidden" style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
          <DetailsPanel {...{coverColor, coverEmoji, coverTab, setCoverTab, setCoverEmoji, setCoverColor, name, setName, description, setDescription, selectedTracks, selectedTrackObjects, handleExportToGoogleDocs, isExporting}} />
        </TabsContent>

        {/* Mobile: Tracks tab */}
        <TabsContent value="tracks" className="m-0 md:hidden" style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', minHeight: 0, padding: '8px 12px 12px' }}>
            <TrackSelector records={records} selectedTracks={selectedTracks} onToggleTrack={toggleTrack} />
          </div>
        </TabsContent>

        {/* Mobile: Scan tab */}
        <TabsContent value="scan" className="m-0 md:hidden" style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
          <ScanToPlaylist records={records} selectedTracks={selectedTracks} onToggleTrack={toggleTrack} />
        </TabsContent>

        {/* Mobile: Order tab */}
        <TabsContent value="order" className="m-0 p-3 md:hidden" style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
          <OrderPanel {...{selectedTrackObjects, handleDragEnd, toggleTrack}} />
        </TabsContent>

        {/* Desktop: side-by-side */}
        <div className="hidden md:flex flex-1 overflow-hidden">
          {/* Left panel */}
          <div className="w-72 flex-shrink-0 border-l border-stone-200 dark:border-stone-700 flex flex-col overflow-y-auto p-4 space-y-4">
            <DetailsPanel {...{coverColor, coverEmoji, coverTab, setCoverTab, setCoverEmoji, setCoverColor, name, setName, description, setDescription, selectedTracks, selectedTrackObjects, handleExportToGoogleDocs, isExporting}} />
          </div>

          {/* Right panel */}
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 pt-3 pb-2 flex-shrink-0">
              <TabsList className="h-8">
                <TabsTrigger value="tracks" className="text-xs gap-1.5 h-7">
                  <Music2 className="w-3 h-3" />
                  בחירה ({selectedTracks.length})
                </TabsTrigger>
                <TabsTrigger value="scan" className="text-xs gap-1.5 h-7">
                  <Camera className="w-3 h-3" />
                  סרוק
                </TabsTrigger>
                <TabsTrigger value="order" className="text-xs gap-1.5 h-7">
                  <Disc3 className="w-3 h-3" />
                  סדר
                </TabsTrigger>
              </TabsList>
              <Button onClick={handleAiSuggestions} variant="outline" size="sm" className="gap-1.5 text-xs bg-gradient-to-r from-purple-500 to-pink-500 text-white border-0 hover:from-purple-600 hover:to-pink-600 h-7">
                <Sparkles className="w-3 h-3" />AI
              </Button>
            </div>
            <TabsContent value="tracks" className="flex-1 overflow-hidden m-0 px-4 pb-4">
              <TrackSelector records={records} selectedTracks={selectedTracks} onToggleTrack={toggleTrack} />
            </TabsContent>
            <TabsContent value="scan" className="flex-1 overflow-y-auto m-0">
              <ScanToPlaylist records={records} selectedTracks={selectedTracks} onToggleTrack={toggleTrack} />
            </TabsContent>
            <TabsContent value="order" className="flex-1 overflow-y-auto m-0 px-4 pb-4">
              <OrderPanel {...{selectedTrackObjects, handleDragEnd, toggleTrack}} />
            </TabsContent>
          </div>
        </div>
      </Tabs>

      {/* AI Suggestions Dialog */}
      <Dialog open={showAiSuggestions} onOpenChange={setShowAiSuggestions}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-purple-500" />
              המלצות שירים
            </DialogTitle>
          </DialogHeader>
          
          <div className="overflow-y-auto max-h-[60vh] space-y-3">
            {aiLoading ? (
              <div className="flex flex-col items-center justify-center py-12">
                <Loader2 className="w-12 h-12 text-purple-500 animate-spin mb-4" />
                <p className="text-stone-600 dark:text-stone-400">מחפש שירים מתאימים...</p>
              </div>
            ) : suggestedTracks.length === 0 ? (
              <div className="text-center py-12">
                <Music2 className="w-12 h-12 text-stone-300 dark:text-stone-600 mx-auto mb-2" />
                <p className="text-stone-500 dark:text-stone-400">לא נמצאו שירים מתאימים</p>
              </div>
            ) : (
              suggestedTracks.map((track) => (
                <Card key={track.trackId} className="border-0 shadow-sm dark:bg-stone-900">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      {track.cover && (
                        <img src={track.cover} className="w-16 h-16 rounded object-cover" alt={track.album} />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm dark:text-white truncate">{track.title}</p>
                        <p className="text-xs text-stone-600 dark:text-stone-400 truncate">
                          {track.artist} • {track.album}
                        </p>
                        <p className="text-xs text-stone-500 dark:text-stone-500 mt-2 italic">
                          {track.reason}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => addSuggestedTrack(track)}
                        className="bg-purple-500 hover:bg-purple-600"
                      >
                        הוסף
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
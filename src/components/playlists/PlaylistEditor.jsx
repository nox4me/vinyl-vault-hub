import React, { useState, useEffect } from 'react';
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Disc3, GripVertical, Save, Loader2, Music, FileText, X, ArrowUpDown } from "lucide-react";
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { motion } from "framer-motion";

export default function PlaylistEditor({ playlist, onClose }) {
  const [name, setName] = useState(playlist?.name || '');
  const [description, setDescription] = useState(playlist?.description || '');
  const [selectedRecordIds, setSelectedRecordIds] = useState(playlist?.record_ids || []);
  const [isSaving, setIsSaving] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportType, setExportType] = useState(null);
  const [existingPlaylistId, setExistingPlaylistId] = useState('');
  const [sortBy, setSortBy] = useState('manual');

  const queryClient = useQueryClient();

  const { data: records = [] } = useQuery({
    queryKey: ['records'],
    queryFn: () => base44.entities.Record.filter({ in_collection: true }),
  });

  const { data: user } = useQuery({
    queryKey: ['user'],
    queryFn: () => base44.auth.me(),
  });

  const { data: spotifyPlaylists = [] } = useQuery({
    queryKey: ['spotify-playlists'],
    queryFn: async () => {
      if (!user?.spotify_connected) return [];
      const { data } = await base44.functions.invoke('getSpotifyPlaylists', {});
      return data.playlists || [];
    },
    enabled: !!user?.spotify_connected,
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
    saveMutation.mutate({
      name,
      description,
      record_ids: selectedRecordIds
    });
  };

  const handleExportToSpotify = async () => {
    if (!name.trim()) {
      alert('נא להזין שם לפלייליסט');
      return;
    }
    setIsExporting(true);
    try {
      const payload = {
        name,
        description,
        recordIds: selectedRecordIds
      };
      if (existingPlaylistId && existingPlaylistId !== 'new') {
        payload.existingPlaylistId = existingPlaylistId;
      }
      const { data } = await base44.functions.invoke('createSpotifyPlaylist', payload);
      alert(`הפלייליסט נוצר בהצלחה! נוספו ${data.tracks_added} שירים`);
      window.open(data.playlist_url, '_blank');
    } catch (error) {
      alert('שגיאה ביצירת הפלייליסט: ' + error.message);
    }
    setIsExporting(false);
    setExportType(null);
  };

  const handleExportToGoogleDocs = async () => {
    if (!name.trim()) {
      alert('נא להזין שם לפלייליסט');
      return;
    }
    setIsExporting(true);
    try {
      const { data } = await base44.functions.invoke('exportToGoogleDocs', {
        playlistName: name,
        recordIds: selectedRecordIds
      });
      alert('הפלייליסט יוצא בהצלחה לגוגל דוקס!');
      window.open(data.doc_url, '_blank');
    } catch (error) {
      alert('שגיאה בייצוא: ' + error.message);
    }
    setIsExporting(false);
    setExportType(null);
  };

  const toggleRecord = (recordId) => {
    setSelectedRecordIds(prev =>
      prev.includes(recordId)
        ? prev.filter(id => id !== recordId)
        : [...prev, recordId]
    );
  };

  const handleDragEnd = (result) => {
    if (!result.destination) return;
    
    const items = Array.from(selectedRecordIds);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);
    
    setSelectedRecordIds(items);
  };

  let selectedRecords = selectedRecordIds
    .map(id => records.find(r => r.id === id))
    .filter(Boolean);

  // Sort records
  if (sortBy === 'number') {
    selectedRecords = [...selectedRecords].sort((a, b) => {
      const numA = a.record_number || '';
      const numB = b.record_number || '';
      return numA.localeCompare(numB, undefined, { numeric: true });
    });
  } else if (sortBy === 'artist') {
    selectedRecords = [...selectedRecords].sort((a, b) => 
      (a.artist || '').localeCompare(b.artist || '')
    );
  } else if (sortBy === 'year') {
    selectedRecords = [...selectedRecords].sort((a, b) => 
      (a.year || 0) - (b.year || 0)
    );
  }

  return (
    <div className="p-6 space-y-6" dir="rtl">
      <div>
        <h2 className="text-2xl font-bold text-stone-900 dark:text-white mb-2">
          {playlist ? 'עריכת פלייליסט' : 'פלייליסט חדש'}
        </h2>
        <p className="text-stone-600 dark:text-stone-400">בחר תקליטים וסדר אותם לפי הסדר שתרצה</p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Left: Form */}
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>שם הפלייליסט</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="הפלייליסט שלי..."
            />
          </div>

          <div className="space-y-2">
            <Label>תיאור</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="פלייליסט מיוחד..."
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label>בחר תקליטים ({selectedRecordIds.length} נבחרו)</Label>
            <div className="max-h-80 overflow-y-auto border dark:border-stone-700 rounded-lg p-3 space-y-2 bg-white dark:bg-stone-900">
              {records.map(record => (
                <div
                  key={record.id}
                  className="flex items-center gap-3 p-2 rounded hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors"
                >
                  <Checkbox
                    checked={selectedRecordIds.includes(record.id)}
                    onCheckedChange={() => toggleRecord(record.id)}
                  />
                  {record.cover_image && (
                    <img src={record.cover_image} className="w-10 h-10 rounded object-cover" />
                  )}
                  <div className="flex-1">
                    <p className="font-medium text-sm dark:text-white">{record.title}</p>
                    <p className="text-xs text-stone-500 dark:text-stone-400">{record.artist}</p>
                  </div>
                  {record.record_number && (
                    <span className="text-xs font-mono bg-amber-100 dark:bg-amber-900 text-amber-900 dark:text-amber-200 px-2 py-1 rounded">
                      #{record.record_number}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-2 pt-4">
            <Button onClick={handleSave} disabled={isSaving} className="flex-1 gap-2">
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  שומר...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  שמור פלייליסט
                </>
              )}
            </Button>
            <Button variant="outline" onClick={onClose}>ביטול</Button>
          </div>
        </div>

        {/* Right: Preview & Export */}
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>סדר התקליטים ({selectedRecords.length})</Label>
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="manual">ידני</SelectItem>
                  <SelectItem value="number">לפי מספר</SelectItem>
                  <SelectItem value="artist">לפי אמן</SelectItem>
                  <SelectItem value="year">לפי שנה</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="max-h-96 overflow-y-auto border dark:border-stone-700 rounded-lg p-3 bg-white dark:bg-stone-900">
              {selectedRecords.length === 0 ? (
                <div className="text-center py-12">
                  <Disc3 className="w-12 h-12 text-stone-300 dark:text-stone-600 mx-auto mb-2" />
                  <p className="text-sm text-stone-500 dark:text-stone-400">בחר תקליטים מהרשימה</p>
                </div>
              ) : (
                <DragDropContext onDragEnd={handleDragEnd}>
                  <Droppable droppableId="records">
                    {(provided) => (
                      <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-2">
                        {selectedRecords.map((record, index) => (
                          <Draggable key={record.id} draggableId={record.id} index={index}>
                            {(provided, snapshot) => (
                              <div
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                className={`flex items-center gap-2 p-2 rounded border dark:border-stone-700 bg-white dark:bg-stone-800 ${
                                  snapshot.isDragging ? 'shadow-lg' : ''
                                }`}
                              >
                                <div {...provided.dragHandleProps}>
                                  <GripVertical className="w-5 h-5 text-stone-400 dark:text-stone-500" />
                                </div>
                                <span className="text-sm font-mono text-stone-500 dark:text-stone-400 w-6">{index + 1}.</span>
                                {record.cover_image && (
                                  <img src={record.cover_image} className="w-8 h-8 rounded object-cover" />
                                )}
                                <div className="flex-1">
                                  <p className="font-medium text-sm dark:text-white">{record.title}</p>
                                  <p className="text-xs text-stone-500 dark:text-stone-400">{record.artist}</p>
                                </div>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => toggleRecord(record.id)}
                                  className="h-8 w-8"
                                >
                                  <X className="w-4 h-4" />
                                </Button>
                              </div>
                            )}
                          </Draggable>
                        ))}
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                </DragDropContext>
              )}
            </div>
          </div>

          {/* Export Options */}
          {selectedRecords.length > 0 && (
            <div className="space-y-3 p-4 border dark:border-stone-700 rounded-lg bg-stone-50 dark:bg-stone-900">
              <h3 className="font-semibold text-stone-900 dark:text-white">ייצוא הפלייליסט</h3>
              
              {user?.spotify_connected && (
                <div className="space-y-2">
                  <Button
                    onClick={() => setExportType('spotify')}
                    variant="outline"
                    className="w-full gap-2 bg-[#1DB954] hover:bg-[#1ed760] text-white border-0"
                  >
                    <Music className="w-4 h-4" />
                    ייצא לספוטיפיי
                  </Button>
                  
                  {exportType === 'spotify' && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="space-y-2"
                    >
                      <Select value={existingPlaylistId} onValueChange={setExistingPlaylistId}>
                        <SelectTrigger>
                          <SelectValue placeholder="פלייליסט חדש" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="new">פלייליסט חדש</SelectItem>
                          {spotifyPlaylists.map(p => (
                            <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <div className="flex gap-2">
                        <Button
                          onClick={handleExportToSpotify}
                          disabled={isExporting}
                          className="flex-1"
                        >
                          {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'ייצא'}
                        </Button>
                        <Button variant="outline" onClick={() => setExportType(null)}>ביטול</Button>
                      </div>
                    </motion.div>
                  )}
                </div>
              )}

              <Button
                onClick={handleExportToGoogleDocs}
                disabled={isExporting}
                variant="outline"
                className="w-full gap-2"
              >
                {isExporting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <FileText className="w-4 h-4" />
                    ייצא לגוגל דוקס
                  </>
                )}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
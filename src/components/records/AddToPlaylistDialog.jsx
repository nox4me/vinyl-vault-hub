import React, { useState, useMemo } from 'react';
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ListMusic, Plus, Check, Loader2, Music2, ChevronDown, ChevronUp, AlertTriangle } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

export default function AddToPlaylistDialog({ record, open, onClose }) {
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [selectedTrackIds, setSelectedTrackIds] = useState(null);
  const [showTrackPicker, setShowTrackPicker] = useState(false);
  const [duplicateConfirm, setDuplicateConfirm] = useState(null); // { playlist, duplicateTracks, newTracks }
  const queryClient = useQueryClient();

  // Fetch the full record to ensure we have all tracks
  const { data: fullRecord } = useQuery({
    queryKey: ['record-full', record?.id],
    queryFn: () => base44.entities.Record.filter({ id: record.id }).then(r => r[0]),
    enabled: open && !!record?.id,
  });

  const rec = fullRecord || record;
  const allTracks = rec?.tracks || [];

  // Initialize selectedTrackIds when record loads
  const effectiveSelected = useMemo(() => {
    if (selectedTrackIds !== null) return selectedTrackIds;
    return allTracks.map(t => `${rec?.id}_${t.number}`);
  }, [selectedTrackIds, allTracks, rec?.id]);

  const toggleTrack = (trackId) => {
    setSelectedTrackIds(prev => {
      const current = prev ?? allTracks.map(t => `${rec?.id}_${t.number}`);
      return current.includes(trackId)
        ? current.filter(id => id !== trackId)
        : [...current, trackId];
    });
  };

  const toggleAll = () => {
    const all = allTracks.map(t => `${rec?.id}_${t.number}`);
    if (effectiveSelected.length === all.length) {
      setSelectedTrackIds([]);
    } else {
      setSelectedTrackIds(all);
    }
  };

  const { data: playlists = [], isLoading } = useQuery({
    queryKey: ['playlists'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Playlist.filter({ created_by: user.email }, '-created_date');
    },
    enabled: open
  });

  const updateMutation = useMutation({
    mutationFn: ({ playlistId, recordIds, trackIds }) =>
      base44.entities.Playlist.update(playlistId, { record_ids: recordIds, track_ids: trackIds }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
      onClose();
    }
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Playlist.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
      setNewPlaylistName('');
      onClose();
    }
  });

  const doAddToPlaylist = (playlist, tracksToAdd) => {
    const recordIds = [...new Set([...(playlist.record_ids || []), rec.id])];
    const trackIds = [...new Set([...(playlist.track_ids || []), ...tracksToAdd])];
    updateMutation.mutate({ playlistId: playlist.id, recordIds, trackIds });
  };

  const handleAddToPlaylist = (playlist) => {
    const existingTrackIds = playlist.track_ids || [];
    const duplicateTracks = effectiveSelected.filter(id => existingTrackIds.includes(id));
    const newTracks = effectiveSelected.filter(id => !existingTrackIds.includes(id));

    // Check if album already fully added (record_ids) and no new individual tracks
    const albumAlreadyIn = playlist.record_ids?.includes(rec.id);

    if (duplicateTracks.length > 0 || albumAlreadyIn) {
      setDuplicateConfirm({ playlist, duplicateTracks, newTracks, albumAlreadyIn });
    } else {
      doAddToPlaylist(playlist, effectiveSelected);
    }
  };

  const handleCreateNew = () => {
    if (!newPlaylistName.trim()) return;
    createMutation.mutate({
      name: newPlaylistName,
      record_ids: [rec.id],
      track_ids: effectiveSelected
    });
  };

  if (!record) return null;

  const allCount = allTracks.length;
  const selectedCount = effectiveSelected.length;

  // Duplicate confirmation dialog
  if (duplicateConfirm) {
    const { playlist, duplicateTracks, newTracks, albumAlreadyIn } = duplicateConfirm;
    return (
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent className="max-w-sm" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-600">
              <AlertTriangle className="w-5 h-5" />
              שירים כפולים
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm text-stone-700 dark:text-stone-300">
            {albumAlreadyIn && (
              <p>האלבום <strong>{rec?.title}</strong> כבר קיים בפלייליסט <strong>{playlist.name}</strong>.</p>
            )}
            {duplicateTracks.length > 0 && !albumAlreadyIn && (
              <p><strong>{duplicateTracks.length}</strong> שירים כבר קיימים בפלייליסט.</p>
            )}
            {newTracks.length > 0 ? (
              <p><strong>{newTracks.length}</strong> שירים חדשים יתווספו.</p>
            ) : (
              <p className="text-stone-500">אין שירים חדשים להוסיף.</p>
            )}
          </div>
          <div className="flex gap-2 mt-2">
            <Button variant="outline" className="flex-1" onClick={() => setDuplicateConfirm(null)}>
              ביטול
            </Button>
            {newTracks.length > 0 && (
              <Button className="flex-1 bg-amber-500 hover:bg-amber-600 text-white" onClick={() => {
                setDuplicateConfirm(null);
                doAddToPlaylist(playlist, newTracks);
              }}>
                הוסף רק חדשים ({newTracks.length})
              </Button>
            )}
            <Button className="flex-1" onClick={() => {
              setDuplicateConfirm(null);
              doAddToPlaylist(playlist, effectiveSelected);
            }}>
              הוסף הכל
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ListMusic className="w-5 h-5" />
            הוסף לפלייליסט
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          {/* Record Info */}
          <Card className="border-0 shadow-sm dark:bg-stone-900">
            <CardContent className="p-3">
              <div className="flex items-center gap-3">
                {rec?.cover_image && (
                  <img src={rec.cover_image} className="w-12 h-12 rounded object-cover" alt={rec.title} />
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm dark:text-white truncate">{rec?.title}</p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">{rec?.artist}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Track Picker */}
          {allCount > 0 && (
            <div className="border border-stone-200 dark:border-stone-700 rounded-xl overflow-hidden">
              <button
                onClick={() => setShowTrackPicker(v => !v)}
                className="w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Music2 className="w-4 h-4" />
                  שירים לייבוא: {selectedCount} / {allCount}
                </span>
                <div className="flex items-center gap-2">
                  <span
                    onClick={e => { e.stopPropagation(); toggleAll(); }}
                    className="text-xs text-indigo-500 hover:text-indigo-700 font-medium px-2 py-0.5 rounded hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors"
                  >
                    {selectedCount === allCount ? 'בטל הכל' : 'בחר הכל'}
                  </span>
                  {showTrackPicker ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </div>
              </button>

              {showTrackPicker && (
                <div className="border-t border-stone-200 dark:border-stone-700 max-h-48 overflow-y-auto divide-y divide-stone-100 dark:divide-stone-800">
                  {allTracks.map((track) => {
                    const tId = `${rec.id}_${track.number}`;
                    const isChecked = effectiveSelected.includes(tId);
                    return (
                      <div
                        key={tId}
                        onClick={() => toggleTrack(tId)}
                        className={`flex items-center gap-3 px-3 py-2 cursor-pointer transition-colors ${isChecked ? 'bg-indigo-50 dark:bg-indigo-900/20' : 'hover:bg-stone-50 dark:hover:bg-stone-800/50'}`}
                      >
                        <Checkbox checked={isChecked} onCheckedChange={() => toggleTrack(tId)} onClick={e => e.stopPropagation()} />
                        {track.side && (
                          <span className="text-xs font-bold text-stone-400 bg-stone-100 dark:bg-stone-700 w-5 h-5 flex items-center justify-center rounded flex-shrink-0">
                            {track.side}
                          </span>
                        )}
                        <span className="text-xs text-stone-400 w-4 text-center font-mono flex-shrink-0">{track.number}</span>
                        <p className={`flex-1 text-sm truncate ${isChecked ? 'text-indigo-700 dark:text-indigo-300 font-medium' : 'text-stone-800 dark:text-stone-100'}`}>
                          {track.title}
                        </p>
                        {track.duration && <span className="text-xs text-stone-400 flex-shrink-0">{track.duration}</span>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Create New Playlist */}
          <div className="flex gap-2">
            <Input
              placeholder="שם פלייליסט חדש..."
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleCreateNew()}
            />
            <Button
              onClick={handleCreateNew}
              disabled={!newPlaylistName.trim() || createMutation.isPending || selectedCount === 0}
              className="gap-2 flex-shrink-0"
            >
              {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              צור
            </Button>
          </div>

          {/* Existing Playlists */}
          <div className="space-y-2">
            <p className="text-sm font-medium text-stone-700 dark:text-stone-300">או בחר פלייליסט קיים:</p>
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-stone-400" />
              </div>
            ) : playlists.length === 0 ? (
              <p className="text-sm text-stone-400 text-center py-4">עדיין אין פלייליסטים</p>
            ) : (
              <ScrollArea className="h-[200px]">
                <div className="space-y-2 pl-1">
                  {playlists.map(playlist => {
                    const isAdded = playlist.record_ids?.includes(rec.id);
                    return (
                      <Card
                        key={playlist.id}
                        className={`border-0 shadow-sm hover:shadow-md transition-shadow cursor-pointer dark:bg-stone-900 ${isAdded ? 'ring-2 ring-green-500' : ''}`}
                        onClick={() => handleAddToPlaylist(playlist)}
                      >
                        <CardContent className="p-3">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg flex-shrink-0 flex items-center justify-center"
                              style={{ background: playlist.cover_color || '#6366f1' }}>
                              {playlist.cover_emoji
                                ? <span className="text-lg">{playlist.cover_emoji}</span>
                                : isAdded
                                  ? <Check className="w-4 h-4 text-white" />
                                  : <ListMusic className="w-4 h-4 text-white/80" />
                              }
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-semibold text-sm text-stone-900 dark:text-white truncate">{playlist.name}</p>
                              <p className="text-xs text-stone-500 dark:text-stone-400">
                                {playlist.track_ids?.length || playlist.record_ids?.length || 0} פריטים
                              </p>
                            </div>
                            {isAdded && <Check className="w-4 h-4 text-green-500 flex-shrink-0" />}
                            {updateMutation.isPending && <Loader2 className="w-4 h-4 animate-spin text-stone-400" />}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </ScrollArea>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
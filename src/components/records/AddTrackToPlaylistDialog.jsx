import React, { useState } from 'react';
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { ListMusic, Plus, Check, Loader2, AlertTriangle } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

export default function AddTrackToPlaylistDialog({ record, track, open, onClose }) {
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [duplicateConfirm, setDuplicateConfirm] = useState(null);
  const queryClient = useQueryClient();

  // Fetch the full record to ensure all tracks are loaded
  const { data: fullRecord } = useQuery({
    queryKey: ['record-full', record?.id],
    queryFn: async () => {
      const results = await base44.entities.Record.filter({ id: record.id });
      return results[0];
    },
    enabled: open && !!record?.id,
  });

  const rec = fullRecord || record;

  const { data: playlists = [], isLoading } = useQuery({
    queryKey: ['playlists'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Playlist.filter({ created_by: user.email }, '-created_date');
    },
    enabled: open
  });

  const updateMutation = useMutation({
    mutationFn: ({ playlistId, trackIds, recordIds }) => 
      base44.entities.Playlist.update(playlistId, { track_ids: trackIds, record_ids: recordIds }),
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

  // All track_ids for the entire record (use fullRecord to ensure we have all tracks)
  const allRecordTrackIds = (rec?.tracks || []).map(t => `${rec.id}_${t.number}`);

  const doAddToPlaylist = (playlist, tracksToAdd) => {
    const existingRecordIds = playlist.record_ids || [];
    const newTrackIds = [...new Set([...(playlist.track_ids || []), ...tracksToAdd])];
    const newRecordIds = [...new Set([...existingRecordIds, rec?.id])];
    updateMutation.mutate({ playlistId: playlist.id, trackIds: newTrackIds, recordIds: newRecordIds });
  };

  const handleAddToPlaylist = (playlist) => {
    const existingTrackIds = playlist.track_ids || [];
    const albumAlreadyIn = playlist.record_ids?.includes(rec?.id);
    const duplicateTracks = allRecordTrackIds.filter(id => existingTrackIds.includes(id));
    const newTracks = allRecordTrackIds.filter(id => !existingTrackIds.includes(id));

    if (duplicateTracks.length > 0 || albumAlreadyIn) {
      setDuplicateConfirm({ playlist, duplicateTracks, newTracks, albumAlreadyIn });
    } else {
      doAddToPlaylist(playlist, allRecordTrackIds);
    }
  };

  const handleCreateNew = () => {
    if (!newPlaylistName.trim()) return;
    createMutation.mutate({
      name: newPlaylistName,
      track_ids: allRecordTrackIds,
      record_ids: [record.id]
    });
  };

  if (!record) return null;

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
              doAddToPlaylist(playlist, allRecordTrackIds);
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
            הוסף תקליט לפלייליסט
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Track Info */}
          <Card className="border-0 shadow-sm dark:bg-stone-900">
            <CardContent className="p-3">
              <div className="flex items-center gap-3">
                {rec?.cover_image && (
                  <img src={rec.cover_image} className="w-12 h-12 rounded object-cover" alt={rec.title} />
                )}
                <div className="flex-1">
                  <p className="font-semibold text-sm dark:text-white">{rec?.title}</p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">{rec?.artist} · {allRecordTrackIds.length} שירים</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Create New Playlist */}
          <div className="space-y-2">
            <div className="flex gap-2">
              <Input
                placeholder="שם פלייליסט חדש..."
                value={newPlaylistName}
                onChange={(e) => setNewPlaylistName(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleCreateNew()}
              />
              <Button 
                onClick={handleCreateNew} 
                disabled={!newPlaylistName.trim() || createMutation.isPending}
                className="gap-2"
              >
                {createMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                צור
              </Button>
            </div>
          </div>

          {/* Existing Playlists */}
          <div className="space-y-2">
            <p className="text-sm font-medium text-stone-700 dark:text-stone-300">
              או בחר פלייליסט קיים:
            </p>
            
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-stone-400" />
              </div>
            ) : playlists.length === 0 ? (
              <Card className="border-0 shadow-sm dark:bg-stone-900">
                <CardContent className="p-8 text-center">
                  <ListMusic className="w-12 h-12 text-stone-300 dark:text-stone-600 mx-auto mb-2" />
                  <p className="text-sm text-stone-500 dark:text-stone-400">
                    עדיין אין פלייליסטים
                  </p>
                </CardContent>
              </Card>
            ) : (
              <ScrollArea className="h-[250px]">
                <div className="space-y-2">
                  {playlists.map(playlist => {
                    const isAdded = playlist.record_ids?.includes(rec?.id);
                    return (
                      <Card 
                        key={playlist.id}
                        className={`border-0 shadow-sm hover:shadow-md transition-shadow cursor-pointer dark:bg-stone-900 ${
                          isAdded ? 'ring-2 ring-green-500' : ''
                        }`}
                        onClick={() => !isAdded && handleAddToPlaylist(playlist)}
                      >
                        <CardContent className="p-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded bg-stone-100 dark:bg-stone-800 flex items-center justify-center">
                                {isAdded ? (
                                  <Check className="w-5 h-5 text-green-600" />
                                ) : (
                                  <ListMusic className="w-5 h-5 text-stone-400" />
                                )}
                              </div>
                              <div>
                                <p className="font-medium text-sm dark:text-white">{playlist.name}</p>
                                <p className="text-xs text-stone-500 dark:text-stone-400">
                                  {playlist.track_ids?.length || playlist.record_ids?.length || 0} פריטים
                                </p>
                              </div>
                            </div>
                            {updateMutation.isPending && (
                              <Loader2 className="w-4 h-4 animate-spin text-stone-400" />
                            )}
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
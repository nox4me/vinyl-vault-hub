import React, { useState } from 'react';
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { usePullToRefresh } from "@/components/usePullToRefresh";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ListMusic, Plus, Trash2, Edit, Eye, ExternalLink, Download, Radio, Music } from "lucide-react";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { motion, AnimatePresence } from "framer-motion";
import PlaylistEditorV2 from "@/components/playlists/PlaylistEditorV2";
import PlaylistViewer from "@/components/playlists/PlaylistViewer";
import AIPlaylistGenerator from "@/components/playlists/AIPlaylistGenerator";
import PlaylistDJMode from "@/components/dj/PlaylistDJMode";
import PlaylistExportDialog from "@/components/playlists/PlaylistExportDialog";
import LivePlaylistView from "@/components/playlists/LivePlaylistView";
import PlaylistSoundiizExport from "@/components/playlists/PlaylistSoundiizExport";

export default function Playlists() {
  const [showEditor, setShowEditor] = useState(false);
  const [showViewer, setShowViewer] = useState(false);
  const [editingPlaylist, setEditingPlaylist] = useState(null);
  const [viewingPlaylist, setViewingPlaylist] = useState(null);
  const [exportingPlaylist, setExportingPlaylist] = useState(null);
  const [soundiizPlaylist, setSoundiizPlaylist] = useState(null);
  const [livePlaylist, setLivePlaylist] = useState(null);
  const queryClient = useQueryClient();
  const refreshing = usePullToRefresh([['playlists']]);

  const { data: playlists = [], isLoading } = useQuery({
    queryKey: ['playlists'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Playlist.filter({ created_by: user.email }, '-created_date');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Playlist.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
    }
  });

  const handleEdit = (playlist) => {
    setEditingPlaylist(playlist);
    setShowEditor(true);
  };

  const handleView = (playlist) => {
    setViewingPlaylist(playlist);
    setShowViewer(true);
  };

  const handleDelete = async (id) => {
    if (confirm('האם למחוק את הפלייליסט?')) {
      deleteMutation.mutate(id);
    }
  };

  const [shareMenu, setShareMenu] = useState(null); // playlist id

  const handleShareToSpotify = async (playlist) => {
    setShareMenu(null);
    setViewingPlaylist(playlist);
    setShowViewer(true);
    // small delay so viewer opens first, then simulate spotify click
  };

  const handleShareToYouTube = async (playlist) => {
    setShareMenu(null);
    setViewingPlaylist(playlist);
    setShowViewer(true);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6 pb-24 md:pb-6">
      {refreshing && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-white dark:bg-stone-900 shadow-lg rounded-full px-4 py-2">
          <ListMusic className="w-5 h-5 animate-pulse text-stone-600 dark:text-stone-400" />
        </div>
      )}
      {/* Page Header */}
      <div className="space-y-1">
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-4xl font-black tracking-tight text-stone-900 dark:text-white">הפלייליסטים</h1>
            <p className="text-stone-500 dark:text-stone-400 text-sm mt-0.5">צור ונהל פלייליסטים מהאוסף שלך</p>
          </div>
          <div className="flex gap-2">
            <AIPlaylistGenerator />
            <Button
              onClick={() => { setEditingPlaylist(null); setShowEditor(true); }}
              className="bg-stone-900 dark:bg-amber-600 hover:bg-stone-800 dark:hover:bg-amber-700 gap-2"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">פלייליסט חדש</span>
              <span className="sm:hidden">חדש</span>
            </Button>

            <Dialog open={showEditor} onOpenChange={(open) => {
              setShowEditor(open);
              if (!open) setEditingPlaylist(null);
            }}>
              <DialogContent className="max-w-5xl p-0 overflow-hidden h-[100dvh] md:h-[90dvh] flex flex-col rounded-none md:rounded-xl [&>button]:hidden">
                <PlaylistEditorV2
                  playlist={editingPlaylist}
                  onClose={() => {
                    setShowEditor(false);
                    setEditingPlaylist(null);
                  }}
                />
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>

      {/* Playlists Grid */}
      <div>
        
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <ListMusic className="w-12 h-12 text-stone-400 dark:text-stone-600 animate-pulse" />
          </div>
        ) : playlists.length === 0 ? (
          <Card className="border-0 shadow-md dark:bg-stone-900">
            <CardContent className="p-12 text-center">
              <ListMusic className="w-16 h-16 text-stone-300 dark:text-stone-600 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-stone-600 dark:text-stone-400 mb-2">
                עדיין אין פלייליסטים
              </h3>
              <p className="text-stone-500 dark:text-stone-500 mb-4">
                צור פלייליסט ראשון והתחל לארגן את האוסף שלך
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            <AnimatePresence>
              {playlists.map((playlist, index) => (
                <motion.div
                  key={playlist.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: index * 0.04 }}
                >
                  <div className="group cursor-pointer active:scale-95 transition-transform">
                    {/* Cover */}
                    <div className="aspect-square rounded-2xl overflow-hidden relative shadow-md mb-2" onClick={() => handleView(playlist)}>
                      {playlist.cover_image ? (
                        <img src={playlist.cover_image} alt={playlist.name} className="w-full h-full object-cover" />
                      ) : playlist.cover_emoji ? (
                        <div className="w-full h-full flex items-center justify-center text-5xl" style={{ background: playlist.cover_color || '#6366f1' }}>
                          {playlist.cover_emoji}
                        </div>
                      ) : (
                        <div className="w-full h-full flex items-center justify-center" style={{ background: playlist.cover_color || '#6366f1' }}>
                          <ListMusic className="w-12 h-12 text-white/70" />
                        </div>
                      )}
                      
                      {/* Hover overlay - desktop only */}
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity hidden sm:flex items-end justify-center p-2 gap-1" onClick={e => e.stopPropagation()}>
                        <button onClick={() => handleView(playlist)} className="p-2 bg-white/20 hover:bg-white/30 rounded-full backdrop-blur-sm transition-colors" title="תצוגה">
                          <Eye className="w-4 h-4 text-white" />
                        </button>
                        <button onClick={() => setLivePlaylist(playlist)} className="p-2 bg-white/20 hover:bg-white/30 rounded-full backdrop-blur-sm transition-colors" title="תצוגה לזמן אמת">
                          <Radio className="w-4 h-4 text-white" />
                        </button>
                        <button onClick={() => setExportingPlaylist(playlist)} className="p-2 bg-white/20 hover:bg-white/30 rounded-full backdrop-blur-sm transition-colors" title="הוצא כקובץ">
                          <Download className="w-4 h-4 text-white" />
                        </button>
                        <button onClick={() => setSoundiizPlaylist(playlist)} className="p-2 bg-[#1DB954]/80 hover:bg-[#1DB954] rounded-full backdrop-blur-sm transition-colors" title="ייצוא לספוטיפיי">
                          <Music className="w-4 h-4 text-white" />
                        </button>
                        <button onClick={() => handleEdit(playlist)} className="p-2 bg-white/20 hover:bg-white/30 rounded-full backdrop-blur-sm transition-colors" title="עריכה">
                          <Edit className="w-4 h-4 text-white" />
                        </button>
                        <button onClick={() => handleDelete(playlist.id)} className="p-2 bg-red-500/70 hover:bg-red-500 rounded-full backdrop-blur-sm transition-colors" title="מחיקה">
                          <Trash2 className="w-4 h-4 text-white" />
                        </button>
                        <div onClick={e => e.stopPropagation()}>
                          <PlaylistDJMode playlist={playlist} />
                        </div>
                      </div>
                    </div>

                    {/* Info */}
                    <div className="px-0.5" onClick={() => handleView(playlist)}>
                      <h3 className="font-semibold text-stone-900 dark:text-white truncate text-sm leading-tight">{playlist.name}</h3>
                      <p className="text-xs text-stone-400 dark:text-stone-500 mt-0.5">
                        {playlist.track_ids?.length || playlist.record_ids?.length || 0} שירים
                        {playlist.description && ` · ${playlist.description}`}
                      </p>
                    </div>

                    {/* Mobile action buttons */}
                    <div className="flex items-center justify-between mt-1.5 sm:hidden" onClick={e => e.stopPropagation()}>
                      <div className="flex gap-0.5">
                        <button onClick={() => handleEdit(playlist)} className="p-2 text-stone-500 active:text-stone-900 dark:text-stone-400 rounded-lg active:bg-stone-100 dark:active:bg-stone-800 transition-colors" title="עריכה">
                          <Edit className="w-4 h-4" />
                        </button>
                        <button onClick={() => setExportingPlaylist(playlist)} className="p-2 text-stone-500 active:text-stone-900 dark:text-stone-400 rounded-lg active:bg-stone-100 dark:active:bg-stone-800 transition-colors" title="ייצוא">
                          <Download className="w-4 h-4" />
                        </button>
                        <button onClick={() => setSoundiizPlaylist(playlist)} className="p-2 text-[#1DB954] active:text-green-700 rounded-lg active:bg-green-50 dark:active:bg-green-900/20 transition-colors" title="ייצוא לספוטיפיי">
                          <Music className="w-4 h-4" />
                        </button>
                        <button onClick={() => setLivePlaylist(playlist)} className="p-2 text-stone-500 active:text-stone-900 dark:text-stone-400 rounded-lg active:bg-stone-100 dark:active:bg-stone-800 transition-colors" title="זמן אמת">
                          <Radio className="w-4 h-4" />
                        </button>
                        <div onClick={e => e.stopPropagation()}>
                          <PlaylistDJMode playlist={playlist} />
                        </div>
                      </div>
                      <button onClick={() => handleDelete(playlist.id)} className="p-2 text-red-400 active:text-red-600 rounded-lg active:bg-red-50 dark:active:bg-red-900/20 transition-colors" title="מחיקה">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Viewer Dialog */}
      <Dialog open={showViewer} onOpenChange={(open) => {
        setShowViewer(open);
        if (!open) setViewingPlaylist(null);
      }}>
        <DialogContent className="max-w-2xl w-full p-0 h-[95dvh] sm:h-[92dvh] max-h-[95dvh] sm:max-h-[92dvh] overflow-hidden flex flex-col">
          <PlaylistViewer
            playlist={viewingPlaylist}
            onClose={() => {
              setShowViewer(false);
              setViewingPlaylist(null);
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Export Dialog */}
      <PlaylistExportDialog
        playlist={exportingPlaylist}
        open={!!exportingPlaylist}
        onClose={() => setExportingPlaylist(null)}
      />

      {/* Soundiiz Export */}
      <PlaylistSoundiizExport
        playlist={soundiizPlaylist}
        open={!!soundiizPlaylist}
        onClose={() => setSoundiizPlaylist(null)}
      />

      {/* Live Playlist View */}
      {livePlaylist && (
        <LivePlaylistView 
          playlist={livePlaylist}
          onClose={() => setLivePlaylist(null)}
        />
      )}
      </div>
      );
      }
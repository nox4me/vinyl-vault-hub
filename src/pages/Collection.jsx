import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { usePullToRefresh } from "@/components/usePullToRefresh";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Camera, Disc3, Sparkles, Loader2, ScanLine, Search as SearchIcon, Grid3x3, List, LayoutGrid, Music, Music2, Download, Upload, FolderOpen, Table2 } from "lucide-react";
import { DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { motion, AnimatePresence } from "framer-motion";

import RecordFilters from "@/components/records/RecordFilters";
import RecordTableView from "@/components/records/RecordTableView";
import RecordCard from "@/components/records/RecordCard";
import RecordScanner from "@/components/records/RecordScanner";
import RecordForm from "@/components/records/RecordForm";
import RecordDetails from "@/components/records/RecordDetails";
import AddToPlaylistDialog from "@/components/records/AddToPlaylistDialog";
import SpotifySearch from "@/components/spotify/SpotifySearch";
import SoundiizExportDialog from "@/components/spotify/SoundiizExportDialog";
import CollectionValueCalculator from "@/components/records/CollectionValueCalculator";
import ManageCollectionsDialog from "@/components/collections/ManageCollectionsDialog";
import ExportToTextDialog from "@/components/records/ExportToTextDialog";

export default function Collection() {
  const [filters, setFilters] = useState({
    search: "",
    genre: "all",
    format: "all",
    collection: "all",
    collectionId: "all",
    yearFrom: "",
    yearTo: "",
    trackCount: "all",
    tag: "all",
    rating: "all"
  });
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [scannedData, setScannedData] = useState(null);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [addToPlaylistRecord, setAddToPlaylistRecord] = useState(null);
  const [showSpotifySearch, setShowSpotifySearch] = useState(false);
  const [viewMode, setViewMode] = useState('grid'); // 'grid', 'list', 'compact'
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [selectedForExport, setSelectedForExport] = useState(new Set());
  const [showExportSelection, setShowExportSelection] = useState(false);
  const [selectedForSpotify, setSelectedForSpotify] = useState(new Set());
  const [showSpotifyExportSelection, setShowSpotifyExportSelection] = useState(false);
  const [spotifyExporting, setSpotifyExporting] = useState(false);
  const [showManageCollections, setShowManageCollections] = useState(false);
  const [showSoundiizExport, setShowSoundiizExport] = useState(false);

  const queryClient = useQueryClient();
  const refreshing = usePullToRefresh([['records']]);
  const location = useLocation();

  useEffect(() => {
    if (location.state?.scannedRecord) {
      setScannedData(location.state.scannedRecord);
      setShowForm(true);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [location.state]);

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
  });

  const { data: collections = [] } = useQuery({
    queryKey: ['collections'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Collection.filter({ created_by: user.email });
    },
  });

  const { data: records = [], isLoading } = useQuery({
    queryKey: ['records'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Record.filter({ created_by: user.email }, '-created_date');
    },
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Record.create(data),
    onMutate: async (newRecord) => {
      await queryClient.cancelQueries({ queryKey: ['records'] });
      const previousRecords = queryClient.getQueryData(['records']);
      queryClient.setQueryData(['records'], (old = []) => [
        { ...newRecord, id: 'temp-' + Date.now(), created_date: new Date().toISOString() },
        ...old
      ]);
      return { previousRecords };
    },
    onError: (err, newRecord, context) => {
      queryClient.setQueryData(['records'], context.previousRecords);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['records'] });
      setShowForm(false);
      setScannedData(null);
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Record.update(id, data),
    onMutate: async ({ id, data }) => {
      await queryClient.cancelQueries({ queryKey: ['records'] });
      const previousRecords = queryClient.getQueryData(['records']);
      queryClient.setQueryData(['records'], (old = []) =>
        old.map(record => record.id === id ? { ...record, ...data } : record)
      );
      return { previousRecords };
    },
    onError: (err, variables, context) => {
      queryClient.setQueryData(['records'], context.previousRecords);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['records'] });
      setShowForm(false);
      setEditingRecord(null);
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Record.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['records'] });
    }
  });

  const filteredRecords = records.filter(record => {
    if (filters.search) {
      const search = filters.search.toLowerCase();
      if (!record.title?.toLowerCase().includes(search) && 
          !record.artist?.toLowerCase().includes(search)) {
        return false;
      }
    }
    if (filters.genre !== "all" && record.genre !== filters.genre) return false;
    if (filters.format !== "all" && record.format !== filters.format) return false;
    if (filters.collection === "owned" && !record.in_collection) return false;
    if (filters.collection === "wishlist" && record.in_collection) return false;
    if (filters.collectionId !== "all" && record.collection_id !== filters.collectionId) return false;
    
    if (filters.yearFrom && record.year && record.year < parseInt(filters.yearFrom)) return false;
    if (filters.yearTo && record.year && record.year > parseInt(filters.yearTo)) return false;
    
    if (filters.trackCount !== "all" && record.tracks) {
      const trackCount = record.tracks.length;
      if (filters.trackCount === "ep" && (trackCount < 3 || trackCount > 6)) return false;
      if (filters.trackCount === "album" && trackCount < 7) return false;
      if (filters.trackCount === "single" && trackCount > 2) return false;
    }
    if (filters.tag !== "all" && !(record.tags || []).includes(filters.tag)) return false;
    if (filters.rating !== "all" && record.rating !== parseInt(filters.rating)) return false;
    
    return true;
  });

  const allTags = [...new Set(records.flatMap(r => r.tags || []))].sort();

  const handleRecordClick = (record) => {
    setSelectedRecord(record);
    setShowDetails(true);
  };

  const handleEdit = (record) => {
    setEditingRecord(record);
    setShowForm(true);
  };

  const handleScanned = (data) => {
    setScannedData(data);
    setShowScanner(false);
    setShowForm(true);
  };

  const handleSave = (data) => {
    if (editingRecord?.id) {
      updateMutation.mutate({ id: editingRecord.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleImportFromDiscogs = async () => {
    if (!user?.discogs_connected) {
      alert('נא להתחבר ל-Discogs בהגדרות');
      return;
    }
    setImporting(true);
    try {
      const { data } = await base44.functions.invoke('discogsImportCollection');
      queryClient.invalidateQueries({ queryKey: ['records'] });
      alert(`יובאו ${data.imported} תקליטים מ-Discogs`);
    } catch (error) {
      alert('שגיאה בייבוא מ-Discogs: ' + error.message);
    }
    setImporting(false);
  };

  const handleExportToDiscogs = async (recordIds = null) => {
    if (!user?.discogs_connected) {
      alert('נא להתחבר ל-Discogs בהגדרות');
      return;
    }

    let recordsToExport;
    if (recordIds) {
      recordsToExport = recordIds;
    } else {
      recordsToExport = filteredRecords.filter(r => r.in_collection).map(r => r.id);
    }

    if (recordsToExport.length === 0) {
      alert('אין תקליטים לייצוא');
      return;
    }

    setExporting(true);
    try {
      const { data } = await base44.functions.invoke('discogsExportCollection', {
        record_ids: recordsToExport
      });

      let message = `יוצאו ${data.exported} תקליטים ל-Discogs`;
      if (data.failed > 0) {
        message += `\n\nנכשלו: ${data.failed} תקליטים`;
        console.log('Failed exports:', data.details.failed);

        // Show first few failures
        const firstFailures = data.details.failed.slice(0, 3);
        message += '\n\nדוגמאות לכישלונות:';
        firstFailures.forEach(f => {
          message += `\n- ${f.record}: ${f.reason}`;
        });
      }

      alert(message);
      setSelectedForExport(new Set());
      setShowExportSelection(false);
    } catch (error) {
      alert('שגיאה בייצוא ל-Discogs: ' + (error.response?.data?.error || error.message));
    } finally {
      setExporting(false);
    }
  };

  const handleExportCollectionToSpotify = async () => {
      setSpotifyExporting(true);
      try {
        const response = await base44.functions.invoke('exportCollectionToSpotifyPlaylist');

        if (response.data.reconnect_required) {
          const reconnect = confirm(response.data.error + '\n\nלהמשיך להגדרות?');
          if (reconnect) {
            window.location.href = '/settings';
          }
          return;
        }

        alert(`✅ ${response.data.message}\n\nנפתח הפלייליסט בספוטיפיי...`);
        window.open(response.data.playlist_url, '_blank');
      } catch (error) {
        alert('שגיאה ביצירת הפלייליסט: ' + (error.response?.data?.error || error.message));
      } finally {
        setSpotifyExporting(false);
      }
    };

  const handleAiPlaylist = async () => {
    if (!aiPrompt.trim()) return;
    
    setAiLoading(true);
    try {
      // Build tracks list
      const tracksData = [];
      records.forEach(record => {
        if (record.tracks && record.tracks.length > 0) {
          record.tracks.forEach(track => {
            tracksData.push({
              trackId: `${record.id}_${track.number}`,
              title: track.title,
              artist: record.artist,
              album: record.title,
              year: record.year,
              genre: record.genre,
              duration: track.duration,
              side: track.side
            });
          });
        }
      });

      const data = await base44.integrations.Core.InvokeLLM({
        prompt: `אתה עוזר ליצירת פלייליסטים מותאמים אישית. המשתמש מבקש: "${aiPrompt}"

הנה רשימת השירים שלו:
${tracksData.map(t => `- ID: ${t.trackId}, ${t.artist} - ${t.title} (מתוך: ${t.album}, ${t.year}, ${t.genre})`).join('\n')}

בחר שירים מתאימים לבקשה, תן שם יפה ומתאים לפלייליסט, תיאור קצר, ורשימת track IDs של השירים שבחרת.
חשוב: השתמש רק ב-IDs שמופיעים ברשימה לעיל.
תשובה בעברית.`,
        response_json_schema: {
          type: "object",
          properties: {
            playlist_name: { type: "string" },
            description: { type: "string" },
            track_ids: { 
              type: "array",
              items: { type: "string" }
            }
          }
        }
      });

      if (data.track_ids && data.track_ids.length > 0) {
        await base44.entities.Playlist.create({
          name: data.playlist_name,
          description: data.description,
          track_ids: data.track_ids
        });
        
        alert(`הפלייליסט "${data.playlist_name}" נוצר בהצלחה עם ${data.track_ids.length} שירים!`);
        setAiPrompt('');
        setShowAiPanel(false);
      } else {
        alert('לא נמצאו שירים מתאימים');
      }
    } catch (error) {
      alert('שגיאה ביצירת הפלייליסט: ' + error.message);
    }
    setAiLoading(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6 pb-24 md:pb-6">
      {/* Pull to Refresh Indicator */}
      {refreshing && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-white dark:bg-stone-900 shadow-lg rounded-full px-4 py-2">
          <Loader2 className="w-5 h-5 animate-spin text-stone-600 dark:text-stone-400" />
        </div>
      )}
      {/* AI Playlist Creator */}
      <AnimatePresence>
        {showAiPanel && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <Card className="border-0 shadow-lg dark:bg-stone-900 mb-6">
              <CardContent className="p-4 space-y-3" dir="rtl">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-500" />
                  <h3 className="font-semibold dark:text-white">צור פלייליסט בעזרת AI</h3>
                </div>
                <Textarea
                  placeholder="למשל: תכין לי פלייליסט רוק משנות ה-70, או: תקליטים מתאימים למסיבה..."
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  rows={2}
                  className="dark:bg-stone-800"
                />
                <div className="flex gap-2">
                  <Button onClick={handleAiPlaylist} disabled={aiLoading} className="gap-2">
                    {aiLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    צור פלייליסט
                  </Button>
                  <Button variant="outline" onClick={() => setShowAiPanel(false)}>
                    ביטול
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Page Header */}
      <div className="space-y-4">
        <h1 className="text-3xl font-bold text-stone-900 dark:text-white">האוסף שלי</h1>
        
        {/* Action Buttons */}
        <div className="flex flex-wrap gap-2">
          {user?.discogs_connected && (
            <>
              <Button 
                onClick={handleImportFromDiscogs} 
                variant="outline" 
                className="gap-2"
                disabled={importing}
              >
                {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                ייבא מ-Discogs
              </Button>
              <Button 
                onClick={() => setShowExportSelection(true)} 
                variant="outline" 
                className="gap-2"
                disabled={exporting}
              >
                {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                ייצא ל-Discogs
              </Button>
            </>
          )}
          <Button 
            onClick={() => {
              setEditingRecord(null);
              setScannedData(null);
              setShowForm(true);
            }}
            className="bg-stone-900 dark:bg-amber-600 hover:bg-stone-800 dark:hover:bg-amber-700 gap-2"
          >
            <Plus className="w-4 h-4" />
            הוסף תקליט
          </Button>
          
          <Dialog open={showScanner} onOpenChange={setShowScanner}>
            <DialogTrigger asChild>
              <Button variant="outline" className="gap-2">
                <ScanLine className="w-4 h-4" />
                סרוק
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md p-4">
              <RecordScanner onRecordIdentified={handleScanned} />
            </DialogContent>
          </Dialog>
          
          {user?.spotify_connected && (
            <Button
              onClick={() => setShowSpotifySearch(true)}
              variant="outline"
              className="gap-2 bg-[#1DB954] hover:bg-[#1ed760] text-white border-0"
            >
              <SearchIcon className="w-4 h-4" />
              הוספת תקליטים דרך ספוטיפיי
            </Button>
          )}
          
          <Button
            variant="outline"
            onClick={() => setShowAiPanel(!showAiPanel)}
            className="gap-2 bg-gradient-to-r from-amber-500 to-amber-600 text-white border-0 hover:from-amber-600 hover:to-amber-700"
          >
            <Sparkles className="w-4 h-4" />
            AI Generator
          </Button>

          <Button
            variant="outline"
            onClick={() => setShowManageCollections(true)}
            className="gap-2"
          >
            <FolderOpen className="w-4 h-4" />
            ניהול אוספים
          </Button>

          <CollectionValueCalculator records={records} />
          <ExportToTextDialog records={filteredRecords} />

          {records.length > 0 && (
            <Button
              onClick={() => setShowSoundiizExport(true)}
              variant="outline"
              className="gap-2 bg-[#1DB954] hover:bg-[#1ed760] text-white border-0"
            >
              <Music className="w-4 h-4" />
              ייצא לספוטיפיי דרך Soundiiz
            </Button>
          )}



          {/* View Mode Toggle */}
          <div className="mr-auto flex gap-1 border border-stone-200 dark:border-stone-700 rounded-lg p-1">
            <Button
              size="sm"
              variant={viewMode === 'compact' ? 'default' : 'ghost'}
              onClick={() => setViewMode('compact')}
              className="gap-1"
            >
              <LayoutGrid className="w-4 h-4" />
              <span className="hidden sm:inline">קומפקטי</span>
            </Button>
            <Button
              size="sm"
              variant={viewMode === 'grid' ? 'default' : 'ghost'}
              onClick={() => setViewMode('grid')}
              className="gap-1"
            >
              <Grid3x3 className="w-4 h-4" />
              <span className="hidden sm:inline">רשת</span>
            </Button>
            <Button
              size="sm"
              variant={viewMode === 'list' ? 'default' : 'ghost'}
              onClick={() => setViewMode('list')}
              className="gap-1"
            >
              <List className="w-4 h-4" />
              <span className="hidden sm:inline">רשימה</span>
            </Button>
            <Button
              size="sm"
              variant={viewMode === 'tracks' ? 'default' : 'ghost'}
              onClick={() => setViewMode('tracks')}
              className="gap-1"
            >
              <Music2 className="w-4 h-4" />
              <span className="hidden sm:inline">שירים</span>
            </Button>
            <Button
              size="sm"
              variant={viewMode === 'table' ? 'default' : 'ghost'}
              onClick={() => setViewMode('table')}
              className="gap-1"
            >
              <Table2 className="w-4 h-4" />
              <span className="hidden sm:inline">טבלה</span>
            </Button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <SearchIcon className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
          <Input
            placeholder="חפש לפי שם אלבום או אמן..."
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            className="pr-10 text-lg py-6"
          />
        </div>

        {/* Filters */}
        <RecordFilters filters={filters} onFilterChange={setFilters} collections={collections} allTags={allTags} />

        {/* Results count */}
        {!isLoading && records.length > 0 && (
          <div className="flex items-center gap-3 text-sm text-stone-500 dark:text-stone-400" dir="rtl">
            <span>
              {filteredRecords.length === records.length
                ? `${records.length} תקליטים`
                : `${filteredRecords.length} מתוך ${records.length} תקליטים`}
            </span>
            {(() => {
              const totalTracks = filteredRecords.reduce((sum, r) => sum + (r.tracks?.length || 0), 0);
              return totalTracks > 0 ? (
                <>
                  <span className="text-stone-300 dark:text-stone-700">·</span>
                  <span>{totalTracks} שירים</span>
                </>
              ) : null;
            })()}
            {(filters.search || filters.genre !== 'all' || filters.format !== 'all' || filters.collection !== 'all' || filters.yearFrom || filters.yearTo) && (
              <button
                onClick={() => setFilters({ search: '', genre: 'all', format: 'all', collection: 'all', collectionId: 'all', yearFrom: '', yearTo: '', trackCount: 'all' })}
                className="text-xs text-stone-400 hover:text-stone-600 dark:hover:text-stone-300 underline"
              >
                נקה סינון
              </button>
            )}
          </div>
        )}
      </div>
      
      {/* Records Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Disc3 className="w-12 h-12 text-stone-400 dark:text-stone-600 animate-spin" />
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="text-center py-20">
          <Disc3 className="w-16 h-16 text-stone-300 dark:text-stone-600 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-stone-600 dark:text-stone-400 mb-2">
            {records.length === 0 ? "האוסף ריק" : "לא נמצאו תקליטים"}
          </h3>
          <p className="text-stone-500 dark:text-stone-500 mb-4">
            {records.length === 0 ? "התחל להוסיף תקליטים לאוסף שלך" : "נסה לשנות את הסינון"}
          </p>
        </div>
      ) : viewMode === 'tracks' ? (
        <div className="space-y-1">
          {(() => {
            const allTracks = [];
            filteredRecords.forEach(record => {
              if (record.tracks && record.tracks.length > 0) {
                record.tracks.forEach(track => {
                  allTracks.push({ ...track, record });
                });
              }
            });
            if (allTracks.length === 0) return (
              <div className="text-center py-12 text-stone-500 dark:text-stone-400">
                <Music2 className="w-12 h-12 mx-auto mb-3 text-stone-300 dark:text-stone-600" />
                אין שירים עם מידע בתקליטים המסוננים
              </div>
            );
            return allTracks.map((track, idx) => (
              <div
                key={idx}
                className="flex items-center gap-3 p-3 bg-white dark:bg-stone-900 rounded-lg border border-stone-200 dark:border-stone-800 hover:shadow-sm transition-all cursor-pointer active:scale-95"
                onClick={() => handleRecordClick(track.record)}
              >
                {track.record.cover_image ? (
                  <img src={track.record.cover_image} alt={track.record.title} className="w-10 h-10 rounded object-cover flex-shrink-0" />
                ) : (
                  <div className="w-10 h-10 rounded bg-stone-100 dark:bg-stone-800 flex items-center justify-center flex-shrink-0">
                    <Disc3 className="w-5 h-5 text-stone-400" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-stone-900 dark:text-white truncate">{track.title}</p>
                  <p className="text-sm text-stone-500 dark:text-stone-400 truncate">{track.record.artist} · {track.record.title}</p>
                </div>
                <div className="flex items-center gap-3 text-sm text-stone-400 flex-shrink-0">
                  {track.bpm && (
                    <span className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">{track.bpm} BPM</span>
                  )}
                  {track.side && (
                    <span className="text-xs bg-stone-100 dark:bg-stone-800 px-2 py-0.5 rounded">צד {track.side}</span>
                  )}
                  {track.duration && <span>{track.duration}</span>}
                </div>
              </div>
            ));
          })()}
        </div>
      ) : viewMode === 'table' ? (
        <RecordTableView records={filteredRecords} onRecordClick={handleRecordClick} />
      ) : viewMode === 'list' ? (
        <div className="space-y-2">
          <AnimatePresence>
            {filteredRecords.map(record => (
              <motion.div
                key={record.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => handleRecordClick(record)}
                className="flex items-center gap-4 p-3 bg-white dark:bg-stone-900 rounded-lg border border-stone-200 dark:border-stone-800 hover:shadow-md transition-all cursor-pointer active:scale-95"
              >
                {record.cover_image ? (
                  <img src={record.cover_image} alt={record.title} className="w-12 h-12 rounded object-cover" />
                ) : (
                  <div className="w-12 h-12 rounded bg-stone-100 dark:bg-stone-800 flex items-center justify-center">
                    <Disc3 className="w-6 h-6 text-stone-400" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-stone-900 dark:text-white truncate">{record.title}</h3>
                  <p className="text-sm text-stone-600 dark:text-stone-400 truncate">{record.artist}</p>
                </div>
                <div className="text-left">
                  <p className="text-sm text-stone-500 dark:text-stone-500">{record.year}</p>
                  <p className="text-xs text-stone-400 dark:text-stone-600">{record.genre}</p>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      ) : (
        <motion.div 
          className={viewMode === 'compact' ? 
            "grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-3" : 
            "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4"
          }
          layout
        >
          <AnimatePresence>
            {filteredRecords.map(record => (
              <RecordCard 
                key={record.id} 
                record={record} 
                onClick={handleRecordClick}
                onLongPress={setAddToPlaylistRecord}
                compact={viewMode === 'compact'}
              />
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      <RecordDetails
        record={selectedRecord}
        open={showDetails}
        onClose={() => setShowDetails(false)}
        onEdit={handleEdit}
        onDelete={(id) => deleteMutation.mutate(id)}
      />

      <Dialog open={showForm} onOpenChange={(open) => {
        setShowForm(open);
        if (!open) {
          setEditingRecord(null);
          setScannedData(null);
        }
      }}>
        <DialogContent className="max-w-2xl p-0 max-h-[90vh] overflow-y-auto">
          <RecordForm
            initialData={editingRecord || scannedData}
            onSave={handleSave}
            onCancel={() => {
              setShowForm(false);
              setEditingRecord(null);
              setScannedData(null);
            }}
            isLoading={createMutation.isPending || updateMutation.isPending}
          />
        </DialogContent>
      </Dialog>

      <AddToPlaylistDialog
        record={addToPlaylistRecord}
        open={!!addToPlaylistRecord}
        onClose={() => setAddToPlaylistRecord(null)}
      />

      <Dialog open={showSpotifySearch} onOpenChange={setShowSpotifySearch}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <SearchIcon className="w-5 h-5" />
              חיפוש ב-Spotify
            </DialogTitle>
          </DialogHeader>
          <SpotifySearch
            onAddToCollection={(data) => {
              setScannedData(data);
              setShowSpotifySearch(false);
              setShowForm(true);
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Export to Discogs Selection Dialog */}
      <Dialog open={showExportSelection} onOpenChange={setShowExportSelection}>
        <DialogContent className="max-w-2xl" dir="rtl">
          <DialogHeader>
            <DialogTitle>בחר תקליטים לייצוא ל-Discogs</DialogTitle>
          </DialogHeader>
          <div className="max-h-[400px] overflow-y-auto space-y-2">
            {filteredRecords.filter(r => r.in_collection).length === 0 ? (
              <p className="text-center text-stone-500 py-4">אין תקליטים לייצוא</p>
            ) : (
              filteredRecords.filter(r => r.in_collection).map(record => (
                <div
                  key={record.id}
                  className="flex items-center gap-3 p-3 hover:bg-stone-50 dark:hover:bg-stone-800 rounded-lg border border-stone-200 dark:border-stone-800"
                >
                  <Checkbox
                    checked={selectedForExport.has(record.id)}
                    onCheckedChange={(checked) => {
                      const newSet = new Set(selectedForExport);
                      if (checked) {
                        newSet.add(record.id);
                      } else {
                        newSet.delete(record.id);
                      }
                      setSelectedForExport(newSet);
                    }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-stone-900 dark:text-white truncate">{record.title}</p>
                    <p className="text-sm text-stone-600 dark:text-stone-400 truncate">{record.artist}</p>
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="flex gap-3 justify-end pt-4 border-t dark:border-stone-800">
            <Button variant="outline" onClick={() => setShowExportSelection(false)}>
              ביטול
            </Button>
            <Button
              disabled={selectedForExport.size === 0 || exporting}
              onClick={() => handleExportToDiscogs(Array.from(selectedForExport))}
            >
              {exporting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              ייצא ({selectedForExport.size})
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ManageCollectionsDialog
        open={showManageCollections}
        onClose={() => setShowManageCollections(false)}
      />

      <SoundiizExportDialog
        open={showSoundiizExport}
        onClose={() => setShowSoundiizExport(false)}
        records={records.filter(r => r.in_collection !== false)}
      />
    </div>
  );
}
import React, { useState } from 'react';
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Search as SearchIcon, Disc3, ListMusic, Sparkles, Loader2, Plus, Star, Hash, Heart, CheckCircle2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import RecordCard from "@/components/records/RecordCard";
import RecordDetails from "@/components/records/RecordDetails";
import AddToPlaylistDialog from "@/components/records/AddToPlaylistDialog";
import PlaylistEditorV2 from "@/components/playlists/PlaylistEditorV2";
import PlaylistViewer from "@/components/playlists/PlaylistViewer";
import RecordForm from "@/components/records/RecordForm";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Eye, Edit, Trash2 } from "lucide-react";

const genres = ["רוק", "פופ", "ג'אז", "קלאסי", "היפ-הופ", "אלקטרוני", "ישראלי", "עולמי", "סול/פאנק", "מטאל", "אינדי", "אחר"];
const formats = ["תקליט", "CD", "קלטת"];

export default function Search() {
  const [activeTab, setActiveTab] = useState('records');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('all');
  const [selectedFormat, setSelectedFormat] = useState('all');
  const [selectedCollection, setSelectedCollection] = useState('all'); // all / owned / wishlist
  const [selectedRating, setSelectedRating] = useState('all');
  const [yearFrom, setYearFrom] = useState('');
  const [yearTo, setYearTo] = useState('');
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [addToPlaylistRecord, setAddToPlaylistRecord] = useState(null);
  const [recordViewMode, setRecordViewMode] = useState('grid'); // grid / list
  const [aiQuery, setAiQuery] = useState('');
  const [aiResults, setAiResults] = useState(null);
  const [isAiSearching, setIsAiSearching] = useState(false);
  const [showEditor, setShowEditor] = useState(false);
  const [showViewer, setShowViewer] = useState(false);
  const [editingPlaylist, setEditingPlaylist] = useState(null);
  const [viewingPlaylist, setViewingPlaylist] = useState(null);
  const [editingRecord, setEditingRecord] = useState(null);
  const [showRecordEditor, setShowRecordEditor] = useState(false);

  const queryClient = useQueryClient();

  const { data: records = [], isLoading: recordsLoading } = useQuery({
    queryKey: ['records'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Record.filter({ created_by: user.email }, '-created_date');
    },
  });

  const { data: playlists = [], isLoading: playlistsLoading } = useQuery({
    queryKey: ['playlists'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Playlist.filter({ created_by: user.email }, '-created_date');
    },
  });

  const filteredRecords = records.filter(record => {
    const q = searchTerm.toLowerCase();
    const matchesSearch = !searchTerm ||
      record.title?.toLowerCase().includes(q) ||
      record.artist?.toLowerCase().includes(q) ||
      record.label?.toLowerCase().includes(q) ||
      record.year?.toString().includes(q) ||
      record.record_number?.toLowerCase().includes(q) ||
      record.catalog_number?.toLowerCase().includes(q) ||
      (record.tags || []).some(t => t.toLowerCase().includes(q));

    const matchesGenre = selectedGenre === 'all' || record.genre === selectedGenre;
    const matchesFormat = selectedFormat === 'all' || record.format === selectedFormat;
    const matchesCollection = selectedCollection === 'all' ||
      (selectedCollection === 'owned' && record.in_collection !== false) ||
      (selectedCollection === 'wishlist' && record.in_collection === false);
    const matchesRating = selectedRating === 'all' || record.rating === parseInt(selectedRating);

    let matchesYear = true;
    if (yearFrom && record.year) matchesYear = matchesYear && record.year >= parseInt(yearFrom);
    if (yearTo && record.year) matchesYear = matchesYear && record.year <= parseInt(yearTo);

    return matchesSearch && matchesGenre && matchesFormat && matchesCollection && matchesRating && matchesYear;
  });

  const filteredPlaylists = playlists.filter(playlist => {
    return !searchTerm || 
      playlist.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      playlist.description?.toLowerCase().includes(searchTerm.toLowerCase());
  });

  // Calculate actual track count for a playlist
  const getPlaylistTrackCount = (playlist) => {
    if (!playlist) return 0;
    
    if (playlist.track_ids && playlist.track_ids.length > 0) {
      // Count only tracks that actually exist
      return playlist.track_ids.filter(trackId => {
        const [recordId, trackNumber] = trackId.split('_');
        const record = records.find(r => r.id === recordId);
        if (!record?.tracks) return false;
        const track = record.tracks.find(t => t.number === parseInt(trackNumber));
        return !!track;
      }).length;
    }
    
    if (playlist.record_ids && playlist.record_ids.length > 0) {
      // Count only records that actually exist
      return playlist.record_ids.filter(recordId => {
        return records.find(r => r.id === recordId);
      }).length;
    }
    
    return 0;
  };

  const handleAiSearch = async () => {
    if (!aiQuery.trim()) return;
    
    setIsAiSearching(true);
    try {
      const response = await base44.integrations.Core.InvokeLLM({
        prompt: `אתה מומחה למוזיקה. המשתמש שואל: "${aiQuery}"
        
הנה רשימת התקליטים שלו:
${records.map(r => `- ${r.id}: ${r.artist} - ${r.title} (${r.year}, ${r.genre})`).join('\n')}

תן המלצה לפלייליסט או תקליטים רלוונטיים על בסיס השאלה. 
תשובה קצרה וענינית בעברית.
במקום record_ids, החזר את ה-id המדויק של כל תקליט שרלוונטי.`,
        response_json_schema: {
          type: "object",
          properties: {
            recommendation: { type: "string" },
            record_ids: { 
              type: "array",
              items: { type: "string" }
            }
          }
        }
      });
      
      setAiResults(response);
    } catch (error) {
      alert('שגיאה בחיפוש: ' + error.message);
    }
    setIsAiSearching(false);
  };

  const handleRecordClick = (record) => {
    setSelectedRecord(record);
    setShowDetails(true);
  };

  const handleEdit = (playlist) => {
    setEditingPlaylist(playlist);
    setShowEditor(true);
  };

  const handleView = (playlist) => {
    setViewingPlaylist(playlist);
    setShowViewer(true);
  };

  const deleteRecordMutation = useMutation({
    mutationFn: (id) => base44.entities.Record.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['records'] });
    }
  });

  const handleEditRecord = (record) => {
    setEditingRecord(record);
    setShowDetails(false);
    setShowRecordEditor(true);
  };

  const handleDeleteRecord = (id) => {
    deleteRecordMutation.mutate(id);
    queryClient.invalidateQueries({ queryKey: ['records'] });
  };

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Playlist.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
    }
  });

  const handleDelete = async (id) => {
    if (confirm('האם למחוק את הפלייליסט?')) {
      deleteMutation.mutate(id);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900 dark:text-white mb-2">חיפוש</h1>
        <p className="text-stone-600 dark:text-stone-400">חפש תקליטים ופלייליסטים באוסף שלך</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="records">תקליטים</TabsTrigger>
          <TabsTrigger value="playlists">פלייליסטים</TabsTrigger>
          <TabsTrigger value="ai">חיפוש חכם AI</TabsTrigger>
        </TabsList>

        {/* Records Search */}
        <TabsContent value="records" className="space-y-4">
          <div className="space-y-3" dir="rtl">
            {/* Main search */}
            <div className="relative">
              <SearchIcon className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
              <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-300" />
              <Input
                placeholder="חפש לפי שם, אמן, מספר תקליט, תג, חברת תקליטים..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pr-10 pl-9 h-12 text-base bg-white dark:bg-stone-900 shadow-md"
              />
            </div>

            {/* Filters row */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
              <Select value={selectedGenre} onValueChange={setSelectedGenre}>
                <SelectTrigger className="bg-white dark:bg-stone-900 shadow-sm h-9 text-sm">
                  <SelectValue placeholder="ז'אנר" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">כל הז'אנרים</SelectItem>
                  {genres.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                </SelectContent>
              </Select>

              <Select value={selectedFormat} onValueChange={setSelectedFormat}>
                <SelectTrigger className="bg-white dark:bg-stone-900 shadow-sm h-9 text-sm">
                  <SelectValue placeholder="פורמט" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">כל הפורמטים</SelectItem>
                  {formats.map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}
                </SelectContent>
              </Select>

              <Select value={selectedCollection} onValueChange={setSelectedCollection}>
                <SelectTrigger className="bg-white dark:bg-stone-900 shadow-sm h-9 text-sm">
                  <SelectValue placeholder="אוסף" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">הכל</SelectItem>
                  <SelectItem value="owned">באוסף</SelectItem>
                  <SelectItem value="wishlist">רשימת משאלות</SelectItem>
                </SelectContent>
              </Select>

              <Select value={selectedRating} onValueChange={setSelectedRating}>
                <SelectTrigger className="bg-white dark:bg-stone-900 shadow-sm h-9 text-sm">
                  <SelectValue placeholder="דירוג" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">כל הדירוגים</SelectItem>
                  {[5,4,3,2,1].map(r => <SelectItem key={r} value={r.toString()}>{'⭐'.repeat(r)}</SelectItem>)}
                </SelectContent>
              </Select>

              <Input type="number" placeholder="משנה" value={yearFrom} onChange={(e) => setYearFrom(e.target.value)} className="bg-white dark:bg-stone-900 shadow-sm h-9 text-sm" />
              <Input type="number" placeholder="עד שנה" value={yearTo} onChange={(e) => setYearTo(e.target.value)} className="bg-white dark:bg-stone-900 shadow-sm h-9 text-sm" />
            </div>

            {/* Results bar */}
            <div className="flex items-center justify-between" dir="rtl">
              <span className="text-sm text-stone-500 dark:text-stone-400">
                {filteredRecords.length} תוצאות
              </span>
              <div className="flex gap-1">
                <Button size="sm" variant={recordViewMode === 'grid' ? 'default' : 'outline'} className="h-7 px-2 text-xs" onClick={() => setRecordViewMode('grid')}>רשת</Button>
                <Button size="sm" variant={recordViewMode === 'list' ? 'default' : 'outline'} className="h-7 px-2 text-xs" onClick={() => setRecordViewMode('list')}>רשימה</Button>
              </div>
            </div>
          </div>

          {recordsLoading ? (
            <div className="flex items-center justify-center py-20">
              <Disc3 className="w-12 h-12 text-stone-400 dark:text-stone-600 animate-spin" />
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="text-center py-20">
              <SearchIcon className="w-16 h-16 text-stone-300 dark:text-stone-600 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-stone-600 dark:text-stone-400 mb-2">
                {searchTerm || selectedGenre !== 'all' || selectedFormat !== 'all' || yearFrom || yearTo ? 'לא נמצאו תוצאות' : 'התחל לחפש'}
              </h3>
            </div>
          ) : recordViewMode === 'list' ? (
            <div className="space-y-2" dir="rtl">
              {filteredRecords.map(record => (
                <div key={record.id} className="flex items-center gap-3 p-3 bg-white dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-800 hover:shadow-md transition-all">
                  {record.cover_image ? (
                    <img src={record.cover_image} alt={record.title} className="w-12 h-12 rounded-lg object-cover flex-shrink-0 cursor-pointer" onClick={() => handleRecordClick(record)} />
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-stone-100 dark:bg-stone-800 flex items-center justify-center flex-shrink-0 cursor-pointer" onClick={() => handleRecordClick(record)}>
                      <Disc3 className="w-6 h-6 text-stone-400" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0 cursor-pointer" onClick={() => handleRecordClick(record)}>
                    <p className="font-semibold text-stone-900 dark:text-white truncate">{record.title}</p>
                    <p className="text-sm text-stone-500 dark:text-stone-400 truncate">{record.artist}{record.year ? ` • ${record.year}` : ''}</p>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      {record.genre && <Badge variant="outline" className="text-xs h-5 px-1.5">{record.genre}</Badge>}
                      {record.record_number && <span className="text-xs text-stone-400 flex items-center gap-0.5"><Hash className="w-3 h-3" />{record.record_number}</span>}
                      {record.speed && <span className="text-xs bg-stone-800 text-white px-1.5 py-0.5 rounded font-mono">{record.speed} RPM</span>}
                      {record.bpm && <span className="text-xs text-indigo-600 font-medium">{record.bpm} BPM</span>}
                      {record.rating && <span className="text-xs text-amber-500">{'★'.repeat(record.rating)}</span>}
                      {record.in_collection === false
                        ? <span className="text-xs text-amber-600 flex items-center gap-0.5"><Heart className="w-3 h-3" />משאלות</span>
                        : <span className="text-xs text-green-600 flex items-center gap-0.5"><CheckCircle2 className="w-3 h-3" />באוסף</span>}
                    </div>
                  </div>
                  <Button size="sm" variant="outline" className="flex-shrink-0 gap-1.5 h-8 text-xs" onClick={() => setAddToPlaylistRecord(record)}>
                    <Plus className="w-3.5 h-3.5" /> הוסף לפלייליסט
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <motion.div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4" layout>
              <AnimatePresence>
                {filteredRecords.map(record => (
                  <div key={record.id} className="relative group">
                    <RecordCard record={record} onClick={handleRecordClick} />
                    <button
                      onClick={() => setAddToPlaylistRecord(record)}
                      className="absolute bottom-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-full p-1.5 shadow-md"
                      title="הוסף לפלייליסט"
                    >
                      <Plus className="w-3.5 h-3.5 text-stone-700 dark:text-stone-200" />
                    </button>
                  </div>
                ))}
              </AnimatePresence>
            </motion.div>
          )}
        </TabsContent>

        {/* Playlists Search */}
        <TabsContent value="playlists" className="space-y-6">
          <div className="relative" dir="rtl">
            <SearchIcon className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
            <Input
              placeholder="חפש פלייליסט לפי שם או תיאור..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pr-10 h-12 text-lg bg-white dark:bg-stone-900 shadow-md"
            />
          </div>

          {searchTerm && (
            <div className="text-stone-600 dark:text-stone-400">
              נמצאו {filteredPlaylists.length} פלייליסטים
            </div>
          )}

          {playlistsLoading ? (
            <div className="flex items-center justify-center py-20">
              <ListMusic className="w-12 h-12 text-stone-400 dark:text-stone-600 animate-spin" />
            </div>
          ) : filteredPlaylists.length === 0 ? (
            <div className="text-center py-20">
              <ListMusic className="w-16 h-16 text-stone-300 dark:text-stone-600 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-stone-600 dark:text-stone-400 mb-2">
                {searchTerm ? 'לא נמצאו פלייליסטים' : 'התחל לחפש'}
              </h3>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPlaylists.map(playlist => (
                <Card key={playlist.id} className="border-0 shadow-md hover:shadow-xl transition-all dark:bg-stone-900 group">
                  <div className="aspect-square bg-gradient-to-br from-stone-100 to-stone-200 dark:from-stone-800 dark:to-stone-900 overflow-hidden relative">
                    {playlist.cover_image ? (
                      <img src={playlist.cover_image} alt={playlist.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <ListMusic className="w-20 h-20 text-stone-300 dark:text-stone-700" />
                      </div>
                    )}
                    
                    {/* Overlay Actions */}
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <Button
                        size="icon"
                        variant="secondary"
                        onClick={() => handleView(playlist)}
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="secondary"
                        onClick={() => handleEdit(playlist)}
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="destructive"
                        onClick={() => handleDelete(playlist.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                  <CardContent className="p-4">
                    <h3 className="font-semibold text-stone-900 dark:text-white truncate">{playlist.name}</h3>
                    <p className="text-sm text-stone-500 dark:text-stone-400">
                      {getPlaylistTrackCount(playlist)} שירים
                    </p>
                    {playlist.description && (
                      <p className="text-xs text-stone-400 dark:text-stone-500 mt-1 line-clamp-2">
                        {playlist.description}
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* AI Search */}
        <TabsContent value="ai" className="space-y-6">
          <Card className="border-0 shadow-lg dark:bg-stone-900">
            <CardContent className="p-6 space-y-4" dir="rtl">
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="w-5 h-5 text-amber-500" />
                <h3 className="font-semibold text-stone-900 dark:text-white">חיפוש חכם באמצעות AI</h3>
              </div>
              <p className="text-sm text-stone-600 dark:text-stone-400">
                שאל שאלות כמו: "איזה תקליטים מתאימים למסיבה?", "תן לי רוק משנות ה-70", "מה יש לי בז'אז?"
              </p>
              
              <div className="flex gap-2">
                <Input
                  placeholder="מה תרצה לחפש?"
                  value={aiQuery}
                  onChange={(e) => setAiQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAiSearch()}
                  className="flex-1"
                />
                <Button onClick={handleAiSearch} disabled={isAiSearching} className="gap-2">
                  {isAiSearching ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  חפש
                </Button>
              </div>

              {aiResults && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-6 p-4 bg-amber-50 dark:bg-stone-800 rounded-lg border border-amber-200 dark:border-stone-700"
                >
                  <p className="text-stone-800 dark:text-stone-200 mb-4 whitespace-pre-wrap">{aiResults.recommendation}</p>
                  
                  {aiResults.record_ids && aiResults.record_ids.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="font-semibold text-stone-900 dark:text-white">תקליטים מומלצים:</h4>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        {aiResults.record_ids.map(id => {
                          const record = records.find(r => r.id === id);
                          if (!record) return null;
                          return (
                            <RecordCard key={record.id} record={record} onClick={handleRecordClick} />
                          );
                        })}
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <RecordDetails
        record={selectedRecord}
        open={showDetails}
        onClose={() => setShowDetails(false)}
        onEdit={handleEditRecord}
        onDelete={handleDeleteRecord}
      />

      <AddToPlaylistDialog
        record={addToPlaylistRecord}
        open={!!addToPlaylistRecord}
        onClose={() => setAddToPlaylistRecord(null)}
      />

      {/* Playlist Editor Dialog */}
      <Dialog open={showEditor} onOpenChange={(open) => {
        setShowEditor(open);
        if (!open) setEditingPlaylist(null);
      }}>
        <DialogContent className="max-w-5xl p-0 max-h-[90vh] overflow-y-auto">
          <PlaylistEditorV2
            playlist={editingPlaylist}
            onClose={() => {
              setShowEditor(false);
              setEditingPlaylist(null);
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Record Editor Dialog */}
      <Dialog open={showRecordEditor} onOpenChange={(open) => {
        setShowRecordEditor(open);
        if (!open) setEditingRecord(null);
      }}>
        <DialogContent className="max-w-2xl p-0 max-h-[90vh] overflow-y-auto">
          <RecordForm
            initialData={editingRecord}
            onSave={async (data) => {
              if (editingRecord?.id) {
                const cleanData = {
                  ...data,
                  bpm: data.bpm ? parseInt(data.bpm) : null,
                  year: data.year ? parseInt(data.year) : null,
                };
                await base44.entities.Record.update(editingRecord.id, cleanData);
              }
              queryClient.invalidateQueries({ queryKey: ['records'] });
              setShowRecordEditor(false);
              setEditingRecord(null);
            }}
            onCancel={() => {
              setShowRecordEditor(false);
              setEditingRecord(null);
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Playlist Viewer Dialog */}
      <Dialog open={showViewer} onOpenChange={(open) => {
        setShowViewer(open);
        if (!open) setViewingPlaylist(null);
      }}>
        <DialogContent className="max-w-3xl p-0 max-h-[90vh] overflow-hidden">
          <PlaylistViewer
            playlist={viewingPlaylist}
            onClose={() => {
              setShowViewer(false);
              setViewingPlaylist(null);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
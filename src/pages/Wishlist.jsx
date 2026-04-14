import React, { useState } from 'react';
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { usePullToRefresh } from "@/components/usePullToRefresh";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Heart, Plus, Loader2, MoveRight, Download, Search as SearchIcon } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import RecordCard from "@/components/records/RecordCard";
import RecordDetails from "@/components/records/RecordDetails";
import RecordForm from "@/components/records/RecordForm";
import RecordScanner from "@/components/records/RecordScanner";
import SpotifySearch from "@/components/spotify/SpotifySearch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function Wishlist() {
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [scannedData, setScannedData] = useState(null);
  const [importing, setImporting] = useState(false);
  const [showSpotifySearch, setShowSpotifySearch] = useState(false);
  
  const queryClient = useQueryClient();
  const refreshing = usePullToRefresh([['wishlist']]);

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
  });

  const { data: records = [], isLoading } = useQuery({
    queryKey: ['wishlist'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Record.filter({ created_by: user.email, in_collection: false }, '-created_date');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Record.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      queryClient.invalidateQueries({ queryKey: ['records'] });
      setShowDetails(false);
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Record.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      queryClient.invalidateQueries({ queryKey: ['records'] });
      setShowDetails(false);
    }
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Record.create({ ...data, in_collection: false }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      queryClient.invalidateQueries({ queryKey: ['records'] });
      setShowForm(false);
      setShowScanner(false);
      setScannedData(null);
    }
  });

  const handleRecordClick = (record) => {
    setSelectedRecord(record);
    setShowDetails(true);
  };

  const handleEdit = (record) => {
    setScannedData(record);
    setShowDetails(false);
    setShowForm(true);
  };

  const handleAddToCollection = (record) => {
    updateMutation.mutate({ 
      id: record.id, 
      data: { ...record, in_collection: true } 
    });
  };

  const handleScanned = (data) => {
    setScannedData(data);
    setShowScanner(false);
    setShowForm(true);
  };

  const handleImportFromDiscogs = async () => {
    if (!user?.discogs_connected) {
      alert('נא להתחבר ל-Discogs בהגדרות');
      return;
    }
    setImporting(true);
    try {
      const { data } = await base44.functions.invoke('discogsImportWishlist');
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      alert(`יובאו ${data.imported} תקליטים מ-Discogs`);
    } catch (error) {
      alert('שגיאה בייבוא מ-Discogs: ' + error.message);
    }
    setImporting(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6" dir="rtl">
      {refreshing && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-white dark:bg-stone-900 shadow-lg rounded-full px-4 py-2">
          <Loader2 className="w-5 h-5 animate-spin text-stone-600 dark:text-stone-400" />
        </div>
      )}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-stone-900 dark:text-white flex items-center gap-3">
            <Heart className="w-8 h-8 text-amber-500" />
            רשימת משאלות
          </h1>
          <p className="text-stone-600 dark:text-stone-400 mt-1">
            תקליטים שאתה רוצה להוסיף לאוסף שלך
          </p>
        </div>
        <div className="flex gap-2">
          {user?.discogs_connected && (
            <Button 
              onClick={handleImportFromDiscogs} 
              variant="outline" 
              className="gap-2"
              disabled={importing}
            >
              {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              ייבא מ-Discogs
            </Button>
          )}
          {user?.spotify_connected && (
            <Button
              onClick={() => setShowSpotifySearch(true)}
              variant="outline"
              className="gap-2 bg-[#1DB954] hover:bg-[#1ed760] text-white border-0"
            >
              <SearchIcon className="w-4 h-4" />
              Spotify
            </Button>
          )}
          <Button onClick={() => setShowScanner(true)} variant="outline" className="gap-2">
            <Plus className="w-4 h-4" />
            סרוק תקליט
          </Button>
          <Button onClick={() => setShowForm(true)} className="gap-2 bg-amber-600 hover:bg-amber-700">
            <Plus className="w-4 h-4" />
            הוסף לרשימה
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-12 h-12 text-stone-400 dark:text-stone-600 animate-spin" />
        </div>
      ) : records.length === 0 ? (
        <Card className="border-0 shadow-md dark:bg-stone-900">
          <CardContent className="p-12 text-center">
            <Heart className="w-16 h-16 text-stone-300 dark:text-stone-600 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-stone-600 dark:text-stone-400 mb-2">
              רשימת המשאלות ריקה
            </h3>
            <p className="text-stone-500 dark:text-stone-500">
              התחל להוסיף תקליטים שאתה רוצה להשיג
            </p>
          </CardContent>
        </Card>
      ) : (
        <motion.div 
          className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4"
          layout
        >
          <AnimatePresence>
            {records.map(record => (
              <RecordCard 
                key={record.id} 
                record={record} 
                onClick={handleRecordClick}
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
        additionalActions={
          selectedRecord && (
            <Button 
              onClick={() => handleAddToCollection(selectedRecord)}
              className="gap-2 bg-green-600 hover:bg-green-700"
            >
              <MoveRight className="w-4 h-4" />
              העבר לאוסף
            </Button>
          )
        }
      />

      <Dialog open={showSpotifySearch} onOpenChange={setShowSpotifySearch}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <SearchIcon className="w-5 h-5" />
              חיפוש ב-Spotify – הוסף לרשימת משאלות
            </DialogTitle>
          </DialogHeader>
          <SpotifySearch
            onAddToCollection={(data) => {
              setScannedData({ ...data, in_collection: false });
              setShowSpotifySearch(false);
              setShowForm(true);
            }}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={showScanner} onOpenChange={setShowScanner}>
        <DialogContent className="max-w-md p-4">
          <RecordScanner onRecordIdentified={handleScanned} />
        </DialogContent>
      </Dialog>

      <Dialog open={showForm} onOpenChange={(open) => {
        setShowForm(open);
        if (!open) setScannedData(null);
      }}>
        <DialogContent className="max-w-2xl p-0 max-h-[90vh] overflow-y-auto">
          <RecordForm
            initialData={scannedData}
            onSave={(data) => createMutation.mutate(data)}
            onCancel={() => {
              setShowForm(false);
              setScannedData(null);
            }}
            isLoading={createMutation.isPending}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
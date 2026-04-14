import React, { useState } from 'react';
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Music, Loader2, Disc3 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import RecordCard from "@/components/records/RecordCard";
import RecordDetails from "@/components/records/RecordDetails";

export default function Artists() {
  const [selectedArtist, setSelectedArtist] = useState(null);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [showDetails, setShowDetails] = useState(false);

  const { data: records = [], isLoading } = useQuery({
    queryKey: ['records'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Record.filter({ created_by: user.email, in_collection: true }, '-created_date');
    },
  });

  // Group records by artist
  const artistsMap = records.reduce((acc, record) => {
    const artist = record.artist || 'לא ידוע';
    if (!acc[artist]) {
      acc[artist] = [];
    }
    acc[artist].push(record);
    return acc;
  }, {});

  const artists = Object.entries(artistsMap)
    .map(([name, records]) => ({ name, records, count: records.length }))
    .sort((a, b) => b.count - a.count);

  const handleRecordClick = (record) => {
    setSelectedRecord(record);
    setShowDetails(true);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6" dir="rtl">
      <div>
        <h1 className="text-3xl font-bold text-stone-900 dark:text-white flex items-center gap-3">
          <Music className="w-8 h-8 text-violet-500" />
          אמנים באוסף
        </h1>
        <p className="text-stone-600 dark:text-stone-400 mt-1">
          {artists.length} אמנים עם {records.length} תקליטים
        </p>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-12 h-12 text-stone-400 dark:text-stone-600 animate-spin" />
        </div>
      ) : artists.length === 0 ? (
        <Card className="border-0 shadow-md dark:bg-stone-900">
          <CardContent className="p-12 text-center">
            <Music className="w-16 h-16 text-stone-300 dark:text-stone-600 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-stone-600 dark:text-stone-400 mb-2">
              אין עדיין אמנים
            </h3>
            <p className="text-stone-500 dark:text-stone-500">
              התחל להוסיף תקליטים לאוסף שלך
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-8">
          {artists.map((artist, index) => (
            <motion.div
              key={artist.name}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <div className="mb-4">
                <h2 className="text-2xl font-bold text-stone-900 dark:text-white">{artist.name}</h2>
                <p className="text-sm text-stone-500 dark:text-stone-400">{artist.count} תקליטים</p>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
                <AnimatePresence>
                  {artist.records.map(record => (
                    <RecordCard 
                      key={record.id} 
                      record={record} 
                      onClick={handleRecordClick}
                    />
                  ))}
                </AnimatePresence>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      <RecordDetails
        record={selectedRecord}
        open={showDetails}
        onClose={() => setShowDetails(false)}
        onEdit={() => {}}
        onDelete={() => {}}
      />
    </div>
  );
}
import React, { useState, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Camera, Upload, Loader2, Disc3, Sparkles, Link } from "lucide-react";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import { motion, AnimatePresence } from "framer-motion";

export default function RecordScanner({ onRecordIdentified }) {
  const [isScanning, setIsScanning] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [spotifyUrl, setSpotifyUrl] = useState('');
  const [importingSpotify, setImportingSpotify] = useState(false);
  const fileInputRef = useRef(null);

  const importFromSpotify = async () => {
    if (!spotifyUrl.trim()) return;
    setImportingSpotify(true);
    try {
      const res = await base44.functions.invoke('spotifyImportAlbum', { spotify_url: spotifyUrl.trim() });
      if (res.data?.title) {
        onRecordIdentified(res.data);
        setSpotifyUrl('');
      } else {
        alert('לא נמצא אלבום בקישור זה');
      }
    } catch (e) {
      alert('שגיאה: ' + e.message);
    }
    setImportingSpotify(false);
  };

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Show preview
    const reader = new FileReader();
    reader.onload = (e) => setPreviewImage(e.target.result);
    reader.readAsDataURL(file);

    setIsScanning(true);

    // Upload file first
    const { file_url } = await base44.integrations.Core.UploadFile({ file });

    // Use AI to identify the record with better track extraction
    const result = await base44.integrations.Core.InvokeLLM({
      prompt: `זהה את האלבום בתמונה. חלץ את רשימת השירים בדייקנות מהכיתוב בתמונה (על הגב, על הכיסוי, או כל טקסט שרואים). 
      
      חשוב: עבור כל שיר, הוצא בדייקנות:
      - מספר הרצועה (כמו שכתוב בתמונה)
      - כותרת השיר בדייקנות מלאה
      - משך בדקות:שניות (אם כתוב בתמונה, זה חשוב!)
      - צד (A או B עבור תקליטים, זהה מהכיתוב)
      
      אם אתה רואה את רשימת השירים בתמונה - היא חייבת להיות מדויקת 100%.`,
      file_urls: [file_url],
      add_context_from_internet: true,
      response_json_schema: {
        type: "object",
        properties: {
          title: { type: "string" },
          artist: { type: "string" },
          year: { type: "number" },
          genre: { 
            type: "string", 
            enum: ["רוק", "פופ", "ג'אז", "קלאסי", "היפ-הופ", "אלקטרוני", "ישראלי", "עולמי", "סול/פאנק", "מטאל", "אינדי", "אחר"]
          },
          format: { 
            type: "string", 
            enum: ["תקליט", "CD", "קלטת"]
          },
          label: { type: "string" },
          tracks: {
            type: "array",
            items: {
              type: "object",
              properties: {
                number: { type: "number" },
                title: { type: "string" },
                duration: { type: "string" },
                side: { type: "string" }
              }
            }
          }
        }
      }
    });

    // If no tracks from image, try Discogs as fallback
    let tracks = result?.tracks || [];
    let discogs_data = {};
    
    if (!tracks || tracks.length === 0) {
      if (result?.title && result?.artist) {
        try {
          const discogsResponse = await base44.functions.invoke('getDiscogsRelease', {
            title: result.title,
            artist: result.artist
          });
          tracks = discogsResponse.data?.tracks || [];
          if (discogsResponse.data?.discogs_url) {
            discogs_data.discogs_url = discogsResponse.data.discogs_url;
            discogs_data.discogs_id = discogsResponse.data.discogs_id;
          }
        } catch (error) {
          console.error('Error fetching Discogs data:', error);
        }
      }
    }

    setIsScanning(false);

    if (result && result.title) {
      onRecordIdentified({
        ...result,
        ...discogs_data,
        tracks,
        cover_image: file_url
      });
    } else {
      onRecordIdentified({
        cover_image: file_url,
        title: "",
        artist: "",
        tracks: []
      });
    }
  };

  return (
    <Card className="border-2 border-dashed border-stone-300 bg-gradient-to-br from-stone-50 to-stone-100">
      <CardHeader className="text-center pb-2">
        <CardTitle className="flex items-center justify-center gap-2 text-stone-700">
          <Sparkles className="w-5 h-5 text-amber-500" />
          זיהוי תקליט חכם
        </CardTitle>
      </CardHeader>
      <CardContent className="text-center">
        <AnimatePresence mode="wait">
          {isScanning ? (
            <motion.div
              key="scanning"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="py-8"
            >
              <div className="relative mx-auto w-24 h-24">
                <Disc3 className="w-24 h-24 text-stone-400 animate-spin" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
                </div>
              </div>
              <p className="mt-4 text-stone-600">מזהה את התקליט...</p>
            </motion.div>
          ) : previewImage ? (
            <motion.div
              key="preview"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="py-4"
            >
              <img 
                src={previewImage} 
                alt="תצוגה מקדימה" 
                className="max-h-48 mx-auto rounded-lg shadow-lg"
              />
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => {
                  setPreviewImage(null);
                  fileInputRef.current.value = "";
                }}
              >
                צלם שוב
              </Button>
            </motion.div>
          ) : (
            <motion.div
              key="upload"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="py-8"
            >
              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                capture="environment"
                onChange={handleFileSelect}
                className="hidden"
              />
              
              <div className="space-y-4">
                <Button
                  size="lg"
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-stone-900 hover:bg-stone-800 text-white gap-2"
                >
                  <Camera className="w-5 h-5" />
                  צלם תקליט
                </Button>
                
                <p className="text-stone-500 text-sm">
                  או גרור תמונה לכאן
                </p>
                
                <Button
                  variant="outline"
                  onClick={() => {
                    const input = document.createElement('input');
                    input.type = 'file';
                    input.accept = 'image/*';
                    input.onchange = handleFileSelect;
                    input.click();
                  }}
                  className="gap-2"
                >
                  <Upload className="w-4 h-4" />
                  העלה מהמכשיר
                </Button>

                <div className="border-t border-stone-200 pt-3 space-y-2">
                  <p className="text-stone-500 text-sm flex items-center justify-center gap-1.5">
                    <Link className="w-4 h-4 text-green-500" />
                    או ייבא מקישור Spotify
                  </p>
                  <div className="flex gap-2">
                    <Input
                      value={spotifyUrl}
                      onChange={(e) => setSpotifyUrl(e.target.value)}
                      placeholder="https://open.spotify.com/album/..."
                      className="text-sm"
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); importFromSpotify(); }}}
                    />
                    <Button
                      type="button"
                      onClick={importFromSpotify}
                      disabled={importingSpotify || !spotifyUrl.trim()}
                      className="bg-green-600 hover:bg-green-700 text-white shrink-0"
                      size="sm"
                    >
                      {importingSpotify ? <Loader2 className="w-4 h-4 animate-spin" /> : 'ייבא'}
                    </Button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}
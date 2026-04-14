import React from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Disc3, Calendar, Music, ExternalLink, Star } from "lucide-react";
import { motion } from "framer-motion";
import { base44 } from "@/api/base44Client";

function StarRating({ rating, recordId, onRated }) {
  const [hovered, setHovered] = React.useState(0);

  const handleRate = async (e, star) => {
    e.stopPropagation();
    await base44.entities.Record.update(recordId, { rating: star });
    if (onRated) onRated(recordId, star);
  };

  return (
    <div className="flex items-center gap-0.5" onClick={e => e.stopPropagation()}>
      {[1,2,3,4,5].map(star => (
        <Star
          key={star}
          className={`w-3.5 h-3.5 cursor-pointer transition-colors ${
            star <= (hovered || rating)
              ? 'fill-amber-400 text-amber-400'
              : 'text-stone-300'
          }`}
          onMouseEnter={() => setHovered(star)}
          onMouseLeave={() => setHovered(0)}
          onClick={(e) => handleRate(e, star)}
        />
      ))}
    </div>
  );
}

const genreColors = {
  "רוק": "bg-red-100 text-red-800",
  "פופ": "bg-pink-100 text-pink-800",
  "ג'אז": "bg-amber-100 text-amber-800",
  "קלאסי": "bg-violet-100 text-violet-800",
  "היפ-הופ": "bg-orange-100 text-orange-800",
  "אלקטרוני": "bg-cyan-100 text-cyan-800",
  "ישראלי": "bg-blue-100 text-blue-800",
  "עולמי": "bg-green-100 text-green-800",
  "סול/פאנק": "bg-yellow-100 text-yellow-800",
  "מטאל": "bg-slate-100 text-slate-800",
  "אינדי": "bg-purple-100 text-purple-800",
  "אחר": "bg-gray-100 text-gray-800"
};

const formatIcons = {
  "תקליט": "🎵",
  "CD": "💿",
  "קלטת": "📼"
};

export default function RecordCard({ record, onClick, onLongPress, onRated, compact = false }) {
  const [localRating, setLocalRating] = React.useState(record.rating || 0);
  const [pressTimer, setPressTimer] = React.useState(null);

  const handleRated = (id, star) => {
    setLocalRating(star);
    if (onRated) onRated(id, star);
  };

  const handleTouchStart = (e) => {
    const timer = setTimeout(() => {
      if (onLongPress) {
        e.preventDefault();
        onLongPress(record);
      }
    }, 500);
    setPressTimer(timer);
  };

  const handleTouchEnd = () => {
    if (pressTimer) {
      clearTimeout(pressTimer);
      setPressTimer(null);
    }
  };

  const handleMouseDown = (e) => {
    const timer = setTimeout(() => {
      if (onLongPress) {
        onLongPress(record);
      }
    }, 500);
    setPressTimer(timer);
  };

  const handleMouseUp = () => {
    if (pressTimer) {
      clearTimeout(pressTimer);
      setPressTimer(null);
    }
  };

  if (compact) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        whileHover={{ y: -2 }}
        transition={{ duration: 0.2 }}
      >
        <Card 
          className="group cursor-pointer overflow-hidden bg-white border-0 shadow-sm hover:shadow-md transition-all duration-200"
          onClick={() => onClick(record)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onMouseDown={handleMouseDown}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          <div className="relative aspect-square overflow-hidden bg-gradient-to-br from-stone-100 to-stone-200">
            {record.cover_image ? (
              <img 
                src={record.cover_image} 
                alt={record.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Disc3 className="w-8 h-8 text-stone-300" />
              </div>
            )}
            {!record.in_collection && (
              <div className="absolute top-1 right-1">
                <div className="w-2 h-2 bg-amber-500 rounded-full"></div>
              </div>
            )}
          </div>
          
          <CardContent className="p-2">
            <h3 className="font-semibold text-xs text-stone-900 truncate">
              {record.title}
            </h3>
            <p className="text-stone-600 text-[10px] truncate">{record.artist}</p>
            <div className="flex items-center gap-1 flex-wrap mt-1">
              {record.record_number && <span className="text-[9px] text-stone-400 font-mono">#{record.record_number}</span>}
              {record.speed && <span className="text-[9px] bg-stone-800 text-white px-1 py-0.5 rounded font-mono">{record.speed} RPM</span>}
              {record.bpm && <span className="text-[9px] text-indigo-600 font-medium">{record.bpm} BPM</span>}
            </div>
            <div className="mt-1">
              <StarRating rating={localRating} recordId={record.id} onRated={handleRated} />
            </div>
          </CardContent>
        </Card>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
    >
      <Card 
        className="group cursor-pointer overflow-hidden bg-white border-0 shadow-md hover:shadow-xl transition-all duration-300"
        onClick={() => onClick(record)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <div className="relative aspect-square overflow-hidden bg-gradient-to-br from-stone-100 to-stone-200">
          {record.cover_image ? (
            <img 
              src={record.cover_image} 
              alt={record.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Disc3 className="w-20 h-20 text-stone-300 group-hover:rotate-180 transition-transform duration-700" />
            </div>
          )}
          
          {/* Format Badge */}
          <div className="absolute top-3 left-3">
            <span className="text-2xl">{formatIcons[record.format] || "🎵"}</span>
          </div>
          
          {/* Wishlist indicator */}
          {!record.in_collection && (
            <div className="absolute top-3 right-3">
              <Badge className="bg-amber-500 text-white border-0">
                רשימת משאלות
              </Badge>
            </div>
          )}
          
          {/* Spotify Link */}
          {record.spotify_url && (
            <a
              href={record.spotify_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="absolute bottom-3 right-3 bg-[#1DB954] text-white p-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300 hover:bg-[#1ed760]"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
        </div>
        
        <CardContent className="p-4 text-right">
          <h3 className="font-bold text-lg text-stone-900 truncate mb-1">
            {record.title}
          </h3>
          <p className="text-stone-600 text-sm mb-3 flex items-center justify-end gap-1">
            <Music className="w-3 h-3" />
            {record.artist}
          </p>
          
          <div className="flex items-center justify-between">
            {record.genre && (
              <Badge variant="secondary" className={`${genreColors[record.genre] || genreColors["אחר"]} border-0 text-xs`}>
                {record.genre}
              </Badge>
            )}
            {record.year && (
              <span className="text-xs text-stone-400 flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {record.year}
              </span>
            )}
          </div>
          <div className="mt-2">
            <StarRating rating={localRating} recordId={record.id} onRated={handleRated} />
          </div>
          {(record.speed || record.bpm || record.record_number) && (
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              {record.record_number && (
                <span className="text-xs text-stone-500 font-mono">#{record.record_number}</span>
              )}
              {record.speed && (
                <span className="text-xs bg-stone-800 text-white px-1.5 py-0.5 rounded font-mono">
                  {record.speed} RPM
                </span>
              )}
              {record.bpm && (
                <span className="text-xs text-indigo-600 font-medium">
                  {record.bpm} BPM
                </span>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
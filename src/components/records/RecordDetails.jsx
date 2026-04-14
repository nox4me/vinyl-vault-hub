import React from 'react';
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Disc3, Calendar, Music, Tag, Building, Hash, Edit, Trash2, ExternalLink, Heart, Check, ListMusic, Clock, Youtube, Plus, Star, ArrowRight, Gauge, FileText } from "lucide-react";
import DiscogsInfo from "./DiscogsInfo";
import AddTrackToPlaylistDialog from "./AddTrackToPlaylistDialog";
import { base44 } from "@/api/base44Client";

const genreColors = {
  "רוק": "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
  "פופ": "bg-pink-100 text-pink-800 dark:bg-pink-900/40 dark:text-pink-300",
  "ג'אז": "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  "קלאסי": "bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-300",
  "היפ-הופ": "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300",
  "אלקטרוני": "bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-300",
  "ישראלי": "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  "עולמי": "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
  "סול/פאנק": "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300",
  "מטאל": "bg-slate-100 text-slate-800 dark:bg-slate-900/40 dark:text-slate-300",
  "אינדי": "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300",
  "אחר": "bg-gray-100 text-gray-800 dark:bg-gray-900/40 dark:text-gray-300"
};

const conditionColors = {
  "מצוין": "bg-green-100 text-green-800",
  "טוב מאוד": "bg-emerald-100 text-emerald-800",
  "טוב": "bg-yellow-100 text-yellow-800",
  "סביר": "bg-orange-100 text-orange-800",
  "לשיפוץ": "bg-red-100 text-red-800"
};

function StarRating({ rating, recordId, onUpdate }) {
  const [hovered, setHovered] = React.useState(0);
  const [current, setCurrent] = React.useState(rating || 0);

  const handleClick = async (val) => {
    setCurrent(val);
    await base44.entities.Record.update(recordId, { rating: val });
    if (onUpdate) onUpdate(val);
  };

  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map(s => (
        <button
          key={s}
          onMouseEnter={() => setHovered(s)}
          onMouseLeave={() => setHovered(0)}
          onClick={() => handleClick(s)}
          className="transition-transform hover:scale-110"
        >
          <Star
            className={`w-5 h-5 transition-colors ${
              s <= (hovered || current)
                ? 'text-amber-400 fill-amber-400'
                : 'text-stone-300 dark:text-stone-600'
            }`}
          />
        </button>
      ))}
    </div>
  );
}

function buildAlbumSearchQuery(record) {
  const isVarious = !record.artist || record.artist.toLowerCase().includes('various');
  return isVarious ? record.title : `${record.title}`;
}

export default function RecordDetails({ record, open, onClose, onEdit, onDelete }) {
  const [selectedTrack, setSelectedTrack] = React.useState(null);
  const [showAddToPlaylist, setShowAddToPlaylist] = React.useState(false);

  if (!record) return null;

  const isVarious = !record.artist || record.artist.toLowerCase().includes('various');
  const albumSearchQuery = isVarious ? record.title : `${record.artist} ${record.title}`;
  const spotifySearchUrl = record.spotify_url
    ? record.spotify_url
    : `https://open.spotify.com/search/${encodeURIComponent(albumSearchQuery)}`;
  const youtubeSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(albumSearchQuery)}`;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent
        className="w-full max-w-lg p-0 gap-0 overflow-hidden [&>button]:hidden"
        style={{ maxHeight: '100dvh', height: '100dvh', borderRadius: 0 }}
        dir="rtl"
      >
        <div className="flex flex-col h-full overflow-hidden sm:rounded-2xl sm:max-h-[92vh]">

          {/* Hero Cover */}
          <div className="relative flex-shrink-0" style={{ height: '45vw', minHeight: 180, maxHeight: 280 }}>
            {record.cover_image ? (
              <>
                {/* Blurred background */}
                <div
                  className="absolute inset-0 bg-cover bg-center scale-110 blur-md opacity-60"
                  style={{ backgroundImage: `url(${record.cover_image})` }}
                />
                <div className="absolute inset-0 bg-black/30" />
                {/* Centered cover art */}
                <img
                  src={record.cover_image}
                  alt={record.title}
                  className="relative z-10 h-full mx-auto object-contain drop-shadow-2xl"
                  style={{ maxWidth: '60%' }}
                />
              </>
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-stone-800 to-stone-900 flex items-center justify-center">
                <Disc3 className="w-20 h-20 text-stone-500" />
              </div>
            )}

            {/* Back button */}
            <button
              onClick={onClose}
              className="absolute top-3 left-3 z-20 bg-black/50 hover:bg-black/70 text-white rounded-full p-2 transition-colors backdrop-blur-sm"
            >
              <ArrowRight className="w-4 h-4" />
            </button>

            {/* Collection badge */}
            <div className="absolute top-3 right-3 z-20">
              <Badge className={`${record.in_collection ? 'bg-green-500' : 'bg-amber-500'} text-white shadow-lg`}>
                {record.in_collection ? (
                  <><Check className="w-3 h-3 ml-1" /> באוסף</>
                ) : (
                  <><Heart className="w-3 h-3 ml-1" /> ברשימת משאלות</>
                )}
              </Badge>
            </div>

            {/* RPM badge - prominent at bottom */}
            {record.speed && (
              <div className="absolute bottom-3 left-3 z-20">
                <div className="flex items-center gap-1.5 bg-black/70 backdrop-blur-sm text-white rounded-full px-3 py-1.5 text-sm font-bold shadow-lg">
                  <Gauge className="w-4 h-4 text-amber-400" />
                  <span className="text-amber-300">{record.speed}</span>
                  <span className="text-white/70 text-xs">RPM</span>
                </div>
              </div>
            )}

            {/* Format badge */}
            {record.format && (
              <div className="absolute bottom-3 right-3 z-20">
                <div className="bg-black/70 backdrop-blur-sm text-white/90 rounded-full px-3 py-1.5 text-xs font-medium shadow-lg">
                  {record.format}
                </div>
              </div>
            )}
          </div>

          {/* Scrollable Content */}
          <div className="flex-1 overflow-y-auto bg-white dark:bg-stone-900">

            {/* Title Section */}
            <div className="px-5 pt-4 pb-3 border-b border-stone-100 dark:border-stone-800">
              <h2 className="text-lg font-bold text-stone-900 dark:text-white leading-tight">{record.title}</h2>
              <p className="text-sm text-stone-500 dark:text-stone-400 flex items-center gap-1.5 mt-0.5">
                <Music className="w-4 h-4 flex-shrink-0" />
                {record.artist}
              </p>

              {/* Star Rating - always shown */}
              <div className="mt-2">
                <StarRating rating={record.rating} recordId={record.id} />
              </div>
            </div>

            {/* Metadata Cards */}
            <div className="px-5 py-3 grid grid-cols-2 gap-2">
              {record.year && (
                <div className="flex items-center gap-2 bg-stone-50 dark:bg-stone-800/60 rounded-xl px-3 py-2">
                  <Calendar className="w-4 h-4 text-stone-400 flex-shrink-0" />
                  <span className="text-sm text-stone-700 dark:text-stone-200 font-medium">{record.year}</span>
                </div>
              )}
              {record.speed && (
                <div className="flex items-center gap-2 bg-amber-50 dark:bg-amber-900/20 rounded-xl px-3 py-2">
                  <Gauge className="w-4 h-4 text-amber-500 flex-shrink-0" />
                  <span className="text-sm text-amber-700 dark:text-amber-300 font-bold">{record.speed} RPM</span>
                </div>
              )}
              {record.bpm && (
                <div className="flex items-center gap-2 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl px-3 py-2">
                  <span className="text-xs font-bold text-indigo-500">BPM</span>
                  <span className="text-sm text-indigo-700 dark:text-indigo-300 font-bold">{record.bpm}</span>
                </div>
              )}
              {record.record_number && (
                <div className="flex items-center gap-2 bg-stone-50 dark:bg-stone-800/60 rounded-xl px-3 py-2">
                  <Hash className="w-4 h-4 text-stone-400 flex-shrink-0" />
                  <span className="text-sm text-stone-700 dark:text-stone-200 font-mono font-bold">#{record.record_number}</span>
                </div>
              )}
              {record.label && (
                <div className="flex items-center gap-2 bg-stone-50 dark:bg-stone-800/60 rounded-xl px-3 py-2">
                  <Building className="w-4 h-4 text-stone-400 flex-shrink-0" />
                  <span className="text-sm text-stone-700 dark:text-stone-200 truncate">{record.label}</span>
                </div>
              )}
              {record.catalog_number && (
                <div className="flex items-center gap-2 bg-stone-50 dark:bg-stone-800/60 rounded-xl px-3 py-2">
                  <Hash className="w-4 h-4 text-stone-400 flex-shrink-0" />
                  <span className="text-sm text-stone-700 dark:text-stone-200">{record.catalog_number}</span>
                </div>
              )}
            </div>

            {/* Badges */}
            <div className="px-5 pb-3 flex flex-wrap gap-1.5">
              {record.genre && (
                <Badge className={`${genreColors[record.genre] || genreColors["אחר"]} border-0 text-xs`}>
                  <Tag className="w-3 h-3 ml-1" />{record.genre}
                </Badge>
              )}
              {record.condition && (
                <Badge className={`${conditionColors[record.condition]} border-0 text-xs`}>
                  {record.condition}
                </Badge>
              )}
              {record.tags && record.tags.map(tag => (
                <span key={tag} className="bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 text-xs px-2 py-0.5 rounded-full">
                  #{tag}
                </span>
              ))}
            </div>

            {/* Tracklist */}
            {record.tracks && record.tracks.length > 0 && (
              <div className="px-5 pb-3">
                <h3 className="font-semibold text-stone-800 dark:text-stone-200 flex items-center gap-1.5 text-sm mb-2">
                  <ListMusic className="w-4 h-4" />
                  רשימת שירים ({record.tracks.length})
                </h3>
                <div className="rounded-xl overflow-hidden border border-stone-100 dark:border-stone-800">
                  {record.tracks.map((track, index) => (
                    <div key={index} className={`flex items-center gap-2 px-3 py-2.5 ${index % 2 === 0 ? 'bg-stone-50 dark:bg-stone-800/30' : 'bg-white dark:bg-stone-900'} border-b border-stone-100 dark:border-stone-800 last:border-0`}>
                      <span className="text-stone-400 text-xs w-5 flex-shrink-0 font-mono">{track.number || index + 1}.</span>
                      {track.side && (
                        <span className="text-xs font-bold text-stone-400 bg-stone-100 dark:bg-stone-700 px-1.5 rounded flex-shrink-0">{track.side}</span>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="text-stone-800 dark:text-stone-100 text-sm font-medium truncate">{track.title}</div>
                        {track.artist && track.artist !== record.artist && (
                          <div className="text-stone-500 text-xs truncate">{track.artist}</div>
                        )}
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          {track.duration && (
                            <span className="text-stone-400 text-xs flex items-center gap-0.5">
                              <Clock className="w-3 h-3" />{track.duration}
                            </span>
                          )}
                          {track.bpm && (
                            <span className="text-xs text-indigo-500 font-medium">{track.bpm} BPM</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          onClick={() => { setSelectedTrack(track); setShowAddToPlaylist(true); }}
                          className="p-1 hover:bg-blue-100 dark:hover:bg-blue-900/40 rounded-lg transition-colors"
                          title="הוסף לפלייליסט"
                        >
                          <Plus className="w-3.5 h-3.5 text-blue-500" />
                        </button>
                        {/* Track search: use track artist (or record artist for non-various) + track title */}
                        <a
                          href={`https://open.spotify.com/search/${encodeURIComponent((track.artist || (isVarious ? '' : record.artist + ' ')) + track.title)}`}
                          target="_blank" rel="noopener noreferrer"
                          className="p-1 hover:bg-green-100 dark:hover:bg-green-900/40 rounded-lg transition-colors"
                          title="Spotify"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-green-500" />
                        </a>
                        <a
                          href={`https://www.youtube.com/results?search_query=${encodeURIComponent((track.artist || (isVarious ? '' : record.artist + ' ')) + track.title)}`}
                          target="_blank" rel="noopener noreferrer"
                          className="p-1 hover:bg-red-100 dark:hover:bg-red-900/40 rounded-lg transition-colors"
                          title="YouTube"
                        >
                          <Youtube className="w-3.5 h-3.5 text-red-500" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Notes */}
            {record.notes && (
              <div className="px-5 pb-3">
                <div className="p-3 bg-amber-50 dark:bg-amber-900/10 border border-amber-100 dark:border-amber-800/30 rounded-xl">
                  <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400 text-xs font-medium mb-1">
                    <FileText className="w-3.5 h-3.5" /> הערות
                  </div>
                  <p className="text-stone-600 dark:text-stone-300 text-sm">{record.notes}</p>
                </div>
              </div>
            )}

            {/* External Links */}
            <div className="px-5 pb-3 flex gap-2 flex-wrap">
              <a
                href={spotifySearchUrl}
                target="_blank" rel="noopener noreferrer"
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 bg-[#1DB954] text-white rounded-xl hover:bg-[#1ed760] transition-colors text-sm font-semibold shadow-sm"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {record.spotify_url ? 'Spotify' : 'חפש ב-Spotify'}
              </a>
              <a
                href={youtubeSearchUrl}
                target="_blank" rel="noopener noreferrer"
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 bg-[#FF0000] text-white rounded-xl hover:bg-[#cc0000] transition-colors text-sm font-semibold shadow-sm"
              >
                <Youtube className="w-3.5 h-3.5" /> חפש ב-YouTube
              </a>
              <div className="w-full">
                <DiscogsInfo record={record} compact />
              </div>
            </div>

            {/* Actions */}
            <div className="px-5 pb-6 flex gap-2">
              <Button
                variant="outline"
                className="flex-1 gap-1.5 h-10 text-sm rounded-xl"
                onClick={() => { onClose(); onEdit(record); }}
              >
                <Edit className="w-4 h-4" /> ערוך
              </Button>
              <Button
                variant="outline"
                className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 gap-1.5 h-10 text-sm rounded-xl"
                onClick={() => { if (confirm("האם למחוק את התקליט?")) { onDelete(record.id); onClose(); } }}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>

      <AddTrackToPlaylistDialog
        record={record}
        track={selectedTrack}
        open={showAddToPlaylist}
        onClose={() => { setShowAddToPlaylist(false); setSelectedTrack(null); }}
      />
    </Dialog>
  );
}
import React, { useState, useMemo } from 'react';
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Music2, Disc3, Play, Pause, X, Clock, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function LivePlaylistView({ playlist, onClose }) {
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playedTracks, setPlayedTracks] = useState(new Set());
  const [elapsedTime, setElapsedTime] = useState(0);

  const { data: records = [] } = useQuery({
    queryKey: ['records'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Record.filter({ created_by: user.email });
    },
  });

  // Get all tracks in playlist
  const allTracks = useMemo(() => {
    if (!playlist?.track_ids || playlist.track_ids.length === 0) return [];
    
    return playlist.track_ids
      .map(trackId => {
        const [recordId, trackNumber] = trackId.split('_');
        const record = records.find(r => r.id === recordId);
        if (!record?.tracks) return null;
        const track = record.tracks.find(t => t.number === parseInt(trackNumber));
        if (!track) return null;
        return {
          trackId,
          ...track,
          recordId,
          recordTitle: record.title,
          recordArtist: record.artist,
          recordCover: record.cover_image
        };
      })
      .filter(Boolean);
  }, [playlist, records]);

  // Calculate total duration
  const totalDuration = useMemo(() => {
    let totalSeconds = 0;
    allTracks.forEach(track => {
      if (track.duration) {
        const parts = track.duration.split(':');
        if (parts.length === 2) {
          totalSeconds += parseInt(parts[0]) * 60 + parseInt(parts[1]);
        }
      }
    });
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }, [allTracks]);

  const currentTrack = allTracks[currentTrackIndex];
  const isCurrentTrackPlayed = playedTracks.has(currentTrackIndex);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleMarkAsPlayed = () => {
    const newPlayed = new Set(playedTracks);
    newPlayed.add(currentTrackIndex);
    setPlayedTracks(newPlayed);
    // Auto-advance to next track
    if (currentTrackIndex < allTracks.length - 1) {
      setCurrentTrackIndex(currentTrackIndex + 1);
      setElapsedTime(0);
    }
  };

  const handlePrevTrack = () => {
    if (currentTrackIndex > 0) {
      setCurrentTrackIndex(currentTrackIndex - 1);
      setElapsedTime(0);
    }
  };

  const handleNextTrack = () => {
    if (currentTrackIndex < allTracks.length - 1) {
      setCurrentTrackIndex(currentTrackIndex + 1);
      setElapsedTime(0);
    }
  };

  if (!currentTrack) {
    return (
      <div className="fixed inset-0 bg-black/80 flex items-center justify-center" dir="rtl">
        <Card className="w-96 p-6 text-center">
          <p className="text-stone-500">אין שירים בפלייליסט</p>
          <Button variant="outline" onClick={onClose} className="mt-4">סגור</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-stone-900 via-stone-800 to-stone-900 flex items-center justify-center z-50" dir="rtl">
      <div className="w-full h-full max-w-md flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-stone-700">
          <div>
            <h2 className="text-lg font-bold text-white">{playlist.name}</h2>
            <p className="text-xs text-stone-400">
              שיר {currentTrackIndex + 1} מתוך {allTracks.length}
            </p>
          </div>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={onClose}
            className="text-stone-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Main content */}
        <div className="flex-1 flex flex-col items-center justify-center p-6 space-y-6">
          {/* Album Cover */}
          <div className="relative">
            <div className="w-48 h-48 rounded-2xl overflow-hidden shadow-2xl border-4 border-stone-700">
              {currentTrack.recordCover ? (
                <img src={currentTrack.recordCover} alt={currentTrack.recordTitle} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-purple-500 to-indigo-500 flex items-center justify-center">
                  <Disc3 className="w-24 h-24 text-white/50" />
                </div>
              )}
            </div>
            {isCurrentTrackPlayed && (
              <div className="absolute top-2 right-2 bg-green-500 rounded-full p-2">
                <Heart className="w-5 h-5 text-white fill-white" />
              </div>
            )}
          </div>

          {/* Track Info */}
          <div className="text-center space-y-2">
            <h3 className="text-2xl font-bold text-white">{currentTrack.title}</h3>
            <p className="text-stone-300 text-sm">{currentTrack.recordArtist}</p>
            <p className="text-stone-500 text-xs">{currentTrack.recordTitle}</p>
          </div>

          {/* BPM & Duration */}
          <div className="flex gap-4 text-sm">
            {currentTrack.bpm && (
              <div className="bg-stone-800 rounded-lg px-3 py-1 text-stone-300">
                <span className="font-mono font-bold">{currentTrack.bpm}</span> BPM
              </div>
            )}
            {currentTrack.duration && (
              <div className="bg-stone-800 rounded-lg px-3 py-1 text-stone-300 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                <span className="font-mono">{currentTrack.duration}</span>
              </div>
            )}
          </div>

          {/* Progress */}
          <div className="w-full space-y-2">
            <div className="bg-stone-700 rounded-full h-1">
              <div 
                className="bg-gradient-to-r from-purple-500 to-pink-500 h-1 rounded-full transition-all"
                style={{ width: `${(currentTrackIndex / allTracks.length) * 100}%` }}
              ></div>
            </div>
            <div className="flex justify-between text-xs text-stone-400">
              <span>{currentTrackIndex + 1} / {allTracks.length}</span>
              <span>{totalDuration}</span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-3">
            <Button 
              variant="outline"
              size="icon"
              onClick={handlePrevTrack}
              disabled={currentTrackIndex === 0}
              className="border-stone-600 hover:border-stone-500"
            >
              <span className="text-lg">⏮</span>
            </Button>

            <Button
              size="lg"
              onClick={() => setIsPlaying(!isPlaying)}
              className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 w-16 h-16 rounded-full flex items-center justify-center"
            >
              {isPlaying ? (
                <Pause className="w-6 h-6" />
              ) : (
                <Play className="w-6 h-6" />
              )}
            </Button>

            <Button 
              variant="outline"
              size="icon"
              onClick={handleNextTrack}
              disabled={currentTrackIndex === allTracks.length - 1}
              className="border-stone-600 hover:border-stone-500"
            >
              <span className="text-lg">⏭</span>
            </Button>
          </div>

          {/* Mark as Played Button */}
          <Button
            onClick={handleMarkAsPlayed}
            className={`w-full ${
              isCurrentTrackPlayed 
                ? 'bg-green-600 hover:bg-green-700' 
                : 'bg-stone-700 hover:bg-stone-600'
            }`}
          >
            <Heart className={`w-4 h-4 mr-2 ${isCurrentTrackPlayed ? 'fill-current' : ''}`} />
            {isCurrentTrackPlayed ? 'שיר הושמע' : 'סמן כהושמע'}
          </Button>
        </div>

        {/* Queue preview */}
        <div className="border-t border-stone-700 p-4 max-h-32 overflow-y-auto">
          <p className="text-xs text-stone-400 mb-2">הקרובים:</p>
          <div className="space-y-1">
            {allTracks.slice(currentTrackIndex + 1, currentTrackIndex + 4).map((track, idx) => (
              <div key={idx} className="text-xs text-stone-400 line-clamp-1">
                <span className="text-stone-500">{currentTrackIndex + idx + 2}.</span> {track.title}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
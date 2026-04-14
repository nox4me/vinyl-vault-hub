import React, { useState } from 'react';
import { base44 } from "@/api/base44Client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Search, Loader2, Plus, Disc3 } from "lucide-react";

export default function SpotifySearch({ onAddToCollection }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [loading, setLoading] = useState({});

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;

    setSearching(true);
    try {
      const { data } = await base44.functions.invoke('searchSpotify', { query });
      setResults(data.albums || []);
    } catch (error) {
      alert('שגיאה בחיפוש: ' + error.message);
    }
    setSearching(false);
  };

  const handleAddAlbum = async (album) => {
    setLoading({ ...loading, [album.id]: true });
    try {
      const { data } = await base44.functions.invoke('getSpotifyAlbumTracks', {
        album_id: album.id
      });

      // Add to collection AND Spotify playlist
      const { data: addedData } = await base44.functions.invoke('addToCollectionAndPlaylist', {
        title: album.title,
        artist: album.artist,
        year: album.year,
        cover_image: album.cover_image,
        spotify_url: album.spotify_url,
        tracks: data.tracks,
        spotify_track_ids: data.track_uris || []
      });

      if (addedData.playlist_url) {
        alert(`✅ התקליט הוסף לאוסף ופליילסט בספוטיפיי!`);
      } else {
        alert(`✅ התקליט הוסף לאוסף (לא הצליח להוסיף לפליילסט)`);
      }

      onAddToCollection({
        title: album.title,
        artist: album.artist,
        year: album.year,
        cover_image: album.cover_image,
        spotify_url: album.spotify_url,
        tracks: data.tracks
      });
    } catch (error) {
      alert('שגיאה בהוספת התקליט: ' + error.message);
    }
    setLoading({ ...loading, [album.id]: false });
  };

  return (
    <div className="space-y-4" dir="rtl">
      <form onSubmit={handleSearch} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="חפש אלבום או אמן..."
            className="pr-10"
          />
        </div>
        <Button type="submit" disabled={searching}>
          {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : 'חפש'}
        </Button>
      </form>

      <div className="max-h-[60vh] overflow-y-auto space-y-2">
        {results.map((album) => (
          <Card key={album.id} className="dark:bg-stone-900 dark:border-stone-800">
            <CardContent className="p-3">
              <div className="flex gap-3 items-start">
                {album.cover_image ? (
                  <img
                    src={album.cover_image}
                    alt={album.title}
                    className="w-16 h-16 rounded object-cover"
                  />
                ) : (
                  <div className="w-16 h-16 rounded bg-stone-100 dark:bg-stone-800 flex items-center justify-center">
                    <Disc3 className="w-8 h-8 text-stone-400" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-stone-900 dark:text-white truncate">
                    {album.title}
                  </h3>
                  <p className="text-sm text-stone-600 dark:text-stone-400 truncate">
                    {album.artist}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-500">
                    {album.year} • {album.total_tracks} שירים
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() => handleAddAlbum(album)}
                  disabled={loading[album.id]}
                  className="gap-2"
                >
                  {loading[album.id] ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      הוסף
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
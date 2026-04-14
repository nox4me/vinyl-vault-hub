import React, { useState, useMemo } from 'react';
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTrigger, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sparkles, Loader2, Plus } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

export default function DiscoverMusic({ records = [] }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [discoveries, setDiscoveries] = useState(null);
  const queryClient = useQueryClient();

  const addRecordMutation = useMutation({
    mutationFn: (data) => base44.entities.Record.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['records'] });
      alert('התקליט נוסף לאוסף!');
    }
  });

  // Analyze collection to understand taste
  const collectionProfile = useMemo(() => {
    if (records.length === 0) return null;

    const genres = new Map();
    const decades = new Map();
    const artists = [];

    records.forEach(record => {
      if (record.genre) {
        genres.set(record.genre, (genres.get(record.genre) || 0) + 1);
      }
      if (record.year) {
        const decade = Math.floor(record.year / 10) * 10;
        decades.set(decade, (decades.get(decade) || 0) + 1);
      }
      if (record.artist) {
        artists.push(record.artist);
      }
    });

    // Get top genres and decades
    const topGenres = Array.from(genres.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([g]) => g);

    const topDecades = Array.from(decades.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([d]) => d);

    return {
      topGenres,
      topDecades,
      totalRecords: records.length
    };
  }, [records]);

  const handleDiscoverMusic = async () => {
    if (!collectionProfile) {
      alert('אנא הוסף תקליטים לאוסף כדי להתחיל גילוי מוזיקה');
      return;
    }

    setLoading(true);
    try {
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `אתה מומחה בגילוי מוזיקה. בעזרת טעם המשתמש, המלץ על אלבומים חדשים שעדיין לא בידו.

טעם המשתמש:
- ז'אנרים אהובים: ${collectionProfile.topGenres.join(', ')}
- עשורים אהובים: ${collectionProfile.topDecades.map(d => d + 's').join(', ')}
- כמות תקליטים: ${collectionProfile.totalRecords}

המלץ על 5-7 אלבומים קלאסיים או ניחומים שהם:
1. דומים בסגנון לטעם המשתמש
2. אלבומים מהנים וידועים שכדאי להוסיף לאוסף
3. לא חייבים להיות משנות שמתאימות (אבל קשור לטעם)

תשובה בעברית, בפורמט JSON עם:
- אמן (artist)
- שם אלבום (title)
- שנה (year)
- ז'אנר (genre)
- הסבר קצר למה זה מתאים (why)`,
        response_json_schema: {
          type: "object",
          properties: {
            discoveries: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  artist: { type: "string" },
                  title: { type: "string" },
                  year: { type: "number" },
                  genre: { type: "string" },
                  why: { type: "string" }
                }
              }
            }
          }
        },
        add_context_from_internet: true
      });

      setDiscoveries(result.discoveries || []);
    } catch (error) {
      alert('שגיאה בגילוי מוזיקה: ' + error.message);
    }
    setLoading(false);
  };

  const handleAddRecord = async (discovery) => {
    const recordData = {
      title: discovery.title,
      artist: discovery.artist,
      year: discovery.year,
      genre: discovery.genre,
      format: 'תקליט',
      in_collection: true,
      notes: `מוצע ע"י מערכת הגילוי: ${discovery.why}`
    };

    addRecordMutation.mutate(recordData);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 bg-gradient-to-r from-amber-500 to-amber-600 text-white border-0 hover:from-amber-600 hover:to-amber-700">
          <Sparkles className="w-4 h-4" />
          גלה מוזיקה
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-500" />
            גלה אלבומים חדשים
          </DialogTitle>
        </DialogHeader>

        {!discoveries ? (
          <div className="space-y-4">
            {collectionProfile && (
              <div className="p-4 bg-amber-50 dark:bg-amber-900/30 rounded-lg space-y-3">
                <div className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                  על בסיס האוסף שלך ({collectionProfile.totalRecords} תקליטים):
                </div>
                {collectionProfile.topGenres.length > 0 && (
                  <div className="flex gap-2 flex-wrap">
                    {collectionProfile.topGenres.map(genre => (
                      <div key={genre} className="px-3 py-1 bg-amber-200 dark:bg-amber-800 text-amber-900 dark:text-amber-100 rounded-full text-sm">
                        {genre}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <Button
              onClick={handleDiscoverMusic}
              disabled={loading || !collectionProfile}
              className="w-full gap-2"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              חיפוש הצעות
            </Button>
          </div>
        ) : discoveries.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-stone-600 dark:text-stone-400">לא נמצאו הצעות. נסה שוב</p>
            <Button
              variant="outline"
              onClick={() => setDiscoveries(null)}
              className="mt-4"
            >
              חזור
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <ScrollArea className="h-96">
              <div className="space-y-3">
                {discoveries.map((discovery, idx) => (
                  <Card key={idx} className="dark:bg-stone-900 border-0">
                    <CardContent className="p-4 space-y-2">
                      <div>
                        <h3 className="font-semibold text-stone-900 dark:text-white">
                          {discovery.artist}
                        </h3>
                        <p className="text-sm text-stone-600 dark:text-stone-400">
                          {discovery.title}
                        </p>
                        <p className="text-xs text-stone-500 dark:text-stone-500">
                          {discovery.year} • {discovery.genre}
                        </p>
                      </div>
                      <p className="text-sm text-stone-600 dark:text-stone-400 italic">
                        {discovery.why}
                      </p>
                      <Button
                        size="sm"
                        onClick={() => handleAddRecord(discovery)}
                        disabled={addRecordMutation.isPending}
                        className="w-full gap-2 mt-2"
                      >
                        <Plus className="w-4 h-4" />
                        הוסף לאוסף
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </ScrollArea>

            <Button
              variant="outline"
              onClick={() => setDiscoveries(null)}
              className="w-full"
            >
              חזור
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
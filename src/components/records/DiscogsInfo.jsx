import React, { useState } from 'react';
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { ExternalLink, Loader2, DollarSign, Users, Star, ShoppingCart } from "lucide-react";
import { motion } from "framer-motion";

export default function DiscogsInfo({ record, compact = false }) {
  const [loading, setLoading] = useState(false);
  const [discogsData, setDiscogsData] = useState(null);
  const [open, setOpen] = useState(false);

  const fetchDiscogsInfo = async () => {
    setLoading(true);
    try {
      const response = await base44.functions.invoke('searchDiscogs', {
        artist: record.artist,
        title: record.title
      });
      
      if (response.data.found) {
        setDiscogsData(response.data);
        setOpen(true);
      } else {
        const debugInfo = response.data.debug ? JSON.stringify(response.data.debug, null, 2) : '';
        alert('לא נמצא מידע ב-Discogs' + (debugInfo ? '\n\nמידע לדיבוג:\n' + debugInfo : ''));
      }
    } catch (error) {
      alert('שגיאה בטעינת מידע: ' + error.message);
    }
    setLoading(false);
  };

  return (
    <>
      {compact ? (
        <button
          onClick={fetchDiscogsInfo}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 border border-stone-200 dark:border-stone-700 rounded-lg hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors text-xs font-medium text-stone-700 dark:text-stone-300"
        >
          {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <img src="https://www.discogs.com/favicon.ico" className="w-3 h-3" alt="Discogs" />}
          מידע מ-Discogs
        </button>
      ) : (
        <Button onClick={fetchDiscogsInfo} disabled={loading} variant="outline" className="gap-2 w-full">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <img src="https://www.discogs.com/favicon.ico" className="w-4 h-4" alt="Discogs" />}
          מידע מ-Discogs
        </Button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" dir="rtl">
          {discogsData && (
            <div className="space-y-6">
              <div className="flex items-start gap-4">
                {discogsData.cover_image && (
                  <img 
                    src={discogsData.cover_image} 
                    alt={discogsData.title}
                    className="w-32 h-32 rounded-lg object-cover shadow-lg"
                  />
                )}
                <div className="flex-1">
                  <h2 className="text-2xl font-bold dark:text-white mb-2">
                    {discogsData.title}
                  </h2>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {discogsData.year && (
                      <Badge variant="outline">{discogsData.year}</Badge>
                    )}
                    {discogsData.label && (
                      <Badge variant="outline">{discogsData.label}</Badge>
                    )}
                    {discogsData.catalog_number && (
                      <Badge variant="outline">{discogsData.catalog_number}</Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {discogsData.genres?.map(g => (
                      <Badge key={g} className="bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200">
                        {g}
                      </Badge>
                    ))}
                    {discogsData.styles?.map(s => (
                      <Badge key={s} className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                        {s}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>

              {/* Marketplace Info */}
              {discogsData.marketplace && (
                <Card className="border-0 shadow-md dark:bg-stone-900">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <ShoppingCart className="w-5 h-5 text-green-600" />
                      מידע שוק
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {discogsData.marketplace.lowest_price && (
                        <div className="text-center p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                          <DollarSign className="w-5 h-5 text-green-600 mx-auto mb-1" />
                          <p className="text-2xl font-bold text-green-700 dark:text-green-400">
                            {discogsData.marketplace.lowest_price.value}
                          </p>
                          <p className="text-xs text-stone-600 dark:text-stone-400">
                            מחיר נמוך ({discogsData.marketplace.currency})
                          </p>
                        </div>
                      )}

                      {discogsData.marketplace.votes > 0 && (
                        <div className="text-center p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                          <Star className="w-5 h-5 text-blue-600 mx-auto mb-1" />
                          <p className="text-2xl font-bold text-blue-700 dark:text-blue-400">
                            {discogsData.marketplace.votes}
                          </p>
                          <p className="text-xs text-stone-600 dark:text-stone-400">
                            מספר דירוגים
                          </p>
                        </div>
                      )}

                      <div className="text-center p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                        <ShoppingCart className="w-5 h-5 text-purple-600 mx-auto mb-1" />
                        <p className="text-2xl font-bold text-purple-700 dark:text-purple-400">
                          {discogsData.marketplace.num_for_sale || 0}
                        </p>
                        <p className="text-xs text-stone-600 dark:text-stone-400">למכירה</p>
                      </div>

                      {discogsData.marketplace.rating && (
                        <div className="text-center p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
                          <Star className="w-5 h-5 text-amber-600 mx-auto mb-1" />
                          <p className="text-2xl font-bold text-amber-700 dark:text-amber-400">
                            {discogsData.marketplace.rating.toFixed(1)}
                          </p>
                          <p className="text-xs text-stone-600 dark:text-stone-400">דירוג</p>
                        </div>
                      )}
                    </div>

                    <div className="flex gap-4 text-center">
                      <div className="flex-1 p-2 bg-stone-50 dark:bg-stone-800 rounded">
                        <Users className="w-4 h-4 text-stone-600 dark:text-stone-400 mx-auto mb-1" />
                        <p className="font-semibold dark:text-white">{discogsData.marketplace.num_have || 0}</p>
                        <p className="text-xs text-stone-500 dark:text-stone-400">יש להם</p>
                      </div>
                      <div className="flex-1 p-2 bg-stone-50 dark:bg-stone-800 rounded">
                        <Users className="w-4 h-4 text-stone-600 dark:text-stone-400 mx-auto mb-1" />
                        <p className="font-semibold dark:text-white">{discogsData.marketplace.num_want || 0}</p>
                        <p className="text-xs text-stone-500 dark:text-stone-400">רוצים</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Tracklist */}
              {discogsData.tracklist && discogsData.tracklist.length > 0 && (
                <Card className="border-0 shadow-md dark:bg-stone-900">
                  <CardHeader>
                    <CardTitle>רשימת שירים</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-1 max-h-60 overflow-y-auto">
                      {discogsData.tracklist.map((track, idx) => (
                        <div key={idx} className="flex items-center justify-between p-2 hover:bg-stone-50 dark:hover:bg-stone-800 rounded">
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-mono text-stone-500 dark:text-stone-400 w-8">
                              {track.position}
                            </span>
                            <span className="text-sm dark:text-white">{track.title}</span>
                          </div>
                          {track.duration && (
                            <span className="text-xs text-stone-500 dark:text-stone-400">
                              {track.duration}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {discogsData.web_url && (
                <Button
                  onClick={() => window.open(discogsData.web_url, '_blank')}
                  className="w-full gap-2 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800"
                >
                  <ExternalLink className="w-4 h-4" />
                  פתח ב-Discogs
                </Button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
import React, { useState } from 'react';
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { DollarSign, Loader2, Info, ExternalLink, TrendingUp, Users, ShoppingCart, AlertCircle, CheckCircle2 } from "lucide-react";

export default function CollectionValueCalculator({ records = [] }) {
  const [showDialog, setShowDialog] = useState(false);
  const [selectedRecords, setSelectedRecords] = useState(new Set());
  const [loading, setLoading] = useState(false);
  const [valuationResults, setValuationResults] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState('');

  const handleSelectAll = () => {
    if (selectedRecords.size === records.length) {
      setSelectedRecords(new Set());
    } else {
      setSelectedRecords(new Set(records.map(r => r.id)));
    }
  };

  const handleSelectRecord = (recordId) => {
    const newSelected = new Set(selectedRecords);
    if (newSelected.has(recordId)) newSelected.delete(recordId);
    else newSelected.add(recordId);
    setSelectedRecords(newSelected);
  };

  const calculateValue = async () => {
    const toValue = selectedRecords.size > 0
      ? records.filter(r => selectedRecords.has(r.id))
      : records;

    if (toValue.length === 0) {
      alert('בחר לפחות תקליט אחד');
      return;
    }

    setLoading(true);
    setLoadingStatus(`מחפש נתוני שוק עבור ${toValue.length} תקליטים...`);
    try {
      const result = await base44.functions.invoke('getDiscogsValuation', {
        records: toValue.map(r => ({
          title: r.title,
          artist: r.artist,
          year: r.year,
          format: r.format,
          condition: r.condition,
          discogs_id: r.discogs_id
        }))
      });

      if (result.data) {
        setValuationResults(result.data);
      } else {
        alert('שגיאה בקבלת נתונים');
      }
    } catch (error) {
      alert('שגיאה: ' + error.message);
    }
    setLoading(false);
    setLoadingStatus('');
  };

  const formatPrice = (value, currency = 'USD') => {
    if (!value && value !== 0) return null;
    const symbols = { USD: '$', EUR: '€', GBP: '£' };
    const sym = symbols[currency] || currency + ' ';
    return `${sym}${value.toFixed(2)}`;
  };

  return (
    <Dialog open={showDialog} onOpenChange={setShowDialog}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <DollarSign className="w-4 h-4" />
          חשב ערך
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-green-600" />
            ערך האוסף — מחירי Discogs בזמן אמת
          </DialogTitle>
        </DialogHeader>

        {!valuationResults ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2 p-3 bg-blue-50 dark:bg-blue-900/30 rounded-lg">
              <Info className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-blue-700 dark:text-blue-300">
                הנתונים מגיעים ישירות מה-Discogs Marketplace — מחירי שוק אמיתיים, מותאמים למצב הפיזי של כל תקליט.
              </div>
            </div>

            <Button
              variant={selectedRecords.size === records.length ? "default" : "outline"}
              onClick={handleSelectAll}
              className="w-full"
            >
              {selectedRecords.size === records.length ? '✓ ' : ''}בחר הכל
              <span className="mr-2 text-xs opacity-70">({selectedRecords.size}/{records.length})</span>
            </Button>

            <ScrollArea className="h-64">
              <div className="space-y-2">
                {records.map(record => (
                  <div
                    key={record.id}
                    onClick={() => handleSelectRecord(record.id)}
                    className={`p-3 rounded-lg cursor-pointer transition-colors ${
                      selectedRecords.has(record.id)
                        ? 'bg-stone-900 dark:bg-amber-600 text-white'
                        : 'bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700'
                    }`}
                  >
                    <div className="font-semibold">{record.artist}</div>
                    <div className="text-sm opacity-90">{record.title}</div>
                    <div className="text-xs opacity-75">
                      {record.year}{record.condition ? ` • ${record.condition}` : ''}
                      {record.discogs_id && <span className="mr-1 text-green-400"> ✓ Discogs ID</span>}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>

            <Button
              onClick={calculateValue}
              disabled={loading}
              className="w-full bg-green-600 hover:bg-green-700 h-12"
            >
              {loading ? (
                <div className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-sm">{loadingStatus}</span>
                </div>
              ) : (
                <>
                  <TrendingUp className="w-4 h-4 mr-2" />
                  חשב ערך שוק
                </>
              )}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Summary */}
            <div className="grid grid-cols-3 gap-3">
              <Card className="bg-green-50 dark:bg-green-900/30 border-green-200 dark:border-green-800 text-center">
                <CardContent className="p-3">
                  <div className="text-xs text-green-600 dark:text-green-400 mb-1">ערך כולל משוער</div>
                  <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                    {formatPrice(valuationResults.total_value, valuationResults.currency)}
                  </div>
                </CardContent>
              </Card>
              <Card className="text-center dark:bg-stone-900">
                <CardContent className="p-3">
                  <div className="text-xs text-stone-500 mb-1">נמצאו</div>
                  <div className="text-2xl font-bold text-stone-800 dark:text-white">
                    {valuationResults.found_count}<span className="text-sm text-stone-400">/{valuationResults.records.length}</span>
                  </div>
                </CardContent>
              </Card>
              <Card className="text-center dark:bg-stone-900">
                <CardContent className="p-3">
                  <div className="text-xs text-stone-500 mb-1">לא נמצאו</div>
                  <div className="text-2xl font-bold text-stone-400">
                    {valuationResults.not_found_count}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Individual Records */}
            <ScrollArea className="h-80">
              <div className="space-y-3">
                {valuationResults.records.map((rec, idx) => (
                  <Card key={idx} className={`dark:bg-stone-900 ${!rec.found ? 'opacity-60' : ''}`}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            {rec.found 
                              ? <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0" />
                              : <AlertCircle className="w-4 h-4 text-stone-400 flex-shrink-0" />
                            }
                            <span className="font-semibold text-stone-900 dark:text-white truncate">{rec.artist}</span>
                          </div>
                          <div className="text-sm text-stone-600 dark:text-stone-400 mr-6 truncate">{rec.title}</div>
                          <div className="flex flex-wrap gap-1 mt-1 mr-6">
                            {rec.year && <span className="text-xs text-stone-400">{rec.year}</span>}
                            {rec.condition && <Badge variant="outline" className="text-xs px-1 py-0">{rec.condition}</Badge>}
                            {rec.label && <span className="text-xs text-stone-400">{rec.label}</span>}
                          </div>
                        </div>
                        <div className="text-left flex-shrink-0">
                          {rec.value !== null && rec.value !== undefined ? (
                            <div className="text-xl font-bold text-green-600 dark:text-green-400">
                              {formatPrice(rec.value, rec.currency)}
                            </div>
                          ) : (
                            <div className="text-sm text-stone-400">{rec.note || '—'}</div>
                          )}
                        </div>
                      </div>

                      {rec.found && (
                        <div className="flex flex-wrap gap-3 text-xs text-stone-500 dark:text-stone-400 mt-2 border-t border-stone-100 dark:border-stone-800 pt-2">
                          {rec.lowest_price !== null && (
                            <span className="flex items-center gap-1">
                              <ShoppingCart className="w-3 h-3" />
                              מחיר נמוך: {formatPrice(rec.lowest_price, rec.currency)}
                            </span>
                          )}
                          {rec.num_for_sale > 0 && (
                            <span>{rec.num_for_sale} למכירה</span>
                          )}
                          {rec.community_have > 0 && (
                            <span className="flex items-center gap-1">
                              <Users className="w-3 h-3" />
                              {rec.community_have} יש • {rec.community_want} רוצים
                            </span>
                          )}
                          {rec.rating && (
                            <span>⭐ {rec.rating.toFixed(1)}</span>
                          )}
                          {rec.discogs_url && (
                            <a
                              href={rec.discogs_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 text-amber-600 hover:text-amber-700"
                            >
                              <ExternalLink className="w-3 h-3" />
                              Discogs
                            </a>
                          )}
                        </div>
                      )}

                      {rec.note && rec.found && (
                        <div className="text-xs text-amber-600 dark:text-amber-400 mt-1">{rec.note}</div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </ScrollArea>

            {/* Disclaimer */}
            <div className="flex items-start gap-2 p-3 bg-stone-50 dark:bg-stone-800 rounded-lg">
              <Info className="w-4 h-4 text-stone-400 mt-0.5 flex-shrink-0" />
              <div className="text-xs text-stone-500 dark:text-stone-400">
                הערכים לקוחים ישירות מ-Discogs Marketplace ומחושבים לפי מצב התקליט. מחיר מוצע = ממוצע שוק לפי condition. המחירים עשויים להשתנות.
              </div>
            </div>

            <Button variant="outline" onClick={() => setValuationResults(null)} className="w-full">
              חזור לבחירה
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
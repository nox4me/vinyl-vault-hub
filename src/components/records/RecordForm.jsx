import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Save, X, Disc3, Search, Loader2, Plus, Trash2, ListMusic, AlertTriangle, Star, Link, Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

const genres = ["רוק", "פופ", "ג'אז", "קלאסי", "היפ-הופ", "אלקטרוני", "ישראלי", "עולמי", "סול/פאנק", "מטאל", "אינדי", "אחר"];
const formats = ["תקליט", "CD", "קלטת"];
const conditions = ["מצוין", "טוב מאוד", "טוב", "סביר", "לשיפוץ"];

export default function RecordForm({ initialData, onSave, onCancel, isLoading }) {
  const [formData, setFormData] = useState({
    title: "",
    artist: "",
    year: "",
    genre: "",
    format: "תקליט",
    speed: "33",
    bpm: "",
    condition: "",
    cover_image: "",
    notes: "",
    in_collection: true,
    spotify_url: "",
    label: "",
    catalog_number: "",
    record_number: "",
    collection_id: "",
    tracks: [],
    rating: null,
    tags: [],
    ...initialData
  });
  const [newTag, setNewTag] = useState('');
  
  const [searchingSpotify, setSearchingSpotify] = useState(false);
  const [importingSpotify, setImportingSpotify] = useState(false);
  const [spotifyImportUrl, setSpotifyImportUrl] = useState('');
  const [showSpotifyImport, setShowSpotifyImport] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [showNewCollection, setShowNewCollection] = useState(false);
  const [duplicateRecord, setDuplicateRecord] = useState(null);
  const [showDuplicateDialog, setShowDuplicateDialog] = useState(false);
  const [enrichingTracks, setEnrichingTracks] = useState(false);

  const queryClient = useQueryClient();

  const { data: allRecords = [] } = useQuery({
    queryKey: ['records'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Record.filter({ created_by: user.email });
    },
  });

  const { data: collections = [] } = useQuery({
    queryKey: ['collections'],
    queryFn: () => base44.entities.Collection.list(),
  });

  const createCollectionMutation = useMutation({
    mutationFn: (name) => base44.entities.Collection.create({ name }),
    onSuccess: (newCollection) => {
      queryClient.invalidateQueries({ queryKey: ['collections'] });
      setFormData({ ...formData, collection_id: newCollection.id });
      setShowNewCollection(false);
      setNewCollectionName('');
    }
  });

  useEffect(() => {
    if (initialData) {
      setFormData(prev => ({ ...prev, ...initialData }));
    }
  }, [initialData]);

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    // Check for duplicates (only for new records, not when editing)
    if (!initialData?.id) {
      const duplicate = allRecords.find(record => 
        record.title?.toLowerCase().trim() === formData.title?.toLowerCase().trim() &&
        record.artist?.toLowerCase().trim() === formData.artist?.toLowerCase().trim()
      );
      
      if (duplicate) {
        setDuplicateRecord(duplicate);
        setShowDuplicateDialog(true);
        return;
      }
    }
    
    const dataToSave = {
      ...formData,
      year: formData.year ? parseInt(formData.year) : null,
      bpm: formData.bpm !== '' && formData.bpm != null ? parseInt(formData.bpm) : null,
    };
    onSave(dataToSave);
  };

  const handleConfirmDuplicate = () => {
    const dataToSave = {
      ...formData,
      year: formData.year ? parseInt(formData.year) : null,
      bpm: formData.bpm !== '' && formData.bpm != null ? parseInt(formData.bpm) : null,
    };
    setShowDuplicateDialog(false);
    onSave(dataToSave);
  };

  const handleCreateCollection = () => {
    if (newCollectionName.trim()) {
      createCollectionMutation.mutate(newCollectionName.trim());
    }
  };

  const importFromSpotify = async () => {
    if (!spotifyImportUrl.trim()) return;
    setImportingSpotify(true);
    try {
      const res = await base44.functions.invoke('spotifyImportAlbum', { spotify_url: spotifyImportUrl.trim() });
      const data = res.data;
      setFormData(prev => ({
        ...prev,
        title: data.title || prev.title,
        artist: data.artist || prev.artist,
        year: data.year || prev.year,
        label: data.label || prev.label,
        cover_image: data.cover_image || prev.cover_image,
        spotify_url: data.spotify_url || prev.spotify_url,
        tracks: data.tracks?.length ? data.tracks : prev.tracks,
      }));
      setShowSpotifyImport(false);
      setSpotifyImportUrl('');
    } catch (e) {
      alert('שגיאה בייבוא: ' + e.message);
    }
    setImportingSpotify(false);
  };

  const enrichTracksWithAI = async () => {
    if (!formData.title || !formData.artist) return;
    setEnrichingTracks(true);
    try {
      const trackList = (formData.tracks || []).map(t => `${t.number}. ${t.title}`).join('\n');
      const data = await base44.integrations.Core.InvokeLLM({
        prompt: `עבור האלבום "${formData.title}" של "${formData.artist}" (${formData.year || ''}):
1. מה מהירות הסיבוב המומלצת של התקליט (RPM)? ערכים אפשריים: 33, 45 או 78.
2. עבור כל שיר ברשימה הבאה, ספק: משך זמן מדויק (פורמט דקות:שניות, למשל 3:42), ו-BPM משוער.

רשימת שירים:
${trackList || 'לא ידוע'}

חשוב: השתמש בידע מהאינטרנט כדי לדייק את משכי הזמן של השירים. אם השיר לא ידוע, השאר ריק.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: "object",
          properties: {
            speed: { type: "string", description: "RPM של התקליט: 33, 45 או 78" },
            tracks: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  number: { type: "number" },
                  duration: { type: "string", description: "פורמט M:SS" },
                  bpm: { type: "number" }
                }
              }
            }
          }
        }
      });

      const updatedTracks = (formData.tracks || []).map(track => {
        const enriched = data.tracks?.find(t => t.number === track.number);
        return {
          ...track,
          duration: enriched?.duration || track.duration,
          bpm: enriched?.bpm || track.bpm
        };
      });

      setFormData(prev => ({
        ...prev,
        speed: data.speed || prev.speed,
        tracks: updatedTracks
      }));
    } catch (e) {
      alert('שגיאה בהשלמה אוטומטית: ' + e.message);
    }
    setEnrichingTracks(false);
  };

  const searchSpotify = async () => {
    if (!formData.title || !formData.artist) return;
    
    setSearchingSpotify(true);
    
    const result = await base44.integrations.Core.InvokeLLM({
      prompt: `מצא את הקישור לספוטיפיי עבור האלבום "${formData.title}" של "${formData.artist}". 
      החזר את הקישור הישיר לאלבום בספוטיפיי (בפורמט https://open.spotify.com/album/...).
      אם לא מוצא, החזר מחרוזת ריקה.`,
      add_context_from_internet: true,
      response_json_schema: {
        type: "object",
        properties: {
          spotify_url: { type: "string" }
        }
      }
    });
    
    setSearchingSpotify(false);
    
    if (result?.spotify_url) {
      handleChange('spotify_url', result.spotify_url);
    }
  };

  return (
    <Card className="border-0 shadow-xl">
      <CardHeader className="border-b bg-stone-50">
        <CardTitle className="flex items-center gap-2 justify-end text-stone-800">
          {initialData?.id ? "עריכת תקליט" : "הוספת תקליט חדש"}
          <Disc3 className="w-5 h-5" />
        </CardTitle>
      </CardHeader>
      
      <form onSubmit={handleSubmit}>
        <CardContent className="p-6 space-y-6" dir="rtl">

          {/* Spotify Import */}
          <div className="bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-xl p-4 space-y-3">
            <button
              type="button"
              onClick={() => setShowSpotifyImport(v => !v)}
              className="w-full flex items-center justify-between text-green-800 dark:text-green-300 font-medium text-sm"
            >
              <span className="flex items-center gap-2">
                <Link className="w-4 h-4" />
                ייבוא אוטומטי מקישור Spotify
              </span>
              <span className="text-xs text-green-600">{showSpotifyImport ? '▲ סגור' : '▼ פתח'}</span>
            </button>
            {showSpotifyImport && (
              <div className="flex gap-2">
                <Input
                  value={spotifyImportUrl}
                  onChange={(e) => setSpotifyImportUrl(e.target.value)}
                  placeholder="https://open.spotify.com/album/..."
                  className="flex-1 text-sm"
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); importFromSpotify(); }}}
                />
                <Button
                  type="button"
                  onClick={importFromSpotify}
                  disabled={importingSpotify || !spotifyImportUrl.trim()}
                  className="bg-green-600 hover:bg-green-700 text-white gap-1.5 shrink-0"
                  size="sm"
                >
                  {importingSpotify ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  ייבא
                </Button>
              </div>
            )}
            <p className="text-xs text-green-600 dark:text-green-400">הדבק קישור לאלבום ב-Spotify וכל הפרטים יתמלאו אוטומטית</p>
          </div>

          {/* Cover Image URL Input + Preview */}
          <div className="space-y-2">
            <Label htmlFor="cover_image">תמונת עטיפה (URL)</Label>
            <Input
              id="cover_image"
              value={formData.cover_image || ''}
              onChange={(e) => handleChange('cover_image', e.target.value)}
              placeholder="https://..."
            />
          </div>
          {formData.cover_image && (
            <div className="flex justify-center">
              <img 
                src={formData.cover_image} 
                alt="עטיפה" 
                className="w-40 h-40 object-cover rounded-lg shadow-md"
              />
            </div>
          )}

          {/* Live Preview Card */}
          {(formData.title || formData.artist) && (
            <div className="bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl p-4">
              <p className="text-xs text-stone-400 mb-3 font-medium">תצוגה מקדימה</p>
              <div className="flex gap-3 items-start">
                {formData.cover_image ? (
                  <img src={formData.cover_image} alt="עטיפה" className="w-20 h-20 object-cover rounded-lg flex-shrink-0" />
                ) : (
                  <div className="w-20 h-20 bg-stone-200 dark:bg-stone-700 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Disc3 className="w-8 h-8 text-stone-400" />
                  </div>
                )}
                <div className="flex-1 min-w-0 space-y-1 text-right">
                  <p className="font-bold text-stone-900 dark:text-white truncate">{formData.title || '—'}</p>
                  <p className="text-sm text-stone-600 dark:text-stone-400 truncate">{formData.artist || '—'}</p>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {formData.year && <span className="text-xs bg-stone-200 dark:bg-stone-700 px-2 py-0.5 rounded">{formData.year}</span>}
                    {formData.genre && <span className="text-xs bg-stone-200 dark:bg-stone-700 px-2 py-0.5 rounded">{formData.genre}</span>}
                    {formData.format && <span className="text-xs bg-stone-200 dark:bg-stone-700 px-2 py-0.5 rounded">{formData.format}</span>}
                    {formData.speed && <span className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-bold">{formData.speed} RPM</span>}
                    {formData.bpm && <span className="text-xs bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded font-bold">{formData.bpm} BPM</span>}
                    {formData.condition && <span className="text-xs bg-green-100 text-green-800 px-2 py-0.5 rounded">{formData.condition}</span>}
                    {formData.label && <span className="text-xs bg-stone-200 dark:bg-stone-700 px-2 py-0.5 rounded">{formData.label}</span>}
                    {formData.record_number && <span className="text-xs text-stone-500 font-mono">#{formData.record_number}</span>}
                  </div>
                  {formData.tracks?.length > 0 && (
                    <p className="text-xs text-stone-400">{formData.tracks.length} שירים
                      {formData.tracks.filter(t => t.duration).length > 0 && ` · ${formData.tracks.filter(t => t.duration).length} עם זמן`}
                    </p>
                  )}
                  {formData.rating > 0 && (
                    <div className="flex gap-0.5">
                      {[1,2,3,4,5].map(s => (
                        <span key={s} className={`text-xs ${s <= formData.rating ? 'text-amber-400' : 'text-stone-300'}`}>★</span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
          
          {/* Basic Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="title">שם האלבום *</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => handleChange('title', e.target.value)}
                placeholder="הכנס שם אלבום"
                required
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="artist">אמן *</Label>
              <Input
                id="artist"
                value={formData.artist}
                onChange={(e) => handleChange('artist', e.target.value)}
                placeholder="הכנס שם אמן"
                required
              />
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="year">שנה</Label>
              <Input
                id="year"
                type="number"
                value={formData.year}
                onChange={(e) => handleChange('year', e.target.value)}
                placeholder="1970"
                min="1900"
                max="2030"
              />
            </div>
            
            <div className="space-y-2">
              <Label>ז'אנר</Label>
              <Select value={formData.genre} onValueChange={(v) => handleChange('genre', v)}>
                <SelectTrigger>
                  <SelectValue placeholder="בחר ז'אנר" />
                </SelectTrigger>
                <SelectContent>
                  {genres.map(g => (
                    <SelectItem key={g} value={g}>{g}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label>פורמט</Label>
              <Select value={formData.format} onValueChange={(v) => handleChange('format', v)}>
                <SelectTrigger>
                  <SelectValue placeholder="בחר פורמט" />
                </SelectTrigger>
                <SelectContent>
                  {formats.map(f => (
                    <SelectItem key={f} value={f}>{f}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          
          {/* BPM + Speed */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="bpm">BPM (כללי לתקליט)</Label>
              <Input
                id="bpm"
                type="number"
                value={formData.bpm || ''}
                onChange={(e) => handleChange('bpm', e.target.value ? parseInt(e.target.value) : '')}
                placeholder="120"
                min="20"
                max="300"
              />
            </div>
            <div className="space-y-2">
              <Label>מהירות סיבוב (RPM) 🎚️</Label>
              <Select value={formData.speed || ''} onValueChange={(v) => handleChange('speed', v)}>
                <SelectTrigger className="border-2 border-stone-400 dark:border-stone-500 font-semibold">
                  <SelectValue placeholder="בחר מהירות" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="33">33 RPM – אלבום רגיל (LP)</SelectItem>
                  <SelectItem value="45">45 RPM – סינגל / 7"</SelectItem>
                  <SelectItem value="78">78 RPM – ישן</SelectItem>
                </SelectContent>
              </Select>
              {formData.speed && (
                <p className="text-xs text-stone-500">שים את הפטיפון על <strong>{formData.speed}</strong> RPM</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="catalog_number">מספר קטלוג</Label>
              <Input
                id="catalog_number"
                value={formData.catalog_number}
                onChange={(e) => handleChange('catalog_number', e.target.value)}
                placeholder="CAT-001"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="record_number">מספר תקליט</Label>
              <Input
                id="record_number"
                value={formData.record_number}
                onChange={(e) => handleChange('record_number', e.target.value)}
                placeholder="001, A-12..."
              />
            </div>

            <div className="space-y-2">
              <Label>מצב</Label>
              <Select value={formData.condition} onValueChange={(v) => handleChange('condition', v)}>
                <SelectTrigger>
                  <SelectValue placeholder="בחר מצב" />
                </SelectTrigger>
                <SelectContent>
                  {conditions.map(c => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="label">חברת תקליטים</Label>
              <Input
                id="label"
                value={formData.label}
                onChange={(e) => handleChange('label', e.target.value)}
                placeholder="למשל: Columbia Records"
              />
            </div>

            <div className="space-y-2">
              <Label>אוסף משנה</Label>
              <div className="flex gap-2">
                <Select 
                  value={formData.collection_id || ""} 
                  onValueChange={(v) => handleChange('collection_id', v)}
                >
                  <SelectTrigger className="flex-1">
                    <SelectValue placeholder="בחר אוסף (אופציונלי)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={null}>ללא אוסף</SelectItem>
                    {collections.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setShowNewCollection(true)}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              {showNewCollection && (
                <div className="flex gap-2 mt-2">
                  <Input
                    placeholder="שם אוסף חדש..."
                    value={newCollectionName}
                    onChange={(e) => setNewCollectionName(e.target.value)}
                  />
                  <Button type="button" onClick={handleCreateCollection} size="sm">
                    צור
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setShowNewCollection(false)} size="sm">
                    ביטול
                  </Button>
                </div>
              )}
            </div>
          </div>
          
          {/* Spotify */}
          <div className="space-y-2">
            <Label htmlFor="spotify_url">קישור לספוטיפיי</Label>
            <div className="flex gap-2">
              <Input
                id="spotify_url"
                value={formData.spotify_url}
                onChange={(e) => handleChange('spotify_url', e.target.value)}
                placeholder="https://open.spotify.com/album/..."
                className="flex-1"
              />
              <Button
                type="button"
                variant="outline"
                onClick={searchSpotify}
                disabled={searchingSpotify || !formData.title || !formData.artist}
                className="gap-2"
              >
                {searchingSpotify ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                חפש
              </Button>
            </div>
          </div>
          
          {/* Tracks */}
          <div className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <Label className="flex items-center gap-2">
                <ListMusic className="w-4 h-4" />
                רשימת שירים
              </Label>
              <div className="flex gap-2">
                {(formData.tracks || []).length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={enrichTracksWithAI}
                    disabled={enrichingTracks || !formData.title || !formData.artist}
                    className="gap-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white border-0 hover:from-purple-700 hover:to-indigo-700"
                  >
                    {enrichingTracks ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                    {enrichingTracks ? 'מחפש...' : 'השלם BPM / זמן / RPM'}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleChange('tracks', [...(formData.tracks || []), { number: (formData.tracks?.length || 0) + 1, title: '', duration: '', side: '' }])}
                  className="gap-1"
                >
                  <Plus className="w-3 h-3" />
                  הוסף שיר
                </Button>
              </div>
            </div>
            
            {formData.tracks && formData.tracks.length > 0 && (
              <div className="space-y-2 bg-stone-50 rounded-lg p-3 max-h-60 overflow-y-auto">
                {formData.tracks.map((track, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Input
                      value={track.number || index + 1}
                      onChange={(e) => {
                        const newTracks = [...formData.tracks];
                        newTracks[index] = { ...track, number: parseInt(e.target.value) || index + 1 };
                        handleChange('tracks', newTracks);
                      }}
                      className="w-14 text-center"
                      placeholder="#"
                    />
                    <Input
                      value={track.title}
                      onChange={(e) => {
                        const newTracks = [...formData.tracks];
                        newTracks[index] = { ...track, title: e.target.value };
                        handleChange('tracks', newTracks);
                      }}
                      className="flex-1"
                      placeholder="שם השיר"
                    />
                    <Input
                      value={track.duration || ''}
                      onChange={(e) => {
                        const newTracks = [...formData.tracks];
                        newTracks[index] = { ...track, duration: e.target.value };
                        handleChange('tracks', newTracks);
                      }}
                      className="w-20"
                      placeholder="3:45"
                    />
                    <Input
                      value={track.bpm || ''}
                      onChange={(e) => {
                        const newTracks = [...formData.tracks];
                        newTracks[index] = { ...track, bpm: e.target.value ? parseInt(e.target.value) : '' };
                        handleChange('tracks', newTracks);
                      }}
                      className="w-20"
                      placeholder="BPM"
                      type="number"
                      min="20"
                      max="300"
                    />
                    <Select
                      value={track.side || ''}
                      onValueChange={(v) => {
                        const newTracks = [...formData.tracks];
                        newTracks[index] = { ...track, side: v };
                        handleChange('tracks', newTracks);
                      }}
                    >
                      <SelectTrigger className="w-16">
                        <SelectValue placeholder="צד" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="A">A</SelectItem>
                        <SelectItem value="B">B</SelectItem>
                        <SelectItem value="C">C</SelectItem>
                        <SelectItem value="D">D</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        const newTracks = formData.tracks.filter((_, i) => i !== index);
                        handleChange('tracks', newTracks);
                      }}
                      className="text-red-500 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Rating */}
          <div className="space-y-2">
            <Label>דירוג</Label>
            <div className="flex gap-1">
              {[1,2,3,4,5].map(star => (
                <button
                  key={star}
                  type="button"
                  onClick={() => handleChange('rating', formData.rating === star ? null : star)}
                  className="p-1"
                >
                  <Star className={`w-7 h-7 ${star <= (formData.rating || 0) ? 'text-amber-400 fill-amber-400' : 'text-stone-300'}`} />
                </button>
              ))}
              {formData.rating && (
                <span className="text-sm text-stone-500 self-center mr-2">{formData.rating}/5</span>
              )}
            </div>
          </div>

          {/* Tags */}
          <div className="space-y-2">
            <Label>תגיות</Label>
            <div className="flex gap-2">
              <Input
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const tag = newTag.trim();
                    if (tag && !(formData.tags || []).includes(tag)) {
                      handleChange('tags', [...(formData.tags || []), tag]);
                    }
                    setNewTag('');
                  }
                }}
                placeholder="הוסף תגית (Enter לאישור)..."
              />
              <Button type="button" variant="outline" onClick={() => {
                const tag = newTag.trim();
                if (tag && !(formData.tags || []).includes(tag)) {
                  handleChange('tags', [...(formData.tags || []), tag]);
                }
                setNewTag('');
              }}>הוסף</Button>
            </div>
            {(formData.tags || []).length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {formData.tags.map(tag => (
                  <span key={tag} className="flex items-center gap-1 bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 text-sm px-2.5 py-1 rounded-full">
                    {tag}
                    <button type="button" onClick={() => handleChange('tags', formData.tags.filter(t => t !== tag))} className="text-stone-400 hover:text-red-500">×</button>
                  </span>
                ))}
              </div>
            )}
            <p className="text-xs text-stone-400">דוגמאות: למסיבה, להאזנה רגועה, קלאסיקה, אהוב עלי...</p>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="notes">הערות</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => handleChange('notes', e.target.value)}
              placeholder="הוסף הערות..."
              rows={3}
            />
          </div>
          
          {/* In Collection Toggle */}
          <div className="flex items-center justify-between p-4 bg-stone-50 rounded-lg">
            <Label htmlFor="in_collection" className="cursor-pointer">
              {formData.in_collection ? "באוסף שלי" : "ברשימת המשאלות"}
            </Label>
            <Switch
              id="in_collection"
              checked={formData.in_collection}
              onCheckedChange={(v) => handleChange('in_collection', v)}
            />
          </div>
        </CardContent>
        
        <CardFooter className="flex justify-end gap-3 border-t bg-stone-50 p-4">
          <Button type="button" variant="outline" onClick={onCancel} className="gap-2">
            <X className="w-4 h-4" />
            ביטול
          </Button>
          <Button type="submit" disabled={isLoading} className="bg-stone-900 hover:bg-stone-800 gap-2">
            <Save className="w-4 h-4" />
            {isLoading ? "שומר..." : "שמור"}
          </Button>
        </CardFooter>
      </form>

      {/* Duplicate Alert Dialog */}
      <AlertDialog open={showDuplicateDialog} onOpenChange={setShowDuplicateDialog}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              תקליט כבר קיים באוסף
            </AlertDialogTitle>
            <AlertDialogDescription className="text-right space-y-3">
              <p>נמצא תקליט דומה באוסף שלך:</p>
              {duplicateRecord && (
                <div className="bg-stone-50 dark:bg-stone-900 p-3 rounded-lg">
                  <p className="font-semibold">{duplicateRecord.title}</p>
                  <p className="text-sm text-stone-600 dark:text-stone-400">{duplicateRecord.artist}</p>
                  {duplicateRecord.year && (
                    <p className="text-xs text-stone-500">{duplicateRecord.year}</p>
                  )}
                </div>
              )}
              <p>האם אתה בטוח שברצונך להוסיף תקליט זה שוב?</p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel>ביטול</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmDuplicate} className="bg-stone-900 hover:bg-stone-800">
              הוסף בכל זאת
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
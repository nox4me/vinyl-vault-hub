import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Link, useNavigate } from 'react-router-dom';
import { createPageUrl } from '../utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Disc3, Plus, Music, TrendingUp, Calendar, Loader2, Users, Music2, ListMusic, Search, Settings, Radio, Star, Camera } from 'lucide-react';
import OnboardingTour, { useOnboarding } from '@/components/onboarding/OnboardingTour';
import RecordScanner from '@/components/records/RecordScanner';

export default function HomePage() {
  const [checkingSpotifyAuth, setCheckingSpotifyAuth] = useState(true);
  const [showScanner, setShowScanner] = useState(false);
  const navigate = useNavigate();
  const { show: showTour, skipped, startTour, closeTour, skipTour } = useOnboarding();
  const [showSkipNotice, setShowSkipNotice] = React.useState(false);

  React.useEffect(() => {
    if (skipped) {
      setShowSkipNotice(true);
      const t = setTimeout(() => setShowSkipNotice(false), 6000);
      return () => clearTimeout(t);
    }
  }, [skipped]);

  const { data: user, refetch: refetchUser } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
  });

  const { data: records = [], isLoading } = useQuery({
    queryKey: ['recentRecords'],
    queryFn: async () => {
      try {
        const user = await base44.auth.me();
        const allRecords = await base44.entities.Record.filter({ created_by: user.email }, '-created_date');
        return allRecords.slice(0, 6);
      } catch (error) {
        console.error('Error fetching records:', error);
        return [];
      }
    },
  });

  const { data: stats } = useQuery({
    queryKey: ['collectionStats'],
    queryFn: async () => {
      try {
        const user = await base44.auth.me();
        const allRecords = await base44.entities.Record.filter({ created_by: user.email });
        const inCollection = allRecords.filter(r => r.in_collection !== false);
        const wishlist = allRecords.filter(r => r.in_collection === false);
        
        const genres = {};
        let totalTracks = 0;
        const artists = new Set();
        inCollection.forEach(record => {
          if (record.genre) genres[record.genre] = (genres[record.genre] || 0) + 1;
          if (record.tracks) totalTracks += record.tracks.length;
          if (record.artist) artists.add(record.artist);
        });
        const topGenre = Object.entries(genres).sort((a, b) => b[1] - a[1])[0];

        return {
          total: inCollection.length,
          totalTracks,
          artists: artists.size,
          topGenre: topGenre ? topGenre[0] : null,
          newest: inCollection[0]
        };
      } catch (error) {
        console.error('Error fetching stats:', error);
        return { total: 0, wishlist: 0, topGenre: null, newest: null };
      }
    },
  });

  // Handle Spotify OAuth callback
  useEffect(() => {
    const handleSpotifyCallback = async () => {
      const params = new URLSearchParams(window.location.search);
      const code = params.get('code');
      const state = params.get('state');
      const error = params.get('error');

      if (error) {
        alert('החיבור לספוטיפיי בוטל');
        window.history.replaceState({}, '', '/');
        setCheckingSpotifyAuth(false);
        return;
      }

      if (code && state?.startsWith('spotify_')) {
        try {
          const redirectUri = window.location.origin;
          await base44.functions.invoke('exchangeSpotifyToken', {
            code,
            redirect_uri: redirectUri
          });
          
          // Notify opener window if exists
          if (window.opener) {
            window.opener.postMessage({ type: 'spotify_success' }, '*');
            window.close();
          } else {
            alert('החיבור לספוטיפיי הצליח!');
            refetchUser();
            window.history.replaceState({}, '', '/');
          }
        } catch (error) {
          alert('שגיאה בחיבור לספוטיפיי: ' + error.message);
          window.history.replaceState({}, '', '/');
        }
      }
      setCheckingSpotifyAuth(false);
    };

    handleSpotifyCallback();
  }, [refetchUser]);

  if (checkingSpotifyAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="w-12 h-12 text-stone-400 animate-spin mx-auto" />
          <p className="text-stone-600 dark:text-stone-400">מאמת חיבור...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-6 pb-24 md:pb-6" dir="rtl">
      <OnboardingTour show={showTour} onClose={closeTour} onSkip={skipTour} />
      {showSkipNotice && (
        <div className="fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-stone-900 dark:bg-stone-700 text-white rounded-full px-5 py-3 shadow-xl flex items-center gap-3 text-sm whitespace-nowrap">
          <span>ניתן להפעיל את ההדרכה מחדש מדף</span>
          <Link to={createPageUrl('Settings')} className="underline font-semibold text-amber-300">ההגדרות</Link>
        </div>
      )}
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Hero Section */}
        <div className="text-center space-y-4 py-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-stone-800 to-stone-900 dark:from-amber-500 dark:to-amber-600 rounded-2xl mb-4">
            <Disc3 className="w-10 h-10 text-amber-400 dark:text-white" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-foreground">
             שלום{user?.full_name ? `, ${user.full_name.split(' ')[0]}` : ''}!
           </h1>
           <p className="text-lg text-muted-foreground">
             ברוך הבא לאוסף התקליטים שלך
           </p>
          <Button
            onClick={() => setShowScanner(true)}
            className="gap-2 bg-amber-600 hover:bg-amber-700 text-white mt-2"
          >
            <Camera className="w-5 h-5" />
            סרוק תקליט
          </Button>
        </div>

        <Dialog open={showScanner} onOpenChange={setShowScanner}>
          <DialogContent className="max-w-lg" dir="rtl">
            <RecordScanner onRecordIdentified={(data) => {
              setShowScanner(false);
              navigate(createPageUrl('Collection'), { state: { scannedRecord: data } });
            }} />
          </DialogContent>
        </Dialog>

        {/* Quick Stats */}
        {!isLoading && stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="dark:bg-stone-900 dark:border-stone-800">
              <CardContent className="pt-6">
                <div className="text-center space-y-2">
                  <Disc3 className="w-8 h-8 mx-auto text-stone-600 dark:text-stone-400" />
                  <div className="text-3xl font-bold text-foreground">{stats.total}</div>
                   <p className="text-sm text-muted-foreground">תקליטים באוסף</p>
                </div>
              </CardContent>
            </Card>

            <Card className="dark:bg-stone-900 dark:border-stone-800">
              <CardContent className="pt-6">
                <div className="text-center space-y-2">
                  <Music2 className="w-8 h-8 mx-auto text-stone-600 dark:text-stone-400" />
                  <div className="text-3xl font-bold text-foreground">{stats.totalTracks}</div>
                  <p className="text-sm text-muted-foreground">שירים באוסף</p>
                </div>
              </CardContent>
            </Card>

            <Card className="dark:bg-stone-900 dark:border-stone-800">
              <CardContent className="pt-6">
                <div className="text-center space-y-2">
                  <Users className="w-8 h-8 mx-auto text-stone-600 dark:text-stone-400" />
                  <div className="text-3xl font-bold text-foreground">{stats.artists}</div>
                  <p className="text-sm text-muted-foreground">אמנים</p>
                </div>
              </CardContent>
            </Card>

            <Card className="dark:bg-stone-900 dark:border-stone-800">
              <CardContent className="pt-6">
                <div className="text-center space-y-2">
                  <TrendingUp className="w-8 h-8 mx-auto text-stone-600 dark:text-stone-400" />
                  <div className="text-2xl font-bold text-foreground">{stats.topGenre || '-'}</div>
                  <p className="text-sm text-muted-foreground">ז'אנר מוביל</p>
                </div>
              </CardContent>
            </Card>

            <Card className="dark:bg-stone-900 dark:border-stone-800">
              <CardContent className="pt-6">
                <div className="text-center space-y-2">
                  <Calendar className="w-8 h-8 mx-auto text-stone-600 dark:text-stone-400" />
                  <div className="text-lg font-bold text-foreground leading-tight">{stats.newest?.title || '-'}</div>
                  <p className="text-sm text-muted-foreground">תקליט אחרון שנוסף</p>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Navigation Cards */}
        <div>
          <h2 className="text-xl font-bold text-foreground mb-4">ניווט מהיר</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {[
              { page: 'Collection', label: 'האוסף שלי', desc: 'נהל את כל התקליטים', icon: Disc3, color: 'from-stone-700 to-stone-900 dark:from-stone-700 dark:to-stone-900' },
              { page: 'Search', label: 'חיפוש', desc: 'חפש תקליטים ואמנים', icon: Search, color: 'from-blue-600 to-blue-800' },
              { page: 'Playlists', label: 'פלייליסטים', desc: 'רשימות ניגון', icon: ListMusic, color: 'from-purple-600 to-purple-800' },
              { page: 'DJMode', label: 'מצב DJ', desc: 'ניגון ושעון עצר', icon: Radio, color: 'from-amber-500 to-amber-700' },
              { page: 'Wishlist', label: 'רשימת משאלות', desc: 'תקליטים שאני רוצה', icon: Star, color: 'from-pink-500 to-pink-700' },
              { page: 'Settings', label: 'הגדרות', desc: 'חשבון וחיבורים', icon: Settings, color: 'from-emerald-600 to-emerald-800' },
            ].map(({ page, label, desc, icon: Icon, color }) => (
              <Link key={page} to={createPageUrl(page)}>
                <Card className="dark:bg-stone-900 dark:border-stone-800 hover:shadow-lg transition-all hover:-translate-y-0.5 cursor-pointer h-full">
                  <CardContent className="pt-5 pb-4">
                    <div className={`inline-flex p-2.5 rounded-xl bg-gradient-to-br ${color} mb-3`}>
                      <Icon className="w-5 h-5 text-white" />
                    </div>
                    <p className="font-semibold text-foreground">{label}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>

        {/* Recent Records */}
        {!isLoading && records.length > 0 && (
          <Card className="dark:bg-stone-900 dark:border-stone-800">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>נוספו לאחרונה</CardTitle>
                <Link to={createPageUrl('Collection')}>
                  <Button variant="ghost" size="sm">
                    צפה בהכל
                  </Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                {records.map((record) => (
                  <Link
                    key={record.id}
                    to={createPageUrl('Collection')}
                    className="group"
                  >
                    <div className="relative aspect-square rounded-lg overflow-hidden bg-stone-200 dark:bg-stone-800">
                      {record.cover_image ? (
                        <img
                          src={record.cover_image}
                          alt={record.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Disc3 className="w-12 h-12 text-stone-400 dark:text-stone-600" />
                        </div>
                      )}
                    </div>
                    <div className="mt-2 space-y-1">
                      <p className="text-sm font-medium truncate text-foreground">
                         {record.title}
                       </p>
                       <p className="text-xs text-muted-foreground truncate">
                        {record.artist}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Empty State */}
        {!isLoading && records.length === 0 && (
          <Card className="dark:bg-stone-900 dark:border-stone-800">
            <CardContent className="py-16 text-center space-y-4">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-stone-100 dark:bg-stone-800 rounded-full">
                <Disc3 className="w-8 h-8 text-stone-400 dark:text-stone-600" />
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-semibold text-foreground">האוסף שלך ריק</h3>
                  <p className="text-muted-foreground">
                  התחל לבנות את אוסף התקליטים שלך עכשיו
                </p>
              </div>
              <Link to={createPageUrl('Collection')}>
                <Button className="gap-2 bg-stone-900 dark:bg-amber-600 hover:bg-stone-800 dark:hover:bg-amber-700">
                  <Plus className="w-5 h-5" />
                  הוסף תקליט ראשון
                </Button>
              </Link>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
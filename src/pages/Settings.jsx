import React, { useState } from 'react';
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Trash2, LogOut, AlertTriangle, Youtube, CheckCircle2, Disc3, Music, Chrome, Info, Mail, Shield, BookOpen, HardDrive, RefreshCw } from "lucide-react";
import OnboardingTour from '@/components/onboarding/OnboardingTour';
import NotionSyncDialog from '@/components/settings/NotionSyncDialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function SettingsPage() {
  const [deleting, setDeleting] = useState(false);
  const [showTour, setShowTour] = useState(false);
  const [showNotionSync, setShowNotionSync] = useState(false);
  const [driveFileId, setDriveFileId] = useState('');
  const [driveSyncing, setDriveSyncing] = useState(false);
  const [driveSyncResult, setDriveSyncResult] = useState(null);
  const [connectingYouTube, setConnectingYouTube] = useState(false);
  const [connectingSpotify, setConnectingSpotify] = useState(false);
  const [connectingGoogle, setConnectingGoogle] = useState(false);
  const [discogsUsername, setDiscogsUsername] = useState('');

  const { data: user, refetch } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
  });

  React.useEffect(() => {
    if (user?.drive_backup_file_id) {
      setDriveFileId(user.drive_backup_file_id);
    }
  }, [user?.drive_backup_file_id]);

  const handleDriveSync = async () => {
    const fileId = driveFileId.trim();
    if (!fileId) { alert('נא להזין מזהה קובץ Google Drive'); return; }
    setDriveSyncing(true);
    setDriveSyncResult(null);
    try {
      const { data } = await base44.functions.invoke('driveBackupSync', { file_id: fileId });
      setDriveSyncResult(data);
      refetch();
    } catch (error) {
      alert('שגיאה בסנכרון: ' + error.message);
    }
    setDriveSyncing(false);
  };

  // Handle OAuth callbacks from YouTube and Spotify
  React.useEffect(() => {
    const handleOAuthCallback = async () => {
      const queryParams = new URLSearchParams(window.location.search);
      const code = queryParams.get('code');
      const state = queryParams.get('state');

      if (code && state) {
        const redirectUri = `${window.location.origin}${window.location.pathname}`;

        try {
          if (state === 'youtube') {
            setConnectingYouTube(true);
            await base44.functions.invoke('exchangeYouTubeToken', { code, redirect_uri: redirectUri });
            alert('חיבור ליוטיוב הצליח!');
          } else if (state.startsWith('spotify_')) {
            setConnectingSpotify(true);
            await base44.functions.invoke('exchangeSpotifyToken', { code, redirect_uri: redirectUri });
            alert('חיבור לספוטיפיי הצליח!');
          } else if (state.startsWith('google_')) {
            setConnectingGoogle(true);
            await base44.functions.invoke('googleAuth', { action: 'exchange_token', code, redirect_uri: redirectUri });
            alert('חיבור לגוגל הצליח!');
          }
          refetch();
        } catch (error) {
          alert('שגיאה בחיבור: ' + error.message);
        } finally {
          setConnectingYouTube(false);
          setConnectingSpotify(false);
          setConnectingGoogle(false);
        }

        window.history.replaceState({}, '', window.location.pathname);
      }
    };

    handleOAuthCallback();
  }, [refetch]);

  const handleConnectYouTube = async () => {
    setConnectingYouTube(true);
    try {
      const { data } = await base44.functions.invoke('youtubeAuth', {
        action: 'get_auth_url'
      });
      
      window.location.href = data.auth_url;
    } catch (error) {
      alert('שגיאה בחיבור ליוטיוב: ' + error.message);
      setConnectingYouTube(false);
    }
  };

  const handleDisconnectYouTube = async () => {
    try {
      await base44.functions.invoke('youtubeAuth', { action: 'disconnect' });
      refetch();
      alert('ההתחברות ליוטיוב הוסרה');
    } catch (error) {
      alert('שגיאה: ' + error.message);
    }
  };

  const handleConnectDiscogs = async () => {
    if (!discogsUsername.trim()) {
      alert('נא להזין שם משתמש ב-Discogs');
      return;
    }
    try {
      await base44.functions.invoke('discogsAuth', {
        action: 'connect',
        username: discogsUsername.trim()
      });
      refetch();
      alert('חיבור ל-Discogs הצליח!');
      setDiscogsUsername('');
    } catch (error) {
      alert('שגיאה בחיבור ל-Discogs: ' + error.message);
    }
  };

  const handleDisconnectDiscogs = async () => {
    try {
      await base44.functions.invoke('discogsAuth', { action: 'disconnect' });
      refetch();
      alert('ההתחברות ל-Discogs הוסרה');
    } catch (error) {
      alert('שגיאה: ' + error.message);
    }
  };

  const handleConnectSpotify = async () => {
    try {
      const { data } = await base44.functions.invoke('spotifyAuth', {
        action: 'get_auth_url',
        redirect_uri: window.location.origin
      });

      const popup = window.open(data.auth_url, 'spotify_auth', 'width=500,height=700');
      
      // Listen for message from popup
      const handleMessage = (event) => {
        if (event.data?.type === 'spotify_success') {
          window.removeEventListener('message', handleMessage);
          refetch();
          alert('חיבור לספוטיפיי הצליח!');
        }
      };
      window.addEventListener('message', handleMessage);

      // Fallback: poll for popup close
      const pollTimer = setInterval(() => {
        if (popup?.closed) {
          clearInterval(pollTimer);
          window.removeEventListener('message', handleMessage);
          refetch();
        }
      }, 1000);
    } catch (error) {
      alert('שגיאה בחיבור לספוטיפיי: ' + error.message);
    }
  };

  const handleDisconnectSpotify = async () => {
    try {
      await base44.functions.invoke('spotifyAuth', { action: 'disconnect' });
      refetch();
      alert('ההתחברות לספוטיפיי הוסרה');
    } catch (error) {
      alert('שגיאה: ' + error.message);
    }
  };

  const handleConnectGoogle = async () => {
    setConnectingGoogle(true);
    try {
      const { data } = await base44.functions.invoke('googleAuth', {
        action: 'get_auth_url',
        redirect_uri: window.location.origin
      });
      
      window.location.href = data.auth_url;
    } catch (error) {
      alert('שגיאה בחיבור לגוגל: ' + error.message);
      setConnectingGoogle(false);
    }
  };

  const handleDisconnectGoogle = async () => {
    try {
      await base44.functions.invoke('googleAuth', { action: 'disconnect' });
      refetch();
      alert('ההתחברות לגוגל הוסרה');
    } catch (error) {
      alert('שגיאה: ' + error.message);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      // Delete all user records first
      const records = await base44.entities.Record.filter({ created_by: user.email });
      for (const record of records) {
        await base44.entities.Record.delete(record.id);
      }
      
      // Delete all playlists
      const playlists = await base44.entities.Playlist.filter({ created_by: user.email });
      for (const playlist of playlists) {
        await base44.entities.Playlist.delete(playlist.id);
      }

      // Logout
      await base44.auth.logout();
      
      alert('החשבון נמחק בהצלחה');
    } catch (error) {
      alert('שגיאה במחיקת החשבון: ' + error.message);
    }
    setDeleting(false);
  };

  return (
    <div className="min-h-screen p-6 pb-24 md:pb-6" dir="rtl">
      <OnboardingTour show={showTour} onClose={() => setShowTour(false)} />
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-stone-900 dark:text-white">הגדרות</h1>
          <p className="text-stone-600 dark:text-stone-400 mt-1">נהל את חשבונך והעדפותיך</p>
        </div>

        {/* User Info */}
        <Card className="dark:bg-stone-900 dark:border-stone-800">
          <CardHeader>
            <CardTitle>פרטי חשבון</CardTitle>
            <CardDescription className="dark:text-stone-400">המידע שלך ב-VinylVault</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between py-2 border-b dark:border-stone-800">
              <span className="text-stone-600 dark:text-stone-400">שם</span>
              <span className="font-medium dark:text-white">{user?.full_name}</span>
            </div>
            <div className="flex justify-between py-2 border-b dark:border-stone-800">
              <span className="text-stone-600 dark:text-stone-400">אימייל</span>
              <span className="font-medium dark:text-white">{user?.email}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-stone-600 dark:text-stone-400">תפקיד</span>
              <span className="font-medium dark:text-white">{user?.role === 'admin' ? 'מנהל' : 'משתמש'}</span>
            </div>
          </CardContent>
        </Card>

        {/* Music Services Integration */}
        <Card className="dark:bg-stone-900 dark:border-stone-800">
          <CardHeader>
            <CardTitle>חיבור לשירותי מוזיקה</CardTitle>
            <CardDescription className="dark:text-stone-400">
              חבר את החשבונות שלך לשירותים נוספים
            </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
            {/* YouTube Music */}
            <div className="flex items-center justify-between p-3 border dark:border-stone-800 rounded-lg">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-red-100 dark:bg-red-900/20 rounded-lg">
                  <Youtube className="w-5 h-5 text-red-600 dark:text-red-400" />
                </div>
                <div>
                  <p className="font-medium dark:text-white">YouTube Music</p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {user?.youtube_connected ? 'מחובר' : 'לא מחובר'}
                  </p>
                </div>
              </div>
              {user?.youtube_connected ? (
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-600" />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleDisconnectYouTube}
                  >
                    נתק
                  </Button>
                </div>
              ) : (
                <Button
                  size="sm"
                  onClick={handleConnectYouTube}
                  disabled={connectingYouTube}
                  className="bg-red-600 hover:bg-red-700"
                >
                  חבר
                </Button>
              )}
            </div>

            {/* Spotify */}
            <div className="border dark:border-stone-800 rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-green-100 dark:bg-green-900/20 rounded-lg">
                    <Music className="w-5 h-5 text-green-600 dark:text-green-400" />
                  </div>
                  <div>
                    <p className="font-medium dark:text-white">Spotify</p>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {user?.spotify_connected ? 'מחובר' : 'לא מחובר'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {user?.spotify_connected && (
                    <CheckCircle2 className="w-4 h-4 text-green-600" />
                  )}
                  {user?.spotify_connected ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleDisconnectSpotify}
                    >
                      נתק
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    onClick={handleConnectSpotify}
                    disabled={connectingSpotify}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    {user?.spotify_connected ? 'התחבר מחדש' : 'חבר'}
                  </Button>
                </div>
              </div>
              {!user?.spotify_connected && (
                <Alert className="bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800">
                 <AlertDescription className="text-xs text-amber-800 dark:text-amber-200">
                   <strong>חשוב:</strong> ב-Spotify Developer Dashboard תחת Redirect URIs, הוסף בדיוק:<br/>
                   <code className="bg-white dark:bg-stone-800 px-2 py-1 rounded mt-1 inline-block select-all text-green-700 dark:text-green-400 font-bold">
                     {window.location.origin}
                   </code>
                   <span className="block mt-1 text-stone-500">(ללא "/" בסוף)</span>
                 </AlertDescription>
                </Alert>
              )}
            </div>

            {/* Google */}
            <div className="flex items-center justify-between p-3 border dark:border-stone-800 rounded-lg">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 dark:bg-blue-900/20 rounded-lg">
                  <Chrome className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <p className="font-medium dark:text-white">Google</p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {user?.google_connected ? 'מחובר' : 'לא מחובר'}
                  </p>
                </div>
              </div>
              {user?.google_connected ? (
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-600" />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleDisconnectGoogle}
                  >
                    נתק
                  </Button>
                </div>
              ) : (
                <Button
                  size="sm"
                  onClick={handleConnectGoogle}
                  disabled={connectingGoogle}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  חבר
                </Button>
              )}
            </div>

            {/* Discogs */}
            <div className="flex items-center justify-between p-3 border dark:border-stone-800 rounded-lg">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-stone-100 dark:bg-stone-800 rounded-lg">
                  <Disc3 className="w-5 h-5 text-stone-600 dark:text-stone-400" />
                </div>
                <div className="flex-1">
                  <p className="font-medium dark:text-white">Discogs</p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {user?.discogs_connected ? `מחובר - ${user.discogs_username}` : 'לא מחובר'}
                  </p>
                </div>
              </div>
              {user?.discogs_connected ? (
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-600" />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleDisconnectDiscogs}
                  >
                    נתק
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Input
                    placeholder="שם משתמש"
                    value={discogsUsername}
                    onChange={(e) => setDiscogsUsername(e.target.value)}
                    className="w-32 h-8"
                  />
                  <Button
                    size="sm"
                    onClick={handleConnectDiscogs}
                    className="bg-stone-900 dark:bg-stone-700 hover:bg-stone-800"
                  >
                    חבר
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Notion Sync */}
        <Card className="dark:bg-stone-900 dark:border-stone-800">
          <CardHeader>
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 bg-black dark:bg-white rounded flex items-center justify-center">
                <span className="text-white dark:text-black text-[10px] font-bold">N</span>
              </div>
              <CardTitle>סנכרון עם Notion</CardTitle>
            </div>
            <CardDescription className="dark:text-stone-400">
              ייצא ויבא תקליטים ופלייליסטים מ-Notion
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => setShowNotionSync(true)} className="w-full gap-2 bg-black hover:bg-stone-800 text-white">
              <RefreshCw className="w-4 h-4" />
              פתח סנכרון Notion
            </Button>
          </CardContent>
        </Card>
        <NotionSyncDialog open={showNotionSync} onClose={() => setShowNotionSync(false)} />

        {/* Google Drive Backup Sync */}
        <Card className="dark:bg-stone-900 dark:border-stone-800">
          <CardHeader>
            <div className="flex items-center gap-2">
              <HardDrive className="w-5 h-5 text-blue-500" />
              <CardTitle>סנכרון גיבוי מ-Google Drive</CardTitle>
            </div>
            <CardDescription className="dark:text-stone-400">
              הזן מזהה קובץ JSON שמור ב-Google Drive. האוסף יתעדכן אוטומטית כשהקובץ משתנה.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input
                placeholder="מזהה קובץ Drive (file ID)"
                value={driveFileId}
                onChange={(e) => setDriveFileId(e.target.value)}
                className="flex-1 text-left"
                dir="ltr"
              />
              <Button
                onClick={handleDriveSync}
                disabled={driveSyncing}
                className="gap-2 bg-blue-600 hover:bg-blue-700 shrink-0"
              >
                <RefreshCw className={`w-4 h-4 ${driveSyncing ? 'animate-spin' : ''}`} />
                {driveSyncing ? 'מסנכרן...' : 'סנכרן עכשיו'}
              </Button>
            </div>
            {user?.drive_backup_file_id && (
              <p className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                קובץ מוגדר — הסנכרון יופעל אוטומטית בכל שינוי בקובץ
              </p>
            )}
            {driveSyncResult && (
              <Alert className="bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800">
                <AlertDescription className="text-green-800 dark:text-green-300 text-sm">
                  ✓ סנכרון הושלם: {driveSyncResult.created} נוצרו, {driveSyncResult.updated} עודכנו, {driveSyncResult.skipped} דולגו (מתוך {driveSyncResult.total})
                </AlertDescription>
              </Alert>
            )}
            <p className="text-xs text-stone-500 dark:text-stone-400">
              כדי למצוא את מזהה הקובץ: פתח את הקובץ ב-Google Drive והעתק את החלק בURL אחרי /d/ ולפני /view
            </p>
          </CardContent>
        </Card>

        {/* Logout */}
        <Card className="dark:bg-stone-900 dark:border-stone-800">
          <CardHeader>
            <CardTitle>התנתקות</CardTitle>
            <CardDescription className="dark:text-stone-400">התנתק מהחשבון שלך</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              onClick={() => base44.auth.logout()}
              className="gap-2 w-full"
            >
              <LogOut className="w-4 h-4" />
              התנתק
            </Button>
          </CardContent>
        </Card>

        {/* About */}
        <Card className="dark:bg-stone-900 dark:border-stone-800">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Info className="w-5 h-5 text-stone-600 dark:text-stone-400" />
              <CardTitle>אודות</CardTitle>
            </div>
            <CardDescription className="dark:text-stone-400">מידע על האפליקציה</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3 p-4 bg-stone-50 dark:bg-stone-800 rounded-xl">
              <div className="p-3 bg-gradient-to-br from-stone-800 to-stone-900 dark:from-amber-500 dark:to-amber-600 rounded-xl">
                <Disc3 className="w-6 h-6 text-amber-400 dark:text-white" />
              </div>
              <div>
                <p className="font-bold text-lg text-foreground">VinylVault</p>
                <p className="text-sm text-muted-foreground">קטלוג אוסף תקליטים חכם</p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between py-2 border-b dark:border-stone-800">
                <div className="flex items-center gap-2 text-stone-600 dark:text-stone-400">
                  <Shield className="w-4 h-4" />
                  <span>פותח על ידי</span>
                </div>
                <span className="font-medium dark:text-white">{user?.full_name || '—'}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b dark:border-stone-800">
                <div className="flex items-center gap-2 text-stone-600 dark:text-stone-400">
                  <Mail className="w-4 h-4" />
                  <span>אימייל ליצירת קשר</span>
                </div>
                <a href={`mailto:${user?.email}`} className="font-medium text-amber-600 dark:text-amber-400 hover:underline">
                  {user?.email || '—'}
                </a>
              </div>
              <div className="flex items-center justify-between py-2">
                <div className="flex items-center gap-2 text-stone-600 dark:text-stone-400">
                  <Info className="w-4 h-4" />
                  <span>פלטפורמה</span>
                </div>
                <span className="font-medium dark:text-white">Base44</span>
              </div>
            </div>

            <Button
              variant="outline"
              className="w-full gap-2"
              onClick={() => setShowTour(true)}
            >
              <BookOpen className="w-4 h-4" />
              הצג הדרכה מחדש
            </Button>

            <p className="text-xs text-center text-muted-foreground pt-2">
              © {new Date().getFullYear()} VinylVault · כל הזכויות שמורות
            </p>
          </CardContent>
        </Card>

        {/* Delete Account */}
        <Card className="dark:bg-stone-900 dark:border-red-900 border-red-200">
          <CardHeader>
            <CardTitle className="text-red-600 dark:text-red-400">אזור סכנה</CardTitle>
            <CardDescription className="dark:text-stone-400">פעולות בלתי הפיכות</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert className="border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-900/20">
              <AlertTriangle className="h-4 w-4 text-red-600" />
              <AlertDescription className="text-red-800 dark:text-red-400">
                מחיקת החשבון תמחק את כל התקליטים, הפלייליסטים והנתונים שלך לצמיתות. פעולה זו אינה ניתנת לביטול.
              </AlertDescription>
            </Alert>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="destructive"
                  className="gap-2 w-full"
                  disabled={deleting}
                >
                  <Trash2 className="w-4 h-4" />
                  מחק חשבון לצמיתות
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent dir="rtl">
                <AlertDialogHeader>
                  <AlertDialogTitle>האם אתה בטוח לחלוטין?</AlertDialogTitle>
                  <AlertDialogDescription>
                    פעולה זו תמחק את החשבון שלך ואת כל הנתונים הקשורים אליו לצמיתות.
                    לא ניתן לשחזר את הנתונים לאחר מחיקתם.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>ביטול</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={handleDeleteAccount}
                    className="bg-red-600 hover:bg-red-700"
                  >
                    כן, מחק את החשבון
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
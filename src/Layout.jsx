import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from './utils';
import { base44 } from '@/api/base44Client';
import { Home, Disc3, ListMusic, Search, Moon, Sun, Settings, LogIn, Radio, ChevronRight } from 'lucide-react';
import { ThemeProvider, useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AccessibilityMenu from '@/components/AccessibilityMenu';
import ScrollToTopButton from '@/components/ScrollToTopButton';

function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      className="rounded-lg"
    >
      <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
      <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
    </Button>
  );
}

const ROOT_PAGES = ['Home', 'Collection', 'Playlists', 'Search', 'DJMode', 'Settings'];

function LayoutContent({ children, currentPageName }) {
  const [isAuthenticated, setIsAuthenticated] = useState(null);
  const showBack = isAuthenticated && !ROOT_PAGES.includes(currentPageName);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const authenticated = await base44.auth.isAuthenticated();
        setIsAuthenticated(authenticated);
      } catch (error) {
        setIsAuthenticated(false);
      }
    };
    checkAuth();
  }, []);

  if (isAuthenticated === null) {
    return <div className="min-h-screen flex items-center justify-center">
      <Disc3 className="w-12 h-12 text-stone-400 animate-spin" />
    </div>;
  }

  const navItems = [
    { name: 'Home', label: 'בית', icon: Home },
    { name: 'Collection', label: 'אוסף', icon: Disc3 },
    { name: 'Playlists', label: 'פלייליסטים', icon: ListMusic },
    { name: 'Search', label: 'חיפוש', icon: Search },
    { name: 'DJMode', label: 'DJ', icon: Radio },
    { name: 'Settings', label: 'הגדרות', icon: Settings }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-stone-50 via-stone-100 to-amber-50 dark:from-stone-950 dark:via-stone-900 dark:to-stone-950" dir="rtl">
      {/* Top Navigation */}
      <header className="bg-white/80 dark:bg-stone-900/80 backdrop-blur-md border-b border-stone-200 dark:border-stone-800 sticky top-0 z-50" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            {showBack && (
              <button
                onClick={() => window.history.back()}
                className="p-2 rounded-lg text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors select-none"
                aria-label="חזרה"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
            <Link to={createPageUrl('Home')} className="flex items-center gap-3 select-none">
              <div className="p-2 bg-gradient-to-br from-stone-800 to-stone-900 dark:from-amber-500 dark:to-amber-600 rounded-xl">
                <Disc3 className="w-6 h-6 text-amber-400 dark:text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-stone-900 dark:text-white">VinylVault</h1>
                <p className="text-xs text-stone-500 dark:text-stone-400">קטלוג האוסף שלך</p>
              </div>
            </Link>
            
            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-1">
              <ThemeToggle />
              {isAuthenticated ? (
                navItems.map(item => {
                  const Icon = item.icon;
                  const isActive = currentPageName === item.name;
                  return (
                    <Link
                      key={item.name}
                      to={createPageUrl(item.name)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all select-none ${
                        isActive 
                          ? 'bg-stone-900 dark:bg-amber-600 text-white' 
                          : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })
              ) : (
                <Button
                  onClick={() => base44.auth.redirectToLogin()}
                  className="gap-2 bg-stone-900 dark:bg-amber-600 hover:bg-stone-800 dark:hover:bg-amber-700"
                >
                  <LogIn className="w-5 h-5" />
                  התחבר
                </Button>
              )}
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main>
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-stone-900/95 backdrop-blur-md border-t border-stone-200 dark:border-stone-800 z-50" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="flex items-center justify-around px-1 py-2">
          <ThemeToggle />
          {isAuthenticated ? (
            navItems.map(item => {
              const Icon = item.icon;
              const isActive = currentPageName === item.name;
              return (
                <Link
                  key={item.name}
                  to={createPageUrl(item.name)}
                  className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded-lg transition-all select-none min-h-[48px] min-w-[48px] ${
                    isActive 
                      ? 'bg-stone-900 dark:bg-amber-600 text-white' 
                      : 'text-stone-600 dark:text-stone-300'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] font-medium">{item.label}</span>
                </Link>
              );
            })
          ) : (
            <Button
              onClick={() => base44.auth.redirectToLogin()}
              className="gap-2 bg-stone-900 dark:bg-amber-600"
            >
              <LogIn className="w-5 h-5" />
              התחבר
            </Button>
          )}
        </div>
      </nav>

      <ScrollToTopButton />

      {/* Bottom Padding for Mobile Nav */}
      <div className="md:hidden" style={{ height: 'calc(4.5rem + env(safe-area-inset-bottom))' }} />
    </div>
  );
}

export default function Layout({ children, currentPageName }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <LayoutContent children={children} currentPageName={currentPageName} />
    </ThemeProvider>
  );
}
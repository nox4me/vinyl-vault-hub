import React, { useState } from 'react';
import { Menu, ArrowRight } from 'lucide-react';
import { createPageUrl } from '@/utils';
import { Link, useNavigate } from 'react-router-dom';

export default function AccessibilityMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();

  const pages = [
    { name: 'Home', label: 'בית' },
    { name: 'Collection', label: 'אוסף' },
    { name: 'Playlists', label: 'פלייליסטים' },
    { name: 'Search', label: 'חיפוש' },
    { name: 'Settings', label: 'הגדרות' }
  ];

  return (
    <>
      {/* Menu Button - Left Side */}
      <div className="fixed left-4 top-24 z-[100]" style={{ left: 'var(--safe-area-inset-left, 1rem)', top: 'calc(6rem + var(--safe-area-inset-top, 0))' }}>
        <button
          onClick={() => setIsOpen(!isOpen)}
          title="תפריט ניווט"
          className="flex items-center justify-center w-12 h-12 bg-stone-900 dark:bg-amber-600 hover:bg-stone-800 dark:hover:bg-amber-700 text-white rounded-full shadow-lg transition-all"
        >
          <Menu className="h-6 w-6" />
        </button>

        {isOpen && (
          <div className="absolute top-16 left-0 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg shadow-xl z-50">
            <div className="p-2">
              <div className="text-xs font-semibold text-stone-600 dark:text-stone-400 px-3 py-2">
                עבור לעמוד
              </div>
              {pages.map(page => (
                <Link
                  key={page.name}
                  to={createPageUrl(page.name)}
                  onClick={() => setIsOpen(false)}
                  className="block px-4 py-3 text-sm font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded transition-colors whitespace-nowrap"
                >
                  {page.label}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Back Button - Right Side */}
      <div className="fixed right-4 top-24 z-[100]" style={{ right: 'var(--safe-area-inset-right, 1rem)', top: 'calc(6rem + var(--safe-area-inset-top, 0))' }}>
        <button
          onClick={() => navigate(-1)}
          title="חזור"
          className="flex items-center justify-center w-12 h-12 bg-stone-900 dark:bg-amber-600 hover:bg-stone-800 dark:hover:bg-amber-700 text-white rounded-full shadow-lg transition-all"
        >
          <ArrowRight className="h-6 w-6" />
        </button>
      </div>
    </>
  );
}
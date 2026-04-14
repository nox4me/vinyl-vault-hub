import React, { useState, useEffect } from 'react';
import { ChevronUp } from 'lucide-react';

export default function ScrollToTopButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 300);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className="fixed bottom-24 left-4 md:bottom-8 md:left-8 z-50 p-3 rounded-full bg-stone-900 dark:bg-amber-600 text-white shadow-lg hover:bg-stone-700 dark:hover:bg-amber-500 transition-all"
      aria-label="חזרה למעלה"
    >
      <ChevronUp className="w-5 h-5" />
    </button>
  );
}
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Disc3, Search, ListMusic, Radio, Star, Settings, Plus, ChevronLeft, ChevronRight, X, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';

const STEPS = [
  {
    icon: Disc3,
    color: 'from-stone-700 to-stone-900',
    iconColor: 'text-amber-400',
    title: 'ברוך הבא ל-VinylVault! 🎵',
    desc: 'הכלי המושלם לניהול אוסף התקליטים שלך. בואו נסביר לך איך הכל עובד בכמה שלבים פשוטים.',
  },
  {
    icon: Plus,
    color: 'from-stone-600 to-stone-800',
    iconColor: 'text-white',
    title: 'הוסף תקליטים לאוסף',
    desc: 'בדף האוסף תוכל להוסיף תקליטים ידנית, לסרוק תמונה של שער התקליט, או לייבא מ-Discogs. כל תקליט יכול לכלול שירים, BPM, דירוג ועוד.',
  },
  {
    icon: Search,
    color: 'from-blue-600 to-blue-800',
    iconColor: 'text-white',
    title: 'חפש ב-Discogs ו-Spotify',
    desc: 'דף החיפוש מאפשר לך לחפש תקליטים ב-Discogs ולהוסיף אותם ישירות לאוסף עם כל הפרטים — כולל רשימת שירים ותמונת שער.',
  },
  {
    icon: ListMusic,
    color: 'from-purple-600 to-purple-800',
    iconColor: 'text-white',
    title: 'צור פלייליסטים',
    desc: 'ארגן את התקליטים שלך לפלייליסטים לפי מצב רוח, אירוע או ז\'אנר. אפשר גם לייצא פלייליסטים ישירות ל-Spotify או YouTube.',
  },
  {
    icon: Radio,
    color: 'from-amber-500 to-amber-700',
    iconColor: 'text-white',
    title: 'מצב DJ',
    desc: 'במצב DJ תוכל להפעיל טיימר לכל שיר ולדעת מתי להחליף תקליט. יש תמיכה ב-2 דקים במקביל ותזכורת כשנותרת דקה אחרונה.',
  },
  {
    icon: Star,
    color: 'from-pink-500 to-pink-700',
    iconColor: 'text-white',
    title: 'רשימת משאלות',
    desc: 'שמור תקליטים שאתה רוצה לרכוש בעתיד. כשתשיג אותם, העבר אותם בקלות לאוסף הרגיל.',
  },
  {
    icon: Sparkles,
    color: 'from-emerald-600 to-emerald-800',
    iconColor: 'text-white',
    title: 'אתה מוכן! 🎉',
    desc: 'זהו! עכשיו אתה יודע הכל. תוכל לחזור על הדרכה זו בכל עת דרך דף ההגדרות. בהצלחה ותהנה מהאוסף שלך!',
  },
];

const STORAGE_KEY = 'vinylvault_onboarding_done';

export function useOnboarding() {
  const [show, setShow] = useState(false);
  const [skipped, setSkipped] = useState(false);

  useEffect(() => {
    const done = localStorage.getItem(STORAGE_KEY);
    if (!done) {
      const t = setTimeout(() => setShow(true), 800);
      return () => clearTimeout(t);
    }
  }, []);

  const startTour = () => { setSkipped(false); setShow(true); };
  const closeTour = () => {
    localStorage.setItem(STORAGE_KEY, 'true');
    setShow(false);
  };
  const skipTour = () => {
    localStorage.setItem(STORAGE_KEY, 'true');
    setShow(false);
    setSkipped(true);
  };

  return { show, skipped, startTour, closeTour, skipTour };
}

export default function OnboardingTour({ show, onClose, onSkip }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (show) setStep(0);
  }, [show]);

  const current = STEPS[step];
  const Icon = current.icon;
  const isLast = step === STEPS.length - 1;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          dir="rtl"
        >
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            transition={{ duration: 0.3 }}
            className="bg-white dark:bg-stone-900 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
          >
            {/* Top colored section */}
            <div className={`bg-gradient-to-br ${current.color} p-8 flex flex-col items-center text-center relative`}>
              <button
                onClick={onClose}
                className="absolute top-3 left-3 text-white/60 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="w-20 h-20 rounded-2xl bg-white/10 flex items-center justify-center mb-4">
                <Icon className={`w-10 h-10 ${current.iconColor}`} />
              </div>
              {/* Step dots */}
              <div className="flex gap-1.5">
                {STEPS.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setStep(i)}
                    className={`rounded-full transition-all ${
                      i === step ? 'w-5 h-2 bg-white' : 'w-2 h-2 bg-white/40'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Content */}
            <div className="p-6 text-center space-y-3">
              <h2 className="text-xl font-bold text-stone-900 dark:text-white">{current.title}</h2>
              <p className="text-stone-600 dark:text-stone-400 text-sm leading-relaxed">{current.desc}</p>
            </div>

            {/* Actions */}
            <div className="px-6 pb-6 flex items-center justify-between gap-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setStep(s => s - 1)}
                disabled={step === 0}
                className="gap-1 text-stone-500"
              >
                <ChevronRight className="w-4 h-4" />
                הקודם
              </Button>

              <button
                onClick={onSkip || onClose}
                className="text-xs text-stone-400 hover:text-stone-600 dark:hover:text-stone-300 transition-colors underline underline-offset-2"
              >
                דלג
              </button>

              {isLast ? (
                <Button
                  size="sm"
                  onClick={onClose}
                  className="gap-1 bg-stone-900 dark:bg-amber-600 hover:bg-stone-800 dark:hover:bg-amber-700"
                >
                  <Sparkles className="w-4 h-4" />
                  בואו נתחיל!
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={() => setStep(s => s + 1)}
                  className="gap-1 bg-stone-900 dark:bg-amber-600 hover:bg-stone-800 dark:hover:bg-amber-700"
                >
                  הבא
                  <ChevronLeft className="w-4 h-4" />
                </Button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, Square, Disc3, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

function parseDuration(duration) {
  if (!duration) return null;
  const parts = duration.toString().split(':').map(Number);
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

function formatTime(seconds) {
  if (seconds === null || seconds === undefined || isNaN(seconds)) return '00:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function DeckTimer({ track, record, deckLabel, compact = false, onClose }) {
  const parsedDuration = parseDuration(track?.duration);
  const [customDuration, setCustomDuration] = useState('');
  const [customSeconds, setCustomSeconds] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [warned, setWarned] = useState(false);
  const intervalRef = useRef(null);

  const totalSeconds = parsedDuration || customSeconds;
  const remaining = totalSeconds ? totalSeconds - elapsed : null;
  const progress = totalSeconds ? Math.min((elapsed / totalSeconds) * 100, 100) : 0;
  const isFinished = totalSeconds && elapsed >= totalSeconds;
  const isWarning = remaining !== null && remaining <= 60 && remaining > 0;

  // Reset when track changes
  useEffect(() => {
    setElapsed(0);
    setRunning(false);
    setWarned(false);
    setCustomSeconds(null);
    setCustomDuration('');
  }, [track?.title, track?.number, record?.id]);

  // 1-minute warning
  useEffect(() => {
    if (isWarning && !warned && running) {
      setWarned(true);
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    }
  }, [isWarning, warned, running]);

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setElapsed(prev => {
          if (totalSeconds && prev >= totalSeconds) {
            clearInterval(intervalRef.current);
            setRunning(false);
            return totalSeconds;
          }
          return prev + 1;
        });
      }, 1000);
    } else {
      clearInterval(intervalRef.current);
    }
    return () => clearInterval(intervalRef.current);
  }, [running, totalSeconds]);

  const reset = () => { setElapsed(0); setRunning(false); setWarned(false); };

  const handleSetCustomDuration = () => {
    const trimmed = customDuration.trim();
    let secs = null;
    if (trimmed.includes(':')) {
      const [m, s] = trimmed.split(':').map(Number);
      if (!isNaN(m) && !isNaN(s)) secs = m * 60 + s;
    } else {
      const n = parseInt(trimmed);
      if (!isNaN(n)) secs = n * 60;
    }
    if (secs && secs > 0) {
      setCustomSeconds(secs);
      setElapsed(0);
      setWarned(false);
    }
  };

  const timerColor = isFinished ? 'text-red-400' : isWarning ? 'text-amber-400 animate-pulse' : 'text-white';
  const progressColor = isFinished ? 'bg-red-500' : isWarning ? 'bg-amber-500' : 'bg-green-500';
  const ringColor = isFinished ? '#ef4444' : isWarning ? '#f59e0b' : '#22c55e';

  // ─── COMPACT (dual deck) ───
  if (compact) {
    return (
      <div className={`bg-stone-900 rounded-xl p-3 border-2 transition-colors ${
        isWarning && running ? 'border-amber-500' : isFinished ? 'border-red-500' : 'border-stone-700'
      }`}>
        <div className="flex items-center justify-between mb-2">
          <Badge className={`${deckLabel === 'A' ? 'bg-blue-600' : 'bg-purple-600'} text-white text-xs px-2`}>
            דק {deckLabel}
          </Badge>
          {isWarning && running && (
            <span className="flex items-center gap-1 text-amber-400 text-xs animate-pulse font-medium">
              <Bell className="w-3 h-3" /> דקה אחרונה!
            </span>
          )}
        </div>

        {!track ? (
          <div className="flex items-center justify-center h-16 text-stone-600 text-xs">
            לחץ {deckLabel} ליד שיר להקצאה
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 mb-2">
              {record?.cover_image ? (
                <img src={record.cover_image} className={`w-8 h-8 rounded-full object-cover flex-shrink-0 ${running ? 'animate-spin' : ''}`} style={{ animationDuration: '4s' }} alt="" />
              ) : (
                <div className={`w-8 h-8 rounded-full bg-stone-800 flex items-center justify-center flex-shrink-0 ${running ? 'animate-spin' : ''}`} style={{ animationDuration: '4s' }}>
                  <Disc3 className="w-4 h-4 text-stone-500" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-white text-xs font-semibold truncate">{track.title}</p>
                <p className="text-stone-400 text-xs truncate">{record?.artist}</p>
                <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                  {record?.record_number && <span className="text-stone-500 text-[10px] font-mono">#{record.record_number}</span>}
                  {record?.speed && <span className="text-amber-500 text-[10px] font-bold">{record.speed} RPM</span>}
                  {track.bpm && <span className="text-indigo-400 text-[10px] font-medium">{track.bpm} BPM</span>}
                </div>
              </div>
            </div>

            <div className={`text-center text-3xl font-mono font-bold mb-2 ${timerColor}`}>
              {remaining !== null ? formatTime(remaining) : formatTime(elapsed)}
            </div>

            {!totalSeconds && (
              <div className="flex gap-1 mb-2">
                <Input
                  value={customDuration}
                  onChange={e => setCustomDuration(e.target.value)}
                  placeholder="3:45"
                  className="h-7 text-xs bg-stone-800 border-stone-600 text-white placeholder-stone-600"
                  onKeyDown={e => e.key === 'Enter' && handleSetCustomDuration()}
                />
                <Button size="sm" onClick={handleSetCustomDuration} className="h-7 px-2 text-xs bg-amber-600 hover:bg-amber-700 flex-shrink-0">
                  קבע
                </Button>
              </div>
            )}

            <div className="flex gap-2 mb-2">
              <Button
                onClick={() => setRunning(!running)}
                disabled={isFinished && !!totalSeconds}
                className={`flex-1 h-8 text-xs ${running ? 'bg-amber-600 hover:bg-amber-700' : 'bg-green-600 hover:bg-green-700'}`}
              >
                {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              </Button>
              <Button onClick={reset} variant="outline" className="h-8 px-3 border-stone-600 text-stone-300 hover:bg-stone-800">
                <Square className="w-3 h-3" />
              </Button>
            </div>

            {totalSeconds && (
              <div className="w-full h-1 bg-stone-800 rounded-full overflow-hidden">
                <div className={`h-full rounded-full transition-all ${progressColor}`} style={{ width: `${progress}%` }} />
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // ─── FULLSCREEN ───
  return (
    <div className="flex flex-col items-center w-full">
      <div className="text-center mb-6">
        {record?.cover_image ? (
          <img src={record.cover_image} alt={record?.title}
            className={`w-28 h-28 rounded-full object-cover mx-auto mb-3 shadow-2xl ${running ? 'animate-spin' : ''}`}
            style={{ animationDuration: '4s' }}
          />
        ) : (
          <div className={`w-28 h-28 rounded-full bg-stone-800 flex items-center justify-center mx-auto mb-3 ${running ? 'animate-spin' : ''}`} style={{ animationDuration: '4s' }}>
            <Disc3 className="w-14 h-14 text-stone-400" />
          </div>
        )}
        <p className="text-stone-400 text-sm">{record?.artist}</p>
        <h2 className="text-white text-lg font-bold">{record?.title}</h2>
        <div className="flex items-center justify-center gap-2 mt-1 flex-wrap">
          <Badge className="bg-amber-600 text-white text-xs">#{track.number}</Badge>
          <span className="text-amber-400 font-medium">{track.title}</span>
        </div>
        <div className="flex items-center justify-center gap-3 mt-2 flex-wrap">
          {record?.record_number && <span className="text-stone-400 text-xs font-mono">תקליט #{record.record_number}</span>}
          {record?.speed && <span className="text-amber-400 text-xs font-bold">{record.speed} RPM</span>}
          {track.bpm && <span className="text-indigo-400 text-xs font-medium">{track.bpm} BPM</span>}
        </div>
      </div>

      {isWarning && running && (
        <div className="flex items-center gap-2 px-4 py-2 bg-amber-900/50 border border-amber-600 rounded-xl text-amber-300 text-sm mb-4 animate-pulse">
          <Bell className="w-4 h-4" />
          נותרה דקה אחת!
        </div>
      )}

      {totalSeconds ? (
        <>
          <div className="relative w-48 h-48 mb-4">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="45" fill="none" stroke="#292524" strokeWidth="6" />
              <circle cx="50" cy="50" r="45" fill="none"
                stroke={ringColor} strokeWidth="6" strokeLinecap="round"
                strokeDasharray={`${2 * Math.PI * 45}`}
                strokeDashoffset={`${2 * Math.PI * 45 * (1 - progress / 100)}`}
                style={{ transition: 'stroke-dashoffset 0.5s ease, stroke 0.5s ease' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <div className={`text-4xl font-mono font-bold ${timerColor}`}>
                {formatTime(remaining ?? elapsed)}
              </div>
              <div className="text-stone-400 text-xs mt-1">
                {isFinished ? '⏱️ הסתיים' : remaining !== null ? 'נותרו' : 'עבר'}
              </div>
              <div className="text-stone-500 text-xs">{formatTime(elapsed)} עבר</div>
            </div>
          </div>
          <div className="w-48 h-1.5 bg-stone-800 rounded-full mb-4 overflow-hidden">
            <div className={`h-full rounded-full transition-all ${progressColor}`} style={{ width: `${progress}%` }} />
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center mb-6">
          <div className={`text-5xl font-mono font-bold text-white mb-4`}>{formatTime(elapsed)}</div>
          <div className="flex flex-col gap-2 items-center bg-stone-900 border border-stone-700 rounded-xl p-4">
            <p className="text-amber-400 text-sm font-medium">הגדר זמן ידנית:</p>
            <div className="flex gap-2">
              <Input
                value={customDuration}
                onChange={e => setCustomDuration(e.target.value)}
                placeholder="3:45"
                className="w-28 text-center bg-stone-800 border-stone-600 text-white placeholder-stone-500"
                onKeyDown={e => e.key === 'Enter' && handleSetCustomDuration()}
              />
              <Button onClick={handleSetCustomDuration} className="bg-amber-600 hover:bg-amber-700">קבע</Button>
            </div>
            <p className="text-stone-500 text-xs">פורמט: דקות:שניות (למשל 3:45)</p>
          </div>
        </div>
      )}

      <div className="flex gap-4">
        <Button
          onClick={() => setRunning(!running)}
          disabled={isFinished && !!totalSeconds}
          className={`w-14 h-14 rounded-full border-0 text-white ${running ? 'bg-amber-600 hover:bg-amber-700' : 'bg-green-600 hover:bg-green-700'}`}
          size="icon"
        >
          {running ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6" />}
        </Button>
        <Button onClick={reset} variant="outline" className="w-14 h-14 rounded-full border-stone-600 text-stone-300 hover:bg-stone-800" size="icon">
          <Square className="w-5 h-5" />
        </Button>
      </div>
      {totalSeconds && <div className="mt-3 text-stone-500 text-xs">{formatTime(totalSeconds)} סה״כ</div>}
    </div>
  );
}
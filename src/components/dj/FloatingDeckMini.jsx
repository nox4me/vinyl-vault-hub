import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, Square, Disc3, ChevronDown, ChevronUp, GripVertical } from "lucide-react";

function parseDuration(duration) {
  if (!duration) return null;
  const parts = duration.toString().split(':').map(Number);
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return null;
}

function formatTime(seconds) {
  if (!seconds && seconds !== 0) return '--:--';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function MiniDeck({ label, track, record, color }) {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const intervalRef = useRef(null);
  const totalSeconds = parseDuration(track?.duration);
  const remaining = totalSeconds ? totalSeconds - elapsed : null;
  const progress = totalSeconds ? Math.min((elapsed / totalSeconds) * 100, 100) : 0;
  const isFinished = totalSeconds && elapsed >= totalSeconds;
  const isWarning = remaining !== null && remaining <= 60 && remaining > 0;

  useEffect(() => {
    setElapsed(0);
    setRunning(false);
  }, [track?.title, track?.number, record?.id]);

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

  const reset = () => { setElapsed(0); setRunning(false); };

  const timerColor = isFinished ? 'text-red-400' : isWarning ? 'text-amber-400' : 'text-white';
  const bgBorder = isWarning && running ? 'border-amber-500' : isFinished ? 'border-red-500' : `border-${color}-800`;

  return (
    <div className={`flex-1 rounded-lg p-2 border bg-stone-900 ${bgBorder} transition-colors`}>
      {/* Deck label */}
      <div className="flex items-center justify-between mb-1.5">
        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded text-white`}
          style={{ background: label === 'A' ? '#2563eb' : '#7c3aed' }}>
          {label}
        </span>
        {isWarning && running && (
          <span className="text-[9px] text-amber-400 animate-pulse font-bold">⚠ סיום!</span>
        )}
      </div>

      {!track ? (
        <div className="text-[10px] text-stone-600 text-center py-2">לחץ {label} ליד שיר</div>
      ) : (
        <>
          {/* Cover + info */}
          <div className="flex items-center gap-1.5 mb-1.5">
            {record?.cover_image ? (
              <img src={record.cover_image}
                className={`w-7 h-7 rounded-full object-cover flex-shrink-0 ${running ? 'animate-spin' : ''}`}
                style={{ animationDuration: '4s' }} alt="" />
            ) : (
              <div className={`w-7 h-7 rounded-full bg-stone-800 flex items-center justify-center flex-shrink-0 ${running ? 'animate-spin' : ''}`}
                style={{ animationDuration: '4s' }}>
                <Disc3 className="w-3.5 h-3.5 text-stone-500" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-[11px] text-white font-semibold truncate leading-tight">{track.title}</p>
              <p className="text-[10px] text-stone-500 truncate">{record?.artist}</p>
            </div>
          </div>

          {/* Timer */}
          <div className={`text-center text-xl font-mono font-bold mb-1.5 ${timerColor}`}>
            {remaining !== null ? formatTime(remaining) : formatTime(elapsed)}
          </div>

          {/* Progress bar */}
          {totalSeconds > 0 && (
            <div className="w-full h-1 bg-stone-800 rounded-full mb-1.5 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${isFinished ? 'bg-red-500' : isWarning ? 'bg-amber-500' : 'bg-green-500'}`}
                style={{ width: `${progress}%` }}
              />
            </div>
          )}

          {/* Controls */}
          <div className="flex gap-1">
            <button
              onClick={() => setRunning(!running)}
              disabled={isFinished && !!totalSeconds}
              className={`flex-1 h-6 rounded text-white text-xs flex items-center justify-center transition-colors ${
                running ? 'bg-amber-600 hover:bg-amber-700' : 'bg-green-600 hover:bg-green-700'
              } disabled:opacity-40`}
            >
              {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            </button>
            <button
              onClick={reset}
              className="h-6 w-6 rounded bg-stone-700 hover:bg-stone-600 flex items-center justify-center transition-colors"
            >
              <Square className="w-2.5 h-2.5 text-stone-300" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default function FloatingDeckMini({ deckA, deckB, visible }) {
  const [collapsed, setCollapsed] = useState(false);

  if (!visible) return null;
  if (!deckA.track && !deckB.track) return null;

  return (
    <div
      className="fixed bottom-28 md:bottom-6 left-3 z-50 w-64 md:w-72 rounded-xl bg-stone-950/95 border border-stone-700 shadow-2xl backdrop-blur-sm"
      dir="rtl"
      style={{ boxShadow: '0 0 30px rgba(0,0,0,0.8)' }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-stone-800 cursor-pointer select-none"
        onClick={() => setCollapsed(v => !v)}>
        <div className="flex items-center gap-2">
          <Disc3 className="w-3.5 h-3.5 text-amber-500" />
          <span className="text-xs font-bold text-stone-300">דקים</span>
        </div>
        {collapsed ? <ChevronUp className="w-3.5 h-3.5 text-stone-500" /> : <ChevronDown className="w-3.5 h-3.5 text-stone-500" />}
      </div>

      {!collapsed && (
        <div className="p-2 flex gap-2">
          <MiniDeck label="A" track={deckA.track} record={deckA.record} color="blue" />
          <MiniDeck label="B" track={deckB.track} record={deckB.record} color="purple" />
        </div>
      )}
    </div>
  );
}
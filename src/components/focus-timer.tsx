import React, { useCallback, useState, useEffect, useRef } from "react";
import { Play, Pause, RotateCcw, Volume2, VolumeX, Sparkles, X, Minimize2, Maximize2 } from "lucide-react";

interface FocusTimerProps {
  initialTitle?: string;
  onClose?: () => void;
  className?: string;
}

export function FocusTimer({ initialTitle, onClose, className = "" }: FocusTimerProps) {
  const [targetDuration, setTargetDuration] = useState<number>(25 * 60); // default 25 mins
  const [timeLeft, setTimeLeft] = useState<number>(25 * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const [taskName, setTaskName] = useState<string>(initialTitle || "Deep Focus Session");
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialTitle) {
      setTaskName(initialTitle);
    }
  }, [initialTitle]);

  // Audio chime using Web Audio API (zero external assets needed)
  const playChime = useCallback(() => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      
      const freqs = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6 chord
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.12);
        
        gain.gain.setValueAtTime(0, ctx.currentTime + idx * 0.12);
        gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + idx * 0.12 + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.12 + 1.2);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(ctx.currentTime + idx * 0.12);
        osc.stop(ctx.currentTime + idx * 0.12 + 1.3);
      });
    } catch {
      // AudioContext unavailable or restricted
    }
  }, [soundEnabled]);

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = window.setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(intervalRef.current!);
            setIsRunning(false);
            playChime();
            if ("Notification" in window && Notification.permission === "granted") {
              new Notification("Focus session complete!", {
                body: `Great job on: ${taskName}`,
                icon: "/icon.png"
              });
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning, playChime, taskName]);

  const toggleRun = () => {
    // Request notification permission if first time starting
    if (!isRunning && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
    setIsRunning(!isRunning);
  };

  const handleReset = (duration = targetDuration) => {
    setIsRunning(false);
    setTimeLeft(duration);
  };

  const setPreset = (mins: number) => {
    const sec = mins * 60;
    setTargetDuration(sec);
    handleReset(sec);
  };

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const progressPct = ((targetDuration - timeLeft) / targetDuration) * 100;

  if (isMinimized) {
    return (
      <div className={`flex items-center gap-2 bg-stone-900/90 text-stone-100 backdrop-blur-md px-3 py-1.5 rounded-full shadow-lg border border-stone-700/60 transition-all ${className}`}>
        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        <span className="font-mono font-medium text-xs">
          {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
        </span>
        <button
          onClick={toggleRun}
          className="text-stone-300 hover:text-white p-1 rounded transition"
          title={isRunning ? "Pause" : "Play"}
        >
          {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
        </button>
        <button
          onClick={() => setIsMinimized(false)}
          className="text-stone-400 hover:text-stone-200 p-1 rounded transition"
          title="Expand"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className={`w-72 bg-stone-900/95 text-stone-100 backdrop-blur-xl border border-stone-800 rounded-2xl p-4 shadow-2xl transition-all ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-stone-800/80 mb-3">
        <div className="flex items-center gap-2 overflow-hidden">
          <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
          <input
            type="text"
            value={taskName}
            onChange={(e) => setTaskName(e.target.value)}
            className="bg-transparent text-xs font-semibold text-stone-200 focus:outline-none focus:ring-1 focus:ring-emerald-500/50 rounded px-1 py-0.5 truncate w-full"
            placeholder="Focus target..."
          />
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="text-stone-400 hover:text-stone-200 p-1 rounded-md transition"
            title={soundEnabled ? "Mute audio chime" : "Enable chime"}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => setIsMinimized(true)}
            className="text-stone-400 hover:text-stone-200 p-1 rounded-md transition"
            title="Minimize"
          >
            <Minimize2 className="w-3.5 h-3.5" />
          </button>
          {onClose && (
            <button
              onClick={onClose}
              className="text-stone-400 hover:text-red-400 p-1 rounded-md transition"
              title="Close Timer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Timer Display */}
      <div className="text-center py-2">
        <div className="font-mono text-4xl font-bold tracking-tight text-white mb-2">
          {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-stone-800 rounded-full h-1.5 overflow-hidden mb-4">
          <div
            className="bg-gradient-to-r from-emerald-500 to-teal-400 h-1.5 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Presets */}
        <div className="flex justify-center gap-1.5 mb-4">
          <button
            onClick={() => setPreset(25)}
            className={`text-xs px-2.5 py-1 rounded-lg border transition ${
              targetDuration === 25 * 60
                ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300 font-medium"
                : "bg-stone-800/60 border-stone-700/50 text-stone-400 hover:text-stone-200"
            }`}
          >
            25m Focus
          </button>
          <button
            onClick={() => setPreset(5)}
            className={`text-xs px-2.5 py-1 rounded-lg border transition ${
              targetDuration === 5 * 60
                ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300 font-medium"
                : "bg-stone-800/60 border-stone-700/50 text-stone-400 hover:text-stone-200"
            }`}
          >
            5m Break
          </button>
          <button
            onClick={() => setPreset(15)}
            className={`text-xs px-2.5 py-1 rounded-lg border transition ${
              targetDuration === 15 * 60
                ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300 font-medium"
                : "bg-stone-800/60 border-stone-700/50 text-stone-400 hover:text-stone-200"
            }`}
          >
            15m Long
          </button>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={toggleRun}
            className={`flex items-center justify-center gap-1.5 px-5 py-2 rounded-xl text-sm font-semibold shadow-md transition-all active:scale-95 ${
              isRunning
                ? "bg-amber-600 hover:bg-amber-500 text-white"
                : "bg-emerald-600 hover:bg-emerald-500 text-white"
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="w-4 h-4" /> Pause
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" /> Start Focus
              </>
            )}
          </button>
          <button
            onClick={() => handleReset()}
            className="p-2 bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white rounded-xl border border-stone-700/60 transition active:scale-95"
            title="Reset Timer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

import React from 'react';
import { Pause, Play, SkipBack, SkipForward, X } from 'lucide-react';
import { SessionPin, StacScene } from '../types/map';

interface TimelapseBarProps {
  pin: SessionPin;
  sortedScenes: StacScene[];
  frameIndex: number;
  playing: boolean;
  speed: 0.5 | 1 | 2;
  onTogglePlay: () => void;
  onStep: (delta: number) => void;
  onScrub: (index: number) => void;
  onChangeSpeed: (speed: 0.5 | 1 | 2) => void;
  onClose: () => void;
}

export const TimelapseBar: React.FC<TimelapseBarProps> = ({
  pin,
  sortedScenes,
  frameIndex,
  playing,
  speed,
  onTogglePlay,
  onStep,
  onScrub,
  onChangeSpeed,
  onClose,
}) => {
  const current = sortedScenes[frameIndex];
  const dateText = current?.datetime ? current.datetime.slice(0, 10) : 'Ref';

  return (
    <div
      className="fixed bottom-16 md:bottom-12 left-1/2 -translate-x-1/2 z-[950] w-[min(640px,94vw)] bg-[#111827]/95 border border-cyan-500/45 rounded-xl px-3.5 md:px-4 py-2.5 shadow-2xl flex flex-col gap-2.5"
      role="region"
      aria-label="Satellite time-lapse playback"
    >
      <div className="flex items-center justify-between gap-2 md:gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: pin.color }}
          />
          <span className="text-xs font-semibold text-slate-100 truncate">
            {pin.label}
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="text-xs font-mono font-semibold text-cyan-300 whitespace-nowrap">
            {dateText}
          </span>
          <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
            ({frameIndex + 1}/{sortedScenes.length})
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {([0.5, 1, 2] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onChangeSpeed(s)}
              className={`h-8 md:h-6 px-2.5 md:px-2 rounded text-xs md:text-[10px] font-mono border transition-colors ${
                speed === s
                  ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300'
                  : 'bg-[#0B0E17] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {s}×
            </button>
          ))}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close time-lapse"
            className="w-8 h-8 md:w-6 md:h-6 ml-0.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800 flex items-center justify-center"
          >
            <X className="w-4 h-4 md:w-3.5 md:h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => onStep(-1)}
          aria-label="Previous date"
          className="w-10 h-10 md:w-8 md:h-8 rounded-md bg-[#0B0E17] border border-slate-700 hover:bg-slate-800 text-slate-200 flex items-center justify-center shrink-0"
        >
          <SkipBack className="w-4 h-4 md:w-3.5 md:h-3.5" />
        </button>

        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={playing ? 'Pause time-lapse' : 'Play time-lapse'}
          className="w-10 h-10 md:w-8 md:h-8 rounded-md bg-cyan-500 hover:bg-cyan-400 text-slate-950 flex items-center justify-center shrink-0"
        >
          {playing ? (
            <Pause className="w-4 h-4 md:w-3.5 md:h-3.5" />
          ) : (
            <Play className="w-4 h-4 md:w-3.5 md:h-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onStep(1)}
          aria-label="Next date"
          className="w-10 h-10 md:w-8 md:h-8 rounded-md bg-[#0B0E17] border border-slate-700 hover:bg-slate-800 text-slate-200 flex items-center justify-center shrink-0"
        >
          <SkipForward className="w-4 h-4 md:w-3.5 md:h-3.5" />
        </button>

        <input
          type="range"
          min={0}
          max={Math.max(0, sortedScenes.length - 1)}
          step={1}
          value={frameIndex}
          onChange={(e) => onScrub(Number(e.target.value))}
          aria-label="Time-lapse frame scrubber"
          className="flex-1 telemetry-slider"
        />
      </div>
    </div>
  );
};

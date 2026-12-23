import React, { useMemo, useRef, useState } from 'react';
import { MoveHorizontal, X } from 'lucide-react';
import { BandMode, SessionPin, StacScene } from '../types/map';
import {
  buildPatchImageUrl,
  getCollectionMeta,
  getViewModeLabel,
  isSpectralIndex,
  SPECTRAL_INDEX_META,
  SPECTRAL_INDEX_ORDER,
  supportsSpectralIndices,
} from '../services/satelliteApi';
import { buildPolygonCssClipPath } from '../utils/coordinates';

interface CompareSliderModalProps {
  pin: SessionPin | null;
  onClose: () => void;
}

export const CompareSliderModal: React.FC<CompareSliderModalProps> = ({
  pin,
  onClose,
}) => {
  const scenes = useMemo(() => {
    if (!pin?.availableScenes || pin.availableScenes.length === 0) return [];
    return [...pin.availableScenes].sort((a, b) =>
      a.datetime.localeCompare(b.datetime),
    );
  }, [pin]);

  const [beforeId, setBeforeId] = useState<string>('');
  const [afterId, setAfterId] = useState<string>('');
  const [bandMode, setBandMode] = useState<BandMode>(
    pin?.patch?.bandMode || 'true-color',
  );
  const [splitPct, setSplitPct] = useState<number>(50);
  const frameRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  // Sync defaults cleanly when pin changes
  React.useEffect(() => {
    if (!pin || scenes.length === 0) return;
    setBeforeId(scenes[0].id);
    setAfterId(scenes[scenes.length - 1].id);
    setBandMode(pin.patch?.bandMode || 'true-color');
    setSplitPct(50);
  }, [pin?.id, scenes.length]);

  if (!pin || !pin.patch || scenes.length < 2) return null;

  const beforeScene: StacScene =
    scenes.find((s) => s.id === beforeId) || scenes[0];
  const afterScene: StacScene =
    scenes.find((s) => s.id === afterId) || scenes[scenes.length - 1];

  const size = {
    lengthKm: pin.patch.lengthKm,
    breadthKm: pin.patch.breadthKm,
  };
  const beforeUrl = buildPatchImageUrl({
    scene: beforeScene,
    bounds: pin.patch.bounds,
    size,
    bandMode,
    maxDim: 960,
  });
  const afterUrl = buildPatchImageUrl({
    scene: afterScene,
    bounds: pin.patch.bounds,
    size,
    bandMode,
    maxDim: 960,
  });

  const colMeta = getCollectionMeta(beforeScene.collection);
  const hasIndices = supportsSpectralIndices(beforeScene.collection);
  const activeIdx = isSpectralIndex(bandMode)
    ? SPECTRAL_INDEX_META[bandMode]
    : null;
  const clipStyle =
    pin.polygon && pin.polygon.length >= 3
      ? buildPolygonCssClipPath(pin.polygon, pin.patch.bounds)
      : undefined;

  const updateSplitFromClientX = (clientX: number) => {
    const el = frameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
    setSplitPct(Math.max(0, Math.min(100, pct)));
  };

  return (
    <div
      className="fixed inset-0 z-[1050] bg-black/75 flex items-center justify-center p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Before and after patch comparison"
    >
      <div className="w-full max-w-4xl bg-[#111827] border border-slate-700 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] pb-[env(safe-area-inset-bottom)]">
        {/* Header */}
        <div className="px-3.5 sm:px-4 py-3 bg-[#0B0E17] border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-100 truncate">
              Compare Dates · {pin.label}
            </h2>
            <p className="text-[11px] font-mono text-slate-400 truncate">
              {colMeta.shortLabel} ({colMeta.resolution}) ·{' '}
              {getViewModeLabel(beforeScene.collection, bandMode)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="w-10 h-10 md:w-8 md:h-8 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-100 flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5 md:w-4 md:h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto flex flex-col">
          {/* Selectors */}
          <div className="px-3.5 sm:px-4 py-3 bg-[#0D1320] border-b border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3 text-xs shrink-0">
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Before (Left)</span>
              <select
                value={beforeScene.id}
                onChange={(e) => setBeforeId(e.target.value)}
                className="w-full h-11 md:h-9 px-2.5 bg-[#0B0E17] border border-slate-700 rounded-md font-mono text-sm md:text-xs text-slate-100"
              >
                {scenes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.datetime ? s.datetime.slice(0, 10) : 'Ref'}
                    {colMeta.supportsCloudFilter
                      ? ` · ${s.cloudCover.toFixed(0)}% cloud`
                      : ''}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">After (Right)</span>
              <select
                value={afterScene.id}
                onChange={(e) => setAfterId(e.target.value)}
                className="w-full h-11 md:h-9 px-2.5 bg-[#0B0E17] border border-slate-700 rounded-md font-mono text-sm md:text-xs text-slate-100"
              >
                {scenes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.datetime ? s.datetime.slice(0, 10) : 'Ref'}
                    {colMeta.supportsCloudFilter
                      ? ` · ${s.cloudCover.toFixed(0)}% cloud`
                      : ''}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">View / Spectral Index</span>
              <select
                value={bandMode}
                onChange={(e) => setBandMode(e.target.value as BandMode)}
                className="w-full h-11 md:h-9 px-2.5 bg-[#0B0E17] border border-slate-700 rounded-md text-sm md:text-xs text-slate-100"
              >
                {colMeta.bandLabels ? (
                  <>
                    <option value="true-color">{colMeta.bandLabels[0]}</option>
                    <option value="false-color-nir">{colMeta.bandLabels[1]}</option>
                    <option value="swir-urban">{colMeta.bandLabels[2]}</option>
                  </>
                ) : (
                  <option value="true-color">{colMeta.shortLabel}</option>
                )}
                {hasIndices &&
                  SPECTRAL_INDEX_ORDER.map((idxId) => (
                    <option key={idxId} value={idxId}>
                      {SPECTRAL_INDEX_META[idxId].title}
                    </option>
                  ))}
              </select>
            </label>
          </div>

          {/* Split Curtain Viewport */}
          <div className="flex-1 p-3 sm:p-4 flex flex-col items-center justify-center bg-[#07090E] min-h-[240px]">
            <div
              ref={frameRef}
              onPointerDown={(e) => {
                draggingRef.current = true;
                (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                updateSplitFromClientX(e.clientX);
              }}
              onPointerMove={(e) => {
                if (!draggingRef.current) return;
                updateSplitFromClientX(e.clientX);
              }}
              onPointerUp={() => {
                draggingRef.current = false;
              }}
              className="relative w-full max-w-[680px] aspect-[4/3] bg-[#0B0E17] border border-slate-700 rounded-lg overflow-hidden select-none cursor-ew-resize touch-none"
            >
              {/* After image (Right / full base) */}
              <img
                src={afterUrl}
                alt={`After patch ${afterScene.datetime.slice(0, 10)}`}
                draggable={false}
                className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                style={clipStyle ? { clipPath: clipStyle } : undefined}
              />

              {/* Before image (Left / clipped by slider) */}
              <div
                className="absolute inset-0 overflow-hidden pointer-events-none"
                style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
              >
                <img
                  src={beforeUrl}
                  alt={`Before patch ${beforeScene.datetime.slice(0, 10)}`}
                  draggable={false}
                  className="absolute inset-0 w-full h-full object-contain"
                  style={clipStyle ? { clipPath: clipStyle } : undefined}
                />
              </div>

              {/* Vertical Divider & Handle */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.8)] pointer-events-none"
                style={{ left: `${splitPct}%` }}
              >
                <div className="w-10 h-10 sm:w-8 sm:h-8 rounded-full bg-[#0B0E17] border-2 border-cyan-400 text-cyan-300 flex items-center justify-center absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 shadow-lg">
                  <MoveHorizontal className="w-5 h-5 sm:w-4 sm:h-4" />
                </div>
              </div>

              {/* Corner Date Stamps */}
              <div className="absolute bottom-2 left-2 px-2 py-1 bg-[#0B0E17]/90 border border-slate-700 rounded text-[10px] sm:text-[11px] font-mono text-slate-100 pointer-events-none">
                Before · {beforeScene.datetime ? beforeScene.datetime.slice(0, 10) : 'Ref'}
              </div>
              <div className="absolute bottom-2 right-2 px-2 py-1 bg-[#0B0E17]/90 border border-cyan-500/60 rounded text-[10px] sm:text-[11px] font-mono text-cyan-300 pointer-events-none">
                After · {afterScene.datetime ? afterScene.datetime.slice(0, 10) : 'Ref'}
              </div>
            </div>

            {/* Keyboard & touch-friendly range bar + optional spectral legend */}
            <div className="w-full max-w-[680px] mt-3.5 space-y-2.5">
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(splitPct)}
                onChange={(e) => setSplitPct(Number(e.target.value))}
                aria-label="Compare slider position"
                className="w-full telemetry-slider"
              />
              {activeIdx && (
                <div className="space-y-1">
                  <div
                    className="h-2 w-full rounded"
                    style={{ background: activeIdx.gradientCss }}
                  />
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                    <span>{activeIdx.lowLabel}</span>
                    <span>{activeIdx.midLabel}</span>
                    <span>{activeIdx.highLabel}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

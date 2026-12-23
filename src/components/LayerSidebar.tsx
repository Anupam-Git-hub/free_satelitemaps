import React, { useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  Eye,
  EyeOff,
  Info,
  Layers,
  Loader2,
  MapPin,
  Maximize2,
  Navigation,
  Play,
  Plus,
  RefreshCw,
  Satellite,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  BandMode,
  BaseLayerId,
  LayerState,
  NasaLayerId,
  PatchDimensions,
  PatchDisplaySettings,
  SessionPin,
  StacCollectionId,
  StacScene,
} from '../types/map';
import {
  computePolygonAreaKm2,
  formatCaptureDate,
  formatDecimal,
  formatDMS,
} from '../utils/coordinates';
import {
  getCollectionMeta,
  isSpectralIndex,
  SATELLITE_COLLECTIONS,
  SPECTRAL_INDEX_META,
  SPECTRAL_INDEX_ORDER,
  supportsSpectralIndices,
} from '../services/satelliteApi';

interface LayerSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  layerState: LayerState;
  onUpdateLayerState: (patch: Partial<LayerState>) => void;
  patchSettings: PatchDisplaySettings;
  onUpdatePatchSettings: (patch: Partial<PatchDisplaySettings>) => void;
  onApplySizeToAll: (size: PatchDimensions) => void;
  pinMode: boolean;
  onTogglePinMode: () => void;
  pinColor: string;
  onChangePinColor: (color: string) => void;
  pins: SessionPin[];
  loadingPinIds: Record<string, boolean>;
  batchLoading: boolean;
  pinErrors: Record<string, string>;
  onPinCenter: () => void;
  onUpdatePinLabel: (id: string, label: string) => void;
  onUpdatePinSize: (id: string, size: PatchDimensions | undefined) => void;
  onFlyToPin: (pin: SessionPin) => void;
  onDeletePin: (id: string) => void;
  onClearAllPins: () => void;
  onLoadAllPatches: () => void;
  onLoadPinPatch: (pinId: string, overrideCollection?: StacCollectionId) => void;
  onSelectPinScene: (pinId: string, scene: StacScene) => void;
  onChangePinBandMode: (pinId: string, bandMode: BandMode) => void;
  onChangePinOpacity: (pinId: string, opacity: number) => void;
  onTogglePinPatchVisibility: (pinId: string) => void;
  onRemovePinPatch: (pinId: string) => void;
  onOpenCompare: (pinId: string) => void;
  onOpenTimelapse: (pinId: string) => void;
  onDownloadPng: (pinId: string) => void;
  onCopyText: (text: string, description: string) => void;
}

const PIN_COLORS = ['#06B6D4', '#F59E0B', '#10B981', '#F43F5E', '#A855F7'];

const SIZE_PRESETS: Array<{ label: string; lengthKm: number; breadthKm: number }> = [
  { label: '1×1', lengthKm: 1, breadthKm: 1 },
  { label: '2×2', lengthKm: 2, breadthKm: 2 },
  { label: '4×3', lengthKm: 3, breadthKm: 4 },
  { label: '5×5', lengthKm: 5, breadthKm: 5 },
  { label: '10×10', lengthKm: 10, breadthKm: 10 },
];

export const LayerSidebar: React.FC<LayerSidebarProps> = ({
  collapsed,
  onToggleCollapse,
  layerState,
  onUpdateLayerState,
  patchSettings,
  onUpdatePatchSettings,
  onApplySizeToAll,
  pinMode,
  onTogglePinMode,
  pinColor,
  onChangePinColor,
  pins,
  loadingPinIds,
  batchLoading,
  pinErrors,
  onPinCenter,
  onUpdatePinLabel,
  onUpdatePinSize,
  onFlyToPin,
  onDeletePin,
  onClearAllPins,
  onLoadAllPatches,
  onLoadPinPatch,
  onSelectPinScene,
  onChangePinBandMode,
  onChangePinOpacity,
  onTogglePinPatchVisibility,
  onRemovePinPatch,
  onOpenCompare,
  onOpenTimelapse,
  onDownloadPng,
  onCopyText,
}) => {
  const [activeTab, setActiveTab] = useState<'patches' | 'layers'>('patches');
  const [expandedPinId, setExpandedPinId] = useState<string | null>(null);
  const [showDateHelp, setShowDateHelp] = useState(false);
  const [showBandHelp, setShowBandHelp] = useState(false);
  const [bandHelpPinId, setBandHelpPinId] = useState<string | null>(null);

  if (collapsed) {
    return (
      <aside className="hidden md:flex w-12 bg-[#111827] border-r border-slate-800 flex-col items-center py-3 gap-2 shrink-0 z-20">
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Expand sidebar"
          aria-label="Expand sidebar"
          className="w-9 h-9 rounded-md bg-slate-800/80 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('patches');
            onToggleCollapse();
          }}
          title="Marked Patches"
          className="w-9 h-9 rounded-md hover:bg-slate-800 text-cyan-400 flex items-center justify-center transition-colors"
        >
          <MapPin className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('layers');
            onToggleCollapse();
          }}
          title="Base Maps & Layers"
          className="w-9 h-9 rounded-md hover:bg-slate-800 text-slate-300 flex items-center justify-center transition-colors"
        >
          <Layers className="w-4 h-4" />
        </button>
      </aside>
    );
  }

  const shiftNasaDate = (deltaDays: number) => {
    const current = new Date(`${layerState.nasaDate}T00:00:00Z`);
    if (Number.isNaN(current.getTime())) return;
    current.setUTCDate(current.getUTCDate() + deltaDays);
    onUpdateLayerState({ nasaDate: current.toISOString().slice(0, 10) });
  };

  const { lengthKm, breadthKm } = patchSettings.patchSize;
  const areaKm2 = (lengthKm * breadthKm).toFixed(1);
  const loadedPatchCount = pins.filter((p) => Boolean(p.patch)).length;
  const activeMeta = getCollectionMeta(patchSettings.collection);

  return (
    <div className="fixed inset-0 z-[900] flex flex-col justify-end md:static md:inset-auto md:z-20 md:block md:h-full md:shrink-0">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[1px] md:hidden"
        onClick={onToggleCollapse}
        aria-hidden="true"
      />
      <aside className="relative w-full md:w-[388px] max-h-[82dvh] md:max-h-none md:h-full bg-[#111827] border-t md:border-t-0 md:border-r border-slate-700/80 md:border-slate-800 rounded-t-2xl md:rounded-none flex flex-col shrink-0 z-10 overflow-hidden shadow-2xl md:shadow-none pb-[env(safe-area-inset-bottom)]">
        {/* Mobile Drag Handle Affordance */}
        <div className="flex justify-center pt-2 pb-0.5 md:hidden bg-[#0D1320] shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-600" />
        </div>

        {/* Comfortable Tab Bar */}
        <div className="px-4 pt-2 md:pt-3 pb-2 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0 bg-[#0D1320]">
          <div className="flex-1 grid grid-cols-2 gap-1 p-1 bg-[#0B0E17] border border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('patches')}
              className={`h-10 md:h-8 px-3 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                activeTab === 'patches'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Patches ({pins.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('layers')}
              className={`h-10 md:h-8 px-3 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                activeTab === 'layers'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Base & Daily</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleCollapse}
            title="Close panel"
            aria-label="Close panel"
            className="h-10 w-10 md:h-9 md:w-9 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 flex items-center justify-center transition-colors shrink-0"
          >
            <ChevronLeft className="hidden md:block w-4 h-4" />
            <X className="md:hidden w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Tab Body */}
        {activeTab === 'patches' ? (
          <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-slate-800/90">
          {/* 1. Patch Dimensions (Length x Breadth) */}
          <section className="p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Maximize2 className="w-3.5 h-3.5 text-cyan-400" />
                <h2 className="text-sm font-semibold text-slate-100">Patch Size</h2>
              </div>
              <span className="text-xs font-mono tabular-nums text-cyan-300">
                {lengthKm} × {breadthKm} km · {areaKm2} km²
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1.5 block">
                <span className="text-xs text-slate-400">Length (N–S km)</span>
                <input
                  type="number"
                  min={0.5}
                  max={25}
                  step={0.5}
                  value={lengthKm}
                  onChange={(e) => {
                    const val = Math.max(0.5, Math.min(25, Number(e.target.value) || 0.5));
                    onApplySizeToAll({ lengthKm: val, breadthKm });
                  }}
                  className="w-full h-11 md:h-9 px-3 bg-[#0B0E17] border border-slate-700/80 rounded-md text-base md:text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs text-slate-400">Breadth (E–W km)</span>
                <input
                  type="number"
                  min={0.5}
                  max={25}
                  step={0.5}
                  value={breadthKm}
                  onChange={(e) => {
                    const val = Math.max(0.5, Math.min(25, Number(e.target.value) || 0.5));
                    onApplySizeToAll({ lengthKm, breadthKm: val });
                  }}
                  className="w-full h-11 md:h-9 px-3 bg-[#0B0E17] border border-slate-700/80 rounded-md text-base md:text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </label>
            </div>

            <div className="flex items-center gap-1.5">
              {SIZE_PRESETS.map((preset) => {
                const active =
                  lengthKm === preset.lengthKm && breadthKm === preset.breadthKm;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      onApplySizeToAll({
                        lengthKm: preset.lengthKm,
                        breadthKm: preset.breadthKm,
                      })
                    }
                    className={`flex-1 h-9 md:h-8 rounded-md text-xs font-mono border transition-colors ${
                      active
                        ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300 font-medium'
                        : 'bg-[#0B0E17] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              New satellite images render strictly inside each marked position&apos;s {lengthKm} × {breadthKm} km patch box—never over the whole map.
            </p>
          </section>

          {/* 2. Satellite Source & Display Controls */}
          <section className="p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Satellite className="w-3.5 h-3.5 text-cyan-400" />
                <h2 className="text-sm font-semibold text-slate-100">Satellite Source</h2>
                <button
                  type="button"
                  onClick={() => setShowBandHelp((prev) => !prev)}
                  title="Explain satellite categories, image bands, and indices"
                  aria-label="Satellite categories and image views guide"
                  aria-expanded={showBandHelp}
                  className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
                    showBandHelp
                      ? 'border-cyan-400 text-cyan-200 bg-cyan-500/25'
                      : 'border-cyan-500/45 text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20'
                  }`}
                >
                  <Info className="w-3 h-3" />
                </button>
              </div>
              <span className="text-xs text-slate-400">{SATELLITE_COLLECTIONS.length} free · No key</span>
            </div>

            <div className="space-y-2">
              <select
                value={patchSettings.collection}
                onChange={(e) =>
                  onUpdatePatchSettings({
                    collection: e.target.value as StacCollectionId,
                  })
                }
                aria-label="Choose satellite source"
                className="w-full h-11 md:h-10 px-3 bg-[#0B0E17] border border-slate-700/90 rounded-lg text-sm md:text-xs font-medium text-slate-100 focus:outline-none focus:border-cyan-500"
              >
                <optgroup label="Optical Satellites">
                  {SATELLITE_COLLECTIONS.filter((c) => c.category === 'optical').map(
                    (col) => (
                      <option key={col.id} value={col.id}>
                        {col.label}
                      </option>
                    ),
                  )}
                </optgroup>
                <optgroup label="Radar (Sees Through Clouds)">
                  {SATELLITE_COLLECTIONS.filter((c) => c.category === 'radar').map(
                    (col) => (
                      <option key={col.id} value={col.id}>
                        {col.label}
                      </option>
                    ),
                  )}
                </optgroup>
                <optgroup label="Land Cover & Terrain">
                  {SATELLITE_COLLECTIONS.filter(
                    (c) => c.category === 'landcover' || c.category === 'elevation',
                  ).map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.label}
                    </option>
                  ))}
                </optgroup>
              </select>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                {activeMeta.description}
              </p>

              {showBandHelp && (
                <div className="p-3 bg-[#0B0E17] border border-cyan-500/35 rounded-lg space-y-2 text-[11px] text-slate-300 leading-relaxed">
                  <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-800">
                    <span className="font-semibold text-cyan-300">
                      Image Categories &amp; View Guide
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowBandHelp(false)}
                      aria-label="Close satellite data view guide"
                      className="p-0.5 text-slate-400 hover:text-slate-100 rounded"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <dl className="space-y-1.5">
                    <div>
                      <dt className="inline font-mono font-semibold text-cyan-300">Optical · Radar · Terrain</dt>{' '}
                      <dd className="inline text-slate-400">
                        — <strong>Optical</strong> (Sentinel-2, Landsat, HLS, MODIS) captures sunlight &amp; color; <strong>Radar</strong> (Sentinel-1) sees through clouds &amp; night; <strong>Land Cover &amp; Terrain</strong> maps surface classes &amp; elevation.
                      </dd>
                    </div>
                    <div>
                      <dt className="inline font-mono font-semibold text-slate-100">True Color (RGB)</dt>{' '}
                      <dd className="inline text-slate-400">
                        — Natural photo view, like looking down from an airplane.
                      </dd>
                    </div>
                    <div>
                      <dt className="inline font-mono font-semibold text-slate-100">NIR Veg</dt>{' '}
                      <dd className="inline text-slate-400">
                        — Near-Infrared false color. Healthy plants, crops &amp; forests glow bright red/pink; water turns dark blue/black.
                      </dd>
                    </div>
                    <div>
                      <dt className="inline font-mono font-semibold text-slate-100">SWIR</dt>{' '}
                      <dd className="inline text-slate-400">
                        — Short-Wave Infrared. Cuts through haze to highlight bare soil, urban buildings, drought stress &amp; burn scars.
                      </dd>
                    </div>
                    <div>
                      <dt className="inline font-mono font-semibold text-slate-100">VV/VH · VV · VH</dt>{' '}
                      <dd className="inline text-slate-400">
                        — Sentinel-1 Radar through clouds: <strong>VV</strong> highlights flat water &amp; buildings; <strong>VH</strong> highlights rough vegetation/crops; <strong>VV/VH Color</strong> mixes both; <strong>VH Thermal</strong> uses a bright heat-style scale.
                      </dd>
                    </div>
                    <div>
                      <dt className="inline font-mono font-semibold text-slate-100">WorldCover · DEM</dt>{' '}
                      <dd className="inline text-slate-400">
                        — <strong>WorldCover</strong> maps surface types (green trees, yellow crops, blue water, red cities); <strong>DEM</strong> shades ground elevation/height.
                      </dd>
                    </div>
                    <div>
                      <dt className="inline font-mono font-semibold text-slate-100">NDVI · NDWI · NDBI · NBR</dt>{' '}
                      <dd className="inline text-slate-400">
                        — Calculated indices on optical satellites: <strong>NDVI</strong> tracks plant health (green = lush); <strong>NDWI</strong> highlights water &amp; floods (blue); <strong>NDBI</strong> detects cities &amp; concrete (yellow/orange); <strong>NBR</strong> shows wildfire burn scars (red/brown).
                      </dd>
                    </div>
                  </dl>
                </div>
              )}
            </div>

            {activeMeta.supportsCloudFilter && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Max Cloud Cover</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {patchSettings.maxCloudCover}%
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={85}
                  step={5}
                  value={patchSettings.maxCloudCover}
                  onChange={(e) =>
                    onUpdatePatchSettings({ maxCloudCover: Number(e.target.value) })
                  }
                  aria-label="Maximum cloud cover"
                  className="w-full telemetry-slider"
                />
              </div>
            )}

            {/* Capture Date Period */}
            {activeMeta.supportsDateFilter ? (
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs text-slate-300 font-medium">
                    <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Capture Date Period</span>
                    <button
                      type="button"
                      onClick={() => setShowDateHelp((prev) => !prev)}
                      title="Learn what date filter short names and synonyms mean"
                      aria-label="Date filter guide"
                      aria-expanded={showDateHelp}
                      className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
                        showDateHelp
                          ? 'border-cyan-400 text-cyan-200 bg-cyan-500/25'
                          : 'border-cyan-500/45 text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20'
                      }`}
                    >
                      <Info className="w-3 h-3" />
                    </button>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400 truncate">
                    {patchSettings.dateFilterMode === 'range'
                      ? `${patchSettings.dateFrom || 'Any'} → ${patchSettings.dateTo || 'Now'}`
                      : `Last ${patchSettings.lookbackDays}d`}
                  </span>
                </div>

                {showDateHelp && (
                  <div className="p-3 bg-[#0B0E17] border border-cyan-500/35 rounded-lg space-y-2 text-[11px] text-slate-300 leading-relaxed">
                    <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-800">
                      <span className="font-semibold text-cyan-300">
                        Date Filter Guide (Short Names &amp; Synonyms)
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowDateHelp(false)}
                        aria-label="Close date filter guide"
                        className="p-0.5 text-slate-400 hover:text-slate-100 rounded"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <dl className="space-y-1.5">
                      <div>
                        <dt className="inline font-mono font-semibold text-slate-100">30d</dt>{' '}
                        <dd className="inline text-slate-400">
                          — Past 30 days / last month / rolling 1-month lookback up to today.
                        </dd>
                      </div>
                      <div>
                        <dt className="inline font-mono font-semibold text-slate-100">90d</dt>{' '}
                        <dd className="inline text-slate-400">
                          — Past 90 days / last quarter / 3 months. Best default for clear skies.
                        </dd>
                      </div>
                      <div>
                        <dt className="inline font-mono font-semibold text-slate-100">1 yr</dt>{' '}
                        <dd className="inline text-slate-400">
                          — Past 365 days / last 12 months / annual window for cloudy areas or seasons.
                        </dd>
                      </div>
                      <div>
                        <dt className="inline font-mono font-semibold text-slate-100">Custom</dt>{' '}
                        <dd className="inline text-slate-400">
                          — Specific date range / historical window. Pick exact start &amp; end dates.
                        </dd>
                      </div>
                      <div>
                        <dt className="inline font-mono font-semibold text-slate-100">From / To</dt>{' '}
                        <dd className="inline text-slate-400">
                          — Start date (since / after, 00:00 UTC) and end date (until / before, 23:59 UTC).
                        </dd>
                      </div>
                      <div>
                        <dt className="inline font-mono font-semibold text-slate-100">UTC · 8-Day · Ref</dt>{' '}
                        <dd className="inline text-slate-400">
                          — <strong>UTC</strong>: global satellite clock; <strong>8-Day</strong>: MODIS blended week; <strong>Ref</strong>: fixed reference epoch (elevation/land cover).
                        </dd>
                      </div>
                    </dl>
                  </div>
                )}

                <div className="grid grid-cols-4 gap-1">
                  {[
                    { label: '30d', mode: 'recent' as const, days: 30 },
                    { label: '90d', mode: 'recent' as const, days: 90 },
                    { label: '1 yr', mode: 'recent' as const, days: 365 },
                    {
                      label: 'Custom',
                      mode: 'range' as const,
                      days: patchSettings.lookbackDays,
                    },
                  ].map((opt) => {
                    const active =
                      opt.mode === 'range'
                        ? patchSettings.dateFilterMode === 'range'
                        : patchSettings.dateFilterMode === 'recent' &&
                          patchSettings.lookbackDays === opt.days;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() =>
                          onUpdatePatchSettings({
                            dateFilterMode: opt.mode,
                            lookbackDays: opt.days,
                          })
                        }
                        className={`h-9 md:h-8 rounded-md text-xs font-medium border transition-colors ${
                          active
                            ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300'
                            : 'bg-[#0B0E17] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {patchSettings.dateFilterMode === 'range' && (
                  <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                    <label className="space-y-1 block">
                      <span className="text-[11px] text-slate-400">From Date</span>
                      <input
                        type="date"
                        value={patchSettings.dateFrom}
                        max={patchSettings.dateTo || undefined}
                        onChange={(e) =>
                          onUpdatePatchSettings({ dateFrom: e.target.value })
                        }
                        aria-label="Start date for satellite patch search"
                        className="w-full h-11 md:h-9 px-2.5 bg-[#0B0E17] border border-slate-700/80 rounded-md text-sm md:text-xs font-mono tabular-nums text-slate-100 focus:outline-none focus:border-cyan-500"
                      />
                    </label>
                    <label className="space-y-1 block">
                      <span className="text-[11px] text-slate-400">To Date</span>
                      <input
                        type="date"
                        value={patchSettings.dateTo}
                        min={patchSettings.dateFrom || undefined}
                        onChange={(e) =>
                          onUpdatePatchSettings({ dateTo: e.target.value })
                        }
                        aria-label="End date for satellite patch search"
                        className="w-full h-11 md:h-9 px-2.5 bg-[#0B0E17] border border-slate-700/80 rounded-md text-sm md:text-xs font-mono tabular-nums text-slate-100 focus:outline-none focus:border-cyan-500"
                      />
                    </label>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-[11px] text-slate-400 bg-[#0B0E17] border border-slate-800 rounded-md px-3 py-2">
                This dataset provides curated global reference epochs (no cloud or date filter needed).
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer py-1">
                <input
                  type="checkbox"
                  checked={patchSettings.showPatches}
                  onChange={(e) =>
                    onUpdatePatchSettings({ showPatches: e.target.checked })
                  }
                  className="w-4 h-4 accent-cyan-500 rounded"
                />
                <span>Show New Patches</span>
              </label>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer py-1">
                <input
                  type="checkbox"
                  checked={patchSettings.showDateLabels}
                  onChange={(e) =>
                    onUpdatePatchSettings({ showDateLabels: e.target.checked })
                  }
                  className="w-4 h-4 accent-cyan-500 rounded"
                />
                <span>Show Dates on Map</span>
              </label>
            </div>

            <button
              type="button"
              onClick={onLoadAllPatches}
              disabled={batchLoading || pins.length === 0}
              className="w-full h-11 md:h-10 bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-xs rounded-lg flex items-center justify-center gap-2 transition-colors"
            >
              {batchLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Finding Patches...</span>
                </>
              ) : (
                <>
                  <Satellite className="w-4 h-4" />
                  <span>
                    {patchSettings.dateFilterMode === 'range'
                      ? `Find Patches in Date Range (${pins.length})`
                      : loadedPatchCount > 0
                        ? `Refresh Patches for All Pins (${pins.length})`
                        : `Load Latest Patch for All Pins (${pins.length})`}
                  </span>
                </>
              )}
            </button>
          </section>

          {/* 3. Marked Positions / Patch Cards */}
          <section className="p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-100">
                Marked Positions ({pins.length})
              </h2>
              {pins.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAllPins}
                  className="text-xs text-slate-400 hover:text-rose-400 transition-colors"
                >
                  Clear All
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onTogglePinMode}
                className={`flex-1 h-9 px-3 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                  pinMode
                    ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-semibold'
                    : 'bg-[#0B0E17] border-slate-700/80 text-slate-200 hover:border-slate-600'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>{pinMode ? 'Click Map to Mark' : 'Mark New Position'}</span>
              </button>
              <button
                type="button"
                onClick={onPinCenter}
                title="Mark current map center"
                className="h-9 px-3 bg-[#0B0E17] border border-slate-700/80 hover:border-slate-600 rounded-lg text-xs text-slate-200 flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Center</span>
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">Next Pin Color</span>
              <div className="flex items-center gap-2">
                {PIN_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => onChangePinColor(color)}
                    aria-label={`Select pin color ${color}`}
                    className={`w-5 h-5 rounded-full border-2 transition-transform ${
                      pinColor === color ? 'border-white scale-115' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>

            {pins.length === 0 ? (
              <div className="p-4 bg-[#0B0E17] border border-dashed border-slate-700 rounded-lg text-xs text-slate-400 text-center leading-relaxed">
                Click <strong>Mark New Position</strong> (or Shift+Click the map) to place a marker. Each marker gets its own distinct satellite patch.
              </div>
            ) : (
              <div className="space-y-3">
                {pins.map((pin) => {
                  const isLoading = Boolean(loadingPinIds[pin.id]);
                  const error = pinErrors[pin.id];
                  const isExpanded = expandedPinId === pin.id;
                  const dec = formatDecimal(pin.lat, pin.lng, 5);
                  const dms = formatDMS(pin.lat, pin.lng);
                  const effSize = pin.customSize || patchSettings.patchSize;
                  const captureInfo = pin.patch
                    ? formatCaptureDate(pin.patch.scene.datetime)
                    : null;

                  return (
                    <div
                      key={pin.id}
                      className="p-3 bg-[#0B0E17] border border-slate-800 rounded-lg space-y-2.5"
                    >
                      {/* Header Row */}
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: pin.color }}
                        />
                        <input
                          type="text"
                          value={pin.label}
                          onChange={(e) => onUpdatePinLabel(pin.id, e.target.value)}
                          aria-label="Pin label"
                          className="flex-1 min-w-0 bg-transparent text-sm font-medium text-slate-100 border-b border-transparent focus:border-cyan-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => onFlyToPin(pin)}
                          title="Zoom to patch"
                          className="p-1.5 rounded text-slate-400 hover:text-cyan-300 hover:bg-slate-800"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                        </button>
                        {pin.patch && (
                          <button
                            type="button"
                            onClick={() => onTogglePinPatchVisibility(pin.id)}
                            title={pin.patch.visible ? 'Hide this patch' : 'Show this patch'}
                            className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800"
                          >
                            {pin.patch.visible ? (
                              <Eye className="w-3.5 h-3.5 text-cyan-400" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeletePin(pin.id)}
                          title="Remove position"
                          className="p-1.5 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Coordinates & Dimensions metadata */}
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-400">
                        <span className="truncate">{dec}</span>
                        <span className="whitespace-nowrap shrink-0 text-slate-500">
                          {pin.polygon && pin.polygon.length >= 3
                            ? `Custom · ${computePolygonAreaKm2(pin.polygon).toFixed(2)} km²`
                            : `${effSize.lengthKm}×${effSize.breadthKm} km`}
                        </span>
                      </div>

                      {/* Capture Date Banner OR Load Prompt */}
                      {pin.patch && captureInfo ? (
                        <div className="p-2.5 bg-[#111827] border border-slate-800 rounded-md space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Calendar className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                              <span
                                className="text-xs font-mono font-semibold text-cyan-300 truncate"
                                title={`Captured ${captureInfo.fullUtc}`}
                              >
                                {captureInfo.shortDate}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                              {captureInfo.ageLabel}
                            </span>
                          </div>

                          <div className="text-[11px] text-slate-400 flex items-center justify-between gap-2">
                            <span className="truncate">
                              {pin.patch.scene.platform}
                              {getCollectionMeta(pin.patch.scene.collection).supportsCloudFilter
                                ? ` · ${pin.patch.scene.cloudCover.toFixed(1)}% cloud`
                                : ` · ${getCollectionMeta(pin.patch.scene.collection).resolution}`}
                            </span>
                            <span className="font-mono text-slate-500 whitespace-nowrap shrink-0">
                              {captureInfo.fullUtc.split('·')[1]?.trim()}
                            </span>
                          </div>

                          {/* Date Switcher Dropdown */}
                          {pin.availableScenes && pin.availableScenes.length > 1 && (
                            <label className="block space-y-1">
                              <span className="text-[11px] text-slate-400">
                                Change capture date ({pin.availableScenes.length} available)
                              </span>
                              <select
                                value={pin.patch.scene.id}
                                onChange={(e) => {
                                  const match = pin.availableScenes?.find(
                                    (s) => s.id === e.target.value,
                                  );
                                  if (match) onSelectPinScene(pin.id, match);
                                }}
                                disabled={isLoading}
                                className="w-full h-8 px-2 bg-[#0B0E17] border border-slate-700 rounded text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
                              >
                                {pin.availableScenes.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.datetime.slice(0, 10)}
                                    {getCollectionMeta(s.collection).supportsCloudFilter
                                      ? ` · ${s.cloudCover.toFixed(0)}% cloud`
                                      : ''}{' '}
                                    · {s.platform}
                                  </option>
                                ))}
                              </select>
                            </label>
                          )}

                          {/* Adaptive Band Mode & Spectral Index Switcher */}
                          {(() => {
                            const patchMeta = getCollectionMeta(pin.patch!.scene.collection);
                            if (!patchMeta.bandLabels) return null;
                            const isRadar = patchMeta.category === 'radar';
                            const hasIndices = supportsSpectralIndices(pin.patch!.scene.collection);
                            const activeIdx = isSpectralIndex(pin.patch!.bandMode)
                              ? SPECTRAL_INDEX_META[pin.patch!.bandMode]
                              : null;
                            const isPinBandHelpOpen = bandHelpPinId === pin.id;
                            const modes: Array<{ id: BandMode; label: string }> = [
                              { id: 'true-color', label: patchMeta.bandLabels[0] },
                              { id: 'false-color-nir', label: patchMeta.bandLabels[1] },
                              { id: 'swir-urban', label: patchMeta.bandLabels[2] },
                            ];
                            return (
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] text-slate-400">
                                    {isRadar ? 'Radar image type' : 'Image category & index'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setBandHelpPinId(isPinBandHelpOpen ? null : pin.id)
                                    }
                                    title="Explain these image categories and indices"
                                    aria-label="Explain patch image categories"
                                    aria-expanded={isPinBandHelpOpen}
                                    className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                                      isPinBandHelpOpen
                                        ? 'border-cyan-400 text-cyan-200 bg-cyan-500/25'
                                        : 'border-cyan-500/45 text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20'
                                    }`}
                                  >
                                    <Info className="w-2.5 h-2.5" />
                                  </button>
                                </div>
                                <div className="grid grid-cols-3 gap-1.5 md:gap-1">
                                  {modes.map((mode) => (
                                    <button
                                      key={mode.id}
                                      type="button"
                                      onClick={() => onChangePinBandMode(pin.id, mode.id)}
                                      className={`h-9 md:h-7 px-1 text-[11px] md:text-[10px] font-medium rounded border transition-colors whitespace-nowrap ${
                                        pin.patch?.bandMode === mode.id
                                          ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300'
                                          : 'bg-[#0B0E17] border-slate-800 text-slate-400 hover:text-slate-200'
                                      }`}
                                    >
                                      {mode.label}
                                    </button>
                                  ))}
                                </div>
                                {hasIndices && (
                                  <div className="grid grid-cols-4 gap-1.5 md:gap-1">
                                    {SPECTRAL_INDEX_ORDER.map((idxId) => (
                                      <button
                                        key={idxId}
                                        type="button"
                                        onClick={() => onChangePinBandMode(pin.id, idxId)}
                                        title={SPECTRAL_INDEX_META[idxId].title}
                                        className={`h-8 md:h-6 px-1 text-[11px] md:text-[10px] font-mono font-medium rounded border transition-colors whitespace-nowrap ${
                                          pin.patch?.bandMode === idxId
                                            ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300'
                                            : 'bg-[#0B0E17] border-slate-800 text-slate-400 hover:text-slate-200'
                                        }`}
                                      >
                                        {SPECTRAL_INDEX_META[idxId].shortLabel}
                                      </button>
                                    ))}
                                  </div>
                                )}
                                {activeIdx && (
                                  <div className="p-2 bg-[#0B0E17] border border-slate-800 rounded space-y-1">
                                    <div className="text-[10px] font-medium text-slate-200">
                                      {activeIdx.title}
                                    </div>
                                    <div
                                      className="h-2 w-full rounded"
                                      style={{ background: activeIdx.gradientCss }}
                                    />
                                    <div className="flex items-center justify-between text-[9px] font-mono text-slate-400">
                                      <span>{activeIdx.lowLabel}</span>
                                      <span>{activeIdx.midLabel}</span>
                                      <span>{activeIdx.highLabel}</span>
                                    </div>
                                  </div>
                                )}
                                {isPinBandHelpOpen && (
                                  <div className="p-2 bg-[#0B0E17] border border-cyan-500/30 rounded text-[10px] text-slate-400 leading-relaxed space-y-1">
                                    {isRadar ? (
                                      <>
                                        <div>
                                          <strong className="text-slate-100 font-mono">VV/VH Color</strong> — Mixed radar view separating buildings, water &amp; vegetation.
                                        </div>
                                        <div>
                                          <strong className="text-slate-100 font-mono">VV Gray</strong> — Smooth water looks black; roads &amp; metal buildings look bright.
                                        </div>
                                        <div>
                                          <strong className="text-slate-100 font-mono">VH Thermal</strong> — Highlights crops, forests &amp; rough ground in bright colors.
                                        </div>
                                      </>
                                    ) : (
                                      <>
                                        <div>
                                          <strong className="text-slate-100 font-mono">True Color</strong> — Natural colors as the human eye sees them.
                                        </div>
                                        <div>
                                          <strong className="text-slate-100 font-mono">NIR Veg</strong> — Healthy vegetation glows red/pink; water appears dark.
                                        </div>
                                        <div>
                                          <strong className="text-slate-100 font-mono">SWIR</strong> — Cuts haze to show urban areas, soil, dryness &amp; burn scars.
                                        </div>
                                        <div>
                                          <strong className="text-slate-100 font-mono">NDVI</strong> — Plant greenness (green = healthy, red = bare/water).
                                        </div>
                                        <div>
                                          <strong className="text-slate-100 font-mono">NDWI</strong> — Water &amp; floods (blue = open water, red = dry).
                                        </div>
                                        <div>
                                          <strong className="text-slate-100 font-mono">NDBI</strong> — Built-up cities &amp; concrete (yellow/orange = urban).
                                        </div>
                                        <div>
                                          <strong className="text-slate-100 font-mono">NBR</strong> — Wildfire burn scars (red = burned, green = intact).
                                        </div>
                                      </>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })()}

                          {/* Quick Tool Strip: Compare, Time-lapse, Save PNG */}
                          <div className="flex items-center gap-1.5 md:gap-1 pt-0.5">
                            {pin.availableScenes && pin.availableScenes.length >= 2 && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onOpenCompare(pin.id)}
                                  title="Compare two dates side by side with a slider"
                                  className="flex-1 h-9 md:h-7 px-1.5 bg-[#0B0E17] hover:bg-slate-800 border border-slate-700 rounded text-[11px] md:text-[10px] font-medium text-cyan-300 flex items-center justify-center gap-1 whitespace-nowrap"
                                >
                                  <SlidersHorizontal className="w-3.5 h-3.5 md:w-3 md:h-3" />
                                  <span>Compare</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenTimelapse(pin.id)}
                                  title="Animate capture dates chronologically"
                                  className="flex-1 h-9 md:h-7 px-1.5 bg-[#0B0E17] hover:bg-slate-800 border border-slate-700 rounded text-[11px] md:text-[10px] font-medium text-slate-200 flex items-center justify-center gap-1 whitespace-nowrap"
                                >
                                  <Play className="w-3.5 h-3.5 md:w-3 md:h-3 text-cyan-400" />
                                  <span>Time-lapse</span>
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => onDownloadPng(pin.id)}
                              title="Save this patch as a PNG image"
                              className="flex-1 h-9 md:h-7 px-1.5 bg-[#0B0E17] hover:bg-slate-800 border border-slate-700 rounded text-[11px] md:text-[10px] font-medium text-slate-200 flex items-center justify-center gap-1 whitespace-nowrap"
                            >
                              <Download className="w-3.5 h-3.5 md:w-3 md:h-3 text-cyan-400" />
                              <span>PNG</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onLoadPinPatch(pin.id)}
                          disabled={isLoading}
                          className="w-full h-11 md:h-9 bg-slate-800/90 hover:bg-slate-700 border border-slate-700 rounded-md text-xs font-medium text-slate-100 flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                        >
                          {isLoading ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                              <span>Fetching New Patch...</span>
                            </>
                          ) : (
                            <>
                              <Satellite className="w-3.5 h-3.5 text-cyan-400" />
                              <span>Load New Patch ({effSize.lengthKm}×{effSize.breadthKm} km)</span>
                            </>
                          )}
                        </button>
                      )}

                      {error && (
                        <div className="p-2 bg-amber-950/30 border border-amber-500/40 rounded text-[11px] text-amber-300">
                          {error}
                        </div>
                      )}

                      {/* Actions Row */}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onCopyText(dec, 'Decimal coordinates')}
                          className="flex-1 h-8 px-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded text-[11px] font-mono text-slate-300 flex items-center justify-center gap-1 transition-colors"
                        >
                          <Copy className="w-3 h-3 text-cyan-400" />
                          <span>Copy Lat, Lng</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onCopyText(dms, 'DMS coordinates')}
                          className="h-8 px-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded text-[11px] font-mono text-slate-300 transition-colors"
                        >
                          DMS
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedPinId(isExpanded ? null : pin.id)
                          }
                          title="Patch options"
                          className="h-8 px-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded text-slate-300 flex items-center gap-1 text-[11px]"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      {/* Expanded Per-Pin Patch Controls */}
                      {isExpanded && (
                        <div className="pt-2 border-t border-slate-800/80 space-y-2.5 text-xs">
                          <div className="grid grid-cols-2 gap-2">
                            <label className="space-y-1">
                              <span className="text-[11px] text-slate-400">
                                Patch Length (km)
                              </span>
                              <input
                                type="number"
                                min={0.5}
                                max={25}
                                step={0.5}
                                value={effSize.lengthKm}
                                onChange={(e) =>
                                  onUpdatePinSize(pin.id, {
                                    lengthKm: Math.max(
                                      0.5,
                                      Math.min(25, Number(e.target.value) || 0.5),
                                    ),
                                    breadthKm: effSize.breadthKm,
                                  })
                                }
                                className="w-full h-8 px-2 bg-[#111827] border border-slate-700 rounded font-mono text-xs text-slate-100"
                              />
                            </label>
                            <label className="space-y-1">
                              <span className="text-[11px] text-slate-400">
                                Patch Breadth (km)
                              </span>
                              <input
                                type="number"
                                min={0.5}
                                max={25}
                                step={0.5}
                                value={effSize.breadthKm}
                                onChange={(e) =>
                                  onUpdatePinSize(pin.id, {
                                    lengthKm: effSize.lengthKm,
                                    breadthKm: Math.max(
                                      0.5,
                                      Math.min(25, Number(e.target.value) || 0.5),
                                    ),
                                  })
                                }
                                className="w-full h-8 px-2 bg-[#111827] border border-slate-700 rounded font-mono text-xs text-slate-100"
                              />
                            </label>
                          </div>

                          {pin.patch && (
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] text-slate-400">Opacity</span>
                              <input
                                type="range"
                                min={0.2}
                                max={1}
                                step={0.05}
                                value={pin.patch.opacity}
                                onChange={(e) =>
                                  onChangePinOpacity(pin.id, Number(e.target.value))
                                }
                                className="flex-1 telemetry-slider"
                              />
                              <span className="text-[11px] font-mono tabular-nums text-slate-300 w-9 text-right">
                                {Math.round(pin.patch.opacity * 100)}%
                              </span>
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={() => onLoadPinPatch(pin.id)}
                              disabled={isLoading}
                              className="flex-1 h-7 px-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded text-[11px] text-slate-200 flex items-center justify-center gap-1"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Check Dates</span>
                            </button>
                            {pin.patch && (
                              <button
                                type="button"
                                onClick={() => onRemovePinPatch(pin.id)}
                                className="h-7 px-2.5 bg-slate-900 hover:bg-rose-950/50 border border-slate-700 hover:border-rose-500/40 rounded text-[11px] text-slate-300 hover:text-rose-200"
                              >
                                Clear Image
                              </button>
                            )}
                          </div>

                          <div className="text-[10px] font-mono text-slate-500">
                            Marker placed: {new Date(pin.createdAt).toLocaleDateString()}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Layers Tab */
        <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-slate-800/90">
          <section className="p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">Base Map</h2>
              <span className="text-xs text-slate-400">Surrounds patches</span>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {(
                [
                  {
                    id: 'esri-imagery',
                    label: 'Esri World Imagery',
                    desc: 'High-resolution baseline satellite imagery',
                  },
                  {
                    id: 'osm-standard',
                    label: 'OpenStreetMap Streets',
                    desc: 'Clear street map, landmarks, and labels',
                  },
                  {
                    id: 'carto-dark',
                    label: 'Esri Dark Gray Canvas',
                    desc: 'Minimal dark backdrop so new patches stand out',
                  },
                ] as Array<{ id: BaseLayerId; label: string; desc: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateLayerState({ baseLayer: opt.id })}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    layerState.baseLayer === opt.id
                      ? 'bg-cyan-500/15 border-cyan-500/50 text-slate-100'
                      : 'bg-[#0B0E17] border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.label}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{opt.desc}</div>
                </button>
              ))}
            </div>
          </section>

          <section className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-100 cursor-pointer py-1">
                <input
                  type="checkbox"
                  checked={layerState.osmOverlayEnabled}
                  onChange={(e) =>
                    onUpdateLayerState({ osmOverlayEnabled: e.target.checked })
                  }
                  className="w-4 h-4 accent-cyan-500 rounded"
                />
                <span>Roads & Labels Overlay</span>
              </label>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {Math.round(layerState.osmOverlayOpacity * 100)}%
              </span>
            </div>

            {layerState.osmOverlayEnabled && (
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={layerState.osmOverlayOpacity}
                onChange={(e) =>
                  onUpdateLayerState({ osmOverlayOpacity: Number(e.target.value) })
                }
                aria-label="Roads and labels overlay opacity"
                className="w-full telemetry-slider"
              />
            )}
          </section>

          <section className="p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-100 cursor-pointer py-1">
                <input
                  type="checkbox"
                  checked={layerState.nasaEnabled}
                  onChange={(e) => onUpdateLayerState({ nasaEnabled: e.target.checked })}
                  className="w-4 h-4 accent-cyan-500 rounded"
                />
                <span>NASA Global Daily Feed</span>
              </label>
              <span className="text-xs text-slate-400">Optional</span>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Wide-area daily pass (zoom out to see weather and land cover). For crisp local views, use the Sentinel-2 / Landsat patches in the Patches tab.
            </p>

            <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#0B0E17] border border-slate-800 rounded-lg">
              {(
                [
                  {
                    id: 'VIIRS_SNPP_CorrectedReflectance_TrueColor',
                    label: 'VIIRS S-NPP',
                  },
                  {
                    id: 'MODIS_Terra_CorrectedReflectance_TrueColor',
                    label: 'MODIS Terra',
                  },
                ] as Array<{ id: NasaLayerId; label: string }>
              ).map((sensor) => (
                <button
                  key={sensor.id}
                  type="button"
                  onClick={() =>
                    onUpdateLayerState({ nasaLayer: sensor.id, nasaEnabled: true })
                  }
                  className={`h-10 md:h-8 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    layerState.nasaLayer === sensor.id
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {sensor.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => shiftNasaDate(-1)}
                title="Previous day"
                className="h-11 w-11 md:h-9 md:w-9 bg-[#0B0E17] border border-slate-700/80 hover:border-slate-600 rounded-md flex items-center justify-center text-slate-300"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="relative flex-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  value={layerState.nasaDate}
                  onChange={(e) =>
                    onUpdateLayerState({ nasaDate: e.target.value, nasaEnabled: true })
                  }
                  aria-label="NASA GIBS pass date"
                  className="w-full h-11 md:h-9 pl-9 pr-2 bg-[#0B0E17] border border-slate-700/80 rounded-md text-sm md:text-xs font-mono tabular-nums text-slate-200 focus:outline-none focus:border-cyan-500"
                />
              </div>
              <button
                type="button"
                onClick={() => shiftNasaDate(1)}
                title="Next day"
                className="h-11 w-11 md:h-9 md:w-9 bg-[#0B0E17] border border-slate-700/80 hover:border-slate-600 rounded-md flex items-center justify-center text-slate-300"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {layerState.nasaEnabled && (
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-400 whitespace-nowrap">Opacity</span>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={layerState.nasaOpacity}
                  onChange={(e) =>
                    onUpdateLayerState({ nasaOpacity: Number(e.target.value) })
                  }
                  aria-label="NASA GIBS opacity"
                  className="flex-1 telemetry-slider"
                />
                <span className="text-xs font-mono tabular-nums text-slate-300 w-9 text-right">
                  {Math.round(layerState.nasaOpacity * 100)}%
                </span>
              </div>
            )}
          </section>
        </div>
      )}
      </aside>
    </div>
  );
};

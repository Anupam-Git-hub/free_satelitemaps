import { LayerState, PatchDisplaySettings, SessionPin } from '../types/map';

export interface StandaloneExportPayload {
  title: string;
  center: [number, number];
  zoom: number;
  layerState: LayerState;
  patchSettings: PatchDisplaySettings;
  pins: SessionPin[];
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function generateStandaloneHtml(payload: StandaloneExportPayload): string {
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const safeTitle = escapeHtml(payload.title || 'TerraLens Patch Satellite Map');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="theme-color" content="#0B0E17" />
  <meta name="mobile-web-app-capable" content="yes" />
  <title>${safeTitle}</title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" crossorigin="" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { height: 100%; height: 100dvh; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0B0E17; color: #F1F5F9; overflow: hidden; overscroll-behavior: none; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
    .app { display: flex; flex-direction: column; height: 100vh; height: 100dvh; }
    .topbar { min-height: 56px; background: #0B0E17; border-bottom: 1px solid #1E293B; padding: 6px 14px; display: flex; align-items: center; justify-content: space-between; gap: 12px; z-index: 1000; }
    .brand { font-weight: 600; font-size: 16px; color: #F8FAFC; white-space: nowrap; }
    .topbar-actions { display: flex; gap: 6px; align-items: center; }
    .search-form { display: flex; align-items: center; gap: 6px; flex: 1; max-width: 540px; }
    .search-input { flex: 1; height: 34px; padding: 0 11px; background: #111827; border: 1px solid #1E293B; border-radius: 7px; color: #F1F5F9; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; outline: none; }
    .search-input:focus { border-color: #06B6D4; }
    .btn { height: 34px; padding: 0 11px; background: #1E293B; border: 1px solid #334155; border-radius: 7px; color: #F1F5F9; font-size: 12px; font-weight: 500; cursor: pointer; white-space: nowrap; transition: background 0.15s; }
    .btn:hover { background: #334155; }
    .btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .btn-sm { height: 28px; padding: 0 8px; font-size: 11px; border-radius: 6px; }
    .btn-xs { height: 25px; padding: 0 6px; font-size: 10px; border-radius: 5px; }
    .btn-accent { background: #06B6D4; border-color: #22D3EE; color: #090D16; font-weight: 600; }
    .btn-accent:hover { background: #22D3EE; }
    .workspace { flex: 1; display: flex; position: relative; overflow: hidden; min-height: 0; }
    .sidebar { width: 376px; max-width: 92vw; background: #111827; border-right: 1px solid #1E293B; display: flex; flex-direction: column; z-index: 500; overflow: hidden; }
    .tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 10px 14px; background: #0D1320; border-bottom: 1px solid #1E293B; }
    .tab-btn { height: 34px; border-radius: 7px; border: 1px solid transparent; background: transparent; color: #94A3B8; font-size: 12px; font-weight: 600; cursor: pointer; }
    .tab-btn.active { background: rgba(6,182,212,0.18); border-color: rgba(6,182,212,0.45); color: #67E8F9; }
    .sidebar-body { flex: 1; overflow-y: auto; }
    .section { border-bottom: 1px solid #1E293B; padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; }
    .section:last-child { border-bottom: none; }
    .section-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .section-title { font-size: 13px; font-weight: 600; color: #F1F5F9; }
    .muted { font-size: 11px; color: #94A3B8; line-height: 1.45; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; color: #CBD5E1; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; }
    .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
    .presets { display: flex; gap: 5px; }
    .preset-btn { flex: 1; height: 28px; background: #0B0E17; border: 1px solid #1E293B; border-radius: 6px; color: #94A3B8; font-family: ui-monospace, monospace; font-size: 10px; cursor: pointer; white-space: nowrap; }
    .preset-btn.active { background: rgba(6,182,212,0.18); border-color: rgba(6,182,212,0.5); color: #67E8F9; font-weight: 600; }
    label.field { display: flex; flex-direction: column; gap: 4px; font-size: 11px; color: #94A3B8; }
    select, input[type="date"], input[type="number"] {
      width: 100%; height: 34px; background: #0B0E17; border: 1px solid #334155; border-radius: 6px; color: #F1F5F9; padding: 0 8px; font-size: 12px; outline: none;
    }
    select:focus, input[type="date"]:focus, input[type="number"]:focus { border-color: #06B6D4; }
    input[type="range"] { width: 100%; accent-color: #06B6D4; }
    .pin-card { background: #0B0E17; border: 1px solid #1E293B; border-radius: 8px; padding: 11px; display: flex; flex-direction: column; gap: 8px; }
    .pin-meta { display: flex; align-items: center; justify-content: space-between; font-family: ui-monospace, monospace; font-size: 11px; color: #94A3B8; }
    .date-box { background: #111827; border: 1px solid #1E293B; border-radius: 6px; padding: 8px; display: flex; flex-direction: column; gap: 6px; }
    .date-main { font-family: ui-monospace, monospace; font-size: 12px; font-weight: 600; color: #67E8F9; }
    .legend-box { background: #0B0E17; border: 1px solid #1E293B; border-radius: 5px; padding: 6px 8px; display: flex; flex-direction: column; gap: 4px; }
    .legend-bar { height: 7px; border-radius: 3px; width: 100%; }
    .legend-ticks { display: flex; justify-content: space-between; font-family: ui-monospace, monospace; font-size: 9px; color: #94A3B8; }
    .colors { display: flex; gap: 7px; align-items: center; }
    .dot { width: 18px; height: 18px; border-radius: 999px; border: 2px solid transparent; cursor: pointer; }
    .dot.active { border-color: #FFFFFF; transform: scale(1.12); }
    .map-wrap { flex: 1; position: relative; display: flex; flex-direction: column; }
    #map { flex: 1; background: #07090E; }
    #map.crosshair { cursor: crosshair; }
    .map-float { position: absolute; top: 12px; left: 12px; z-index: 450; display: flex; gap: 7px; flex-wrap: wrap; align-items: center; }
    .toolbar { display: inline-flex; gap: 2px; background: rgba(17,24,39,0.95); border: 1px solid #334155; border-radius: 8px; padding: 3px; box-shadow: 0 4px 12px rgba(0,0,0,0.45); }
    .tool-btn { height: 28px; padding: 0 9px; background: transparent; border: 1px solid transparent; border-radius: 6px; color: #CBD5E1; font-size: 11px; font-weight: 500; cursor: pointer; white-space: nowrap; }
    .tool-btn.active { background: rgba(6,182,212,0.2); border-color: rgba(6,182,212,0.55); color: #67E8F9; }
    .tool-btn.amber.active { background: rgba(245,158,11,0.2); border-color: rgba(245,158,11,0.55); color: #FCD34D; }
    .float-btn { height: 34px; padding: 0 11px; background: rgba(17,24,39,0.95); border: 1px solid #334155; border-radius: 8px; color: #E2E8F0; font-size: 11px; font-weight: 500; cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,0.45); }
    .float-btn.active { border-color: rgba(6,182,212,0.65); color: #67E8F9; }
    .hud { position: absolute; bottom: 48px; left: 50%; transform: translateX(-50%); z-index: 460; background: rgba(11,14,23,0.95); border: 1px solid #06B6D4; color: #BAE6FD; padding: 8px 12px; border-radius: 8px; font-size: 11px; display: none; align-items: center; gap: 10px; box-shadow: 0 8px 24px rgba(0,0,0,0.55); white-space: nowrap; max-width: 94%; }
    .hud.open { display: flex; }
    .hud.amber { border-color: #F59E0B; color: #FDE68A; }
    .timelapse-bar { position: absolute; bottom: 48px; left: 50%; transform: translateX(-50%); z-index: 900; width: min(620px, 94%); background: rgba(17,24,39,0.96); border: 1px solid rgba(6,182,212,0.5); border-radius: 10px; padding: 10px 12px; display: none; flex-direction: column; gap: 8px; box-shadow: 0 12px 28px rgba(0,0,0,0.6); }
    .timelapse-bar.open { display: flex; }
    .modal-backdrop { position: fixed; inset: 0; z-index: 1500; background: rgba(0,0,0,0.78); display: none; align-items: center; justify-content: center; padding: 16px; }
    .modal-backdrop.open { display: flex; }
    .modal { width: min(860px, 100%); max-height: 92vh; background: #111827; border: 1px solid #334155; border-radius: 12px; overflow: hidden; display: flex; flex-direction: column; box-shadow: 0 24px 60px rgba(0,0,0,0.7); }
    .modal-head { padding: 12px 16px; background: #0B0E17; border-bottom: 1px solid #1E293B; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .modal-controls { padding: 10px 16px; background: #0D1320; border-bottom: 1px solid #1E293B; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
    .compare-stage { flex: 1; padding: 16px; background: #07090E; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; }
    .compare-frame { position: relative; width: 100%; max-width: 660px; aspect-ratio: 4/3; background: #0B0E17; border: 1px solid #334155; border-radius: 8px; overflow: hidden; user-select: none; cursor: ew-resize; touch-action: none; }
    .compare-frame img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; pointer-events: none; }
    .compare-before { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
    .compare-divider { position: absolute; top: 0; bottom: 0; width: 2px; background: #22D3EE; pointer-events: none; box-shadow: 0 0 8px rgba(6,182,212,0.85); }
    .compare-handle { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 30px; height: 30px; border-radius: 999px; background: #0B0E17; border: 2px solid #22D3EE; color: #67E8F9; display: flex; align-items: center; justify-content: center; font-size: 13px; }
    .stamp { position: absolute; bottom: 10px; padding: 3px 8px; border-radius: 5px; background: rgba(11,14,23,0.9); border: 1px solid #334155; font-family: ui-monospace, monospace; font-size: 11px; color: #F1F5F9; pointer-events: none; }
    .telemetry { height: 34px; background: #0B0E17; border-top: 1px solid #1E293B; padding: 0 14px; display: flex; align-items: center; justify-content: space-between; gap: 12px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; color: #94A3B8; }
    .toast { position: fixed; bottom: 46px; right: 16px; background: #111827; border: 1px solid #06B6D4; color: #F8FAFC; padding: 9px 14px; border-radius: 8px; font-size: 12px; z-index: 2000; display: none; box-shadow: 0 8px 24px rgba(0,0,0,0.5); }
    .info-btn { width: 20px; height: 20px; border-radius: 999px; border: 1px solid rgba(6,182,212,0.45); background: rgba(6,182,212,0.1); color: #67E8F9; font-size: 11px; font-weight: 700; line-height: 1; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0; }
    .info-btn:hover, .info-btn.active { border-color: #22D3EE; color: #BAE6FD; background: rgba(6,182,212,0.25); }
    .info-card { background: #0B0E17; border: 1px solid rgba(6,182,212,0.35); border-radius: 8px; padding: 9px 10px; font-size: 11px; line-height: 1.5; color: #94A3B8; display: none; flex-direction: column; gap: 5px; }
    .info-card.open { display: flex; }
    .info-card strong { color: #F1F5F9; font-family: ui-monospace, monospace; }
    .leaflet-popup-content-wrapper, .leaflet-popup-tip { background: #111827; color: #F1F5F9; border: 1px solid #1E293B; }
    .leaflet-popup-content-wrapper { max-width: min(86vw, 310px); }
    .leaflet-popup-content { margin: 12px 14px; font-size: 12px; line-height: 1.5; max-width: 100%; }
    .leaflet-container a.leaflet-popup-close-button { width: 28px; height: 28px; font-size: 18px; line-height: 28px; color: #94A3B8; }
    @media (pointer: coarse) {
      input[type="range"] { min-height: 28px; }
    }
    @media (max-width: 780px) {
      .topbar { flex-wrap: wrap; padding: 8px 10px; gap: 8px; }
      .brand { order: 1; font-size: 15px; }
      .topbar-actions { order: 2; margin-left: auto; }
      .search-form { order: 3; flex: 1 1 100%; max-width: none; }
      .search-input, select, input[type="date"], input[type="number"] { height: 42px; font-size: 16px; }
      .btn { height: 40px; padding: 0 12px; }
      .btn-sm { height: 36px; font-size: 12px; }
      .btn-xs { height: 34px; padding: 0 10px; font-size: 11px; }
      .tab-btn { height: 40px; }
      .preset-btn { height: 36px; font-size: 11px; }
      .tool-btn { height: 38px; padding: 0 10px; font-size: 12px; }
      .float-btn { height: 40px; padding: 0 11px; font-size: 12px; }
      .map-float { top: 10px; left: 10px; right: 54px; gap: 6px; }
      .sidebar { position: fixed; left: 0; right: 0; top: auto; bottom: 0; width: 100%; max-width: 100%; max-height: 82dvh; border-right: none; border-top: 1px solid #334155; border-radius: 16px 16px 0 0; padding-bottom: env(safe-area-inset-bottom); transform: translateY(0); transition: transform 0.22s ease; box-shadow: 0 -16px 40px rgba(0,0,0,0.65); z-index: 950; }
      .sidebar.mobile-hidden { transform: translateY(105%); pointer-events: none; }
      .modal-backdrop { padding: 10px; }
      .modal { max-height: 92dvh; padding-bottom: env(safe-area-inset-bottom); overflow-y: auto; }
      .modal-controls { grid-template-columns: 1fr; }
      .telemetry { min-height: 38px; height: auto; padding: 6px 10px max(6px, env(safe-area-inset-bottom)); font-size: 10.5px; gap: 8px; }
      .toast { bottom: 52px; left: 50%; right: auto; transform: translateX(-50%); max-width: 90vw; }
      .hud { white-space: normal; flex-wrap: wrap; justify-content: center; text-align: center; }
    }
  </style>
</head>
<body>
  <div class="app">
    <header class="topbar">
      <div class="brand">${safeTitle}</div>
      <form class="search-form" id="searchForm">
        <input class="search-input" id="searchInput" type="search" enterkeyhint="search" placeholder="Search coordinates or place..." />
        <button class="btn" type="submit">Go</button>
      </form>
      <div class="topbar-actions">
        <button class="btn" id="toggleSidebarBtn" type="button">Controls</button>
        <button class="btn btn-accent" id="shareBtn" type="button">Share</button>
      </div>
    </header>

    <div class="workspace">
      <aside class="sidebar" id="sidebar">
        <div class="tabs">
          <button class="tab-btn active" id="tabPatches" type="button">Patches (<span id="pinCountTab">0</span>)</button>
          <button class="tab-btn" id="tabLayers" type="button">Base &amp; Daily</button>
        </div>

        <div class="sidebar-body" id="panelPatches">
          <div class="section">
            <div class="section-head">
              <div class="section-title">Patch Size</div>
              <div class="mono" style="font-size:11px;color:#67E8F9;" id="sizeSummary">4 × 4 km</div>
            </div>
            <div class="grid-2">
              <label class="field">
                <span>Length (N–S km)</span>
                <input type="number" id="lengthInput" min="0.5" max="25" step="0.5" />
              </label>
              <label class="field">
                <span>Breadth (E–W km)</span>
                <input type="number" id="breadthInput" min="0.5" max="25" step="0.5" />
              </label>
            </div>
            <div class="presets" id="sizePresets">
              <button class="preset-btn" type="button" data-l="1" data-b="1">1×1</button>
              <button class="preset-btn" type="button" data-l="2" data-b="2">2×2</button>
              <button class="preset-btn" type="button" data-l="3" data-b="4">4×3</button>
              <button class="preset-btn" type="button" data-l="5" data-b="5">5×5</button>
              <button class="preset-btn" type="button" data-l="10" data-b="10">10×10</button>
            </div>
            <div class="muted">Images crop strictly inside each box or custom drawn polygon.</div>
          </div>

          <div class="section">
            <div class="section-head">
              <span style="display:inline-flex;align-items:center;gap:6px;">
                <span class="section-title">Satellite Source</span>
                <button type="button" id="bandInfoBtn" class="info-btn" title="Explain view modes and spectral indices" aria-label="Satellite data view guide" aria-expanded="false">i</button>
              </span>
              <span class="muted">8 free · No key</span>
            </div>
            <div id="bandInfoCard" class="info-card">
              <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:4px;border-bottom:1px solid #1E293B;">
                <span style="color:#67E8F9;font-weight:600;">Image Categories &amp; View Guide</span>
                <button type="button" id="bandInfoClose" style="background:none;border:none;color:#94A3B8;cursor:pointer;font-size:13px;" aria-label="Close guide">×</button>
              </div>
              <div><strong style="color:#67E8F9;">Optical · Radar · Terrain</strong> — Optical (Sentinel-2, Landsat, HLS, MODIS) captures sunlight/color; Radar (Sentinel-1) sees through clouds; Land Cover &amp; Terrain map surface types &amp; elevation.</div>
              <div><strong>True Color</strong> — Natural photo view.</div>
              <div><strong>NIR Veg</strong> — Near-Infrared; healthy plants glow red/pink, water turns dark.</div>
              <div><strong>SWIR</strong> — Cuts haze; highlights soil, cities, dryness &amp; burn scars.</div>
              <div><strong>NDVI</strong> — Vegetation health (green = lush, red = bare/water).</div>
              <div><strong>NDWI</strong> — Water &amp; floods (blue = water, red = dry).</div>
              <div><strong>NDBI</strong> — Urban &amp; concrete (yellow/orange = built-up).</div>
              <div><strong>NBR</strong> — Wildfire burn scars (red = burned, green = intact).</div>
              <div><strong>VV/VH · VV · VH</strong> — Sentinel-1 Radar through clouds.</div>
              <div><strong>WorldCover · DEM</strong> — Land cover map &amp; terrain elevation.</div>
            </div>
            <select id="collectionSelect">
              <optgroup label="Optical Satellites">
                <option value="sentinel-2-l2a">Sentinel-2 (10m Optical)</option>
                <option value="landsat-c2-l2">Landsat 8/9 (30m Optical)</option>
                <option value="hls2-s30">NASA HLS Sentinel (30m)</option>
                <option value="hls2-l30">NASA HLS Landsat (30m)</option>
                <option value="modis-09A1-061">NASA MODIS (500m 8-Day)</option>
              </optgroup>
              <optgroup label="Radar (Sees Through Clouds)">
                <option value="sentinel-1-rtc">Sentinel-1 SAR (10m Radar)</option>
              </optgroup>
              <optgroup label="Land Cover &amp; Terrain">
                <option value="esa-worldcover">ESA WorldCover (10m Land Cover)</option>
                <option value="cop-dem-glo-30">Copernicus DEM (30m Elevation)</option>
              </optgroup>
            </select>
            <div class="muted" id="collectionDesc"></div>
            <div id="cloudControl">
              <div class="row">
                <span>Max Cloud Cover</span>
                <span class="mono" id="cloudVal">25%</span>
              </div>
              <input type="range" id="cloudSlider" min="5" max="85" step="5" />
            </div>
            <div id="dateControl" style="display:flex;flex-direction:column;gap:8px;">
              <div class="section-head">
                <span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;color:#CBD5E1;font-weight:500;">
                  <span>Capture Date Period</span>
                  <button type="button" id="dateInfoBtn" class="info-btn" title="Learn date filter short names" aria-label="Date filter guide" aria-expanded="false">i</button>
                </span>
                <span class="mono" style="font-size:10px;color:#94A3B8;" id="datePeriodSummary">Last 90d</span>
              </div>
              <div id="dateInfoCard" class="info-card">
                <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:4px;border-bottom:1px solid #1E293B;">
                  <span style="color:#67E8F9;font-weight:600;">Date Filter Guide</span>
                  <button type="button" id="dateInfoClose" style="background:none;border:none;color:#94A3B8;cursor:pointer;font-size:13px;" aria-label="Close guide">×</button>
                </div>
                <div><strong>30d</strong> — Past 30 days / last month rolling lookback.</div>
                <div><strong>90d</strong> — Past 90 days / quarter (best default for clear skies).</div>
                <div><strong>1 yr</strong> — Past 365 days / annual window for seasons &amp; clouds.</div>
                <div><strong>Custom</strong> — Exact start &amp; end date range (UTC).</div>
                <div><strong>UTC · 8-Day · Ref</strong> — Satellite clock, MODIS week, static epoch.</div>
              </div>
              <div class="presets" id="datePresets">
                <button class="preset-btn" type="button" data-dmode="recent" data-days="30">30d</button>
                <button class="preset-btn" type="button" data-dmode="recent" data-days="90">90d</button>
                <button class="preset-btn" type="button" data-dmode="recent" data-days="365">1 yr</button>
                <button class="preset-btn" type="button" data-dmode="range" data-days="0">Custom</button>
              </div>
              <div class="grid-2" id="customDateRow" style="display:none;">
                <label class="field">
                  <span>From Date</span>
                  <input type="date" id="dateFromInput" />
                </label>
                <label class="field">
                  <span>To Date</span>
                  <input type="date" id="dateToInput" />
                </label>
              </div>
            </div>
            <div style="display:flex;gap:14px;flex-wrap:wrap;">
              <label class="row" style="cursor:pointer;"><input type="checkbox" id="showPatchesCheck" /> <span>Show Patches</span></label>
              <label class="row" style="cursor:pointer;"><input type="checkbox" id="showDatesCheck" /> <span>Show Dates</span></label>
            </div>
            <button class="btn btn-accent" id="loadAllBtn" type="button">Load Latest Patch for All Pins</button>
          </div>

          <div class="section">
            <div class="section-head">
              <div class="section-title">Marked Positions (<span id="pinCount">0</span>)</div>
              <button class="btn btn-sm" id="addCenterBtn" type="button">+ Center</button>
            </div>
            <div class="row">
              <span class="muted">Next Color</span>
              <div class="colors" id="colorSwatches"></div>
            </div>
            <div id="pinsList" style="display:flex;flex-direction:column;gap:10px;"></div>
          </div>
        </div>

        <div class="sidebar-body" id="panelLayers" style="display:none;">
          <div class="section">
            <div class="section-title">Base Map (Surrounds Patches)</div>
            <select id="baseSelect">
              <option value="esri-imagery">Esri World Imagery (Satellite)</option>
              <option value="osm-standard">OpenStreetMap Streets</option>
              <option value="carto-dark">Esri Dark Gray Canvas</option>
            </select>
            <label class="row" style="cursor:pointer;">
              <span><input type="checkbox" id="osmToggle" /> Roads &amp; Labels Overlay</span>
              <span class="mono" id="osmOpacityVal">80%</span>
            </label>
            <input type="range" id="osmOpacity" min="0.1" max="1" step="0.05" />
          </div>

          <div class="section">
            <div class="section-title">NASA Global Daily Feed (Optional)</div>
            <label class="row" style="cursor:pointer;">
              <span><input type="checkbox" id="nasaToggle" /> Enable Daily Pass</span>
              <span class="mono" id="nasaOpacityVal">85%</span>
            </label>
            <select id="nasaLayer">
              <option value="VIIRS_SNPP_CorrectedReflectance_TrueColor">VIIRS S-NPP True Color</option>
              <option value="MODIS_Terra_CorrectedReflectance_TrueColor">MODIS Terra True Color</option>
            </select>
            <input type="date" id="nasaDate" />
            <input type="range" id="nasaOpacity" min="0.1" max="1" step="0.05" />
          </div>
        </div>
      </aside>

      <div class="map-wrap">
        <div id="map"></div>
        <div class="map-float">
          <div class="toolbar" role="toolbar" aria-label="Map tools">
            <button type="button" class="tool-btn active" data-tool="pan">Pan</button>
            <button type="button" class="tool-btn" data-tool="pin">Mark</button>
            <button type="button" class="tool-btn amber" data-tool="measure">Measure</button>
            <button type="button" class="tool-btn" data-tool="draw-polygon">Draw Area</button>
          </div>
          <button class="float-btn active" id="floatPatchesBtn" type="button">Patches: On</button>
          <button class="float-btn active" id="floatDatesBtn" type="button">Dates</button>
        </div>

        <div class="hud" id="toolHud"></div>

        <div class="timelapse-bar" id="timelapseBar">
          <div class="row">
            <span class="mono" style="font-size:11px;color:#67E8F9;" id="tlStatus">Time-lapse</span>
            <div style="display:flex;gap:4px;align-items:center;">
              <button type="button" class="btn btn-xs" data-tlspeed="0.5">0.5×</button>
              <button type="button" class="btn btn-xs btn-accent" data-tlspeed="1">1×</button>
              <button type="button" class="btn btn-xs" data-tlspeed="2">2×</button>
              <button type="button" class="btn btn-xs" id="tlCloseBtn">×</button>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <button type="button" class="btn btn-sm" id="tlPrevBtn">‹</button>
            <button type="button" class="btn btn-sm btn-accent" id="tlPlayBtn">Pause</button>
            <button type="button" class="btn btn-sm" id="tlNextBtn">›</button>
            <input type="range" id="tlScrub" min="0" max="0" step="1" value="0" />
          </div>
        </div>

        <div class="telemetry">
          <div style="display:flex;gap:12px;align-items:center;min-width:0;">
            <span id="cursorTelemetry">Cursor: --</span>
            <span id="elevTelemetry" style="color:#E2E8F0;white-space:nowrap;">Elev: --</span>
            <span id="zoomTelemetry">Zoom: --</span>
          </div>
          <button type="button" class="btn btn-xs" id="copyCenterBtn">Copy Center</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Before / After Compare Modal -->
  <div class="modal-backdrop" id="compareModal">
    <div class="modal">
      <div class="modal-head">
        <div>
          <div style="font-size:13px;font-weight:600;color:#F8FAFC;" id="compareTitle">Compare Dates</div>
          <div class="muted mono" id="compareSub">Drag slider to compare before and after</div>
        </div>
        <button type="button" class="btn btn-sm" id="compareCloseBtn">Close</button>
      </div>
      <div class="modal-controls">
        <label class="field"><span>Before (Left)</span><select id="compareBeforeSel"></select></label>
        <label class="field"><span>After (Right)</span><select id="compareAfterSel"></select></label>
        <label class="field"><span>View / Index</span><select id="compareBandSel"></select></label>
      </div>
      <div class="compare-stage">
        <div class="compare-frame" id="compareFrame">
          <img id="compareAfterImg" alt="After satellite patch" />
          <div class="compare-before" id="compareBeforeWrap">
            <img id="compareBeforeImg" alt="Before satellite patch" />
          </div>
          <div class="compare-divider" id="compareDivider"><div class="compare-handle">⇄</div></div>
          <div class="stamp" style="left:10px;" id="compareBeforeStamp">Before</div>
          <div class="stamp" style="right:10px;border-color:#06B6D4;color:#67E8F9;" id="compareAfterStamp">After</div>
        </div>
        <div style="width:100%;max-width:660px;display:flex;flex-direction:column;gap:6px;">
          <input type="range" id="compareRange" min="0" max="100" value="50" />
          <div class="legend-box" id="compareLegend" style="display:none;">
            <div class="legend-bar" id="compareLegendBar"></div>
            <div class="legend-ticks"><span id="cmpLow"></span><span id="cmpMid"></span><span id="cmpHigh"></span></div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- PNG Preview & Save Modal -->
  <div class="modal-backdrop" id="pngModal">
    <div class="modal" style="width:min(640px,100%);">
      <div class="modal-head">
        <div style="min-width:0;">
          <div style="font-size:13px;font-weight:600;color:#F8FAFC;">PNG Snapshot Ready</div>
          <div class="muted mono" id="pngMeta" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></div>
        </div>
        <button type="button" class="btn btn-sm" id="pngCloseBtn">Close</button>
      </div>
      <div class="compare-stage" style="gap:12px;">
        <img id="pngPreviewImg" alt="Exported satellite patch" style="max-width:100%;max-height:58vh;border-radius:8px;border:1px solid #334155;" />
        <div class="muted" style="text-align:center;">If automatic download did not start, click <strong>Save .PNG</strong> below or right-click the image and choose <strong>Save image as…</strong></div>
      </div>
      <div style="padding:12px 16px;background:#0B0E17;border-top:1px solid #1E293B;display:flex;justify-content:flex-end;gap:8px;">
        <button type="button" class="btn btn-sm" id="pngCopyBtn">Copy Image</button>
        <a id="pngSaveLink" class="btn btn-sm btn-accent" style="display:inline-flex;align-items:center;text-decoration:none;">Save .PNG</a>
      </div>
    </div>
  </div>

  <div class="toast" id="toast"></div>

  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin=""></script>
  <script>
    const INITIAL_CONFIG = ${safeJson};
    const PIN_COLORS = ['#06B6D4', '#F59E0B', '#10B981', '#F43F5E', '#A855F7'];
    const R_KM = 6371.0088;

    const COL_META = {
      'sentinel-2-l2a': { short: 'Sentinel-2', res: '10m', cloud: true, date: true, indices: true, bands: ['True', 'NIR', 'SWIR'], desc: 'Sharpest free recent optical imagery — updated roughly every 5 days globally.' },
      'landsat-c2-l2': { short: 'Landsat', res: '30m', cloud: true, date: true, indices: true, bands: ['True', 'NIR', 'SWIR'], desc: 'USGS/NASA archive with decades of historical dates and balanced natural color.' },
      'sentinel-1-rtc': { short: 'Sentinel-1', res: '10m', cloud: false, date: true, indices: false, bands: ['VV/VH', 'VV', 'VH'], desc: 'All-weather radar satellite — sees straight through clouds and at night.' },
      'hls2-s30': { short: 'HLS Sentinel', res: '30m', cloud: true, date: true, indices: true, bands: ['True', 'NIR', 'SWIR'], desc: 'NASA Harmonized Landsat-Sentinel product calibrated for consistent change tracking.' },
      'hls2-l30': { short: 'HLS Landsat', res: '30m', cloud: true, date: true, indices: true, bands: ['True', 'NIR', 'SWIR'], desc: 'Harmonized Landsat 8/9 paired with HLS Sentinel for denser timelines.' },
      'modis-09A1-061': { short: 'MODIS', res: '500m', cloud: false, date: true, indices: true, bands: ['True', 'NIR', 'SWIR'], desc: 'Wide-area 8-day composite — best for larger 10–25 km patches.' },
      'esa-worldcover': { short: 'WorldCover', res: '10m', cloud: false, date: false, indices: false, bands: null, desc: 'Color-coded map of trees, crops, water, bare ground, and built-up areas.' },
      'cop-dem-glo-30': { short: 'Elevation', res: '30m', cloud: false, date: false, indices: false, bands: null, desc: 'Global 30m terrain elevation model shaded with a topographic colormap.' }
    };

    const IDX_META = {
      ndvi: { label: 'NDVI', title: 'NDVI · Vegetation Health', cmap: 'rdylgn', rescale: '-0.2,0.85', grad: 'linear-gradient(90deg,#a50026,#f46d43,#fee08b,#66bd63,#006837)', lo: '-0.2 Bare', mid: '0.3 Sparse', hi: '0.85 Lush' },
      ndwi: { label: 'NDWI', title: 'NDWI · Water & Floods', cmap: 'rdbu', rescale: '-0.5,0.6', grad: 'linear-gradient(90deg,#b2182b,#f4a582,#f7f7f7,#4393c3,#053061)', lo: '-0.5 Dry', mid: '0.0 Moist', hi: '0.6 Water' },
      ndbi: { label: 'NDBI', title: 'NDBI · Urban & Built-Up', cmap: 'inferno', rescale: '-0.5,0.5', grad: 'linear-gradient(90deg,#000004,#57106e,#bb3754,#f98e09,#fcffa4)', lo: '-0.5 Green', mid: '0.0 Mix', hi: '0.5 Urban' },
      nbr:  { label: 'NBR',  title: 'NBR · Burn Scars', cmap: 'rdylgn', rescale: '-0.5,0.8', grad: 'linear-gradient(90deg,#a50026,#f46d43,#fee08b,#66bd63,#006837)', lo: '-0.5 Burned', mid: '0.15 Bare', hi: '0.8 Intact' }
    };

    const IDX_BANDS = {
      'sentinel-2-l2a': { g:'B03', r:'B04', n:'B08', s1:'B11', s2:'B12' },
      'hls2-s30':       { g:'B03', r:'B04', n:'B08', s1:'B11', s2:'B12' },
      'landsat-c2-l2':  { g:'green', r:'red', n:'nir08', s1:'swir16', s2:'swir22' },
      'hls2-l30':       { g:'B03', r:'B04', n:'B05', s1:'B06', s2:'B07' },
      'modis-09A1-061': { g:'sur_refl_b04', r:'sur_refl_b01', n:'sur_refl_b02', s1:'sur_refl_b06', s2:'sur_refl_b07' }
    };

    const BASE_URLS = {
      'esri-imagery': { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', attr: 'Esri World Imagery', maxZoom: 19 },
      'osm-standard': { url: 'https://tile.openstreetmap.de/{z}/{x}/{y}.png', attr: 'OpenStreetMap', maxZoom: 18 },
      'carto-dark': { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', attr: 'Esri Dark Gray Canvas', maxZoom: 16 }
    };

    const state = {
      base: INITIAL_CONFIG.layerState.baseLayer,
      osmOn: INITIAL_CONFIG.layerState.osmOverlayEnabled,
      osmOpacity: INITIAL_CONFIG.layerState.osmOverlayOpacity,
      nasaOn: INITIAL_CONFIG.layerState.nasaEnabled,
      nasaId: INITIAL_CONFIG.layerState.nasaLayer,
      nasaDate: INITIAL_CONFIG.layerState.nasaDate,
      nasaOpacity: INITIAL_CONFIG.layerState.nasaOpacity,
      lengthKm: (INITIAL_CONFIG.patchSettings && INITIAL_CONFIG.patchSettings.patchSize.lengthKm) || 3,
      breadthKm: (INITIAL_CONFIG.patchSettings && INITIAL_CONFIG.patchSettings.patchSize.breadthKm) || 4,
      collection: (INITIAL_CONFIG.patchSettings && INITIAL_CONFIG.patchSettings.collection) || 'sentinel-2-l2a',
      maxCloud: (INITIAL_CONFIG.patchSettings && INITIAL_CONFIG.patchSettings.maxCloudCover) || 25,
      lookbackDays: (INITIAL_CONFIG.patchSettings && INITIAL_CONFIG.patchSettings.lookbackDays) || 90,
      dateFilterMode: (INITIAL_CONFIG.patchSettings && INITIAL_CONFIG.patchSettings.dateFilterMode) || 'recent',
      dateFrom: (INITIAL_CONFIG.patchSettings && INITIAL_CONFIG.patchSettings.dateFrom) || new Date(Date.now() - 180 * 86400000).toISOString().slice(0, 10),
      dateTo: (INITIAL_CONFIG.patchSettings && INITIAL_CONFIG.patchSettings.dateTo) || new Date().toISOString().slice(0, 10),
      showPatches: INITIAL_CONFIG.patchSettings ? INITIAL_CONFIG.patchSettings.showPatches : true,
      showDates: INITIAL_CONFIG.patchSettings ? INITIAL_CONFIG.patchSettings.showDateLabels : true,
      pins: (INITIAL_CONFIG.pins || []).map((p) => Object.assign({}, p)),
      tool: 'pan',
      measurePts: [],
      draftPoly: [],
      nextColor: PIN_COLORS[0],
      loadingIds: {},
      bandHelpPinId: null,
      comparePinId: null,
      tlPinId: null,
      tlPlaying: false,
      tlIdx: 0,
      tlSpeed: 1,
      tlTimer: null,
      elevCache: {}
    };

    // Hydrate #tl= shared link if present
    (function hydrateFromHash() {
      const m = (window.location.hash || '').match(/tl=([A-Za-z0-9_-]+)/);
      if (!m) return;
      try {
        const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
        const bin = atob(b64 + '='.repeat((4 - b64.length % 4) % 4));
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const p = JSON.parse(new TextDecoder().decode(bytes));
        if (p.v !== 1 || !Array.isArray(p.center)) return;
        INITIAL_CONFIG.center = p.center;
        if (typeof p.zoom === 'number') INITIAL_CONFIG.zoom = p.zoom;
        if (p.base) state.base = p.base;
        if (typeof p.osm === 'boolean') state.osmOn = p.osm;
        if (p.col) state.collection = p.col;
        if (typeof p.cloud === 'number') state.maxCloud = p.cloud;
        if (p.dmode) state.dateFilterMode = p.dmode;
        if (typeof p.days === 'number') state.lookbackDays = p.days;
        if (typeof p.from === 'string') state.dateFrom = p.from;
        if (typeof p.to === 'string') state.dateTo = p.to;
        if (typeof p.len === 'number') state.lengthKm = p.len;
        if (typeof p.brd === 'number') state.breadthKm = p.brd;
        if (typeof p.showP === 'boolean') state.showPatches = p.showP;
        if (typeof p.showD === 'boolean') state.showDates = p.showD;
        if (Array.isArray(p.pins)) {
          state.pins = p.pins.map((x, idx) => ({
            id: 'pin-sh-' + idx + '-' + Date.now(),
            label: x.l || ('Patch ' + (idx + 1)),
            lat: +x.a, lng: +x.o,
            color: /^#[0-9a-fA-F]{6}$/.test(x.c || '') ? x.c : '#06B6D4',
            customSize: Array.isArray(x.s) ? { lengthKm: +x.s[0], breadthKm: +x.s[1] } : undefined,
            polygon: Array.isArray(x.p) && x.p.length >= 3 ? x.p : undefined
          }));
        }
      } catch {}
    })();

    const map = L.map('map', { center: INITIAL_CONFIG.center, zoom: INITIAL_CONFIG.zoom });
    map.createPane('basePane').style.zIndex = '200';
    map.createPane('nasaPane').style.zIndex = '240';
    map.createPane('patchPane').style.zIndex = '280';
    map.createPane('patchOutlinePane').style.zIndex = '320';
    map.createPane('osmOverlayPane').style.zIndex = '350';
    map.createPane('drawPane').style.zIndex = '380';

    let baseLayer = null, osmRoads = null, osmLabels = null, nasaLayer = null;
    const patchesGroup = L.layerGroup().addTo(map);
    const markersGroup = L.layerGroup().addTo(map);
    const drawGroup = L.layerGroup().addTo(map);

    function esc(s) {
      return String(s || '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
    }
    function showToast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg; el.style.display = 'block';
      clearTimeout(window.__toastT);
      window.__toastT = setTimeout(() => { el.style.display = 'none'; }, 2700);
    }
    function copyText(text) {
      navigator.clipboard.writeText(text).then(() => showToast('Copied: ' + text));
    }

    function haversineKm(a, b) {
      const rad = (d) => d * Math.PI / 180;
      const dLat = rad(b[0] - a[0]), dLng = rad(b[1] - a[1]);
      const h = Math.sin(dLat/2)**2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng/2)**2;
      return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(h)));
    }
    function polyLenKm(pts, closed) {
      let t = 0;
      for (let i = 1; i < pts.length; i++) t += haversineKm(pts[i-1], pts[i]);
      if (closed && pts.length >= 3) t += haversineKm(pts[pts.length-1], pts[0]);
      return t;
    }
    function polyAreaKm2(pts) {
      if (pts.length < 3) return 0;
      const rad = (d) => d * Math.PI / 180;
      let s = 0;
      for (let i = 0; i < pts.length; i++) {
        const p1 = pts[i], p2 = pts[(i+1)%pts.length];
        s += (rad(p2[1]) - rad(p1[1])) * (2 + Math.sin(rad(p1[0])) + Math.sin(rad(p2[0])));
      }
      return Math.abs(s * R_KM * R_KM / 2);
    }
    function fmtDist(km) { return km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(km < 10 ? 2 : 1) + ' km'; }
    function fmtArea(km2) {
      if (km2 < 0.01) return Math.round(km2 * 1e6) + ' m²';
      const ha = km2 * 100;
      return km2 < 1 ? ha.toFixed(1) + ' ha (' + km2.toFixed(2) + ' km²)' : km2.toFixed(2) + ' km² (' + Math.round(ha) + ' ha)';
    }
    function computeBounds(lat, lng, lKm, bKm) {
      const hLat = Math.max(0.2, Math.min(40, lKm)) / 2 / 111.32;
      const cosLat = Math.max(0.05, Math.cos(lat * Math.PI / 180));
      const hLng = Math.max(0.2, Math.min(40, bKm)) / 2 / (111.32 * cosLat);
      return { minLat: Math.max(-85, lat - hLat), maxLat: Math.min(85, lat + hLat), minLng: Math.max(-180, lng - hLng), maxLng: Math.min(180, lng + hLng) };
    }
    function polyBounds(pts) {
      let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
      pts.forEach((p) => { if (p[0]<minLat) minLat=p[0]; if (p[0]>maxLat) maxLat=p[0]; if (p[1]<minLng) minLng=p[1]; if (p[1]>maxLng) maxLng=p[1]; });
      return { minLat: Math.max(-85,minLat), maxLat: Math.min(85,maxLat), minLng: Math.max(-180,minLng), maxLng: Math.min(180,maxLng) };
    }
    function polyDims(b) {
      const mLat = (b.minLat + b.maxLat) / 2, mLng = (b.minLng + b.maxLng) / 2;
      return { lengthKm: Math.max(0.2, +haversineKm([b.minLat, mLng], [b.maxLat, mLng]).toFixed(2)), breadthKm: Math.max(0.2, +haversineKm([mLat, b.minLng], [mLat, b.maxLng]).toFixed(2)) };
    }
    function mercY(lat) {
      const c = Math.max(-85.0511, Math.min(85.0511, lat));
      return Math.log(Math.tan(Math.PI / 4 + (c * Math.PI / 180) / 2));
    }
    function projectPoly(poly, b) {
      const yMax = mercY(b.maxLat), yMin = mercY(b.minLat);
      const ySpan = Math.max(1e-9, yMax - yMin), xSpan = Math.max(1e-9, b.maxLng - b.minLng);
      return poly.map((p) => [(p[1] - b.minLng) / xSpan, (yMax - mercY(p[0])) / ySpan]);
    }
    function polyClipCss(poly, b) {
      return 'polygon(' + projectPoly(poly, b).map((xy) => (xy[0]*100).toFixed(2) + '% ' + (xy[1]*100).toFixed(2) + '%').join(', ') + ')';
    }
    function pinGeom(pin) {
      if (pin.polygon && pin.polygon.length >= 3) {
        const b = polyBounds(pin.polygon);
        return { bounds: b, sz: polyDims(b), isPoly: true };
      }
      const sz = pin.customSize || { lengthKm: state.lengthKm, breadthKm: state.breadthKm };
      return { bounds: computeBounds(pin.lat, pin.lng, sz.lengthKm, sz.breadthKm), sz, isPoly: false };
    }

    function viewLabel(col, mode) {
      if (IDX_META[mode]) return IDX_META[mode].label;
      const m = COL_META[col];
      if (!m || !m.bands) return m ? m.short : mode;
      return mode === 'false-color-nir' ? m.bands[1] : mode === 'swir-urban' ? m.bands[2] : m.bands[0];
    }

    function buildPatchUrl(scene, bounds, lengthKm, breadthKm, bandMode, maxDim) {
      const md = maxDim || 768;
      let w = md, h = md;
      if (breadthKm >= lengthKm) h = Math.max(128, Math.round(md * lengthKm / breadthKm));
      else w = Math.max(128, Math.round(md * breadthKm / lengthKm));
      const bbox = bounds.minLng.toFixed(6) + ',' + bounds.minLat.toFixed(6) + ',' + bounds.maxLng.toFixed(6) + ',' + bounds.maxLat.toFixed(6);
      if (IDX_META[bandMode] && IDX_BANDS[scene.collection]) {
        const bd = IDX_BANDS[scene.collection], im = IDX_META[bandMode];
        let ex = '(' + bd.n + '-' + bd.r + ')/(' + bd.n + '+' + bd.r + ')';
        if (bandMode === 'ndwi') ex = '(' + bd.g + '-' + bd.n + ')/(' + bd.g + '+' + bd.n + ')';
        else if (bandMode === 'ndbi') ex = '(' + bd.s1 + '-' + bd.n + ')/(' + bd.s1 + '+' + bd.n + ')';
        else if (bandMode === 'nbr') ex = '(' + bd.n + '-' + bd.s2 + ')/(' + bd.n + '+' + bd.s2 + ')';
        return 'https://planetarycomputer.microsoft.com/api/data/v1/item/bbox/' + bbox + '.png?collection=' + scene.collection + '&item=' + encodeURIComponent(scene.id) + '&width=' + w + '&height=' + h + '&dst_crs=epsg:3857&expression=' + encodeURIComponent(ex) + '&asset_as_band=true&rescale=' + im.rescale + '&colormap_name=' + im.cmap;
      }
      const base = 'https://planetarycomputer.microsoft.com/api/data/v1/item/bbox/' + bbox + '.jpg?collection=' + scene.collection + '&item=' + encodeURIComponent(scene.id) + '&width=' + w + '&height=' + h + '&dst_crs=epsg:3857';
      if (scene.collection === 'sentinel-2-l2a') {
        if (bandMode === 'false-color-nir') return base + '&assets=B08&assets=B04&assets=B03&rescale=0,3500';
        if (bandMode === 'swir-urban') return base + '&assets=B12&assets=B11&assets=B04&rescale=0,3500';
        return base + '&assets=visual';
      }
      if (scene.collection === 'sentinel-1-rtc') {
        if (bandMode === 'false-color-nir') return base + '&assets=vv&rescale=0,0.3&colormap_name=gray';
        if (bandMode === 'swir-urban') return base + '&assets=vh&rescale=0,0.08&colormap_name=inferno';
        return base + '&assets=vv&assets=vh&assets=vv&rescale=0,0.3&rescale=0,0.08&rescale=0,0.3';
      }
      if (scene.collection === 'hls2-s30') {
        if (bandMode === 'false-color-nir') return base + '&assets=B08&assets=B04&assets=B03&rescale=0,3500';
        if (bandMode === 'swir-urban') return base + '&assets=B12&assets=B11&assets=B04&rescale=0,3500';
        return base + '&assets=B04&assets=B03&assets=B02&rescale=0,3000';
      }
      if (scene.collection === 'hls2-l30') {
        if (bandMode === 'false-color-nir') return base + '&assets=B05&assets=B04&assets=B03&rescale=0,3500';
        if (bandMode === 'swir-urban') return base + '&assets=B07&assets=B06&assets=B04&rescale=0,3500';
        return base + '&assets=B04&assets=B03&assets=B02&rescale=0,3000';
      }
      if (scene.collection === 'modis-09A1-061') {
        if (bandMode === 'false-color-nir') return base + '&assets=sur_refl_b02&assets=sur_refl_b01&assets=sur_refl_b04&rescale=0,4000';
        if (bandMode === 'swir-urban') return base + '&assets=sur_refl_b07&assets=sur_refl_b06&assets=sur_refl_b01&rescale=0,4000';
        return base + '&assets=sur_refl_b01&assets=sur_refl_b04&assets=sur_refl_b03&rescale=0,3500';
      }
      if (scene.collection === 'esa-worldcover') return base + '&assets=map&colormap_name=esa-worldcover';
      if (scene.collection === 'cop-dem-glo-30') return base + '&assets=data&colormap_name=terrain&rescale=-100,1500';
      if (bandMode === 'false-color-nir') return base + '&assets=nir08&assets=red&assets=green&rescale=7500,22000';
      if (bandMode === 'swir-urban') return base + '&assets=swir22&assets=swir16&assets=red&rescale=7500,22000';
      return base + '&assets=red&assets=green&assets=blue&color_formula=gamma%20RGB%202.7,%20saturation%201.5,%20sigmoidal%20RGB%2015%200.55';
    }

    function ageLabel(iso) {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      const days = Math.floor((Date.now() - d.getTime()) / 86400000);
      if (days <= 0) return 'today';
      if (days === 1) return '1 day ago';
      if (days < 365) return days + 'd ago';
      return (days / 365).toFixed(1) + 'y ago';
    }

    function parseCoord(raw) {
      const s = raw.trim();
      const dms = s.match(/^(-?\\d{1,3})\\s*[°d]\\s*(\\d{1,2})\\s*['′m]\\s*(\\d{1,2}(?:\\.\\d+)?)\\s*["″s]?\\s*([NS])?[\\s,;]+(-?\\d{1,3})\\s*[°d]\\s*(\\d{1,2})\\s*['′m]\\s*(\\d{1,2}(?:\\.\\d+)?)\\s*["″s]?\\s*([EW])?$/i);
      if (dms) {
        let lat = Math.abs(+dms[1]) + (+dms[2])/60 + (+dms[3])/3600;
        let lng = Math.abs(+dms[5]) + (+dms[6])/60 + (+dms[7])/3600;
        if ((dms[4] || (+dms[1] < 0 ? 'S' : 'N')).toUpperCase() === 'S') lat = -lat;
        if ((dms[8] || (+dms[5] < 0 ? 'W' : 'E')).toUpperCase() === 'W') lng = -lng;
        if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) return [lat, lng];
      }
      const dec = s.match(/^([+-]?\\d{1,3}(?:\\.\\d+)?)\\s*°?\\s*([NS])?[\\s,;]+([+-]?\\d{1,3}(?:\\.\\d+)?)\\s*°?\\s*([EW])?$/i);
      if (dec) {
        let lat = +dec[1], lng = +dec[3];
        if (dec[2] && dec[2].toUpperCase() === 'S') lat = -Math.abs(lat);
        if (dec[2] && dec[2].toUpperCase() === 'N') lat = Math.abs(lat);
        if (dec[4] && dec[4].toUpperCase() === 'W') lng = -Math.abs(lng);
        if (dec[4] && dec[4].toUpperCase() === 'E') lng = Math.abs(lng);
        if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) return [lat, lng];
      }
      return null;
    }

    function renderBase() {
      if (baseLayer) map.removeLayer(baseLayer);
      const def = BASE_URLS[state.base] || BASE_URLS['esri-imagery'];
      baseLayer = L.tileLayer(def.url, { maxZoom: def.maxZoom, attribution: def.attr, pane: 'basePane' }).addTo(map);
    }
    function renderOsm() {
      if (osmRoads) { map.removeLayer(osmRoads); osmRoads = null; }
      if (osmLabels) { map.removeLayer(osmLabels); osmLabels = null; }
      if (state.osmOn) {
        osmRoads = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}', { opacity: state.osmOpacity, maxZoom: 19, pane: 'osmOverlayPane' }).addTo(map);
        osmLabels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { opacity: state.osmOpacity, maxZoom: 19, pane: 'osmOverlayPane' }).addTo(map);
      }
    }
    function renderNasa() {
      if (nasaLayer) { map.removeLayer(nasaLayer); nasaLayer = null; }
      if (state.nasaOn && state.nasaDate) {
        const u = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/' + state.nasaId + '/default/' + state.nasaDate + '/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg';
        nasaLayer = L.tileLayer(u, { opacity: state.nasaOpacity, maxNativeZoom: 9, maxZoom: 19, pane: 'nasaPane' }).addTo(map);
      }
    }

    async function fetchElevation(lat, lng) {
      const rLat = +lat.toFixed(3), rLng = +lng.toFixed(3), key = rLat + ',' + rLng;
      if (key in state.elevCache) return state.elevCache[key];
      try {
        const r = await fetch('https://api.open-meteo.com/v1/elevation?latitude=' + rLat + '&longitude=' + rLng);
        const d = await r.json();
        const v = Array.isArray(d.elevation) && typeof d.elevation[0] === 'number' ? d.elevation[0] : null;
        state.elevCache[key] = v;
        return v;
      } catch { return null; }
    }

    let currentPngBlob = null;

    async function loadRasterForPng(url) {
      try {
        const res = await fetch(url, { mode: 'cors', cache: 'no-store' });
        if (res.ok) {
          const b = await res.blob();
          const u = URL.createObjectURL(b);
          try {
            return await new Promise((resolve, reject) => {
              const im = new Image();
              im.onload = () => resolve(im);
              im.onerror = () => reject(new Error('Image decode failed'));
              im.src = u;
            });
          } finally {
            URL.revokeObjectURL(u);
          }
        }
      } catch {}
      return await new Promise((resolve, reject) => {
        const im = new Image();
        im.crossOrigin = 'anonymous';
        im.onload = () => resolve(im);
        im.onerror = () => reject(new Error('Could not load patch image for PNG export.'));
        const sep = url.indexOf('?') >= 0 ? '&' : '?';
        im.src = url + sep + '_png=' + Date.now();
      });
    }

    async function downloadPng(pin) {
      if (!pin || !pin.patch) return;
      showToast('Preparing PNG for ' + pin.label + '...');
      try {
        const img = await loadRasterForPng(pin.patch.imageUrl);
        const w = Math.max(320, img.naturalWidth || 768), h = Math.max(200, img.naturalHeight || 768), fh = 64;
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h + fh;
        const ctx = cv.getContext('2d');
        if (!ctx) throw new Error('Canvas unavailable');
        ctx.fillStyle = '#07090E'; ctx.fillRect(0, 0, cv.width, cv.height);
        if (pin.polygon && pin.polygon.length >= 3) {
          const norm = projectPoly(pin.polygon, pin.patch.bounds);
          ctx.save(); ctx.beginPath();
          norm.forEach((xy, i) => i ? ctx.lineTo(xy[0]*w, xy[1]*h) : ctx.moveTo(xy[0]*w, xy[1]*h));
          ctx.closePath(); ctx.clip(); ctx.drawImage(img, 0, 0, w, h); ctx.restore();
          ctx.strokeStyle = pin.color || '#06B6D4'; ctx.lineWidth = Math.max(2, Math.round(w/260));
          ctx.beginPath(); norm.forEach((xy, i) => i ? ctx.lineTo(xy[0]*w, xy[1]*h) : ctx.moveTo(xy[0]*w, xy[1]*h)); ctx.closePath(); ctx.stroke();
        } else { ctx.drawImage(img, 0, 0, w, h); }
        ctx.fillStyle = '#0B0E17'; ctx.fillRect(0, h, w, fh);
        ctx.fillStyle = '#1E293B'; ctx.fillRect(0, h, w, 1);
        const dt = pin.patch.scene.datetime ? pin.patch.scene.datetime.slice(0,10) : 'Ref';
        const meta = COL_META[pin.patch.scene.collection] || COL_META['sentinel-2-l2a'];
        const right = dt + ' · ' + viewLabel(pin.patch.scene.collection, pin.patch.bandMode);
        ctx.textBaseline = 'top';
        ctx.fillStyle = '#F8FAFC'; ctx.font = '600 16px sans-serif'; ctx.fillText(pin.label, 14, h + 12);
        ctx.fillStyle = '#67E8F9'; ctx.font = '500 12px monospace';
        ctx.fillText(right, Math.max(14, w - ctx.measureText(right).width - 14), h + 14);
        ctx.fillStyle = '#94A3B8'; ctx.font = '400 11px monospace';
        ctx.fillText(pin.lat.toFixed(5) + ', ' + pin.lng.toFixed(5) + ' · ' + meta.short + ' (' + meta.res + ')', 14, h + 38);

        const blob = await new Promise((resolve, reject) => {
          cv.toBlob((b) => b ? resolve(b) : reject(new Error('PNG encoding failed')), 'image/png');
        });
        const dataUrl = cv.toDataURL('image/png');
        const fname = 'terralens-' + (pin.label.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'') || 'patch') + '-' + dt + '-' + pin.patch.bandMode + '.png';
        const u = URL.createObjectURL(blob), a = document.createElement('a');
        a.href = u; a.download = fname; a.style.display = 'none';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(u), 10000);

        currentPngBlob = blob;
        document.getElementById('pngPreviewImg').src = dataUrl;
        document.getElementById('pngMeta').textContent = fname + ' · ' + cv.width + '×' + cv.height + 'px';
        const link = document.getElementById('pngSaveLink');
        link.href = dataUrl;
        link.download = fname;
        document.getElementById('pngModal').classList.add('open');
        showToast('Exported ' + fname);
      } catch (err) {
        showToast((err && err.message) || 'PNG export failed');
      }
    }

    async function fetchPinScenes(pin) {
      const { bounds, sz } = pinGeom(pin);
      const bbox = [bounds.minLng, bounds.minLat, bounds.maxLng, bounds.maxLat];
      const meta = COL_META[state.collection] || COL_META['sentinel-2-l2a'];
      const payload = { collections: [state.collection], bbox, limit: 30 };
      if (meta.date) {
        payload.sortby = [{ field: 'properties.datetime', direction: 'desc' }];
        if (state.dateFilterMode === 'range' && (state.dateFrom || state.dateTo)) {
          payload.datetime = (state.dateFrom ? state.dateFrom + 'T00:00:00Z' : '..') + '/' + (state.dateTo ? state.dateTo + 'T23:59:59Z' : '..');
        } else if (state.collection !== 'modis-09A1-061') {
          payload.datetime = new Date(Date.now() - state.lookbackDays * 86400000).toISOString().slice(0, 10) + 'T00:00:00Z/..';
        }
      }
      if (meta.cloud) payload.query = { 'eo:cloud_cover': { lte: state.maxCloud } };
      state.loadingIds[pin.id] = true; renderAllPins();
      try {
        let res = await fetch('https://planetarycomputer.microsoft.com/api/stac/v1/search', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
        });
        let data = await res.json();
        if (meta.date && state.dateFilterMode !== 'range' && (!data.features || !data.features.length)) {
          const fb = { collections: [state.collection], bbox, sortby: [{ field: 'properties.datetime', direction: 'desc' }], limit: 30 };
          if (meta.cloud) fb.query = { 'eo:cloud_cover': { lte: state.maxCloud } };
          res = await fetch('https://planetarycomputer.microsoft.com/api/stac/v1/search', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fb)
          });
          data = await res.json();
        }
        const raw = (data.features || []).map((f) => {
          let dt = f.properties.datetime || f.properties.start_datetime || f.properties.end_datetime || '';
          if (!dt && state.collection === 'esa-worldcover') {
            const ym = String(f.id || '').match(/(20\\d{2})/);
            if (ym) dt = ym[1] + '-01-01T00:00:00Z';
          }
          return { id: f.id, collection: state.collection, datetime: dt, cloudCover: typeof f.properties['eo:cloud_cover'] === 'number' ? f.properties['eo:cloud_cover'] : 0, platform: f.properties.platform || meta.short };
        });
        const byDay = {};
        raw.forEach((sc) => {
          const day = sc.datetime ? sc.datetime.slice(0, 10) : sc.id;
          if (!byDay[day] || sc.cloudCover < byDay[day].cloudCover) byDay[day] = sc;
        });
        const scenes = Object.keys(byDay).sort().reverse().map((k) => byDay[k]);
        if (!scenes.length) showToast('No matching scenes found for ' + pin.label);
        else {
          pin.availableScenes = scenes;
          const scene = scenes[0];
          const band = (pin.patch && pin.patch.bandMode) || 'true-color';
          pin.patch = {
            scene, bandMode: band, bounds, lengthKm: sz.lengthKm, breadthKm: sz.breadthKm,
            imageUrl: buildPatchUrl(scene, bounds, sz.lengthKm, sz.breadthKm, band),
            opacity: (pin.patch && pin.patch.opacity) || 1, visible: true
          };
          showToast('Loaded ' + meta.short + ' (' + (scene.datetime ? scene.datetime.slice(0, 10) : 'Ref') + ')');
        }
      } catch { showToast('Failed to reach satellite archive'); }
      finally { delete state.loadingIds[pin.id]; renderAllPins(); }
    }

    function applySizeToAll(l, b) {
      state.lengthKm = Math.max(0.5, Math.min(25, l));
      state.breadthKm = Math.max(0.5, Math.min(25, b));
      document.getElementById('lengthInput').value = state.lengthKm;
      document.getElementById('breadthInput').value = state.breadthKm;
      document.getElementById('sizeSummary').textContent = state.lengthKm + ' × ' + state.breadthKm + ' km · ' + (state.lengthKm * state.breadthKm).toFixed(1) + ' km²';
      document.querySelectorAll('#sizePresets .preset-btn').forEach((btn) => {
        btn.classList.toggle('active', +btn.dataset.l === state.lengthKm && +btn.dataset.b === state.breadthKm);
      });
      state.pins.forEach((p) => {
        if (p.polygon && p.polygon.length >= 3) return;
        delete p.customSize;
        if (p.patch) {
          p.patch.lengthKm = state.lengthKm;
          p.patch.breadthKm = state.breadthKm;
          p.patch.bounds = computeBounds(p.lat, p.lng, state.lengthKm, state.breadthKm);
          p.patch.imageUrl = buildPatchUrl(p.patch.scene, p.patch.bounds, state.lengthKm, state.breadthKm, p.patch.bandMode);
        }
      });
      renderAllPins();
    }

    function renderDrawings() {
      drawGroup.clearLayers();
      const hud = document.getElementById('toolHud');
      hud.className = 'hud';
      hud.innerHTML = '';

      if (state.measurePts.length > 0) {
        if (state.measurePts.length >= 3) L.polygon(state.measurePts, { color:'#F59E0B', weight:2, dashArray:'5 4', fillColor:'#F59E0B', fillOpacity:0.14, pane:'drawPane', interactive:false }).addTo(drawGroup);
        else if (state.measurePts.length === 2) L.polyline(state.measurePts, { color:'#F59E0B', weight:2.5, dashArray:'6 4', pane:'drawPane', interactive:false }).addTo(drawGroup);
        state.measurePts.forEach((pt) => L.circleMarker(pt, { radius:4.5, color:'#0B0E17', weight:2, fillColor:'#F59E0B', fillOpacity:1, pane:'drawPane', interactive:false }).addTo(drawGroup));
      }
      if (state.draftPoly.length > 0) {
        if (state.draftPoly.length >= 3) L.polygon(state.draftPoly, { color:'#06B6D4', weight:2.2, dashArray:'6 4', fillColor:'#06B6D4', fillOpacity:0.14, pane:'drawPane', interactive:false }).addTo(drawGroup);
        else if (state.draftPoly.length === 2) L.polyline(state.draftPoly, { color:'#06B6D4', weight:2.2, dashArray:'6 4', pane:'drawPane', interactive:false }).addTo(drawGroup);
        state.draftPoly.forEach((pt, idx) => {
          const cm = L.circleMarker(pt, { radius: idx === 0 ? 6 : 4.5, color:'#0B0E17', weight:2, fillColor: idx === 0 ? '#67E8F9' : '#06B6D4', fillOpacity:1, pane:'drawPane', interactive: idx === 0 && state.draftPoly.length >= 3 }).addTo(drawGroup);
          if (idx === 0 && state.draftPoly.length >= 3) cm.on('click', (e) => { L.DomEvent.stopPropagation(e); finishDraftPoly(); });
        });
      }

      if (state.tlPinId) return; // Don't overlap time-lapse bar
      if (state.tool === 'pin') {
        hud.classList.add('open');
        hud.textContent = 'Click map to place a ' + state.lengthKm + ' × ' + state.breadthKm + ' km patch marker';
      } else if (state.tool === 'measure') {
        hud.classList.add('open', 'amber');
        const txt = state.measurePts.length === 0 ? 'Click points to measure distance & area'
          : state.measurePts.length === 1 ? 'Add 2nd point for distance'
          : state.measurePts.length === 2 ? 'Length: ' + fmtDist(polyLenKm(state.measurePts))
          : 'Perim: ' + fmtDist(polyLenKm(state.measurePts, true)) + ' · Area: ' + fmtArea(polyAreaKm2(state.measurePts));
        hud.innerHTML = '<span class="mono">' + txt + '</span>' + (state.measurePts.length ? '<button class="btn btn-xs" id="mUndo">Undo</button><button class="btn btn-xs" id="mClear">Clear</button>' : '');
        if (state.measurePts.length) {
          document.getElementById('mUndo').onclick = () => { state.measurePts.pop(); renderDrawings(); };
          document.getElementById('mClear').onclick = () => { state.measurePts = []; renderDrawings(); };
        }
      } else if (state.tool === 'draw-polygon') {
        hud.classList.add('open');
        const txt = state.draftPoly.length < 3 ? 'Click corners (' + state.draftPoly.length + '/3 min)' : state.draftPoly.length + ' corners · ' + fmtArea(polyAreaKm2(state.draftPoly));
        hud.innerHTML = '<span class="mono">' + txt + '</span>' +
          (state.draftPoly.length >= 3 ? '<button class="btn btn-xs btn-accent" id="pFinish">Finish Shape</button>' : '') +
          (state.draftPoly.length ? '<button class="btn btn-xs" id="pUndo">Undo</button><button class="btn btn-xs" id="pClear">Clear</button>' : '');
        if (state.draftPoly.length >= 3) document.getElementById('pFinish').onclick = finishDraftPoly;
        if (state.draftPoly.length) {
          document.getElementById('pUndo').onclick = () => { state.draftPoly.pop(); renderDrawings(); };
          document.getElementById('pClear').onclick = () => { state.draftPoly = []; renderDrawings(); };
        }
      }
    }

    function finishDraftPoly() {
      if (state.draftPoly.length < 3) return;
      const pts = state.draftPoly.slice();
      const cLat = pts.reduce((a, b) => a + b[0], 0) / pts.length;
      const cLng = pts.reduce((a, b) => a + b[1], 0) / pts.length;
      state.pins.push({ id: 'poly-' + Date.now(), label: 'Area ' + (state.pins.length + 1), lat: cLat, lng: cLng, color: state.nextColor, polygon: pts });
      state.draftPoly = [];
      setTool('pan');
      renderAllPins();
      showToast('Custom area created — click Load New Patch');
    }

    function setTool(t) {
      state.tool = t;
      if (t !== 'draw-polygon') state.draftPoly = [];
      document.querySelectorAll('.tool-btn').forEach((b) => b.classList.toggle('active', b.dataset.tool === t));
      document.getElementById('map').classList.toggle('crosshair', t !== 'pan');
      if (t === 'measure' || t === 'draw-polygon') map.doubleClickZoom.disable();
      else map.doubleClickZoom.enable();
      renderDrawings();
    }

    function renderAllPins() {
      patchesGroup.clearLayers();
      markersGroup.clearLayers();
      document.getElementById('pinCount').textContent = String(state.pins.length);
      document.getElementById('pinCountTab').textContent = String(state.pins.length);
      const list = document.getElementById('pinsList');
      list.innerHTML = '';

      state.pins.forEach((pin) => {
        const { bounds, sz, isPoly } = pinGeom(pin);
        const effBounds = (pin.patch && pin.patch.bounds) || bounds;
        const lBounds = [[effBounds.minLat, effBounds.minLng], [effBounds.maxLat, effBounds.maxLng]];
        const hasVisible = Boolean(pin.patch && state.showPatches && pin.patch.visible);

        if (hasVisible) {
          const ov = L.imageOverlay(pin.patch.imageUrl, lBounds, { opacity: pin.patch.opacity, pane: 'patchPane', interactive: false, crossOrigin: 'anonymous' }).addTo(patchesGroup);
          if (isPoly) {
            const clip = polyClipCss(pin.polygon, effBounds);
            const applyClip = () => { const el = ov.getElement(); if (el) el.style.clipPath = clip; };
            applyClip(); ov.on('load', applyClip);
          }
        }

        const shape = isPoly
          ? L.polygon(pin.polygon, { color: pin.color || '#06B6D4', weight: hasVisible ? 2.5 : 1.75, dashArray: hasVisible ? undefined : '6 5', fillColor: pin.color || '#06B6D4', fillOpacity: hasVisible ? 0 : 0.1, pane: 'patchOutlinePane' }).addTo(patchesGroup)
          : L.rectangle(lBounds, { color: pin.color || '#06B6D4', weight: hasVisible ? 2.5 : 1.5, dashArray: hasVisible ? undefined : '6 5', fillColor: pin.color || '#06B6D4', fillOpacity: hasVisible ? 0 : 0.08, pane: 'patchOutlinePane' }).addTo(patchesGroup);

        const popMeta = pin.patch ? (COL_META[pin.patch.scene.collection] || COL_META['sentinel-2-l2a']) : null;
        const popDate = pin.patch ? (pin.patch.scene.datetime ? pin.patch.scene.datetime.slice(0, 10) : 'Reference') : '';
        const popAge = pin.patch ? ageLabel(pin.patch.scene.datetime) : '';
        const coordsStr = pin.lat.toFixed(5) + ', ' + pin.lng.toFixed(5);
        const dimText = isPoly ? 'Custom · ' + polyAreaKm2(pin.polygon).toFixed(2) + ' km²' : sz.lengthKm + '×' + sz.breadthKm + ' km';

        const popupHtml =
          '<strong>' + esc(pin.label) + '</strong><br/>' +
          '<span class="mono" style="color:#67E8F9;">' + coordsStr + '</span><br/>' +
          '<span style="color:#94A3B8;">' + esc(dimText) + '</span>' +
          (pin.patch ? '<div style="margin-top:6px;padding:6px 8px;background:#0B0E17;border:1px solid #334155;border-radius:6px;"><strong style="color:#67E8F9;font-family:monospace;">' + esc(popDate) + '</strong>' + (popAge ? ' (' + popAge + ')' : '') + '<br/><span style="color:#94A3B8;">' + esc(pin.patch.scene.platform) + ' · ' + esc(viewLabel(pin.patch.scene.collection, pin.patch.bandMode)) + '</span></div>' : '') +
          '<div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap;"><button data-pop-load="' + esc(pin.id) + '" style="padding:4px 8px;background:#06B6D4;color:#0B0E17;border:none;border-radius:4px;font-weight:600;cursor:pointer;">' + (pin.patch ? 'Refresh' : 'Load Patch') + '</button>' + (pin.patch ? '<button data-pop-png="' + esc(pin.id) + '" style="padding:4px 8px;background:#1E293B;color:#67E8F9;border:1px solid #334155;border-radius:4px;font-weight:600;cursor:pointer;">PNG</button>' : '') + '<button data-pop-copy="' + coordsStr + '" style="padding:4px 8px;background:#1E293B;color:#F1F5F9;border:1px solid #334155;border-radius:4px;cursor:pointer;">Copy</button></div>';

        const bindPop = (layer) => {
          layer.bindPopup(popupHtml);
          layer.on('popupopen', (e) => {
            const el = e.popup.getElement(); if (!el) return;
            const lb = el.querySelector('[data-pop-load]'); if (lb) lb.onclick = () => fetchPinScenes(pin);
            const pb = el.querySelector('[data-pop-png]'); if (pb) pb.onclick = () => downloadPng(pin);
            const cb = el.querySelector('[data-pop-copy]'); if (cb) cb.onclick = () => copyText(coordsStr);
          });
        };
        bindPop(shape);

        if (state.showDates) {
          const dt = pin.patch ? (pin.patch.scene.datetime ? pin.patch.scene.datetime.slice(0, 10) : 'Ref') : dimText;
          const badge = L.divIcon({
            className: '', iconSize: [0, 0], iconAnchor: [0, 22],
            html: '<div style="display:inline-flex;align-items:center;gap:6px;white-space:nowrap;background:rgba(11,14,23,0.92);color:#F8FAFC;border:1px solid ' + esc(pin.color || '#06B6D4') + ';border-radius:4px;padding:2px 7px;font-size:11px;box-shadow:0 4px 12px rgba(0,0,0,0.5);pointer-events:none;"><span style="width:6px;height:6px;border-radius:999px;background:' + esc(pin.color || '#06B6D4') + ';"></span><strong>' + esc(pin.label) + '</strong><span style="color:#67E8F9;font-family:monospace;font-size:10px;">' + esc(dt) + '</span></div>'
          });
          L.marker([effBounds.maxLat, effBounds.minLng], { icon: badge, interactive: false }).addTo(patchesGroup);
        }

        const icon = L.divIcon({
          className: '', iconSize: [22, 28], iconAnchor: [11, 26],
          html: '<svg width="22" height="28" viewBox="0 0 28 36" fill="none"><path d="M14 1C7.4 1 2 6.4 2 13C2 21.3 14 34.5 14 34.5C14 34.5 26 21.3 26 13C26 6.4 20.6 1 14 1Z" fill="' + esc(pin.color || '#06B6D4') + '" stroke="#0B0E17" stroke-width="2.2"/><circle cx="14" cy="13" r="4.5" fill="#0B0E17"/></svg>'
        });
        const marker = L.marker([pin.lat, pin.lng], { icon, draggable: !isPoly }).addTo(markersGroup);
        if (!isPoly) marker.on('dragend', () => {
          const pos = marker.getLatLng(); pin.lat = pos.lat; pin.lng = pos.lng;
          if (pin.patch) {
            pin.patch.bounds = computeBounds(pin.lat, pin.lng, sz.lengthKm, sz.breadthKm);
            pin.patch.imageUrl = buildPatchUrl(pin.patch.scene, pin.patch.bounds, sz.lengthKm, sz.breadthKm, pin.patch.bandMode);
          }
          renderAllPins();
        });
        bindPop(marker);

        // Card
        const card = document.createElement('div'); card.className = 'pin-card';
        const isLoading = Boolean(state.loadingIds[pin.id]);
        const pMeta = pin.patch ? (COL_META[pin.patch.scene.collection] || COL_META['sentinel-2-l2a']) : null;
        const sceneOpts = (pin.availableScenes || []).map((s) => {
          const sm = COL_META[s.collection] || COL_META['sentinel-2-l2a'];
          return '<option value="' + esc(s.id) + '"' + (pin.patch && pin.patch.scene.id === s.id ? ' selected' : '') + '>' + esc(s.datetime ? s.datetime.slice(0,10) : 'Reference') + (sm.cloud ? ' · ' + s.cloudCover.toFixed(0) + '% cloud' : '') + '</option>';
        }).join('');

        let bandsHtml = '';
        if (pin.patch && pMeta && pMeta.bands) {
          const bm = pin.patch.bandMode;
          const isRadar = pin.patch.scene.collection === 'sentinel-1-rtc';
          const helpOpen = state.bandHelpPinId === pin.id;
          const idxRow = pMeta.indices
            ? '<div class="grid-4">' + ['ndvi','ndwi','ndbi','nbr'].map((k) => '<button class="preset-btn ' + (bm === k ? 'active' : '') + '" data-band="' + k + '" data-pid="' + esc(pin.id) + '">' + IDX_META[k].label + '</button>').join('') + '</div>'
            : '';
          const leg = IDX_META[bm]
            ? '<div class="legend-box"><div style="font-size:10px;color:#E2E8F0;font-weight:500;">' + esc(IDX_META[bm].title) + '</div><div class="legend-bar" style="background:' + IDX_META[bm].grad + ';"></div><div class="legend-ticks"><span>' + IDX_META[bm].lo + '</span><span>' + IDX_META[bm].mid + '</span><span>' + IDX_META[bm].hi + '</span></div></div>'
            : '';
          const helpCard = helpOpen
            ? '<div class="info-card open" style="font-size:10px;padding:7px 8px;gap:3px;">' + (isRadar
                ? '<div><strong>VV/VH</strong> — Mixed radar colors (water, buildings, plants).</div><div><strong>VV</strong> — Smooth water black; buildings bright.</div><div><strong>VH</strong> — Crops, forests &amp; rough surfaces.</div>'
                : '<div><strong>True</strong> — Natural airplane-photo colors.</div><div><strong>NIR</strong> — Healthy plants glow red; water dark.</div><div><strong>SWIR</strong> — Cuts haze; shows soil, cities &amp; burns.</div><div><strong>NDVI</strong> — Vegetation health (green = lush).</div><div><strong>NDWI</strong> — Water &amp; floods (blue = water).</div><div><strong>NDBI</strong> — Urban &amp; built-up (yellow/orange).</div><div><strong>NBR</strong> — Burn scars (red = burned).</div>') + '</div>'
            : '';
          bandsHtml =
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">' +
              '<span style="font-size:10px;color:#94A3B8;">' + (isRadar ? 'Radar image type' : 'Image category &amp; index') + '</span>' +
              '<button type="button" class="info-btn ' + (helpOpen ? 'active' : '') + '" style="width:17px;height:17px;font-size:10px;" data-band-help="' + esc(pin.id) + '" title="Explain image categories &amp; indices">i</button>' +
            '</div>' +
            '<div class="grid-3">' +
              '<button class="preset-btn ' + (bm === 'true-color' ? 'active' : '') + '" data-band="true-color" data-pid="' + esc(pin.id) + '">' + esc(pMeta.bands[0]) + '</button>' +
              '<button class="preset-btn ' + (bm === 'false-color-nir' ? 'active' : '') + '" data-band="false-color-nir" data-pid="' + esc(pin.id) + '">' + esc(pMeta.bands[1]) + '</button>' +
              '<button class="preset-btn ' + (bm === 'swir-urban' ? 'active' : '') + '" data-band="swir-urban" data-pid="' + esc(pin.id) + '">' + esc(pMeta.bands[2]) + '</button>' +
            '</div>' + idxRow + leg + helpCard;
        }
        const multiScene = Boolean(pin.availableScenes && pin.availableScenes.length >= 2);
        const toolsRow = pin.patch
          ? '<div style="display:flex;gap:4px;">' +
              (multiScene ? '<button class="btn btn-xs" style="flex:1;color:#67E8F9;" data-cmp="' + esc(pin.id) + '">Compare</button><button class="btn btn-xs" style="flex:1;" data-tl="' + esc(pin.id) + '">Play</button>' : '') +
              '<button class="btn btn-xs" style="flex:1;" data-png="' + esc(pin.id) + '">PNG</button>' +
            '</div>'
          : '';

        card.innerHTML =
          '<div style="display:flex;align-items:center;gap:6px;">' +
            '<span style="width:10px;height:10px;border-radius:999px;background:' + esc(pin.color || '#06B6D4') + ';flex-shrink:0;"></span>' +
            '<input type="text" value="' + esc(pin.label) + '" data-label="' + esc(pin.id) + '" style="flex:1;min-width:0;background:transparent;border:none;color:#F1F5F9;font-size:13px;font-weight:600;outline:none;" />' +
            '<button class="btn btn-xs" data-fly="' + esc(pin.id) + '">Fly</button>' +
            '<button class="btn btn-xs" data-del="' + esc(pin.id) + '">Del</button>' +
          '</div>' +
          '<div class="pin-meta"><span>' + coordsStr + '</span><span>' + esc(dimText) + '</span></div>' +
          (pin.patch
            ? '<div class="date-box">' +
                '<div class="row"><span class="date-main">' + esc(popDate) + '</span><span class="muted">' + ageLabel(pin.patch.scene.datetime) + '</span></div>' +
                '<div class="muted">' + esc(pin.patch.scene.platform) + ' · ' + (pMeta && pMeta.cloud ? pin.patch.scene.cloudCover.toFixed(1) + '% cloud' : (pMeta ? pMeta.res : '')) + '</div>' +
                (sceneOpts ? '<select data-scene="' + esc(pin.id) + '">' + sceneOpts + '</select>' : '') +
                bandsHtml + toolsRow +
              '</div>'
            : '<button class="btn btn-sm" data-load="' + esc(pin.id) + '"' + (isLoading ? ' disabled' : '') + '>' + (isLoading ? 'Loading...' : 'Load New Patch') + '</button>'
          ) +
          '<div style="display:flex;gap:5px;">' +
            '<button class="btn btn-xs" style="flex:1;" data-copy="' + coordsStr + '">Copy</button>' +
            (pin.patch ? '<button class="btn btn-xs" data-vis="' + esc(pin.id) + '">' + (pin.patch.visible ? 'Hide' : 'Show') + '</button>' : '') +
            '<button class="btn btn-xs" data-load="' + esc(pin.id) + '"' + (isLoading ? ' disabled' : '') + '>Dates</button>' +
          '</div>';
        list.appendChild(card);
      });

      list.querySelectorAll('[data-label]').forEach((inp) => inp.onchange = () => { const p = state.pins.find((x) => x.id === inp.dataset.label); if (p) { p.label = inp.value; renderAllPins(); } });
      list.querySelectorAll('[data-fly]').forEach((b) => b.onclick = () => {
        const p = state.pins.find((x) => x.id === b.dataset.fly);
        if (p) {
          map.flyTo([p.lat, p.lng], 13);
          if (window.innerWidth <= 780) document.getElementById('sidebar').classList.add('mobile-hidden');
        }
      });
      list.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => { state.pins = state.pins.filter((x) => x.id !== b.dataset.del); renderAllPins(); });
      list.querySelectorAll('[data-copy]').forEach((b) => b.onclick = () => copyText(b.dataset.copy));
      list.querySelectorAll('[data-load]').forEach((b) => b.onclick = () => { const p = state.pins.find((x) => x.id === b.dataset.load); if (p) fetchPinScenes(p); });
      list.querySelectorAll('[data-vis]').forEach((b) => b.onclick = () => { const p = state.pins.find((x) => x.id === b.dataset.vis); if (p && p.patch) { p.patch.visible = !p.patch.visible; renderAllPins(); } });
      list.querySelectorAll('[data-png]').forEach((b) => b.onclick = () => { const p = state.pins.find((x) => x.id === b.dataset.png); if (p) downloadPng(p); });
      list.querySelectorAll('[data-cmp]').forEach((b) => b.onclick = () => openCompare(b.dataset.cmp));
      list.querySelectorAll('[data-tl]').forEach((b) => b.onclick = () => openTimelapse(b.dataset.tl));
      list.querySelectorAll('[data-scene]').forEach((sel) => sel.onchange = () => {
        const p = state.pins.find((x) => x.id === sel.dataset.scene); if (!p || !p.availableScenes) return;
        const sc = p.availableScenes.find((s) => s.id === sel.value); if (!sc) return;
        const { bounds, sz } = pinGeom(p);
        const band = (p.patch && p.patch.bandMode) || 'true-color';
        p.patch = { scene: sc, bandMode: band, bounds, lengthKm: sz.lengthKm, breadthKm: sz.breadthKm, imageUrl: buildPatchUrl(sc, bounds, sz.lengthKm, sz.breadthKm, band), opacity: (p.patch && p.patch.opacity) || 1, visible: true };
        renderAllPins();
      });
      list.querySelectorAll('[data-band-help]').forEach((btn) => btn.onclick = () => {
        state.bandHelpPinId = state.bandHelpPinId === btn.dataset.bandHelp ? null : btn.dataset.bandHelp;
        renderAllPins();
      });
      list.querySelectorAll('[data-band]').forEach((btn) => btn.onclick = () => {
        const p = state.pins.find((x) => x.id === btn.dataset.pid); if (!p || !p.patch) return;
        p.patch.bandMode = btn.dataset.band;
        p.patch.imageUrl = buildPatchUrl(p.patch.scene, p.patch.bounds, p.patch.lengthKm, p.patch.breadthKm, p.patch.bandMode);
        renderAllPins();
      });
    }

    // Compare Modal
    function updateCompareImages() {
      const pin = state.pins.find((p) => p.id === state.comparePinId);
      if (!pin || !pin.patch || !pin.availableScenes) return;
      const bSc = pin.availableScenes.find((s) => s.id === document.getElementById('compareBeforeSel').value) || pin.availableScenes[0];
      const aSc = pin.availableScenes.find((s) => s.id === document.getElementById('compareAfterSel').value) || pin.availableScenes[0];
      const bm = document.getElementById('compareBandSel').value;
      const bImg = document.getElementById('compareBeforeImg'), aImg = document.getElementById('compareAfterImg');
      bImg.src = buildPatchUrl(bSc, pin.patch.bounds, pin.patch.lengthKm, pin.patch.breadthKm, bm, 900);
      aImg.src = buildPatchUrl(aSc, pin.patch.bounds, pin.patch.lengthKm, pin.patch.breadthKm, bm, 900);
      const clip = (pin.polygon && pin.polygon.length >= 3) ? polyClipCss(pin.polygon, pin.patch.bounds) : '';
      bImg.style.clipPath = clip; aImg.style.clipPath = clip;
      document.getElementById('compareBeforeStamp').textContent = 'Before · ' + (bSc.datetime ? bSc.datetime.slice(0,10) : 'Ref');
      document.getElementById('compareAfterStamp').textContent = 'After · ' + (aSc.datetime ? aSc.datetime.slice(0,10) : 'Ref');
      const leg = document.getElementById('compareLegend');
      if (IDX_META[bm]) {
        leg.style.display = 'flex';
        document.getElementById('compareLegendBar').style.background = IDX_META[bm].grad;
        document.getElementById('cmpLow').textContent = IDX_META[bm].lo;
        document.getElementById('cmpMid').textContent = IDX_META[bm].mid;
        document.getElementById('cmpHigh').textContent = IDX_META[bm].hi;
      } else leg.style.display = 'none';
    }
    function setSplit(pct) {
      const p = Math.max(0, Math.min(100, pct));
      document.getElementById('compareBeforeWrap').style.clipPath = 'inset(0 ' + (100 - p) + '% 0 0)';
      document.getElementById('compareDivider').style.left = p + '%';
      document.getElementById('compareRange').value = Math.round(p);
    }
    function openCompare(pinId) {
      const pin = state.pins.find((p) => p.id === pinId);
      if (!pin || !pin.patch || !pin.availableScenes || pin.availableScenes.length < 2) return;
      state.comparePinId = pinId;
      const sorted = pin.availableScenes.slice().sort((a, b) => a.datetime.localeCompare(b.datetime));
      const opts = sorted.map((s) => '<option value="' + esc(s.id) + '">' + esc(s.datetime ? s.datetime.slice(0,10) : 'Ref') + '</option>').join('');
      const bSel = document.getElementById('compareBeforeSel'), aSel = document.getElementById('compareAfterSel'), mSel = document.getElementById('compareBandSel');
      bSel.innerHTML = opts; aSel.innerHTML = opts;
      bSel.value = sorted[0].id; aSel.value = sorted[sorted.length - 1].id;
      const cm = COL_META[pin.patch.scene.collection] || COL_META['sentinel-2-l2a'];
      let mOpts = cm.bands
        ? '<option value="true-color">' + cm.bands[0] + '</option><option value="false-color-nir">' + cm.bands[1] + '</option><option value="swir-urban">' + cm.bands[2] + '</option>'
        : '<option value="true-color">' + cm.short + '</option>';
      if (cm.indices) mOpts += ['ndvi','ndwi','ndbi','nbr'].map((k) => '<option value="' + k + '">' + IDX_META[k].title + '</option>').join('');
      mSel.innerHTML = mOpts; mSel.value = pin.patch.bandMode || 'true-color';
      document.getElementById('compareTitle').textContent = 'Compare Dates · ' + pin.label;
      document.getElementById('compareModal').classList.add('open');
      setSplit(50); updateCompareImages();
    }
    document.getElementById('compareCloseBtn').onclick = () => { document.getElementById('compareModal').classList.remove('open'); state.comparePinId = null; };
    document.getElementById('pngCloseBtn').onclick = () => { document.getElementById('pngModal').classList.remove('open'); currentPngBlob = null; };
    document.getElementById('pngCopyBtn').onclick = async () => {
      try {
        if (!currentPngBlob || typeof ClipboardItem === 'undefined' || !navigator.clipboard || !navigator.clipboard.write) {
          showToast('Right-click the image to copy or save');
          return;
        }
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': currentPngBlob })]);
        showToast('Copied PNG image to clipboard');
      } catch {
        showToast('Right-click the image and choose Save image as…');
      }
    };
    document.getElementById('compareBeforeSel').onchange = updateCompareImages;
    document.getElementById('compareAfterSel').onchange = updateCompareImages;
    document.getElementById('compareBandSel').onchange = updateCompareImages;
    document.getElementById('compareRange').oninput = (e) => setSplit(+e.target.value);
    (function wireCompareDrag() {
      const fr = document.getElementById('compareFrame'); let drag = false;
      const move = (cx) => { const r = fr.getBoundingClientRect(); setSplit((cx - r.left) / Math.max(1, r.width) * 100); };
      fr.onpointerdown = (e) => { drag = true; fr.setPointerCapture(e.pointerId); move(e.clientX); };
      fr.onpointermove = (e) => { if (drag) move(e.clientX); };
      fr.onpointerup = () => { drag = false; };
    })();

    // Time-lapse
    function stopTlTimer() { if (state.tlTimer) { clearInterval(state.tlTimer); state.tlTimer = null; } }
    function getTlSorted() {
      const p = state.pins.find((x) => x.id === state.tlPinId);
      if (!p || !p.availableScenes) return { pin: null, list: [] };
      return { pin: p, list: p.availableScenes.slice().sort((a, b) => a.datetime.localeCompare(b.datetime)) };
    }
    function applyTlFrame(idx) {
      const { pin, list } = getTlSorted(); if (!pin || !list.length) return;
      state.tlIdx = (idx + list.length) % list.length;
      const sc = list[state.tlIdx];
      const { bounds, sz } = pinGeom(pin);
      const bm = (pin.patch && pin.patch.bandMode) || 'true-color';
      pin.patch = { scene: sc, bandMode: bm, bounds, lengthKm: sz.lengthKm, breadthKm: sz.breadthKm, imageUrl: buildPatchUrl(sc, bounds, sz.lengthKm, sz.breadthKm, bm), opacity: (pin.patch && pin.patch.opacity) || 1, visible: true };
      const pre = new Image(); const nextSc = list[(state.tlIdx + 1) % list.length];
      pre.src = buildPatchUrl(nextSc, bounds, sz.lengthKm, sz.breadthKm, bm);
      document.getElementById('tlStatus').textContent = pin.label + ' · ' + (sc.datetime ? sc.datetime.slice(0,10) : 'Ref') + ' (' + (state.tlIdx + 1) + '/' + list.length + ')';
      document.getElementById('tlScrub').max = Math.max(0, list.length - 1);
      document.getElementById('tlScrub').value = state.tlIdx;
      renderAllPins();
    }
    function restartTlLoop() {
      stopTlTimer();
      document.getElementById('tlPlayBtn').textContent = state.tlPlaying ? 'Pause' : 'Play';
      if (state.tlPlaying && state.tlPinId) state.tlTimer = setInterval(() => applyTlFrame(state.tlIdx + 1), Math.round(1400 / state.tlSpeed));
    }
    function openTimelapse(pinId) {
      state.tlPinId = pinId; state.tlPlaying = true;
      document.getElementById('timelapseBar').classList.add('open');
      renderDrawings(); applyTlFrame(0); restartTlLoop();
    }
    document.getElementById('tlCloseBtn').onclick = () => { state.tlPlaying = false; state.tlPinId = null; stopTlTimer(); document.getElementById('timelapseBar').classList.remove('open'); renderDrawings(); };
    document.getElementById('tlPlayBtn').onclick = () => { state.tlPlaying = !state.tlPlaying; restartTlLoop(); };
    document.getElementById('tlPrevBtn').onclick = () => { state.tlPlaying = false; applyTlFrame(state.tlIdx - 1); restartTlLoop(); };
    document.getElementById('tlNextBtn').onclick = () => { state.tlPlaying = false; applyTlFrame(state.tlIdx + 1); restartTlLoop(); };
    document.getElementById('tlScrub').oninput = (e) => { state.tlPlaying = false; applyTlFrame(+e.target.value); restartTlLoop(); };
    document.querySelectorAll('[data-tlspeed]').forEach((b) => b.onclick = () => {
      state.tlSpeed = +b.dataset.tlspeed;
      document.querySelectorAll('[data-tlspeed]').forEach((x) => x.classList.toggle('btn-accent', +x.dataset.tlspeed === state.tlSpeed));
      restartTlLoop();
    });

    // Share Link
    document.getElementById('shareBtn').onclick = () => {
      const c = map.getCenter();
      const obj = {
        v: 1, center: [+c.lat.toFixed(5), +c.lng.toFixed(5)], zoom: map.getZoom(),
        base: state.base, osm: state.osmOn, col: state.collection, cloud: state.maxCloud,
        dmode: state.dateFilterMode, days: state.lookbackDays, from: state.dateFrom, to: state.dateTo,
        len: state.lengthKm, brd: state.breadthKm, showP: state.showPatches, showD: state.showDates,
        pins: state.pins.map((p) => ({
          l: p.label.slice(0,40), a: +p.lat.toFixed(5), o: +p.lng.toFixed(5), c: p.color,
          s: p.customSize ? [p.customSize.lengthKm, p.customSize.breadthKm] : undefined,
          p: p.polygon ? p.polygon.map((xy) => [+xy[0].toFixed(5), +xy[1].toFixed(5)]) : undefined
        }))
      };
      const bytes = new TextEncoder().encode(JSON.stringify(obj));
      let bin = ''; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      const b64 = btoa(bin).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');
      const url = window.location.origin + window.location.pathname + window.location.search + '#tl=' + b64;
      window.history.replaceState(null, '', '#tl=' + b64);
      navigator.clipboard.writeText(url).then(() => showToast('Shareable link copied!'));
    };

    // Swatches & Controls
    const swatches = document.getElementById('colorSwatches');
    PIN_COLORS.forEach((c) => {
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'dot' + (state.nextColor === c ? ' active' : ''); b.style.background = c;
      b.onclick = () => { state.nextColor = c; swatches.querySelectorAll('.dot').forEach((d) => d.classList.remove('active')); b.classList.add('active'); };
      swatches.appendChild(b);
    });

    function syncToggleButtons() {
      document.getElementById('showPatchesCheck').checked = state.showPatches;
      document.getElementById('showDatesCheck').checked = state.showDates;
      const fp = document.getElementById('floatPatchesBtn');
      fp.textContent = state.showPatches ? 'Patches: On' : 'Patches: Off'; fp.classList.toggle('active', state.showPatches);
      document.getElementById('floatDatesBtn').classList.toggle('active', state.showDates);
    }
    document.querySelectorAll('.tool-btn').forEach((b) => b.onclick = () => setTool(b.dataset.tool));
    document.getElementById('tabPatches').onclick = () => { document.getElementById('tabPatches').classList.add('active'); document.getElementById('tabLayers').classList.remove('active'); document.getElementById('panelPatches').style.display = 'block'; document.getElementById('panelLayers').style.display = 'none'; };
    document.getElementById('tabLayers').onclick = () => { document.getElementById('tabLayers').classList.add('active'); document.getElementById('tabPatches').classList.remove('active'); document.getElementById('panelLayers').style.display = 'block'; document.getElementById('panelPatches').style.display = 'none'; };
    document.getElementById('toggleSidebarBtn').onclick = () => {
      const sb = document.getElementById('sidebar');
      if (window.innerWidth <= 780) sb.classList.toggle('mobile-hidden');
      else sb.style.display = sb.style.display === 'none' ? 'flex' : 'none';
      setTimeout(() => map.invalidateSize(), 220);
    };
    document.getElementById('lengthInput').onchange = (e) => applySizeToAll(+e.target.value || 1, state.breadthKm);
    document.getElementById('breadthInput').onchange = (e) => applySizeToAll(state.lengthKm, +e.target.value || 1);
    document.querySelectorAll('#sizePresets .preset-btn').forEach((btn) => btn.onclick = () => applySizeToAll(+btn.dataset.l, +btn.dataset.b));

    function syncCollectionMeta() {
      const m = COL_META[state.collection] || COL_META['sentinel-2-l2a'];
      document.getElementById('collectionDesc').textContent = m.desc;
      document.getElementById('cloudControl').style.display = m.cloud ? 'block' : 'none';
      document.getElementById('dateControl').style.display = m.date ? 'flex' : 'none';
    }
    document.getElementById('collectionSelect').value = state.collection;
    document.getElementById('collectionSelect').onchange = (e) => { state.collection = e.target.value; syncCollectionMeta(); };
    syncCollectionMeta();
    document.getElementById('cloudSlider').value = state.maxCloud;
    document.getElementById('cloudVal').textContent = state.maxCloud + '%';
    document.getElementById('cloudSlider').oninput = (e) => { state.maxCloud = +e.target.value; document.getElementById('cloudVal').textContent = state.maxCloud + '%'; };

    function syncDateControls() {
      const isRange = state.dateFilterMode === 'range';
      document.getElementById('customDateRow').style.display = isRange ? 'grid' : 'none';
      document.getElementById('dateFromInput').value = state.dateFrom;
      document.getElementById('dateToInput').value = state.dateTo;
      document.getElementById('datePeriodSummary').textContent = isRange ? (state.dateFrom || 'Any') + ' → ' + (state.dateTo || 'Now') : 'Last ' + state.lookbackDays + 'd';
      document.getElementById('loadAllBtn').textContent = isRange ? 'Find Patches in Date Range' : 'Load Latest Patch for All Pins';
      document.querySelectorAll('#datePresets .preset-btn').forEach((btn) => {
        const active = btn.dataset.dmode === 'range' ? isRange : (!isRange && state.lookbackDays === +btn.dataset.days);
        btn.classList.toggle('active', active);
      });
    }
    document.querySelectorAll('#datePresets .preset-btn').forEach((btn) => btn.onclick = () => {
      state.dateFilterMode = btn.dataset.dmode; if (+btn.dataset.days > 0) state.lookbackDays = +btn.dataset.days; syncDateControls();
    });
    document.getElementById('dateFromInput').onchange = (e) => { state.dateFrom = e.target.value; syncDateControls(); };
    document.getElementById('dateToInput').onchange = (e) => { state.dateTo = e.target.value; syncDateControls(); };

    function wireInfo(btnId, cardId, closeId) {
      const btn = document.getElementById(btnId), card = document.getElementById(cardId);
      btn.onclick = () => { const open = card.classList.toggle('open'); btn.classList.toggle('active', open); btn.setAttribute('aria-expanded', String(open)); };
      document.getElementById(closeId).onclick = () => { card.classList.remove('open'); btn.classList.remove('active'); btn.setAttribute('aria-expanded', 'false'); };
    }
    wireInfo('dateInfoBtn', 'dateInfoCard', 'dateInfoClose');
    wireInfo('bandInfoBtn', 'bandInfoCard', 'bandInfoClose');

    document.getElementById('showPatchesCheck').onchange = (e) => { state.showPatches = e.target.checked; syncToggleButtons(); renderAllPins(); };
    document.getElementById('showDatesCheck').onchange = (e) => { state.showDates = e.target.checked; syncToggleButtons(); renderAllPins(); };
    document.getElementById('floatPatchesBtn').onclick = () => { state.showPatches = !state.showPatches; syncToggleButtons(); renderAllPins(); };
    document.getElementById('floatDatesBtn').onclick = () => { state.showDates = !state.showDates; syncToggleButtons(); renderAllPins(); };
    document.getElementById('loadAllBtn').onclick = async () => { for (const p of state.pins) await fetchPinScenes(p); };
    document.getElementById('addCenterBtn').onclick = () => {
      const c = map.getCenter();
      state.pins.push({ id: 'pin-' + Date.now(), label: 'Patch ' + (state.pins.length + 1), lat: c.lat, lng: c.lng, color: state.nextColor });
      renderAllPins();
    };
    document.getElementById('copyCenterBtn').onclick = () => {
      const c = map.getCenter(); copyText(c.lat.toFixed(5) + ', ' + c.lng.toFixed(5));
    };

    document.getElementById('baseSelect').value = state.base;
    document.getElementById('baseSelect').onchange = (e) => { state.base = e.target.value; renderBase(); };
    document.getElementById('osmToggle').checked = state.osmOn;
    document.getElementById('osmToggle').onchange = (e) => { state.osmOn = e.target.checked; renderOsm(); };
    document.getElementById('osmOpacity').value = state.osmOpacity;
    document.getElementById('osmOpacityVal').textContent = Math.round(state.osmOpacity * 100) + '%';
    document.getElementById('osmOpacity').oninput = (e) => { state.osmOpacity = +e.target.value; document.getElementById('osmOpacityVal').textContent = Math.round(state.osmOpacity * 100) + '%'; renderOsm(); };
    document.getElementById('nasaToggle').checked = state.nasaOn;
    document.getElementById('nasaToggle').onchange = (e) => { state.nasaOn = e.target.checked; renderNasa(); };
    document.getElementById('nasaLayer').value = state.nasaId;
    document.getElementById('nasaLayer').onchange = (e) => { state.nasaId = e.target.value; renderNasa(); };
    document.getElementById('nasaDate').value = state.nasaDate;
    document.getElementById('nasaDate').onchange = (e) => { state.nasaDate = e.target.value; renderNasa(); };
    document.getElementById('nasaOpacity').value = state.nasaOpacity;
    document.getElementById('nasaOpacityVal').textContent = Math.round(state.nasaOpacity * 100) + '%';
    document.getElementById('nasaOpacity').oninput = (e) => { state.nasaOpacity = +e.target.value; document.getElementById('nasaOpacityVal').textContent = Math.round(state.nasaOpacity * 100) + '%'; renderNasa(); };

    document.getElementById('searchForm').onsubmit = async (e) => {
      e.preventDefault();
      const val = document.getElementById('searchInput').value.trim(); if (!val) return;
      const coord = parseCoord(val);
      if (coord) {
        map.flyTo(coord, 13);
        state.pins.push({ id: 'pin-' + Date.now(), label: coord[0].toFixed(3) + ', ' + coord[1].toFixed(3), lat: coord[0], lng: coord[1], color: state.nextColor });
        renderAllPins(); return;
      }
      const res = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=' + encodeURIComponent(val));
      const places = await res.json();
      if (places.length) {
        const lat = +places[0].lat, lng = +places[0].lon;
        map.flyTo([lat, lng], 13);
        state.pins.push({ id: 'pin-' + Date.now(), label: places[0].display_name.split(',')[0], lat, lng, color: state.nextColor });
        renderAllPins();
      } else showToast('No matching coordinates or place found');
    };

    map.on('click', (e) => {
      if (state.tool === 'measure') { state.measurePts.push([e.latlng.lat, e.latlng.lng]); renderDrawings(); }
      else if (state.tool === 'draw-polygon') { state.draftPoly.push([e.latlng.lat, e.latlng.lng]); renderDrawings(); }
      else if (state.tool === 'pin' || e.originalEvent.shiftKey) {
        state.pins.push({ id: 'pin-' + Date.now(), label: 'Patch ' + (state.pins.length + 1), lat: e.latlng.lat, lng: e.latlng.lng, color: state.nextColor });
        renderAllPins();
      }
    });
    map.on('dblclick', (e) => { if (state.tool === 'draw-polygon') { L.DomEvent.stopPropagation(e); finishDraftPoly(); } });

    let elevTimer = null;
    function updateTelemetry(latlng) {
      document.getElementById('cursorTelemetry').textContent = 'Cursor: ' + latlng.lat.toFixed(5) + ', ' + latlng.lng.toFixed(5);
      document.getElementById('zoomTelemetry').textContent = 'Zoom: ' + map.getZoom();
      clearTimeout(elevTimer);
      elevTimer = setTimeout(async () => {
        const el = await fetchElevation(latlng.lat, latlng.lng);
        document.getElementById('elevTelemetry').textContent = el === null ? 'Elev: --' : 'Elev: ' + Math.round(el) + ' m (' + Math.round(el * 3.28084) + ' ft)';
      }, 350);
    }
    map.on('mousemove', (e) => updateTelemetry(e.latlng));
    map.on('moveend zoomend', () => updateTelemetry(map.getCenter()));

    if (window.innerWidth <= 780) document.getElementById('sidebar').classList.add('mobile-hidden');
    renderBase(); renderOsm(); renderNasa();
    applySizeToAll(state.lengthKm, state.breadthKm);
    syncDateControls(); syncToggleButtons(); updateTelemetry(map.getCenter());
  </script>
</body>
</html>`;
}

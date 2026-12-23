import {
  BandMode,
  LayerState,
  PatchDisplaySettings,
  SessionPin,
} from '../types/map';

export interface ShareableState {
  v: 1;
  center: [number, number];
  zoom: number;
  base: LayerState['baseLayer'];
  osm: boolean;
  col: PatchDisplaySettings['collection'];
  cloud: number;
  dmode: PatchDisplaySettings['dateFilterMode'];
  days: number;
  from: string;
  to: string;
  len: number;
  brd: number;
  showP: boolean;
  showD: boolean;
  pins: Array<{
    l: string;
    a: number;
    o: number;
    c: string;
    s?: [number, number];
    p?: Array<[number, number]>;
    b?: BandMode;
  }>;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function buildShareUrl(args: {
  center: [number, number];
  zoom: number;
  layerState: LayerState;
  patchSettings: PatchDisplaySettings;
  pins: SessionPin[];
}): string {
  const compact: ShareableState = {
    v: 1,
    center: [
      Number(args.center[0].toFixed(5)),
      Number(args.center[1].toFixed(5)),
    ],
    zoom: args.zoom,
    base: args.layerState.baseLayer,
    osm: args.layerState.osmOverlayEnabled,
    col: args.patchSettings.collection,
    cloud: args.patchSettings.maxCloudCover,
    dmode: args.patchSettings.dateFilterMode,
    days: args.patchSettings.lookbackDays,
    from: args.patchSettings.dateFrom,
    to: args.patchSettings.dateTo,
    len: args.patchSettings.patchSize.lengthKm,
    brd: args.patchSettings.patchSize.breadthKm,
    showP: args.patchSettings.showPatches,
    showD: args.patchSettings.showDateLabels,
    pins: args.pins.map((pin) => {
      const entry: ShareableState['pins'][number] = {
        l: pin.label.slice(0, 40),
        a: Number(pin.lat.toFixed(5)),
        o: Number(pin.lng.toFixed(5)),
        c: pin.color,
      };
      if (pin.customSize) {
        entry.s = [pin.customSize.lengthKm, pin.customSize.breadthKm];
      }
      if (pin.polygon && pin.polygon.length >= 3) {
        entry.p = pin.polygon.map(([lat, lng]) => [
          Number(lat.toFixed(5)),
          Number(lng.toFixed(5)),
        ]);
      }
      if (pin.patch?.bandMode) {
        entry.b = pin.patch.bandMode;
      }
      return entry;
    }),
  };

  const encoded = toBase64Url(JSON.stringify(compact));
  const base = `${window.location.origin}${window.location.pathname}${window.location.search}`;
  return `${base}#tl=${encoded}`;
}

export function decodeShareStateFromHash(
  hash: string,
): {
  center: [number, number];
  zoom: number;
  baseLayer?: LayerState['baseLayer'];
  osmOverlayEnabled?: boolean;
  patchSettings: Partial<PatchDisplaySettings>;
  pins: SessionPin[];
} | null {
  if (!hash || !hash.includes('tl=')) return null;
  const match = hash.match(/tl=([A-Za-z0-9_-]+)/);
  if (!match) return null;

  try {
    const parsed = JSON.parse(fromBase64Url(match[1])) as Partial<ShareableState>;
    if (
      parsed.v !== 1 ||
      !Array.isArray(parsed.center) ||
      parsed.center.length !== 2 ||
      typeof parsed.zoom !== 'number'
    ) {
      return null;
    }

    const now = new Date().toISOString();
    const pins: SessionPin[] = Array.isArray(parsed.pins)
      ? parsed.pins
          .filter(
            (p) =>
              typeof p?.a === 'number' &&
              typeof p?.o === 'number' &&
              Number.isFinite(p.a) &&
              Number.isFinite(p.o),
          )
          .map((p, idx) => ({
            id: `pin-shared-${idx}-${Date.now()}`,
            label: typeof p.l === 'string' && p.l.trim() ? p.l.trim() : `Patch ${idx + 1}`,
            lat: p.a,
            lng: p.o,
            color:
              typeof p.c === 'string' && /^#[0-9a-fA-F]{6}$/.test(p.c)
                ? p.c
                : '#06B6D4',
            createdAt: now,
            customSize:
              Array.isArray(p.s) && p.s.length === 2
                ? { lengthKm: Number(p.s[0]), breadthKm: Number(p.s[1]) }
                : undefined,
            polygon:
              Array.isArray(p.p) && p.p.length >= 3
                ? p.p.map(([lat, lng]) => [Number(lat), Number(lng)])
                : undefined,
          }))
      : [];

    return {
      center: [Number(parsed.center[0]), Number(parsed.center[1])],
      zoom: Math.max(2, Math.min(18, Number(parsed.zoom))),
      baseLayer: parsed.base,
      osmOverlayEnabled: typeof parsed.osm === 'boolean' ? parsed.osm : undefined,
      patchSettings: {
        collection: parsed.col,
        maxCloudCover: typeof parsed.cloud === 'number' ? parsed.cloud : undefined,
        dateFilterMode: parsed.dmode,
        lookbackDays: typeof parsed.days === 'number' ? parsed.days : undefined,
        dateFrom: typeof parsed.from === 'string' ? parsed.from : undefined,
        dateTo: typeof parsed.to === 'string' ? parsed.to : undefined,
        patchSize:
          typeof parsed.len === 'number' && typeof parsed.brd === 'number'
            ? { lengthKm: parsed.len, breadthKm: parsed.brd }
            : undefined,
        showPatches: typeof parsed.showP === 'boolean' ? parsed.showP : undefined,
        showDateLabels: typeof parsed.showD === 'boolean' ? parsed.showD : undefined,
      },
      pins,
    };
  } catch {
    return null;
  }
}

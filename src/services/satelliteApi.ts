import {
  BandMode,
  NasaLayerId,
  PatchBounds,
  PatchDimensions,
  SearchPlaceResult,
  SpectralIndexId,
  StacCollectionId,
  StacScene,
} from '../types/map';
import { computePatchBounds, computePatchPixelSize } from '../utils/coordinates';

const PLANETARY_STAC_SEARCH = 'https://planetarycomputer.microsoft.com/api/stac/v1/search';
const PLANETARY_ITEM_BBOX = 'https://planetarycomputer.microsoft.com/api/data/v1/item/bbox';

export interface SatelliteCollectionMeta {
  id: StacCollectionId;
  label: string;
  shortLabel: string;
  resolution: string;
  category: 'optical' | 'radar' | 'landcover' | 'elevation';
  description: string;
  supportsCloudFilter: boolean;
  supportsDateFilter: boolean;
  bandLabels: [string, string, string] | null;
}

export const SATELLITE_COLLECTIONS: SatelliteCollectionMeta[] = [
  {
    id: 'sentinel-2-l2a',
    label: 'Sentinel-2 (10m Optical)',
    shortLabel: 'Sentinel-2',
    resolution: '10m',
    category: 'optical',
    description: 'Sharpest free recent optical imagery — updated roughly every 5 days globally.',
    supportsCloudFilter: true,
    supportsDateFilter: true,
    bandLabels: ['True Color', 'NIR Veg', 'SWIR'],
  },
  {
    id: 'landsat-c2-l2',
    label: 'Landsat 8/9 (30m Optical)',
    shortLabel: 'Landsat',
    resolution: '30m',
    category: 'optical',
    description: 'USGS/NASA archive with decades of historical dates and balanced natural color.',
    supportsCloudFilter: true,
    supportsDateFilter: true,
    bandLabels: ['True Color', 'NIR Veg', 'SWIR'],
  },
  {
    id: 'sentinel-1-rtc',
    label: 'Sentinel-1 SAR (10m Radar)',
    shortLabel: 'Sentinel-1 Radar',
    resolution: '10m',
    category: 'radar',
    description: 'All-weather radar satellite — sees straight through clouds and at night.',
    supportsCloudFilter: false,
    supportsDateFilter: true,
    bandLabels: ['VV/VH Color', 'VV Gray', 'VH Thermal'],
  },
  {
    id: 'hls2-s30',
    label: 'NASA HLS Sentinel (30m)',
    shortLabel: 'HLS Sentinel',
    resolution: '30m',
    category: 'optical',
    description: 'NASA Harmonized Landsat-Sentinel product calibrated for consistent change tracking.',
    supportsCloudFilter: true,
    supportsDateFilter: true,
    bandLabels: ['True Color', 'NIR Veg', 'SWIR'],
  },
  {
    id: 'hls2-l30',
    label: 'NASA HLS Landsat (30m)',
    shortLabel: 'HLS Landsat',
    resolution: '30m',
    category: 'optical',
    description: 'Harmonized Landsat 8/9 paired with HLS Sentinel for denser timelines.',
    supportsCloudFilter: true,
    supportsDateFilter: true,
    bandLabels: ['True Color', 'NIR Veg', 'SWIR'],
  },
  {
    id: 'modis-09A1-061',
    label: 'NASA MODIS (500m 8-Day)',
    shortLabel: 'MODIS',
    resolution: '500m',
    category: 'optical',
    description: 'Wide-area 8-day composite from Terra/Aqua satellites — best for larger 10–25 km patches.',
    supportsCloudFilter: false,
    supportsDateFilter: true,
    bandLabels: ['True Color', 'NIR Veg', 'SWIR'],
  },
  {
    id: 'esa-worldcover',
    label: 'ESA WorldCover (10m Land Cover)',
    shortLabel: 'WorldCover',
    resolution: '10m',
    category: 'landcover',
    description: 'Color-coded map of trees, crops, water, bare ground, and built-up areas.',
    supportsCloudFilter: false,
    supportsDateFilter: false,
    bandLabels: null,
  },
  {
    id: 'cop-dem-glo-30',
    label: 'Copernicus DEM (30m Elevation)',
    shortLabel: 'Elevation DEM',
    resolution: '30m',
    category: 'elevation',
    description: 'Global 30m terrain elevation model shaded with a topographic colormap.',
    supportsCloudFilter: false,
    supportsDateFilter: false,
    bandLabels: null,
  },
];

export function getCollectionMeta(id: StacCollectionId): SatelliteCollectionMeta {
  return (
    SATELLITE_COLLECTIONS.find((c) => c.id === id) || SATELLITE_COLLECTIONS[0]
  );
}

export interface SpectralIndexMeta {
  id: SpectralIndexId;
  shortLabel: string;
  title: string;
  description: string;
  colormap: string;
  rescale: string;
  gradientCss: string;
  lowLabel: string;
  midLabel: string;
  highLabel: string;
}

export const SPECTRAL_INDEX_ORDER: SpectralIndexId[] = [
  'ndvi',
  'ndwi',
  'ndbi',
  'nbr',
];

export const SPECTRAL_INDEX_META: Record<SpectralIndexId, SpectralIndexMeta> = {
  ndvi: {
    id: 'ndvi',
    shortLabel: 'NDVI',
    title: 'NDVI · Vegetation Health',
    description:
      'Measures plant greenness & density. Red/brown = bare soil or water; yellow = sparse scrub; dark green = healthy crops or dense forest.',
    colormap: 'rdylgn',
    rescale: '-0.2,0.85',
    gradientCss: 'linear-gradient(90deg, #a50026, #f46d43, #fee08b, #66bd63, #006837)',
    lowLabel: '-0.2 Bare',
    midLabel: '0.3 Sparse',
    highLabel: '0.85 Lush',
  },
  ndwi: {
    id: 'ndwi',
    shortLabel: 'NDWI',
    title: 'NDWI · Water & Floods',
    description:
      'Highlights open water and surface flooding. Red/orange = dry land; pale = damp soil; deep blue = lakes, rivers, or flooded areas.',
    colormap: 'rdbu',
    rescale: '-0.5,0.6',
    gradientCss: 'linear-gradient(90deg, #b2182b, #f4a582, #f7f7f7, #4393c3, #053061)',
    lowLabel: '-0.5 Dry',
    midLabel: '0.0 Moist',
    highLabel: '0.6 Water',
  },
  ndbi: {
    id: 'ndbi',
    shortLabel: 'NDBI',
    title: 'NDBI · Urban & Built-Up',
    description:
      'Spots concrete, roads, roofs, and bare earth. Dark purple/black = water or dense plants; bright orange/yellow = built-up urban zones.',
    colormap: 'inferno',
    rescale: '-0.5,0.5',
    gradientCss: 'linear-gradient(90deg, #000004, #57106e, #bb3754, #f98e09, #fcffa4)',
    lowLabel: '-0.5 Green',
    midLabel: '0.0 Mix',
    highLabel: '0.5 Urban',
  },
  nbr: {
    id: 'nbr',
    shortLabel: 'NBR',
    title: 'NBR · Burn Scars & Recovery',
    description:
      'Reveals wildfire burn scars and stressed land. Red/brown = recently burned or barren; green = intact healthy vegetation.',
    colormap: 'rdylgn',
    rescale: '-0.5,0.8',
    gradientCss: 'linear-gradient(90deg, #a50026, #f46d43, #fee08b, #66bd63, #006837)',
    lowLabel: '-0.5 Burned',
    midLabel: '0.15 Bare',
    highLabel: '0.8 Intact',
  },
};

export function isSpectralIndex(mode: BandMode): mode is SpectralIndexId {
  return mode === 'ndvi' || mode === 'ndwi' || mode === 'ndbi' || mode === 'nbr';
}

export function supportsSpectralIndices(id: StacCollectionId): boolean {
  return (
    id === 'sentinel-2-l2a' ||
    id === 'landsat-c2-l2' ||
    id === 'hls2-s30' ||
    id === 'hls2-l30' ||
    id === 'modis-09A1-061'
  );
}

export function getViewModeLabel(
  collection: StacCollectionId,
  mode: BandMode,
): string {
  if (isSpectralIndex(mode)) {
    return SPECTRAL_INDEX_META[mode].shortLabel;
  }
  const meta = getCollectionMeta(collection);
  if (!meta.bandLabels) return meta.shortLabel;
  if (mode === 'false-color-nir') return meta.bandLabels[1];
  if (mode === 'swir-urban') return meta.bandLabels[2];
  return meta.bandLabels[0];
}

export const BASE_LAYER_DEFINITIONS = {
  'esri-imagery': {
    label: 'Esri World Imagery',
    shortLabel: 'Esri Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
    maxZoom: 19,
  },
  'osm-standard': {
    label: 'OpenStreetMap Streets',
    shortLabel: 'OSM Streets',
    url: 'https://tile.openstreetmap.de/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 18,
  },
  'carto-dark': {
    label: 'Esri Dark Gray Canvas',
    shortLabel: 'Dark Canvas',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
    maxZoom: 16,
  },
} as const;

export const OSM_OVERLAY_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}';

export const OSM_LABELS_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';

export const OSM_HYBRID_ROADS_URL = 'https://tile.openstreetmap.de/{z}/{x}/{y}.png';

export function getNasaGibsTileUrl(layer: NasaLayerId, date: string): string {
  return `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${layer}/default/${date}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`;
}

export function getDefaultNasaDate(): string {
  const now = new Date();
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const safeCap = new Date('2026-04-01T00:00:00Z');
  const target = yesterday.getTime() > safeCap.getTime() ? safeCap : yesterday;
  return target.toISOString().slice(0, 10);
}

export async function searchLocationNominatim(query: string): Promise<SearchPlaceResult[]> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&q=${encodeURIComponent(
    query.trim(),
  )}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Geocoder returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as Array<{
    place_id: number;
    display_name: string;
    lat: string;
    lon: string;
    type?: string;
  }>;

  return data.map((item) => ({
    placeId: String(item.place_id),
    displayName: item.display_name,
    lat: Number(item.lat),
    lng: Number(item.lon),
    type: item.type || 'place',
  }));
}

interface StacFeature {
  id: string;
  bbox?: [number, number, number, number];
  properties: {
    datetime?: string | null;
    start_datetime?: string | null;
    end_datetime?: string | null;
    'eo:cloud_cover'?: number;
    platform?: string;
    'view:sun_elevation'?: number;
  };
  assets?: {
    rendered_preview?: { href: string };
    tilejson?: { href: string };
  };
}

function resolveFeatureDate(f: StacFeature, collection: StacCollectionId): string {
  if (f.properties.datetime) return f.properties.datetime;
  if (f.properties.start_datetime) return f.properties.start_datetime;
  if (f.properties.end_datetime) return f.properties.end_datetime;
  if (collection === 'esa-worldcover') {
    const m = f.id.match(/(20\d{2})/);
    if (m) return `${m[1]}-01-01T00:00:00Z`;
  }
  return '';
}

/**
 * Searches scenes across any supported free global satellite collection
 * strictly covering the given marked patch box.
 */
export async function searchStacScenesForPatch(params: {
  lat: number;
  lng: number;
  size: PatchDimensions;
  collection: StacCollectionId;
  maxCloudCover: number;
  lookbackDays: number;
  dateFilterMode?: 'recent' | 'range';
  dateFrom?: string;
  dateTo?: string;
  limit?: number;
}): Promise<StacScene[]> {
  const {
    lat,
    lng,
    size,
    collection,
    maxCloudCover,
    lookbackDays,
    dateFilterMode = 'recent',
    dateFrom = '',
    dateTo = '',
    limit = 20,
  } = params;

  const meta = getCollectionMeta(collection);
  const bounds = computePatchBounds(lat, lng, size);
  const bbox: [number, number, number, number] = [
    bounds.minLng,
    bounds.minLat,
    bounds.maxLng,
    bounds.maxLat,
  ];

  const body: Record<string, unknown> = {
    collections: [collection],
    bbox,
    limit,
  };

  if (meta.supportsDateFilter) {
    body.sortby = [{ field: 'properties.datetime', direction: 'desc' }];
    if (dateFilterMode === 'range' && (dateFrom || dateTo)) {
      const startPart = dateFrom ? `${dateFrom}T00:00:00Z` : '..';
      const endPart = dateTo ? `${dateTo}T23:59:59Z` : '..';
      body.datetime = `${startPart}/${endPart}`;
    } else if (collection !== 'modis-09A1-061') {
      const now = new Date();
      const start = new Date(now.getTime() - lookbackDays * 24 * 60 * 60 * 1000);
      body.datetime = `${start.toISOString().slice(0, 10)}T00:00:00Z/..`;
    }
  }

  if (meta.supportsCloudFilter) {
    body.query = {
      'eo:cloud_cover': {
        lte: maxCloudCover,
      },
    };
  }

  let res = await fetch(PLANETARY_STAC_SEARCH, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    throw new Error(`Satellite catalog search failed (HTTP ${res.status})`);
  }

  let json = (await res.json()) as { features?: StacFeature[] };

  // Fallback without date clamp only in rolling "recent" mode
  if (
    meta.supportsDateFilter &&
    dateFilterMode !== 'range' &&
    (!json.features || json.features.length === 0)
  ) {
    const fallbackBody: Record<string, unknown> = {
      collections: [collection],
      bbox,
      sortby: [{ field: 'properties.datetime', direction: 'desc' }],
      limit,
    };
    if (meta.supportsCloudFilter) {
      fallbackBody.query = { 'eo:cloud_cover': { lte: maxCloudCover } };
    }
    res = await fetch(PLANETARY_STAC_SEARCH, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(fallbackBody),
    });
    if (res.ok) {
      json = (await res.json()) as { features?: StacFeature[] };
    }
  }

  const mapped: StacScene[] = (json.features || []).map((f) => ({
    id: f.id,
    collection,
    datetime: resolveFeatureDate(f, collection),
    cloudCover:
      typeof f.properties['eo:cloud_cover'] === 'number'
        ? f.properties['eo:cloud_cover']
        : 0,
    platform: f.properties.platform || meta.shortLabel,
    sunElevation: f.properties['view:sun_elevation'],
    bbox: f.bbox || bbox,
    previewUrl: f.assets?.rendered_preview?.href,
    tilejsonUrl: f.assets?.tilejson?.href,
  }));

  // Keep the clearest scene per calendar day so the capture-date picker stays tidy
  const byDay = new Map<string, StacScene>();
  for (const sc of mapped) {
    const day = sc.datetime ? sc.datetime.slice(0, 10) : sc.id;
    const existing = byDay.get(day);
    if (!existing || sc.cloudCover < existing.cloudCover) {
      byDay.set(day, sc);
    }
  }

  return Array.from(byDay.values()).sort((a, b) =>
    b.datetime.localeCompare(a.datetime),
  );
}

/**
 * Generates a cropped, exact-rectangle satellite image URL rendered strictly
 * inside the marked position's bounds (never spilling across the rest of the map).
 */
const INDEX_BANDS_BY_COLLECTION: Partial<
  Record<
    StacCollectionId,
    { green: string; red: string; nir: string; swir1: string; swir2: string }
  >
> = {
  'sentinel-2-l2a': {
    green: 'B03',
    red: 'B04',
    nir: 'B08',
    swir1: 'B11',
    swir2: 'B12',
  },
  'hls2-s30': {
    green: 'B03',
    red: 'B04',
    nir: 'B08',
    swir1: 'B11',
    swir2: 'B12',
  },
  'landsat-c2-l2': {
    green: 'green',
    red: 'red',
    nir: 'nir08',
    swir1: 'swir16',
    swir2: 'swir22',
  },
  'hls2-l30': {
    green: 'B03',
    red: 'B04',
    nir: 'B05',
    swir1: 'B06',
    swir2: 'B07',
  },
  'modis-09A1-061': {
    green: 'sur_refl_b04',
    red: 'sur_refl_b01',
    nir: 'sur_refl_b02',
    swir1: 'sur_refl_b06',
    swir2: 'sur_refl_b07',
  },
};

export function buildPatchImageUrl(params: {
  scene: StacScene;
  bounds: PatchBounds;
  size: PatchDimensions;
  bandMode: BandMode;
  maxDim?: number;
}): string {
  const { scene, bounds, size, bandMode, maxDim = 768 } = params;
  const { width, height } = computePatchPixelSize(size, maxDim);
  const bboxStr = `${bounds.minLng.toFixed(6)},${bounds.minLat.toFixed(
    6,
  )},${bounds.maxLng.toFixed(6)},${bounds.maxLat.toFixed(6)}`;
  const id = encodeURIComponent(scene.id);

  // Calculated spectral indices via Planetary Computer TiTiler expression math (CORS * PNG)
  if (isSpectralIndex(bandMode)) {
    const b = INDEX_BANDS_BY_COLLECTION[scene.collection];
    if (b) {
      const idxMeta = SPECTRAL_INDEX_META[bandMode];
      let expr = `(${b.nir}-${b.red})/(${b.nir}+${b.red})`;
      if (bandMode === 'ndwi') expr = `(${b.green}-${b.nir})/(${b.green}+${b.nir})`;
      else if (bandMode === 'ndbi') expr = `(${b.swir1}-${b.nir})/(${b.swir1}+${b.nir})`;
      else if (bandMode === 'nbr') expr = `(${b.nir}-${b.swir2})/(${b.nir}+${b.swir2})`;
      return `${PLANETARY_ITEM_BBOX}/${bboxStr}.png?collection=${scene.collection}&item=${id}&width=${width}&height=${height}&dst_crs=epsg:3857&expression=${encodeURIComponent(expr)}&asset_as_band=true&rescale=${idxMeta.rescale}&colormap_name=${idxMeta.colormap}`;
    }
  }

  const base = `${PLANETARY_ITEM_BBOX}/${bboxStr}.jpg?collection=${scene.collection}&item=${id}&width=${width}&height=${height}&dst_crs=epsg:3857`;

  switch (scene.collection) {
    case 'sentinel-2-l2a':
      if (bandMode === 'false-color-nir') {
        return `${base}&assets=B08&assets=B04&assets=B03&rescale=0,3500`;
      }
      if (bandMode === 'swir-urban') {
        return `${base}&assets=B12&assets=B11&assets=B04&rescale=0,3500`;
      }
      return `${base}&assets=visual`;

    case 'landsat-c2-l2':
      if (bandMode === 'false-color-nir') {
        return `${base}&assets=nir08&assets=red&assets=green&rescale=7500,22000`;
      }
      if (bandMode === 'swir-urban') {
        return `${base}&assets=swir22&assets=swir16&assets=red&rescale=7500,22000`;
      }
      return `${base}&assets=red&assets=green&assets=blue&color_formula=gamma%20RGB%202.7,%20saturation%201.5,%20sigmoidal%20RGB%2015%200.55`;

    case 'sentinel-1-rtc':
      if (bandMode === 'false-color-nir') {
        return `${base}&assets=vv&rescale=0,0.3&colormap_name=gray`;
      }
      if (bandMode === 'swir-urban') {
        return `${base}&assets=vh&rescale=0,0.08&colormap_name=inferno`;
      }
      return `${base}&assets=vv&assets=vh&assets=vv&rescale=0,0.3&rescale=0,0.08&rescale=0,0.3`;

    case 'hls2-s30':
      if (bandMode === 'false-color-nir') {
        return `${base}&assets=B08&assets=B04&assets=B03&rescale=0,3500`;
      }
      if (bandMode === 'swir-urban') {
        return `${base}&assets=B12&assets=B11&assets=B04&rescale=0,3500`;
      }
      return `${base}&assets=B04&assets=B03&assets=B02&rescale=0,3000`;

    case 'hls2-l30':
      if (bandMode === 'false-color-nir') {
        return `${base}&assets=B05&assets=B04&assets=B03&rescale=0,3500`;
      }
      if (bandMode === 'swir-urban') {
        return `${base}&assets=B07&assets=B06&assets=B04&rescale=0,3500`;
      }
      return `${base}&assets=B04&assets=B03&assets=B02&rescale=0,3000`;

    case 'modis-09A1-061':
      if (bandMode === 'false-color-nir') {
        return `${base}&assets=sur_refl_b02&assets=sur_refl_b01&assets=sur_refl_b04&rescale=0,4000`;
      }
      if (bandMode === 'swir-urban') {
        return `${base}&assets=sur_refl_b07&assets=sur_refl_b06&assets=sur_refl_b01&rescale=0,4000`;
      }
      return `${base}&assets=sur_refl_b01&assets=sur_refl_b04&assets=sur_refl_b03&rescale=0,3500`;

    case 'esa-worldcover':
      return `${base}&assets=map&colormap_name=esa-worldcover`;

    case 'cop-dem-glo-30':
      return `${base}&assets=data&colormap_name=terrain&rescale=-100,1500`;
  }
}

const elevationCache = new Map<string, number | null>();

/**
 * Fetches global terrain elevation in meters from the free keyless Open-Meteo Elevation API.
 * Coordinates are rounded to 0.001° (~110m) and cached in-memory.
 */
export async function fetchCursorElevation(
  lat: number,
  lng: number,
): Promise<number | null> {
  const rLat = Number(lat.toFixed(3));
  const rLng = Number(lng.toFixed(3));
  const key = `${rLat},${rLng}`;
  if (elevationCache.has(key)) {
    return elevationCache.get(key) ?? null;
  }
  try {
    const res = await fetch(
      `https://api.open-meteo.com/v1/elevation?latitude=${rLat}&longitude=${rLng}`,
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { elevation?: number[] };
    const val = Array.isArray(data.elevation) ? data.elevation[0] : null;
    const elev = typeof val === 'number' && Number.isFinite(val) ? val : null;
    if (elevationCache.size > 400) {
      const oldest = elevationCache.keys().next().value;
      if (oldest) elevationCache.delete(oldest);
    }
    elevationCache.set(key, elev);
    return elev;
  } catch {
    return null;
  }
}

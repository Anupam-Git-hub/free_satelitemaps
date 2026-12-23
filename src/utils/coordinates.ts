import { PatchBounds, PatchDimensions } from '../types/map';

export interface ParsedCoordinate {
  lat: number;
  lng: number;
  format: 'decimal' | 'dms';
}

export function isValidCoordinate(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Parses common decimal and DMS coordinate strings:
 * - "28.6139, 77.2090"
 * - "28.6139 77.2090"
 * - "28.6139; -77.2090"
 * - "28.6139° N, 77.2090° E"
 * - "28°36'50\"N 77°12'32\"E"
 */
export function parseCoordinateInput(raw: string): ParsedCoordinate | null {
  const input = raw.trim();
  if (!input) return null;

  // 1. Try DMS format: e.g. 28°36'50.2"N, 77°12'32.4"E
  const dmsRegex =
    /^(-?\d{1,3})\s*[°d]\s*(\d{1,2})\s*['′m]\s*(\d{1,2}(?:\.\d+)?)\s*["″s]?\s*([NS])?[\s,;]+(-?\d{1,3})\s*[°d]\s*(\d{1,2})\s*['′m]\s*(\d{1,2}(?:\.\d+)?)\s*["″s]?\s*([EW])?$/i;
  const dmsMatch = input.match(dmsRegex);
  if (dmsMatch) {
    const latDeg = Math.abs(Number(dmsMatch[1]));
    const latMin = Number(dmsMatch[2]);
    const latSec = Number(dmsMatch[3]);
    const latDir = (dmsMatch[4] || (Number(dmsMatch[1]) < 0 ? 'S' : 'N')).toUpperCase();

    const lngDeg = Math.abs(Number(dmsMatch[5]));
    const lngMin = Number(dmsMatch[6]);
    const lngSec = Number(dmsMatch[7]);
    const lngDir = (dmsMatch[8] || (Number(dmsMatch[5]) < 0 ? 'W' : 'E')).toUpperCase();

    if (latMin >= 60 || latSec >= 60 || lngMin >= 60 || lngSec >= 60) {
      return null;
    }

    let lat = latDeg + latMin / 60 + latSec / 3600;
    let lng = lngDeg + lngMin / 60 + lngSec / 3600;
    if (latDir === 'S') lat = -lat;
    if (lngDir === 'W') lng = -lng;

    if (isValidCoordinate(lat, lng)) {
      return { lat, lng, format: 'dms' };
    }
    return null;
  }

  // 2. Try decimal format with optional cardinal suffixes
  const decRegex =
    /^([+-]?\d{1,3}(?:\.\d+)?)\s*°?\s*([NS])?[\s,;]+([+-]?\d{1,3}(?:\.\d+)?)\s*°?\s*([EW])?$/i;
  const decMatch = input.match(decRegex);
  if (decMatch) {
    let lat = Number(decMatch[1]);
    const latHem = decMatch[2]?.toUpperCase();
    let lng = Number(decMatch[3]);
    const lngHem = decMatch[4]?.toUpperCase();

    if (latHem === 'S') lat = -Math.abs(lat);
    if (latHem === 'N') lat = Math.abs(lat);
    if (lngHem === 'W') lng = -Math.abs(lng);
    if (lngHem === 'E') lng = Math.abs(lng);

    if (isValidCoordinate(lat, lng)) {
      return { lat, lng, format: 'decimal' };
    }
  }

  return null;
}

export function formatDecimal(lat: number, lng: number, precision = 5): string {
  return `${lat.toFixed(precision)}, ${lng.toFixed(precision)}`;
}

function toDmsPart(value: number, posChar: string, negChar: string): string {
  const dir = value >= 0 ? posChar : negChar;
  const abs = Math.abs(value);
  const deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  const min = Math.floor(minFloat);
  const sec = ((minFloat - min) * 60).toFixed(1);
  return `${deg}°${String(min).padStart(2, '0')}'${sec.padStart(4, '0')}"${dir}`;
}

export function formatDMS(lat: number, lng: number): string {
  return `${toDmsPart(lat, 'N', 'S')} ${toDmsPart(lng, 'E', 'W')}`;
}

/**
 * Computes exact geographic patch bounds centered on (lat, lng)
 * given Length (North–South km) and Breadth (East–West km).
 */
export function computePatchBounds(
  lat: number,
  lng: number,
  size: PatchDimensions,
): PatchBounds {
  const safeLength = Math.max(0.2, Math.min(40, size.lengthKm));
  const safeBreadth = Math.max(0.2, Math.min(40, size.breadthKm));
  const halfLatDeg = safeLength / 2 / 111.32;
  const cosLat = Math.max(0.05, Math.cos((lat * Math.PI) / 180));
  const halfLngDeg = safeBreadth / 2 / (111.32 * cosLat);

  return {
    minLat: Math.max(-85, lat - halfLatDeg),
    maxLat: Math.min(85, lat + halfLatDeg),
    minLng: Math.max(-180, lng - halfLngDeg),
    maxLng: Math.min(180, lng + halfLngDeg),
  };
}

/**
 * Computes pixel output dimensions preserving the Length : Breadth aspect ratio
 * with the longer side set to maxDim (default 768px) for fast, crisp patches.
 */
export function computePatchPixelSize(
  size: PatchDimensions,
  maxDim = 768,
): { width: number; height: number } {
  const len = Math.max(0.2, size.lengthKm);
  const brd = Math.max(0.2, size.breadthKm);
  if (brd >= len) {
    return {
      width: maxDim,
      height: Math.max(128, Math.round((maxDim * len) / brd)),
    };
  }
  return {
    width: Math.max(128, Math.round((maxDim * brd) / len)),
    height: maxDim,
  };
}

/**
 * Formats an ISO satellite capture date into a readable string and relative age.
 */
export function formatCaptureDate(iso: string): {
  shortDate: string;
  fullUtc: string;
  ageLabel: string;
} {
  if (!iso) {
    return { shortDate: 'Unknown date', fullUtc: 'Unknown', ageLabel: '' };
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return { shortDate: iso.slice(0, 10), fullUtc: iso, ageLabel: '' };
  }
  const shortDate = d.toISOString().slice(0, 10);
  const timeUtc = d.toISOString().slice(11, 16) + ' UTC';
  const diffDays = Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
  let ageLabel = '';
  if (diffDays === 0) ageLabel = 'today';
  else if (diffDays === 1) ageLabel = '1 day ago';
  else if (diffDays > 1 && diffDays < 365) ageLabel = `${diffDays} days ago`;
  else if (diffDays >= 365) ageLabel = `${(diffDays / 365).toFixed(1)} yrs ago`;

  return {
    shortDate,
    fullUtc: `${shortDate} · ${timeUtc}`,
    ageLabel,
  };
}

const EARTH_RADIUS_KM = 6371.0088;

export function haversineDistanceKm(
  a: [number, number],
  b: [number, number],
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function computePolylineDistanceKm(
  points: Array<[number, number]>,
  closed = false,
): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += haversineDistanceKm(points[i - 1], points[i]);
  }
  if (closed && points.length >= 3) {
    total += haversineDistanceKm(points[points.length - 1], points[0]);
  }
  return total;
}

/**
 * Computes geodesic polygon area in km² using spherical excess on a unit sphere.
 */
export function computePolygonAreaKm2(points: Array<[number, number]>): number {
  if (points.length < 3) return 0;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  let sum = 0;
  for (let i = 0; i < points.length; i += 1) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    sum +=
      (toRad(p2[1]) - toRad(p1[1])) *
      (2 + Math.sin(toRad(p1[0])) + Math.sin(toRad(p2[0])));
  }
  return Math.abs((sum * EARTH_RADIUS_KM * EARTH_RADIUS_KM) / 2);
}

export function computePolygonBounds(points: Array<[number, number]>): PatchBounds {
  let minLat = 90;
  let maxLat = -90;
  let minLng = 180;
  let maxLng = -180;
  for (const [lat, lng] of points) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  }
  return {
    minLat: Math.max(-85, minLat),
    maxLat: Math.min(85, maxLat),
    minLng: Math.max(-180, minLng),
    maxLng: Math.min(180, maxLng),
  };
}

export function computePolygonCentroid(
  points: Array<[number, number]>,
): [number, number] {
  if (points.length === 0) return [0, 0];
  let latSum = 0;
  let lngSum = 0;
  for (const [lat, lng] of points) {
    latSum += lat;
    lngSum += lng;
  }
  return [latSum / points.length, lngSum / points.length];
}

export function computePolygonDimensionsKm(bounds: PatchBounds): PatchDimensions {
  const midLat = (bounds.minLat + bounds.maxLat) / 2;
  const midLng = (bounds.minLng + bounds.maxLng) / 2;
  const lengthKm = Math.max(
    0.2,
    haversineDistanceKm([bounds.minLat, midLng], [bounds.maxLat, midLng]),
  );
  const breadthKm = Math.max(
    0.2,
    haversineDistanceKm([midLat, bounds.minLng], [midLat, bounds.maxLng]),
  );
  return {
    lengthKm: Number(lengthKm.toFixed(2)),
    breadthKm: Number(breadthKm.toFixed(2)),
  };
}

function latToMercatorY(lat: number): number {
  const clamped = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const rad = (clamped * Math.PI) / 180;
  return Math.log(Math.tan(Math.PI / 4 + rad / 2));
}

/**
 * Returns normalized 0..1 coordinates inside an EPSG:3857 projected image bounds.
 */
export function projectPolygonToBounds(
  polygon: Array<[number, number]>,
  bounds: PatchBounds,
): Array<[number, number]> {
  const yMax = latToMercatorY(bounds.maxLat);
  const yMin = latToMercatorY(bounds.minLat);
  const ySpan = Math.max(1e-9, yMax - yMin);
  const xSpan = Math.max(1e-9, bounds.maxLng - bounds.minLng);
  return polygon.map(([lat, lng]) => {
    const x = (lng - bounds.minLng) / xSpan;
    const y = (yMax - latToMercatorY(lat)) / ySpan;
    return [x, y];
  });
}

export function buildPolygonCssClipPath(
  polygon: Array<[number, number]>,
  bounds: PatchBounds,
): string {
  const pts = projectPolygonToBounds(polygon, bounds);
  return `polygon(${pts
    .map(([x, y]) => `${(x * 100).toFixed(2)}% ${(y * 100).toFixed(2)}%`)
    .join(', ')})`;
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(km < 10 ? 2 : 1)} km`;
}

export function formatArea(km2: number): string {
  const ha = km2 * 100;
  if (km2 < 0.01) return `${Math.round(km2 * 1_000_000)} m²`;
  if (km2 < 1) return `${ha.toFixed(1)} ha (${km2.toFixed(2)} km²)`;
  return `${km2.toFixed(2)} km² (${Math.round(ha)} ha)`;
}


import { SessionPin } from '../types/map';
import {
  computePolygonAreaKm2,
  formatCaptureDate,
  formatDecimal,
  projectPolygonToBounds,
} from './coordinates';
import { getCollectionMeta, getViewModeLabel } from '../services/satelliteApi';

async function loadRasterImageForCanvas(url: string): Promise<HTMLImageElement> {
  // Fetch with cache: 'no-store' + mode: 'cors' first so Chrome never reuses a non-CORS cached <img> response
  try {
    const res = await fetch(url, { mode: 'cors', cache: 'no-store' });
    if (res.ok) {
      const imgBlob = await res.blob();
      const objUrl = URL.createObjectURL(imgBlob);
      try {
        return await new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error('Could not decode fetched patch image.'));
          img.src = objUrl;
        });
      } finally {
        URL.revokeObjectURL(objUrl);
      }
    }
  } catch {
    // Fall through to cache-busted CORS <img> loader
  }

  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load patch image for PNG export.'));
    const sep = url.includes('?') ? '&' : '?';
    img.src = `${url}${sep}_png=${Date.now()}`;
  });
}

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'patch'
  );
}

export interface ExportedPngResult {
  dataUrl: string;
  blob: Blob;
  filename: string;
  width: number;
  height: number;
}

export function triggerPngDownload(href: string, filename: string): void {
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Renders the pin's current satellite patch (clipped to custom polygon if present)
 * with a clean metadata caption strip, triggers a .png download, and returns the
 * rendered PNG result for preview/retry.
 */
export async function downloadPatchAsPng(pin: SessionPin): Promise<ExportedPngResult> {
  if (!pin.patch) {
    throw new Error('No loaded image on this pin yet.');
  }

  const patch = pin.patch;
  const img = await loadRasterImageForCanvas(patch.imageUrl);
  const w = Math.max(320, img.naturalWidth || 768);
  const h = Math.max(200, img.naturalHeight || 768);
  const footerH = 68;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h + footerH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  ctx.fillStyle = '#07090E';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (pin.polygon && pin.polygon.length >= 3) {
    const norm = projectPolygonToBounds(pin.polygon, patch.bounds);
    ctx.save();
    ctx.beginPath();
    norm.forEach(([x, y], idx) => {
      const px = x * w;
      const py = y * h;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(img, 0, 0, w, h);
    ctx.restore();

    ctx.strokeStyle = pin.color || '#06B6D4';
    ctx.lineWidth = Math.max(2, Math.round(w / 260));
    ctx.beginPath();
    norm.forEach(([x, y], idx) => {
      const px = x * w;
      const py = y * h;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
  } else {
    ctx.drawImage(img, 0, 0, w, h);
  }

  ctx.fillStyle = '#0B0E17';
  ctx.fillRect(0, h, w, footerH);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, h, w, 1);

  const meta = getCollectionMeta(patch.scene.collection);
  const viewLabel = getViewModeLabel(patch.scene.collection, patch.bandMode);
  const cap = formatCaptureDate(patch.scene.datetime);
  const sizeDesc =
    pin.polygon && pin.polygon.length >= 3
      ? `Custom polygon · ${computePolygonAreaKm2(pin.polygon).toFixed(2)} km²`
      : `${patch.lengthKm} × ${patch.breadthKm} km`;

  ctx.textBaseline = 'top';
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '600 16px "IBM Plex Sans", system-ui, sans-serif';
  ctx.fillText(pin.label, 16, h + 14);

  ctx.fillStyle = '#67E8F9';
  ctx.font = '500 12px "JetBrains Mono", ui-monospace, monospace';
  const rightLine = `${cap.shortDate}  ·  ${viewLabel}`;
  const rightW = ctx.measureText(rightLine).width;
  ctx.fillText(rightLine, Math.max(16, w - rightW - 16), h + 16);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '400 11px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(
    `${formatDecimal(pin.lat, pin.lng, 5)}  ·  ${meta.shortLabel} (${meta.resolution})  ·  ${sizeDesc}`,
    16,
    h + 40,
  );

  const blob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('PNG encoding failed.'))),
      'image/png',
    );
  });
  const dataUrl = canvas.toDataURL('image/png');
  const datePart = patch.scene.datetime ? patch.scene.datetime.slice(0, 10) : 'ref';
  const filename = `terralens-${slugify(pin.label)}-${datePart}-${patch.bandMode}.png`;

  const objUrl = URL.createObjectURL(blob);
  triggerPngDownload(objUrl, filename);
  window.setTimeout(() => URL.revokeObjectURL(objUrl), 10000);

  return {
    dataUrl,
    blob,
    filename,
    width: canvas.width,
    height: canvas.height,
  };
}

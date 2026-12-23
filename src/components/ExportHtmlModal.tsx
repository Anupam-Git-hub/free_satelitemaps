import React, { useMemo, useState } from 'react';
import { Check, Code2, Copy, Download, X } from 'lucide-react';
import { LayerState, PatchDisplaySettings, SessionPin } from '../types/map';
import { generateStandaloneHtml } from '../utils/htmlExporter';
import { formatDecimal } from '../utils/coordinates';

interface ExportHtmlModalProps {
  open: boolean;
  onClose: () => void;
  center: [number, number];
  zoom: number;
  layerState: LayerState;
  patchSettings: PatchDisplaySettings;
  pins: SessionPin[];
  onCopySuccess: (msg: string) => void;
}

export const ExportHtmlModal: React.FC<ExportHtmlModalProps> = ({
  open,
  onClose,
  center,
  zoom,
  layerState,
  patchSettings,
  pins,
  onCopySuccess,
}) => {
  const [mapTitle, setMapTitle] = useState('TerraLens Patch Satellite Map');
  const [filename, setFilename] = useState('terralens-patches-map.html');
  const [showPreview, setShowPreview] = useState(false);
  const [copied, setCopied] = useState(false);

  const htmlString = useMemo(() => {
    if (!open) return '';
    return generateStandaloneHtml({
      title: mapTitle,
      center,
      zoom,
      layerState,
      patchSettings,
      pins,
    });
  }, [open, mapTitle, center, zoom, layerState, patchSettings, pins]);

  if (!open) return null;

  const loadedPatchCount = pins.filter((p) => Boolean(p.patch)).length;

  const handleDownload = () => {
    const cleanName = filename.trim().endsWith('.html')
      ? filename.trim()
      : `${filename.trim() || 'terralens-patches-map'}.html`;

    const blob = new Blob([htmlString], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = cleanName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onCopySuccess(`Downloaded ${cleanName}`);
  };

  const handleCopyCode = async () => {
    await navigator.clipboard.writeText(htmlString);
    setCopied(true);
    onCopySuccess('Copied standalone HTML source');
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-black/70 flex items-center justify-center p-2.5 sm:p-4">
      <div className="w-full max-w-2xl bg-[#111827] border border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] pb-[env(safe-area-inset-bottom)]">
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-800 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-100">
              Export Standalone HTML Map
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Self-contained file preserving your marked positions, patch sizes, capture dates, date picker, and search bar. No API keys embedded.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="w-10 h-10 md:w-8 md:h-8 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5 md:w-4 md:h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-slate-300">Page Title</span>
              <input
                type="text"
                value={mapTitle}
                onChange={(e) => setMapTitle(e.target.value)}
                className="w-full h-11 md:h-9 px-3 bg-[#0B0E17] border border-slate-800 rounded-md text-sm md:text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </label>
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-slate-300">Download Filename</span>
              <input
                type="text"
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
                className="w-full h-11 md:h-9 px-3 bg-[#0B0E17] border border-slate-800 rounded-md text-sm md:text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </label>
          </div>

          <div className="p-3 bg-[#0B0E17] border border-slate-800 rounded-md grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <div className="text-[11px] text-slate-500">Center</div>
              <div className="font-mono tabular-nums text-slate-200 mt-0.5 truncate">
                {formatDecimal(center[0], center[1], 3)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Patch Size</div>
              <div className="font-mono tabular-nums text-slate-200 mt-0.5">
                {patchSettings.patchSize.lengthKm} × {patchSettings.patchSize.breadthKm} km
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Marked Pins</div>
              <div className="font-mono tabular-nums text-slate-200 mt-0.5">{pins.length}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Loaded Patches</div>
              <div className="font-mono text-cyan-300 mt-0.5">
                {loadedPatchCount} / {pins.length}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="min-h-[36px] text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1.5"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>{showPreview ? 'Hide HTML Source' : 'Inspect Generated HTML Source'}</span>
            </button>
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              {(new Blob([htmlString]).size / 1024).toFixed(1)} KB
            </span>
          </div>

          {showPreview && (
            <pre className="p-3 bg-[#07090E] border border-slate-800 rounded-md text-[11px] font-mono text-slate-300 max-h-64 overflow-auto whitespace-pre-wrap break-all">
              {htmlString}
            </pre>
          )}
        </div>

        <div className="px-4 sm:px-5 py-3.5 bg-[#0B0E17] border-t border-slate-800 flex flex-wrap items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyCode}
            className="h-11 md:h-9 px-3.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md text-xs font-medium text-slate-100 flex items-center gap-1.5 transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy HTML'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="h-11 md:h-9 px-4 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs rounded-md flex items-center gap-2 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download .html</span>
          </button>
        </div>
      </div>
    </div>
  );
};

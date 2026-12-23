import React, { useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import { ExportedPngResult } from '../utils/patchExport';

interface PngPreviewModalProps {
  result: ExportedPngResult | null;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const PngPreviewModal: React.FC<PngPreviewModalProps> = ({
  result,
  onClose,
  onToast,
}) => {
  const [copied, setCopied] = useState(false);

  if (!result) return null;

  const handleCopyImage = async () => {
    try {
      if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
        onToast('Right-click the image to copy or save');
        return;
      }
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': result.blob }),
      ]);
      setCopied(true);
      onToast('Copied PNG image to clipboard');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onToast('Right-click the image above and choose Save Image As');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1060] bg-black/75 flex items-center justify-center p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Exported PNG patch"
    >
      <div className="w-full max-w-2xl bg-[#111827] border border-slate-700 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] pb-[env(safe-area-inset-bottom)]">
        <div className="px-3.5 sm:px-4 py-3 bg-[#0B0E17] border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-100 truncate">
              PNG Snapshot Ready
            </h2>
            <p className="text-[11px] font-mono text-slate-400 truncate">
              {result.filename} · {result.width}×{result.height}px
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close PNG preview"
            className="w-10 h-10 md:w-8 md:h-8 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-100 flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5 md:w-4 md:h-4" />
          </button>
        </div>

        <div className="p-3.5 sm:p-4 bg-[#07090E] flex flex-col items-center justify-center overflow-auto flex-1">
          <img
            src={result.dataUrl}
            alt={result.filename}
            className="max-w-full max-h-[55dvh] rounded-lg border border-slate-800 shadow-lg"
          />
          <p className="mt-2.5 text-[11px] text-slate-400 text-center">
            If automatic download did not start, tap <strong>Save .PNG</strong> below or press and hold the image to save.
          </p>
        </div>

        <div className="px-3.5 sm:px-4 py-3 bg-[#0B0E17] border-t border-slate-800 flex flex-wrap items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyImage}
            className="h-11 md:h-9 px-3.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md text-xs font-medium text-slate-100 flex items-center gap-1.5"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copied ? 'Copied' : 'Copy Image'}</span>
          </button>

          <a
            href={result.dataUrl}
            download={result.filename}
            onClick={() => onToast(`Saving ${result.filename}`)}
            className="h-11 md:h-9 px-4 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs rounded-md flex items-center gap-2 no-underline"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save .PNG</span>
          </a>
        </div>
      </div>
    </div>
  );
};

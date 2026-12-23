import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, Download, Loader2, MapPin, Search, Share2, X } from 'lucide-react';
import { SearchPlaceResult } from '../types/map';
import { parseCoordinateInput } from '../utils/coordinates';
import { searchLocationNominatim } from '../services/satelliteApi';

interface TopCommandBarProps {
  onNavigate: (lat: number, lng: number, zoom?: number, label?: string, dropPin?: boolean) => void;
  onShareLink: () => void;
  onOpenExport: () => void;
  pinCount: number;
}

export const TopCommandBar: React.FC<TopCommandBarProps> = ({
  onNavigate,
  onShareLink,
  onOpenExport,
  pinCount,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchPlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dropPinOnSearch, setDropPinOnSearch] = useState(true);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const parsedCoord = parseCoordinateInput(query);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setError(null);

    const parsed = parseCoordinateInput(trimmed);
    if (parsed) {
      setResults([]);
      setDropdownOpen(false);
      onNavigate(
        parsed.lat,
        parsed.lng,
        14,
        `${parsed.lat.toFixed(4)}, ${parsed.lng.toFixed(4)}`,
        dropPinOnSearch,
      );
      return;
    }

    setSearching(true);
    setDropdownOpen(true);
    try {
      const places = await searchLocationNominatim(trimmed);
      setResults(places);
      if (places.length === 0) {
        setError('No matching coordinates or places found.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Location search failed.');
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  const handleSelectPlace = (place: SearchPlaceResult) => {
    setDropdownOpen(false);
    const shortName = place.displayName.split(',')[0].trim();
    onNavigate(place.lat, place.lng, 13, shortName, dropPinOnSearch);
  };

  return (
    <header className="h-14 bg-[#0B0E17] border-b border-slate-800 px-4 flex items-center justify-between gap-8 shrink-0 z-30">
      {/* Zone 1: Single-line Brand Wordmark */}
      <div className="flex items-center shrink-0">
        <span className="text-lg font-semibold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
          TerraLens
        </span>
      </div>

      {/* Zone 2: Coordinate & Place Search Bar */}
      <div ref={containerRef} className="relative flex-1 max-w-2xl">
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setError(null);
              }}
              onFocus={() => {
                if (results.length > 0 || error) setDropdownOpen(true);
              }}
              placeholder="Search coordinates (28.6139, 77.2090 or 40°42'46&quot;N 74°00'21&quot;W) or place name..."
              aria-label="Search coordinates or place name"
              className="w-full h-9 pl-9 pr-24 bg-[#111827] border border-slate-800 rounded-md text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500 font-mono"
            />
            {parsedCoord && (
              <span className="absolute right-8 top-1/2 -translate-y-1/2 text-[11px] font-mono text-cyan-400 pointer-events-none">
                {parsedCoord.format === 'dms' ? 'DMS' : 'Lat/Lng'}
              </span>
            )}
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setResults([]);
                  setError(null);
                  setDropdownOpen(false);
                }}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setDropPinOnSearch((v) => !v)}
            title="Automatically drop a session pin when navigating"
            className={`h-9 px-3 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              dropPinOnSearch
                ? 'bg-cyan-950/50 border-cyan-500/60 text-cyan-300'
                : 'bg-[#111827] border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Auto-Pin</span>
          </button>

          <button
            type="submit"
            disabled={searching}
            className="h-9 px-4 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {searching ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Crosshair className="w-3.5 h-3.5 text-cyan-400" />
            )}
            <span>Go</span>
          </button>
        </form>

        {dropdownOpen && (results.length > 0 || error) && (
          <div className="absolute left-0 right-0 top-11 bg-[#111827] border border-slate-800 rounded-md shadow-2xl overflow-hidden z-50">
            {error ? (
              <div className="px-3 py-2.5 text-xs text-amber-400">{error}</div>
            ) : (
              <ul className="divide-y divide-slate-800/80 max-h-64 overflow-y-auto">
                {results.map((item) => (
                  <li key={item.placeId}>
                    <button
                      type="button"
                      onClick={() => handleSelectPlace(item)}
                      className="w-full text-left px-3 py-2 hover:bg-slate-800/70 transition-colors flex items-center justify-between gap-3"
                    >
                      <span className="text-xs text-slate-200 truncate">{item.displayName}</span>
                      <span className="text-[11px] font-mono tabular-nums text-cyan-400 whitespace-nowrap shrink-0">
                        {item.lat.toFixed(4)}, {item.lng.toFixed(4)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Zone 3: Primary Actions */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onShareLink}
          title="Copy a shareable link with all marked pins, shapes, and settings"
          className="h-9 px-3 bg-[#111827] hover:bg-slate-800 border border-slate-700 text-slate-200 font-medium text-xs rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Share2 className="w-3.5 h-3.5 text-cyan-400" />
          <span className="hidden sm:inline">Share</span>
        </button>
        <button
          type="button"
          onClick={onOpenExport}
          className="h-9 px-4 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs rounded-md transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export HTML{pinCount > 0 ? ` (${pinCount})` : ''}</span>
        </button>
      </div>
    </header>
  );
};

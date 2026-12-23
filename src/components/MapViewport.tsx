import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import {
  Calendar,
  Copy,
  Crosshair,
  Eye,
  EyeOff,
  Hand,
  MapPin,
  Minus,
  Pentagon,
  Plus,
  Ruler,
  Satellite,
  SlidersHorizontal,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  LayerState,
  MapToolMode,
  PatchDisplaySettings,
  SessionPin,
} from '../types/map';
import {
  BASE_LAYER_DEFINITIONS,
  getCollectionMeta,
  getNasaGibsTileUrl,
  getViewModeLabel,
  OSM_LABELS_URL,
  OSM_OVERLAY_URL,
} from '../services/satelliteApi';
import {
  buildPolygonCssClipPath,
  computePatchBounds,
  computePolygonAreaKm2,
  computePolygonBounds,
  computePolylineDistanceKm,
  formatArea,
  formatCaptureDate,
  formatDecimal,
  formatDistance,
} from '../utils/coordinates';

interface MapViewportProps {
  center: [number, number];
  zoom: number;
  pointerCoords: [number, number] | null;
  elevationM: number | null;
  layerState: LayerState;
  patchSettings: PatchDisplaySettings;
  pins: SessionPin[];
  toolMode: MapToolMode;
  measurePoints: Array<[number, number]>;
  draftPolygon: Array<[number, number]>;
  flyTrigger: number;
  onViewportChange: (center: [number, number], zoom: number) => void;
  onPointerMove: (coords: [number, number] | null) => void;
  onChangeToolMode: (mode: MapToolMode) => void;
  onAddPinAt: (lat: number, lng: number) => void;
  onAddMeasurePoint: (lat: number, lng: number) => void;
  onUndoMeasurePoint: () => void;
  onClearMeasure: () => void;
  onAddDraftPolygonPoint: (lat: number, lng: number) => void;
  onUndoDraftPolygonPoint: () => void;
  onClearDraftPolygon: () => void;
  onFinishDraftPolygon: () => void;
  onMovePin: (id: string, lat: number, lng: number) => void;
  onDeletePin: (id: string) => void;
  onLoadPinPatch: (id: string) => void;
  onTogglePinPatchVisibility: (id: string) => void;
  onToggleShowPatches: () => void;
  onToggleShowDateLabels: () => void;
  onLoadAllPatches: () => void;
  onDownloadPng: (id: string) => void;
  onCopyText: (text: string, label: string) => void;
  onOpenControls?: () => void;
}

function escapeText(str: string): string {
  return str.replace(/[<>&"']/g, '').slice(0, 32);
}

function createPinIcon(color: string): L.DivIcon {
  const safeColor = /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#06B6D4';
  return L.divIcon({
    className: 'terralens-custom-pin',
    iconSize: [22, 28],
    iconAnchor: [11, 26],
    popupAnchor: [0, -24],
    html: `
      <svg width="22" height="28" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 2px 5px rgba(0,0,0,0.7));">
        <path d="M14 1C7.37258 1 2 6.37258 2 13C2 21.25 14 34.5 14 34.5C14 34.5 26 21.25 26 13C26 6.37258 20.6274 1 14 1Z" fill="${safeColor}" stroke="#0B0E17" stroke-width="2.2"/>
        <circle cx="14" cy="13" r="4.5" fill="#0B0E17"/>
      </svg>
    `,
  });
}

function createPatchLabelIcon(
  color: string,
  title: string,
  dateText: string,
  hasImage: boolean,
): L.DivIcon {
  const safeColor = /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#06B6D4';
  const safeTitle = escapeText(title);
  const safeDate = escapeText(dateText);
  return L.divIcon({
    className: 'terralens-patch-badge',
    iconSize: [0, 0],
    iconAnchor: [0, 22],
    html: `
      <div style="
        display:inline-flex;
        align-items:center;
        gap:6px;
        white-space:nowrap;
        background:rgba(11,14,23,0.92);
        color:#f8fafc;
        border:1px solid ${safeColor};
        border-radius:4px;
        padding:2px 7px;
        font-size:11px;
        line-height:1.25;
        font-family:'IBM Plex Sans',sans-serif;
        box-shadow:0 4px 12px rgba(0,0,0,0.5);
        pointer-events:none;
      ">
        <span style="width:6px;height:6px;border-radius:999px;background:${safeColor};flex-shrink:0;"></span>
        <span style="font-weight:600;">${safeTitle}</span>
        ${
          hasImage
            ? `<span style="color:#67e8f9;font-family:'JetBrains Mono',monospace;font-size:10px;">${safeDate}</span>`
            : `<span style="color:#94a3b8;font-family:'JetBrains Mono',monospace;font-size:10px;">${safeDate}</span>`
        }
      </div>
    `,
  });
}

export const MapViewport: React.FC<MapViewportProps> = ({
  center,
  zoom,
  pointerCoords,
  elevationM,
  layerState,
  patchSettings,
  pins,
  toolMode,
  measurePoints,
  draftPolygon,
  flyTrigger,
  onViewportChange,
  onPointerMove,
  onChangeToolMode,
  onAddPinAt,
  onAddMeasurePoint,
  onUndoMeasurePoint,
  onClearMeasure,
  onAddDraftPolygonPoint,
  onUndoDraftPolygonPoint,
  onClearDraftPolygon,
  onFinishDraftPolygon,
  onMovePin,
  onDeletePin,
  onLoadPinPatch,
  onTogglePinPatchVisibility,
  onToggleShowPatches,
  onToggleShowDateLabels,
  onLoadAllPatches,
  onDownloadPng,
  onCopyText,
  onOpenControls,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const nasaLayerRef = useRef<L.TileLayer | null>(null);
  const osmRoadsRef = useRef<L.TileLayer | null>(null);
  const osmLabelsRef = useRef<L.TileLayer | null>(null);
  const patchesLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const drawLayerRef = useRef<L.LayerGroup | null>(null);

  const callbacksRef = useRef({
    onViewportChange,
    onPointerMove,
    onAddPinAt,
    onAddMeasurePoint,
    onAddDraftPolygonPoint,
    onFinishDraftPolygon,
    onMovePin,
    onDeletePin,
    onLoadPinPatch,
    onTogglePinPatchVisibility,
    onDownloadPng,
    onCopyText,
    toolMode,
  });

  callbacksRef.current = {
    onViewportChange,
    onPointerMove,
    onAddPinAt,
    onAddMeasurePoint,
    onAddDraftPolygonPoint,
    onFinishDraftPolygon,
    onMovePin,
    onDeletePin,
    onLoadPinPatch,
    onTogglePinPatchVisibility,
    onDownloadPng,
    onCopyText,
    toolMode,
  };

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: false,
      attributionControl: true,
    });

    // Dedicated z-index panes so patches stay distinct above base map and below OSM labels/pins
    map.createPane('basePane').style.zIndex = '200';
    map.createPane('nasaPane').style.zIndex = '240';
    map.createPane('patchPane').style.zIndex = '280';
    map.createPane('patchOutlinePane').style.zIndex = '320';
    map.createPane('osmOverlayPane').style.zIndex = '350';
    map.createPane('drawPane').style.zIndex = '380';

    patchesLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    drawLayerRef.current = L.layerGroup().addTo(map);

    map.on('moveend zoomend', () => {
      const c = map.getCenter();
      callbacksRef.current.onViewportChange([c.lat, c.lng], map.getZoom());
    });

    map.on('mousemove', (e: L.LeafletMouseEvent) => {
      callbacksRef.current.onPointerMove([e.latlng.lat, e.latlng.lng]);
    });

    map.on('mouseout', () => {
      callbacksRef.current.onPointerMove(null);
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      const mode = callbacksRef.current.toolMode;
      if (mode === 'measure') {
        callbacksRef.current.onAddMeasurePoint(e.latlng.lat, e.latlng.lng);
      } else if (mode === 'draw-polygon') {
        callbacksRef.current.onAddDraftPolygonPoint(e.latlng.lat, e.latlng.lng);
      } else if (mode === 'pin' || e.originalEvent.shiftKey) {
        callbacksRef.current.onAddPinAt(e.latlng.lat, e.latlng.lng);
      }
    });

    map.on('dblclick', (e: L.LeafletMouseEvent) => {
      if (callbacksRef.current.toolMode === 'draw-polygon') {
        L.DomEvent.stopPropagation(e);
        callbacksRef.current.onFinishDraftPolygon();
      }
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Toggle crosshair cursor & double-click zoom depending on active tool
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const el = map.getContainer();
    if (toolMode !== 'pan') {
      el.classList.add('pin-mode-active');
    } else {
      el.classList.remove('pin-mode-active');
    }
    if (toolMode === 'draw-polygon' || toolMode === 'measure') {
      map.doubleClickZoom.disable();
    } else {
      map.doubleClickZoom.enable();
    }
  }, [toolMode]);

  // Fly map when external navigation trigger changes
  useEffect(() => {
    if (!mapRef.current || flyTrigger === 0) return;
    mapRef.current.flyTo(center, zoom, { duration: 0.9 });
  }, [flyTrigger]);

  // Sync Base Layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
    }

    const def = BASE_LAYER_DEFINITIONS[layerState.baseLayer];
    baseLayerRef.current = L.tileLayer(def.url, {
      attribution: def.attribution,
      maxZoom: def.maxZoom,
      pane: 'basePane',
    }).addTo(map);
  }, [layerState.baseLayer]);

  // Sync Roads & Labels Overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (osmRoadsRef.current) {
      map.removeLayer(osmRoadsRef.current);
      osmRoadsRef.current = null;
    }
    if (osmLabelsRef.current) {
      map.removeLayer(osmLabelsRef.current);
      osmLabelsRef.current = null;
    }

    if (layerState.osmOverlayEnabled) {
      osmRoadsRef.current = L.tileLayer(OSM_OVERLAY_URL, {
        opacity: layerState.osmOverlayOpacity,
        maxZoom: 19,
        pane: 'osmOverlayPane',
      }).addTo(map);

      osmLabelsRef.current = L.tileLayer(OSM_LABELS_URL, {
        opacity: layerState.osmOverlayOpacity,
        maxZoom: 19,
        pane: 'osmOverlayPane',
      }).addTo(map);
    }
  }, [layerState.osmOverlayEnabled, layerState.osmOverlayOpacity]);

  // Sync optional NASA GIBS Daily Layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (nasaLayerRef.current) {
      map.removeLayer(nasaLayerRef.current);
      nasaLayerRef.current = null;
    }

    if (layerState.nasaEnabled && layerState.nasaDate) {
      nasaLayerRef.current = L.tileLayer(
        getNasaGibsTileUrl(layerState.nasaLayer, layerState.nasaDate),
        {
          opacity: layerState.nasaOpacity,
          maxNativeZoom: 9,
          maxZoom: 19,
          attribution: 'NASA GIBS EOSDIS',
          pane: 'nasaPane',
        },
      ).addTo(map);
    }
  }, [
    layerState.nasaEnabled,
    layerState.nasaLayer,
    layerState.nasaDate,
    layerState.nasaOpacity,
  ]);

  // Sync Distinct Bounded Satellite Patches + Footprints + Pins
  useEffect(() => {
    const patchGroup = patchesLayerRef.current;
    const markerGroup = markersLayerRef.current;
    if (!patchGroup || !markerGroup) return;

    patchGroup.clearLayers();
    markerGroup.clearLayers();

    pins.forEach((pin) => {
      const hasPoly = Boolean(pin.polygon && pin.polygon.length >= 3);
      const effSize = pin.customSize || patchSettings.patchSize;
      const bounds =
        pin.patch?.bounds ||
        (hasPoly
          ? computePolygonBounds(pin.polygon!)
          : computePatchBounds(pin.lat, pin.lng, effSize));
      const leafletBounds: L.LatLngBoundsExpression = [
        [bounds.minLat, bounds.minLng],
        [bounds.maxLat, bounds.maxLng],
      ];

      const hasVisibleImage = Boolean(
        pin.patch && patchSettings.showPatches && pin.patch.visible,
      );

      // 1. Bounded cropped satellite image (CSS clipped to exact polygon if custom-shaped)
      if (hasVisibleImage && pin.patch) {
        const overlay = L.imageOverlay(pin.patch.imageUrl, leafletBounds, {
          opacity: pin.patch.opacity,
          pane: 'patchPane',
          interactive: false,
          crossOrigin: 'anonymous',
          alt: `${pin.label} satellite patch captured ${pin.patch.scene.datetime.slice(0, 10)}`,
        }).addTo(patchGroup);

        if (hasPoly && pin.polygon) {
          const clipPath = buildPolygonCssClipPath(pin.polygon, bounds);
          const applyClip = () => {
            const imgEl = overlay.getElement();
            if (imgEl) imgEl.style.clipPath = clipPath;
          };
          applyClip();
          overlay.on('load', applyClip);
        }
      }

      // 2. Distinct Patch Outline (custom polygon OR rectangle)
      const shapeLayer = hasPoly
        ? L.polygon(pin.polygon!, {
            color: pin.color,
            weight: hasVisibleImage ? 2.5 : 1.75,
            dashArray: hasVisibleImage ? undefined : '6 5',
            fillColor: pin.color,
            fillOpacity: hasVisibleImage ? 0.0 : 0.1,
            pane: 'patchOutlinePane',
          })
        : L.rectangle(leafletBounds, {
            color: pin.color,
            weight: hasVisibleImage ? 2.5 : 1.5,
            dashArray: hasVisibleImage ? undefined : '6 5',
            fillColor: pin.color,
            fillOpacity: hasVisibleImage ? 0.0 : 0.08,
            pane: 'patchOutlinePane',
          });

      const buildPopupContent = () => {
        const popupEl = document.createElement('div');
        popupEl.className = 'p-3 space-y-2 text-xs text-slate-100';

        const title = document.createElement('div');
        title.className = 'font-semibold text-slate-100 pr-4';
        title.textContent = pin.label;

        const coordText = document.createElement('div');
        coordText.className = 'font-mono text-[11px] text-cyan-300';
        coordText.textContent = `${formatDecimal(pin.lat, pin.lng, 5)}`;

        const sizeText = document.createElement('div');
        sizeText.className = 'text-[11px] text-slate-400 font-mono';
        sizeText.textContent = hasPoly
          ? `Custom area: ${formatArea(computePolygonAreaKm2(pin.polygon!))}`
          : `Patch: ${effSize.lengthKm} × ${effSize.breadthKm} km (${(
              effSize.lengthKm * effSize.breadthKm
            ).toFixed(1)} km²)`;

        popupEl.appendChild(title);
        popupEl.appendChild(coordText);
        popupEl.appendChild(sizeText);

        if (pin.patch) {
          const cap = formatCaptureDate(pin.patch.scene.datetime);
          const dateBox = document.createElement('div');
          dateBox.className =
            'p-2 bg-[#0B0E17] border border-slate-700/80 rounded space-y-0.5 text-[11px]';

          const dateLine = document.createElement('div');
          dateLine.className = 'font-mono font-semibold text-cyan-300';
          dateLine.textContent = `Captured: ${cap.shortDate}${cap.ageLabel ? ` (${cap.ageLabel})` : ''}`;

          const metaLine = document.createElement('div');
          const pMeta = getCollectionMeta(pin.patch.scene.collection);
          metaLine.className = 'text-slate-400';
          metaLine.textContent = `${pin.patch.scene.platform} · ${getViewModeLabel(
            pin.patch.scene.collection,
            pin.patch.bandMode,
          )} · ${
            pMeta.supportsCloudFilter
              ? `${pin.patch.scene.cloudCover.toFixed(1)}% cloud`
              : pMeta.resolution
          }`;

          dateBox.appendChild(dateLine);
          dateBox.appendChild(metaLine);
          popupEl.appendChild(dateBox);
        }

        const actions = document.createElement('div');
        actions.className = 'flex flex-wrap items-center gap-1.5 pt-1';

        const loadBtn = document.createElement('button');
        loadBtn.type = 'button';
        loadBtn.className =
          'px-3 py-2 sm:px-2.5 sm:py-1 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold rounded text-xs sm:text-[11px] cursor-pointer';
        loadBtn.textContent = pin.patch ? 'Refresh Dates' : 'Load New Patch';
        loadBtn.onclick = () => {
          callbacksRef.current.onLoadPinPatch(pin.id);
        };
        actions.appendChild(loadBtn);

        if (pin.patch) {
          const visBtn = document.createElement('button');
          visBtn.type = 'button';
          visBtn.className =
            'px-2.5 py-2 sm:px-2 sm:py-1 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded text-xs sm:text-[11px] text-slate-100 cursor-pointer';
          visBtn.textContent = pin.patch.visible ? 'Hide' : 'Show';
          visBtn.onclick = () => {
            callbacksRef.current.onTogglePinPatchVisibility(pin.id);
          };
          actions.appendChild(visBtn);

          const pngBtn = document.createElement('button');
          pngBtn.type = 'button';
          pngBtn.className =
            'px-2.5 py-2 sm:px-2 sm:py-1 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded text-xs sm:text-[11px] text-cyan-300 cursor-pointer';
          pngBtn.textContent = 'PNG';
          pngBtn.onclick = () => {
            callbacksRef.current.onDownloadPng(pin.id);
          };
          actions.appendChild(pngBtn);
        }

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className =
          'px-2.5 py-2 sm:px-2 sm:py-1 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded text-xs sm:text-[11px] text-slate-100 cursor-pointer';
        copyBtn.textContent = 'Copy';
        copyBtn.onclick = () => {
          callbacksRef.current.onCopyText(
            formatDecimal(pin.lat, pin.lng, 5),
            'Decimal coordinates',
          );
        };
        actions.appendChild(copyBtn);

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className =
          'px-2.5 py-2 sm:px-2 sm:py-1 bg-rose-950/50 hover:bg-rose-900/60 border border-rose-500/40 rounded text-xs sm:text-[11px] text-rose-200 cursor-pointer';
        delBtn.textContent = 'Del';
        delBtn.onclick = () => {
          callbacksRef.current.onDeletePin(pin.id);
        };
        actions.appendChild(delBtn);

        popupEl.appendChild(actions);
        return popupEl;
      };

      shapeLayer.bindPopup(buildPopupContent);
      shapeLayer.addTo(patchGroup);

      // 3. Patch Corner Date Tag
      if (patchSettings.showDateLabels) {
        const dateTagText = pin.patch
          ? `${pin.patch.scene.datetime ? pin.patch.scene.datetime.slice(0, 10) : 'Ref'}`
          : hasPoly
            ? `${computePolygonAreaKm2(pin.polygon!).toFixed(2)} km²`
            : `${effSize.lengthKm}×${effSize.breadthKm} km`;
        L.marker([bounds.maxLat, bounds.minLng], {
          icon: createPatchLabelIcon(
            pin.color,
            pin.label,
            dateTagText,
            Boolean(pin.patch),
          ),
          interactive: false,
          pane: 'markerPane',
        }).addTo(patchGroup);
      }

      // 4. Center Pin Marker (draggable only for rectangular pins)
      const marker = L.marker([pin.lat, pin.lng], {
        icon: createPinIcon(pin.color),
        draggable: !hasPoly,
      });

      if (!hasPoly) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          callbacksRef.current.onMovePin(pin.id, pos.lat, pos.lng);
        });
      }

      marker.bindPopup(buildPopupContent);
      marker.addTo(markerGroup);
    });
  }, [pins, patchSettings]);

  // Sync Measurement & Draft Polygon Geometry
  useEffect(() => {
    const group = drawLayerRef.current;
    if (!group) return;
    group.clearLayers();

    if (measurePoints.length > 0) {
      if (measurePoints.length >= 3) {
        L.polygon(measurePoints, {
          color: '#F59E0B',
          weight: 2,
          dashArray: '5 4',
          fillColor: '#F59E0B',
          fillOpacity: 0.14,
          pane: 'drawPane',
          interactive: false,
        }).addTo(group);
      } else if (measurePoints.length === 2) {
        L.polyline(measurePoints, {
          color: '#F59E0B',
          weight: 2.5,
          dashArray: '6 4',
          pane: 'drawPane',
          interactive: false,
        }).addTo(group);
      }
      measurePoints.forEach((pt) => {
        L.circleMarker(pt, {
          radius: 4.5,
          color: '#0B0E17',
          weight: 2,
          fillColor: '#F59E0B',
          fillOpacity: 1,
          pane: 'drawPane',
          interactive: false,
        }).addTo(group);
      });
    }

    if (draftPolygon.length > 0) {
      if (draftPolygon.length >= 3) {
        L.polygon(draftPolygon, {
          color: '#06B6D4',
          weight: 2.2,
          dashArray: '6 4',
          fillColor: '#06B6D4',
          fillOpacity: 0.14,
          pane: 'drawPane',
          interactive: false,
        }).addTo(group);
      } else if (draftPolygon.length === 2) {
        L.polyline(draftPolygon, {
          color: '#06B6D4',
          weight: 2.2,
          dashArray: '6 4',
          pane: 'drawPane',
          interactive: false,
        }).addTo(group);
      }
      draftPolygon.forEach((pt, idx) => {
        const cm = L.circleMarker(pt, {
          radius: idx === 0 ? 6 : 4.5,
          color: '#0B0E17',
          weight: 2,
          fillColor: idx === 0 ? '#67E8F9' : '#06B6D4',
          fillOpacity: 1,
          pane: 'drawPane',
          interactive: idx === 0 && draftPolygon.length >= 3,
        }).addTo(group);
        if (idx === 0 && draftPolygon.length >= 3) {
          cm.on('click', (e) => {
            L.DomEvent.stopPropagation(e);
            callbacksRef.current.onFinishDraftPolygon();
          });
        }
      });
    }
  }, [measurePoints, draftPolygon]);

  const loadedCount = pins.filter((p) => Boolean(p.patch)).length;
  const activeSourceLabel =
    loadedCount > 0
      ? `${loadedCount} bounded patch${loadedCount === 1 ? '' : 'es'} (${patchSettings.patchSize.lengthKm}×${patchSettings.patchSize.breadthKm} km)`
      : layerState.nasaEnabled
        ? `NASA GIBS · ${layerState.nasaDate}`
        : BASE_LAYER_DEFINITIONS[layerState.baseLayer].label;

  return (
    <div className="relative flex-1 h-full flex flex-col overflow-hidden bg-[#07090E]">
      {/* Map Stage */}
      <div className="relative flex-1">
        <div ref={containerRef} className="w-full h-full" />

        {/* Floating Map Tools & Quick Toggles (Top-Left) */}
        <div className="absolute top-2.5 left-2.5 right-14 md:right-auto md:top-3 md:left-3 z-[400] flex flex-wrap items-center gap-1.5 md:gap-2">
          <div
            className="flex items-center p-0.5 bg-[#111827]/95 border border-slate-800 rounded-lg shadow-lg"
            role="toolbar"
            aria-label="Map tools"
          >
            {(
              [
                { id: 'pan' as MapToolMode, label: 'Pan', Icon: Hand, title: 'Pan and inspect map' },
                { id: 'pin' as MapToolMode, label: 'Mark', Icon: MapPin, title: 'Tap map to place a patch marker' },
                { id: 'measure' as MapToolMode, label: 'Measure', Icon: Ruler, title: 'Measure distance and area' },
                { id: 'draw-polygon' as MapToolMode, label: 'Draw Area', Icon: Pentagon, title: 'Draw a custom polygon patch' },
              ] as const
            ).map(({ id, label, Icon, title }) => (
              <button
                key={id}
                type="button"
                onClick={() => onChangeToolMode(id)}
                title={title}
                aria-pressed={toolMode === id}
                className={`h-10 md:h-8 px-2.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  toolMode === id
                    ? id === 'measure'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50'
                      : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50'
                    : 'text-slate-300 hover:text-white border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 md:w-3.5 md:h-3.5" />
                <span className="hidden md:inline">{label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleShowPatches}
            title="Quickly compare new satellite patches against the base map"
            aria-label={patchSettings.showPatches ? 'Hide patches' : 'Show patches'}
            className={`h-10 md:h-9 px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 shadow-lg transition-colors whitespace-nowrap ${
              patchSettings.showPatches
                ? 'bg-[#111827]/95 border-cyan-500/50 text-cyan-300'
                : 'bg-[#111827]/95 border-slate-700 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {patchSettings.showPatches ? (
              <Eye className="w-4 h-4 md:w-3.5 md:h-3.5" />
            ) : (
              <EyeOff className="w-4 h-4 md:w-3.5 md:h-3.5" />
            )}
            <span className="hidden sm:inline">
              {patchSettings.showPatches ? 'Patches: On' : 'Patches: Off'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleShowDateLabels}
            title="Show or hide capture date badges on each patch"
            aria-label={patchSettings.showDateLabels ? 'Hide date labels' : 'Show date labels'}
            className={`h-10 md:h-9 px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 shadow-lg transition-colors whitespace-nowrap ${
              patchSettings.showDateLabels
                ? 'bg-[#111827]/95 border-slate-600 text-slate-100'
                : 'bg-[#111827]/95 border-slate-800 text-slate-400 hover:bg-slate-800'
            }`}
          >
            <Calendar className="w-4 h-4 md:w-3.5 md:h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Dates</span>
          </button>
        </div>

        {/* Floating Map Controls (Top-Right) */}
        <div className="absolute top-2.5 right-2.5 md:top-3 md:right-3 z-[400] flex flex-col gap-2">
          <div className="flex flex-col bg-[#111827]/95 border border-slate-800 rounded-lg overflow-hidden shadow-lg">
            <button
              type="button"
              onClick={() => mapRef.current?.zoomIn()}
              title="Zoom in"
              aria-label="Zoom in"
              className="w-10 h-10 md:w-9 md:h-9 flex items-center justify-center text-slate-200 hover:bg-slate-800 border-b border-slate-800 transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => mapRef.current?.zoomOut()}
              title="Zoom out"
              aria-label="Zoom out"
              className="w-10 h-10 md:w-9 md:h-9 flex items-center justify-center text-slate-200 hover:bg-slate-800 transition-colors"
            >
              <Minus className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onLoadAllPatches}
            title="Load latest patches for all marked positions"
            aria-label="Load latest patches for all marked positions"
            className="w-10 h-10 md:w-9 md:h-9 rounded-lg bg-[#111827]/95 border border-slate-800 text-cyan-400 hover:bg-slate-800 flex items-center justify-center shadow-lg transition-colors"
          >
            <Satellite className="w-4 h-4" />
          </button>
        </div>

        {/* Mobile Thumb-Zone Controls Launcher */}
        {onOpenControls && (
          <button
            type="button"
            onClick={onOpenControls}
            aria-label="Open map layers and pins controls"
            className="md:hidden absolute bottom-3 left-2.5 z-[400] h-11 px-3.5 rounded-xl bg-[#111827]/95 border border-cyan-500/50 text-slate-100 text-xs font-semibold flex items-center gap-2 shadow-xl active:scale-95 transition-transform"
          >
            <SlidersHorizontal className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>Controls</span>
            {pins.length > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono text-[10px] leading-none">
                {pins.length}
              </span>
            )}
          </button>
        )}

        {/* Active Tool Readout Cards */}
        {toolMode === 'pin' && (
          <div className="absolute bottom-16 md:bottom-4 left-1/2 -translate-x-1/2 z-[400] max-w-[calc(100vw-20px)] px-3.5 py-2 bg-[#0B0E17]/95 border border-cyan-500/60 rounded-lg text-xs text-cyan-200 flex items-center justify-center gap-2 pointer-events-none shadow-xl text-center">
            <Crosshair className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>
              Tap map to mark {patchSettings.patchSize.lengthKm} ×{' '}
              {patchSettings.patchSize.breadthKm} km patch
            </span>
          </div>
        )}

        {toolMode === 'measure' && (
          <div className="absolute bottom-16 md:bottom-4 left-1/2 -translate-x-1/2 z-[400] max-w-[calc(100vw-20px)] px-3 py-2 bg-[#0B0E17]/95 border border-amber-500/60 rounded-lg text-xs text-amber-200 flex flex-wrap items-center justify-center gap-2 shadow-xl">
            <Ruler className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="font-mono tabular-nums">
              {measurePoints.length === 0
                ? 'Tap points to measure distance & area'
                : measurePoints.length === 1
                  ? 'Add 2nd point for distance'
                  : measurePoints.length === 2
                    ? `Length: ${formatDistance(computePolylineDistanceKm(measurePoints))}`
                    : `Perim: ${formatDistance(
                        computePolylineDistanceKm(measurePoints, true),
                      )} · Area: ${formatArea(computePolygonAreaKm2(measurePoints))}`}
            </span>
            {measurePoints.length > 0 && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onUndoMeasurePoint}
                  aria-label="Undo last point"
                  className="w-9 h-9 md:w-7 md:h-7 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center"
                >
                  <Undo2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onClearMeasure}
                  aria-label="Clear measurement"
                  className="w-9 h-9 md:w-7 md:h-7 rounded bg-slate-800 hover:bg-rose-900/60 text-slate-200 flex items-center justify-center"
                >
                  <Trash2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {toolMode === 'draw-polygon' && (
          <div className="absolute bottom-16 md:bottom-4 left-1/2 -translate-x-1/2 z-[400] max-w-[calc(100vw-20px)] px-3 py-2 bg-[#0B0E17]/95 border border-cyan-500/60 rounded-lg text-xs text-cyan-200 flex flex-wrap items-center justify-center gap-2 shadow-xl">
            <Pentagon className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="font-mono tabular-nums">
              {draftPolygon.length < 3
                ? `Tap corners (${draftPolygon.length}/3 min)`
                : `${draftPolygon.length} corners · ${formatArea(computePolygonAreaKm2(draftPolygon))}`}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {draftPolygon.length >= 3 && (
                <button
                  type="button"
                  onClick={onFinishDraftPolygon}
                  className="h-9 md:h-7 px-3 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs md:text-[11px] whitespace-nowrap"
                >
                  Finish Shape
                </button>
              )}
              {draftPolygon.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={onUndoDraftPolygonPoint}
                    aria-label="Undo corner"
                    className="w-9 h-9 md:w-7 md:h-7 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center"
                  >
                    <Undo2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onClearDraftPolygon}
                    aria-label="Clear shape"
                    className="w-9 h-9 md:w-7 md:h-7 rounded bg-slate-800 hover:bg-rose-900/60 text-slate-200 flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Coordinate & Elevation Telemetry Strip */}
      <div className="min-h-[40px] md:h-9 bg-[#0B0E17] border-t border-slate-800 px-2.5 md:px-4 py-1 md:py-0 pb-[max(4px,env(safe-area-inset-bottom))] md:pb-0 flex items-center justify-between gap-2 md:gap-4 text-[11px] font-mono tabular-nums text-slate-300 shrink-0">
        <div className="flex items-center gap-2 md:gap-3 min-w-0">
          <span className="truncate">
            <span className="hidden sm:inline text-slate-500 mr-1">Cursor</span>
            {pointerCoords
              ? formatDecimal(pointerCoords[0], pointerCoords[1], 5)
              : formatDecimal(center[0], center[1], 5)}
          </span>
          <span className="text-slate-700" aria-hidden="true">
            |
          </span>
          <span className="whitespace-nowrap text-slate-200" title="Terrain elevation above sea level (Open-Meteo)">
            <span className="text-slate-500 mr-1">Elev</span>
            {elevationM !== null ? (
              <>
                {Math.round(elevationM)} m
                <span className="hidden sm:inline">
                  {' '}
                  ({Math.round(elevationM * 3.28084)} ft)
                </span>
              </>
            ) : (
              '--'
            )}
          </span>
          <span className="text-slate-700" aria-hidden="true">
            |
          </span>
          <span className="whitespace-nowrap">
            <span className="hidden sm:inline text-slate-500 mr-1">Zoom </span>
            <span className="sm:hidden text-slate-500">z</span>
            {zoom}
          </span>
          <span className="hidden lg:inline text-slate-700" aria-hidden="true">
            |
          </span>
          <span className="hidden lg:inline truncate text-cyan-300">
            {activeSourceLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={() =>
            onCopyText(formatDecimal(center[0], center[1], 5), 'Map center coordinates')
          }
          className="min-h-[32px] px-1.5 flex items-center gap-1.5 text-slate-300 hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0"
        >
          <Copy className="w-3.5 h-3.5 md:w-3 md:h-3" />
          <span className="hidden sm:inline">Copy Center</span>
          <span className="sm:hidden">Copy</span>
        </button>
      </div>
    </div>
  );
};

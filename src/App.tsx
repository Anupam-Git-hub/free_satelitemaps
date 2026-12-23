import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TopCommandBar } from './components/TopCommandBar';
import { LayerSidebar } from './components/LayerSidebar';
import { MapViewport } from './components/MapViewport';
import { ExportHtmlModal } from './components/ExportHtmlModal';
import { CompareSliderModal } from './components/CompareSliderModal';
import { TimelapseBar } from './components/TimelapseBar';
import { PngPreviewModal } from './components/PngPreviewModal';
import {
  BandMode,
  LayerState,
  MapToolMode,
  PatchDimensions,
  PatchDisplaySettings,
  SessionPin,
  StacCollectionId,
  StacScene,
} from './types/map';
import {
  buildPatchImageUrl,
  fetchCursorElevation,
  getDefaultNasaDate,
  searchStacScenesForPatch,
} from './services/satelliteApi';
import {
  computePatchBounds,
  computePolygonBounds,
  computePolygonCentroid,
  computePolygonDimensionsKm,
} from './utils/coordinates';
import { buildShareUrl, decodeShareStateFromHash } from './utils/shareLink';
import { downloadPatchAsPng, ExportedPngResult } from './utils/patchExport';

export default function App() {
  const defaultToDate = new Date().toISOString().slice(0, 10);
  const defaultFromDate = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const [center, setCenter] = useState<[number, number]>([37.7749, -122.4194]);
  const [zoom, setZoom] = useState<number>(12);
  const [pointerCoords, setPointerCoords] = useState<[number, number] | null>(null);
  const [elevationM, setElevationM] = useState<number | null>(null);
  const [flyTrigger, setFlyTrigger] = useState<number>(0);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768,
  );
  const [exportOpen, setExportOpen] = useState(false);

  const [layerState, setLayerState] = useState<LayerState>({
    baseLayer: 'esri-imagery',
    osmOverlayEnabled: true,
    osmOverlayOpacity: 0.75,
    nasaEnabled: false,
    nasaLayer: 'VIIRS_SNPP_CorrectedReflectance_TrueColor',
    nasaDate: getDefaultNasaDate(),
    nasaOpacity: 0.85,
  });

  const [patchSettings, setPatchSettings] = useState<PatchDisplaySettings>({
    patchSize: { lengthKm: 3, breadthKm: 4 },
    collection: 'sentinel-2-l2a',
    maxCloudCover: 25,
    lookbackDays: 90,
    dateFilterMode: 'recent',
    dateFrom: defaultFromDate,
    dateTo: defaultToDate,
    showPatches: true,
    showDateLabels: true,
    showFootprints: true,
    defaultBandMode: 'true-color',
    defaultOpacity: 1,
  });

  const [toolMode, setToolMode] = useState<MapToolMode>('pan');
  const [measurePoints, setMeasurePoints] = useState<Array<[number, number]>>([]);
  const [draftPolygon, setDraftPolygon] = useState<Array<[number, number]>>([]);

  const [pinColor, setPinColor] = useState<string>('#06B6D4');
  const [pins, setPins] = useState<SessionPin[]>([
    {
      id: 'pin-initial',
      label: 'Target Position',
      lat: 37.7749,
      lng: -122.4194,
      color: '#06B6D4',
      createdAt: new Date().toISOString(),
    },
  ]);

  const [comparePinId, setComparePinId] = useState<string | null>(null);
  const [timelapsePinId, setTimelapsePinId] = useState<string | null>(null);
  const [timelapsePlaying, setTimelapsePlaying] = useState<boolean>(false);
  const [timelapseFrameIdx, setTimelapseFrameIdx] = useState<number>(0);
  const [timelapseSpeed, setTimelapseSpeed] = useState<0.5 | 1 | 2>(1);

  const [loadingPinIds, setLoadingPinIds] = useState<Record<string, boolean>>({});
  const [batchLoading, setBatchLoading] = useState<boolean>(false);
  const [pinErrors, setPinErrors] = useState<Record<string, string>>({});
  const [pngResult, setPngResult] = useState<ExportedPngResult | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const pinsRef = useRef(pins);
  pinsRef.current = pins;

  const patchSettingsRef = useRef(patchSettings);
  patchSettingsRef.current = patchSettings;

  const showToast = useCallback((message: string) => {
    setToastMsg(message);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === message ? null : prev));
    }, 2800);
  }, []);

  // Hydrate shared workspace from URL hash (#tl=...) on boot
  useEffect(() => {
    const restored = decodeShareStateFromHash(window.location.hash);
    if (!restored) return;
    setCenter(restored.center);
    setZoom(restored.zoom);
    setFlyTrigger((n) => n + 1);
    if (restored.baseLayer || typeof restored.osmOverlayEnabled === 'boolean') {
      setLayerState((prev) => ({
        ...prev,
        ...(restored.baseLayer ? { baseLayer: restored.baseLayer } : {}),
        ...(typeof restored.osmOverlayEnabled === 'boolean'
          ? { osmOverlayEnabled: restored.osmOverlayEnabled }
          : {}),
      }));
    }
    setPatchSettings((prev) => ({
      ...prev,
      ...Object.fromEntries(
        Object.entries(restored.patchSettings).filter(([, v]) => v !== undefined),
      ),
    }));
    if (restored.pins.length > 0) {
      setPins(restored.pins);
    }
    showToast(`Restored shared view (${restored.pins.length} marker${restored.pins.length === 1 ? '' : 's'})`);
  }, [showToast]);

  // Debounced live cursor elevation lookup (Open-Meteo Elevation API, cached)
  useEffect(() => {
    const target = pointerCoords || center;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const val = await fetchCursorElevation(target[0], target[1]);
      if (!cancelled) setElevationM(val);
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [pointerCoords, center]);

  const handleCopyText = useCallback(
    async (text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast(`Copied ${label}: ${text}`);
      } catch {
        showToast('Clipboard copy failed');
      }
    },
    [showToast],
  );

  const handleShareLink = useCallback(async () => {
    try {
      const url = buildShareUrl({
        center,
        zoom,
        layerState,
        patchSettings,
        pins,
      });
      await navigator.clipboard.writeText(url);
      window.history.replaceState(null, '', url.slice(url.indexOf('#')));
      showToast('Shareable link copied to clipboard!');
    } catch {
      showToast('Could not copy share link');
    }
  }, [center, zoom, layerState, patchSettings, pins, showToast]);

  const handleUpdateLayerState = useCallback((patch: Partial<LayerState>) => {
    setLayerState((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdatePatchSettings = useCallback(
    (patch: Partial<PatchDisplaySettings>) => {
      setPatchSettings((prev) => ({ ...prev, ...patch }));
    },
    [],
  );

  const getEffectiveGeometry = (pin: SessionPin, fallbackSize: PatchDimensions) => {
    if (pin.polygon && pin.polygon.length >= 3) {
      const bounds = computePolygonBounds(pin.polygon);
      return { bounds, size: computePolygonDimensionsKm(bounds) };
    }
    const size = pin.customSize || fallbackSize;
    return { bounds: computePatchBounds(pin.lat, pin.lng, size), size };
  };

  const handleApplySizeToAll = useCallback((size: PatchDimensions) => {
    setPatchSettings((prev) => ({ ...prev, patchSize: size }));
    setPins((prev) =>
      prev.map((pin) => {
        if (pin.polygon && pin.polygon.length >= 3) return pin;
        if (!pin.patch) {
          return { ...pin, customSize: undefined };
        }
        const bounds = computePatchBounds(pin.lat, pin.lng, size);
        return {
          ...pin,
          customSize: undefined,
          patch: {
            ...pin.patch,
            bounds,
            lengthKm: size.lengthKm,
            breadthKm: size.breadthKm,
            imageUrl: buildPatchImageUrl({
              scene: pin.patch.scene,
              bounds,
              size,
              bandMode: pin.patch.bandMode,
            }),
          },
        };
      }),
    );
  }, []);

  const handleUpdatePinSize = useCallback(
    (id: string, customSize: PatchDimensions | undefined) => {
      const fallback = patchSettingsRef.current.patchSize;
      setPins((prev) =>
        prev.map((pin) => {
          if (pin.id !== id || (pin.polygon && pin.polygon.length >= 3)) return pin;
          const size = customSize || fallback;
          if (!pin.patch) return { ...pin, customSize };
          const bounds = computePatchBounds(pin.lat, pin.lng, size);
          return {
            ...pin,
            customSize,
            patch: {
              ...pin.patch,
              bounds,
              lengthKm: size.lengthKm,
              breadthKm: size.breadthKm,
              imageUrl: buildPatchImageUrl({
                scene: pin.patch.scene,
                bounds,
                size,
                bandMode: pin.patch.bandMode,
              }),
            },
          };
        }),
      );
    },
    [],
  );

  const handleAddPinAt = useCallback(
    (lat: number, lng: number, customLabel?: string) => {
      setPins((prev) => [
        ...prev,
        {
          id: `pin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          label: customLabel || `Patch ${prev.length + 1}`,
          lat,
          lng,
          color: pinColor,
          createdAt: new Date().toISOString(),
        },
      ]);
    },
    [pinColor],
  );

  const handleFinishDraftPolygon = useCallback(() => {
    setDraftPolygon((current) => {
      if (current.length < 3) return current;
      const [cLat, cLng] = computePolygonCentroid(current);
      const polyCopy = current.map(([a, b]) => [a, b] as [number, number]);
      setPins((prev) => [
        ...prev,
        {
          id: `poly-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          label: `Area ${prev.length + 1}`,
          lat: cLat,
          lng: cLng,
          color: pinColor,
          polygon: polyCopy,
          createdAt: new Date().toISOString(),
        },
      ]);
      setToolMode('pan');
      showToast('Custom area created — click Load New Patch to fetch imagery');
      return [];
    });
  }, [pinColor, showToast]);

  const handleMovePin = useCallback((id: string, lat: number, lng: number) => {
    const fallback = patchSettingsRef.current.patchSize;
    setPins((prev) =>
      prev.map((pin) => {
        if (pin.id !== id || (pin.polygon && pin.polygon.length >= 3)) return pin;
        if (!pin.patch) return { ...pin, lat, lng };
        const size = pin.customSize || fallback;
        const bounds = computePatchBounds(lat, lng, size);
        return {
          ...pin,
          lat,
          lng,
          patch: {
            ...pin.patch,
            bounds,
            imageUrl: buildPatchImageUrl({
              scene: pin.patch.scene,
              bounds,
              size,
              bandMode: pin.patch.bandMode,
            }),
          },
        };
      }),
    );
  }, []);

  const handleNavigate = useCallback(
    (lat: number, lng: number, nextZoom = 13, label?: string, dropPin = false) => {
      setCenter([lat, lng]);
      setZoom(nextZoom);
      setFlyTrigger((n) => n + 1);
      if (dropPin) {
        handleAddPinAt(lat, lng, label);
      }
    },
    [handleAddPinAt],
  );

  const handleLoadPinPatch = useCallback(
    async (pinId: string, overrideCollection?: StacCollectionId) => {
      const target = pinsRef.current.find((p) => p.id === pinId);
      if (!target) return;

      const settings = patchSettingsRef.current;
      const { bounds, size } = getEffectiveGeometry(target, settings.patchSize);
      const collection = overrideCollection || settings.collection;

      setLoadingPinIds((prev) => ({ ...prev, [pinId]: true }));
      setPinErrors((prev) => {
        const next = { ...prev };
        delete next[pinId];
        return next;
      });

      try {
        const scenes = await searchStacScenesForPatch({
          lat: target.lat,
          lng: target.lng,
          size,
          collection,
          maxCloudCover: settings.maxCloudCover,
          lookbackDays: settings.lookbackDays,
          dateFilterMode: settings.dateFilterMode,
          dateFrom: settings.dateFrom,
          dateTo: settings.dateTo,
          limit: 30,
        });

        if (scenes.length === 0) {
          const periodMsg =
            settings.dateFilterMode === 'range'
              ? `between ${settings.dateFrom || 'any start'} and ${settings.dateTo || 'today'}`
              : `in the last ${settings.lookbackDays} days`;
          setPinErrors((prev) => ({
            ...prev,
            [pinId]: `No scenes found ${periodMsg} under ${settings.maxCloudCover}% cloud cover. Try widening the dates or raising cloud limit.`,
          }));
          return;
        }

        const latestScene = scenes[0];

        setPins((prev) =>
          prev.map((pin) => {
            if (pin.id !== pinId) return pin;
            const bandMode = pin.patch?.bandMode || settings.defaultBandMode;
            const opacity = pin.patch?.opacity ?? settings.defaultOpacity;
            return {
              ...pin,
              availableScenes: scenes,
              patch: {
                scene: latestScene,
                bandMode,
                bounds,
                lengthKm: size.lengthKm,
                breadthKm: size.breadthKm,
                imageUrl: buildPatchImageUrl({
                  scene: latestScene,
                  bounds,
                  size,
                  bandMode,
                }),
                opacity,
                visible: true,
              },
            };
          }),
        );

        showToast(
          `Loaded ${latestScene.datetime ? latestScene.datetime.slice(0, 10) : 'ref'} patch for ${target.label}`,
        );
      } catch (err) {
        setPinErrors((prev) => ({
          ...prev,
          [pinId]:
            err instanceof Error
              ? err.message
              : 'Could not reach Planetary Computer archive.',
        }));
      } finally {
        setLoadingPinIds((prev) => {
          const next = { ...prev };
          delete next[pinId];
          return next;
        });
      }
    },
    [showToast],
  );

  const handleLoadAllPatches = useCallback(async () => {
    const currentPins = pinsRef.current;
    if (currentPins.length === 0) {
      showToast('Place at least one marker first.');
      return;
    }
    setBatchLoading(true);
    try {
      await Promise.all(currentPins.map((pin) => handleLoadPinPatch(pin.id)));
      setPatchSettings((prev) => ({ ...prev, showPatches: true }));
    } finally {
      setBatchLoading(false);
    }
  }, [handleLoadPinPatch, showToast]);

  const handleSelectPinScene = useCallback((pinId: string, scene: StacScene) => {
    const fallback = patchSettingsRef.current.patchSize;
    setPins((prev) =>
      prev.map((pin) => {
        if (pin.id !== pinId) return pin;
        const { bounds, size } = getEffectiveGeometry(pin, fallback);
        const bandMode = pin.patch?.bandMode || 'true-color';
        return {
          ...pin,
          patch: {
            scene,
            bandMode,
            bounds,
            lengthKm: size.lengthKm,
            breadthKm: size.breadthKm,
            imageUrl: buildPatchImageUrl({ scene, bounds, size, bandMode }),
            opacity: pin.patch?.opacity ?? 1,
            visible: true,
          },
        };
      }),
    );
  }, []);

  const handleChangePinBandMode = useCallback(
    (pinId: string, bandMode: BandMode) => {
      setPins((prev) =>
        prev.map((pin) => {
          if (pin.id !== pinId || !pin.patch) return pin;
          const size = {
            lengthKm: pin.patch.lengthKm,
            breadthKm: pin.patch.breadthKm,
          };
          return {
            ...pin,
            patch: {
              ...pin.patch,
              bandMode,
              imageUrl: buildPatchImageUrl({
                scene: pin.patch.scene,
                bounds: pin.patch.bounds,
                size,
                bandMode,
              }),
            },
          };
        }),
      );
    },
    [],
  );

  const handleDownloadPng = useCallback(
    async (pinId: string) => {
      const target = pinsRef.current.find((p) => p.id === pinId);
      if (!target || !target.patch) return;
      try {
        showToast(`Preparing PNG for ${target.label}...`);
        const res = await downloadPatchAsPng(target);
        setPngResult(res);
        showToast(`PNG ready: ${res.filename}`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'PNG download failed.');
      }
    },
    [showToast],
  );

  const comparePin = useMemo(
    () => pins.find((p) => p.id === comparePinId) || null,
    [pins, comparePinId],
  );

  const timelapsePin = useMemo(
    () => pins.find((p) => p.id === timelapsePinId) || null,
    [pins, timelapsePinId],
  );

  const timelapseScenes = useMemo(() => {
    if (!timelapsePin?.availableScenes) return [];
    return [...timelapsePin.availableScenes].sort((a, b) =>
      a.datetime.localeCompare(b.datetime),
    );
  }, [timelapsePin]);

  const handleOpenTimelapse = useCallback((pinId: string) => {
    const target = pinsRef.current.find((p) => p.id === pinId);
    if (!target?.availableScenes || target.availableScenes.length < 2) return;
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setSidebarCollapsed(true);
    }
    setTimelapsePinId(pinId);
    setTimelapseFrameIdx(0);
    setTimelapsePlaying(true);
    const sorted = [...target.availableScenes].sort((a, b) =>
      a.datetime.localeCompare(b.datetime),
    );
    handleSelectPinScene(pinId, sorted[0]);
  }, [handleSelectPinScene]);

  // Preload time-lapse frames & auto-advance cleanly
  useEffect(() => {
    if (!timelapsePin || !timelapsePin.patch || timelapseScenes.length < 2) return;
    const size = {
      lengthKm: timelapsePin.patch.lengthKm,
      breadthKm: timelapsePin.patch.breadthKm,
    };
    const nextIdx = (timelapseFrameIdx + 1) % timelapseScenes.length;
    const preload = new Image();
    preload.src = buildPatchImageUrl({
      scene: timelapseScenes[nextIdx],
      bounds: timelapsePin.patch.bounds,
      size,
      bandMode: timelapsePin.patch.bandMode,
    });
  }, [timelapsePin, timelapseScenes, timelapseFrameIdx]);

  useEffect(() => {
    if (!timelapsePlaying || !timelapsePinId || timelapseScenes.length < 2) return;
    const intervalMs = Math.round(1400 / timelapseSpeed);
    const timer = window.setInterval(() => {
      setTimelapseFrameIdx((prev) => {
        const next = (prev + 1) % timelapseScenes.length;
        handleSelectPinScene(timelapsePinId, timelapseScenes[next]);
        return next;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [
    timelapsePlaying,
    timelapsePinId,
    timelapseScenes,
    timelapseSpeed,
    handleSelectPinScene,
  ]);

  return (
    <div className="h-dvh w-full flex flex-col bg-[#0B0E17] text-slate-100 overflow-hidden">
      <TopCommandBar
        onNavigate={handleNavigate}
        onShareLink={handleShareLink}
        onOpenExport={() => setExportOpen(true)}
        pinCount={pins.length}
      />

      <main className="relative flex-1 flex min-h-0 overflow-hidden">
        <LayerSidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          layerState={layerState}
          onUpdateLayerState={handleUpdateLayerState}
          patchSettings={patchSettings}
          onUpdatePatchSettings={handleUpdatePatchSettings}
          onApplySizeToAll={handleApplySizeToAll}
          pinMode={toolMode === 'pin'}
          onTogglePinMode={() => {
            setToolMode((m) => (m === 'pin' ? 'pan' : 'pin'));
            if (typeof window !== 'undefined' && window.innerWidth < 768) {
              setSidebarCollapsed(true);
            }
          }}
          pinColor={pinColor}
          onChangePinColor={setPinColor}
          pins={pins}
          loadingPinIds={loadingPinIds}
          batchLoading={batchLoading}
          pinErrors={pinErrors}
          onPinCenter={() => handleAddPinAt(center[0], center[1])}
          onUpdatePinLabel={(id, label) =>
            setPins((prev) => prev.map((p) => (p.id === id ? { ...p, label } : p)))
          }
          onUpdatePinSize={handleUpdatePinSize}
          onFlyToPin={(pin) => {
            setCenter([pin.lat, pin.lng]);
            setZoom((z) => Math.max(z, 13));
            setFlyTrigger((n) => n + 1);
            if (typeof window !== 'undefined' && window.innerWidth < 768) {
              setSidebarCollapsed(true);
            }
          }}
          onDeletePin={(id) => {
            setPins((prev) => prev.filter((p) => p.id !== id));
            if (comparePinId === id) setComparePinId(null);
            if (timelapsePinId === id) {
              setTimelapsePinId(null);
              setTimelapsePlaying(false);
            }
          }}
          onClearAllPins={() => {
            setPins([]);
            setPinErrors({});
            setComparePinId(null);
            setTimelapsePinId(null);
            setTimelapsePlaying(false);
          }}
          onLoadAllPatches={handleLoadAllPatches}
          onLoadPinPatch={handleLoadPinPatch}
          onSelectPinScene={handleSelectPinScene}
          onChangePinBandMode={handleChangePinBandMode}
          onChangePinOpacity={(pinId, opacity) =>
            setPins((prev) =>
              prev.map((p) =>
                p.id === pinId && p.patch
                  ? { ...p, patch: { ...p.patch, opacity } }
                  : p,
              ),
            )
          }
          onTogglePinPatchVisibility={(pinId) =>
            setPins((prev) =>
              prev.map((p) =>
                p.id === pinId && p.patch
                  ? { ...p, patch: { ...p.patch, visible: !p.patch.visible } }
                  : p,
              ),
            )
          }
          onRemovePinPatch={(pinId) =>
            setPins((prev) =>
              prev.map((p) => (p.id === pinId ? { ...p, patch: null } : p)),
            )
          }
          onOpenCompare={(id) => setComparePinId(id)}
          onOpenTimelapse={handleOpenTimelapse}
          onDownloadPng={handleDownloadPng}
          onCopyText={handleCopyText}
        />

        <MapViewport
          center={center}
          zoom={zoom}
          pointerCoords={pointerCoords}
          elevationM={elevationM}
          layerState={layerState}
          patchSettings={patchSettings}
          pins={pins}
          toolMode={toolMode}
          measurePoints={measurePoints}
          draftPolygon={draftPolygon}
          flyTrigger={flyTrigger}
          onViewportChange={(nextCenter, nextZoom) => {
            setCenter(nextCenter);
            setZoom(nextZoom);
          }}
          onPointerMove={setPointerCoords}
          onChangeToolMode={(mode) => {
            setToolMode(mode);
            if (mode !== 'draw-polygon') setDraftPolygon([]);
          }}
          onAddPinAt={(lat, lng) => handleAddPinAt(lat, lng)}
          onAddMeasurePoint={(lat, lng) =>
            setMeasurePoints((prev) => [...prev, [lat, lng]])
          }
          onUndoMeasurePoint={() => setMeasurePoints((prev) => prev.slice(0, -1))}
          onClearMeasure={() => setMeasurePoints([])}
          onAddDraftPolygonPoint={(lat, lng) =>
            setDraftPolygon((prev) => [...prev, [lat, lng]])
          }
          onUndoDraftPolygonPoint={() => setDraftPolygon((prev) => prev.slice(0, -1))}
          onClearDraftPolygon={() => setDraftPolygon([])}
          onFinishDraftPolygon={handleFinishDraftPolygon}
          onMovePin={handleMovePin}
          onDeletePin={(id) => setPins((prev) => prev.filter((p) => p.id !== id))}
          onLoadPinPatch={(id) => handleLoadPinPatch(id)}
          onTogglePinPatchVisibility={(id) =>
            setPins((prev) =>
              prev.map((p) =>
                p.id === id && p.patch
                  ? { ...p, patch: { ...p.patch, visible: !p.patch.visible } }
                  : p,
              ),
            )
          }
          onToggleShowPatches={() =>
            setPatchSettings((prev) => ({
              ...prev,
              showPatches: !prev.showPatches,
            }))
          }
          onToggleShowDateLabels={() =>
            setPatchSettings((prev) => ({
              ...prev,
              showDateLabels: !prev.showDateLabels,
            }))
          }
          onLoadAllPatches={handleLoadAllPatches}
          onDownloadPng={handleDownloadPng}
          onCopyText={handleCopyText}
          onOpenControls={() => setSidebarCollapsed(false)}
        />
      </main>

      {timelapsePin && timelapseScenes.length >= 2 && (
        <TimelapseBar
          pin={timelapsePin}
          sortedScenes={timelapseScenes}
          frameIndex={timelapseFrameIdx}
          playing={timelapsePlaying}
          speed={timelapseSpeed}
          onTogglePlay={() => setTimelapsePlaying((p) => !p)}
          onStep={(delta) => {
            setTimelapsePlaying(false);
            setTimelapseFrameIdx((prev) => {
              const next =
                (prev + delta + timelapseScenes.length) % timelapseScenes.length;
              handleSelectPinScene(timelapsePin.id, timelapseScenes[next]);
              return next;
            });
          }}
          onScrub={(idx) => {
            setTimelapsePlaying(false);
            setTimelapseFrameIdx(idx);
            handleSelectPinScene(timelapsePin.id, timelapseScenes[idx]);
          }}
          onChangeSpeed={setTimelapseSpeed}
          onClose={() => {
            setTimelapsePlaying(false);
            setTimelapsePinId(null);
          }}
        />
      )}

      <CompareSliderModal pin={comparePin} onClose={() => setComparePinId(null)} />

      <PngPreviewModal
        result={pngResult}
        onClose={() => setPngResult(null)}
        onToast={showToast}
      />

      <ExportHtmlModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        center={center}
        zoom={zoom}
        layerState={layerState}
        patchSettings={patchSettings}
        pins={pins}
        onCopySuccess={showToast}
      />

      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-14 left-1/2 -translate-x-1/2 md:left-auto md:translate-x-0 md:bottom-12 md:right-4 z-[1100] max-w-[90vw] px-3.5 py-2 bg-[#111827] border border-cyan-500/60 rounded-lg shadow-xl text-xs font-mono text-slate-100 text-center"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}

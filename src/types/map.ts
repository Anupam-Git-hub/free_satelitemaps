export type BaseLayerId = 'esri-imagery' | 'osm-standard' | 'carto-dark';

export type NasaLayerId =
  | 'VIIRS_SNPP_CorrectedReflectance_TrueColor'
  | 'MODIS_Terra_CorrectedReflectance_TrueColor';

export type StacCollectionId =
  | 'sentinel-2-l2a'
  | 'landsat-c2-l2'
  | 'sentinel-1-rtc'
  | 'hls2-s30'
  | 'hls2-l30'
  | 'modis-09A1-061'
  | 'esa-worldcover'
  | 'cop-dem-glo-30';

export type BandMode =
  | 'true-color'
  | 'false-color-nir'
  | 'swir-urban'
  | 'ndvi'
  | 'ndwi'
  | 'ndbi'
  | 'nbr';

export type SpectralIndexId = 'ndvi' | 'ndwi' | 'ndbi' | 'nbr';

export type MapToolMode = 'pan' | 'pin' | 'measure' | 'draw-polygon';

export interface StacScene {
  id: string;
  collection: StacCollectionId;
  datetime: string;
  cloudCover: number;
  platform: string;
  sunElevation?: number;
  bbox: [number, number, number, number];
  previewUrl?: string;
  tilejsonUrl?: string;
}

export interface PatchDimensions {
  /** North–South size in kilometers */
  lengthKm: number;
  /** East–West size in kilometers */
  breadthKm: number;
}

export interface PatchBounds {
  minLat: number;
  minLng: number;
  maxLat: number;
  maxLng: number;
}

export interface PinPatchData {
  scene: StacScene;
  bandMode: BandMode;
  imageUrl: string;
  bounds: PatchBounds;
  lengthKm: number;
  breadthKm: number;
  opacity: number;
  visible: boolean;
}

export interface SessionPin {
  id: string;
  label: string;
  lat: number;
  lng: number;
  color: string;
  createdAt: string;
  /** Optional custom polygon vertices ([lat, lng][]) when drawn using the Draw Area tool. */
  polygon?: Array<[number, number]>;
  /** Optional override for this pin's patch dimensions (km). Falls back to global patchSize. */
  customSize?: PatchDimensions;
  /** Distinct cropped satellite patch bound exclusively to this marked position. */
  patch?: PinPatchData | null;
  /** Available recent scenes fetched for this specific pin position so dates can be inspected/switched. */
  availableScenes?: StacScene[];
}

export interface SearchPlaceResult {
  placeId: string;
  displayName: string;
  lat: number;
  lng: number;
  type: string;
}

export interface LayerState {
  baseLayer: BaseLayerId;
  osmOverlayEnabled: boolean;
  osmOverlayOpacity: number;
  nasaEnabled: boolean;
  nasaLayer: NasaLayerId;
  nasaDate: string;
  nasaOpacity: number;
}

export interface PatchDisplaySettings {
  patchSize: PatchDimensions;
  collection: StacCollectionId;
  maxCloudCover: number;
  lookbackDays: number;
  dateFilterMode: 'recent' | 'range';
  dateFrom: string;
  dateTo: string;
  showPatches: boolean;
  showDateLabels: boolean;
  showFootprints: boolean;
  defaultBandMode: BandMode;
  defaultOpacity: number;
}

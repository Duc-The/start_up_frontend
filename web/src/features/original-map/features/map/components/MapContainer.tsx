import { markerRecord } from '@/features/original-integration/api/compatibilityFetch';
import { api, params } from '@/services/httpClient';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MAP4D_CONFIG } from '@original-map/config/map.config';
import { loadMap4dSDK } from '@original-map/utils/map.helper';
import { type POIData } from '@original-map/services/supabase/poi.service';
import { resolvePoiStyle } from '../config/mapCategoryConfig';

// Exact cap on how many tier-1 (marker_url) POIs render on screen at
// once, by zoom — interpolated linearly between anchors so it ramps up
// smoothly instead of jumping. Unlike the backend's tier 2/3 cap (which
// only sees one tile at a time via POIOverlay), this effect fetches every
// tile in the current viewport itself, so it can slice to this number
// exactly rather than approximate it.
const TIER1_TOTAL_CAP_ANCHORS: Array<{ zoom: number; total: number }> = [
  { zoom: 0, total: 9 },
  { zoom: 10, total: 12 },
  { zoom: 12, total: 15 },
  { zoom: 14, total: 18 },
  { zoom: 16, total: 21 },
  { zoom: 18, total: 24 }
];

function getTier1TotalCap(zoom: number): number {
  const anchors = TIER1_TOTAL_CAP_ANCHORS;
  if (zoom <= anchors[0].zoom) return anchors[0].total;
  for (let i = 1; i < anchors.length; i++) {
    const prev = anchors[i - 1];
    const curr = anchors[i];
    if (zoom <= curr.zoom) {
      const t = (zoom - prev.zoom) / (curr.zoom - prev.zoom);
      return Math.round(prev.total + t * (curr.total - prev.total));
    }
  }
  return anchors[anchors.length - 1].total;
}

export interface MapCoordinate {
  lat: number;
  lng: number;
}

// Search-listing hover marker: a bright red bouncing teardrop, created only
// while a listing row is hovered. At rest, every result — regardless of
// whether it has a DB icon (icon-url / map4d-type) or not — uses the SDK's
// own plain default Marker (no custom iconView), so the two states are
// visually distinct: muted default pin at rest, bright bouncing pin on hover.
const SEARCH_PIN_ANCHOR = { x: 0.5, y: 1.0 };

function buildBouncePinIconView(): string {
  return `
    <div class="dnp-bounce-marker" style="display: flex; flex-direction: column; align-items: center; width: 28px; height: 36px;">
      <svg width="28" height="36" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M14 0C6.27 0 0 6.27 0 14C0 24.5 14 36 14 36C14 36 28 24.5 28 14C28 6.27 21.73 0 14 0ZM14 19C11.24 19 9 16.76 9 14C9 11.24 11.24 9 14 9C16.76 9 19 11.24 19 14C19 16.76 16.76 19 14 19Z" fill="#ef4444" stroke="#FFFFFF" stroke-width="2"/>
      </svg>
    </div>
  `;
}

/** How a search-listing item's marker should render — resolved against the
 * app's own curated DB POI styling (see resolveListingMarkerStyle.ts). */
export type ListingMarkerStyle =
  | { kind: 'icon-url'; icon: string; color?: string }
  | { kind: 'map4d-type'; type: string; color?: string }
  | { kind: 'none' };

/** One search-result row, enriched with its resolved DB marker style. */
export interface ListingSearchMarker {
  id: string;
  title: string;
  lat: number;
  lng: number;
  style: ListingMarkerStyle;
}

export interface MapContainerProps {
  center?: MapCoordinate;
  zoom?: number;
  minZoom?: number;
  maxZoom?: number;
  markerPosition?: MapCoordinate | null;
  clickMarker?: MapCoordinate | null;
  routePath?: MapCoordinate[] | null;
  originMarker?: MapCoordinate | null;
  destinationMarker?: MapCoordinate | null;
  onPoiClick?: (poi: POIData) => void;
  onMapReady?: (map: any) => void;
  onMapClick?: (latLng: MapCoordinate) => void;
  onCameraMove?: (camera: any) => void;
  onZoomChanged?: (zoom: number) => void;
  onBuiltInPoiClick?: (poi: any) => void;
  onPlaceClick?: (place: any) => void;
  onMapEvent?: (eventName: string, args: any) => void;
  /** Called when the browser Geolocation API reports the user's position. */
  onGeolocate?: (coords: MapCoordinate) => void;
  className?: string;
  style?: React.CSSProperties;
  /**
   * Temporary search-result markers — one per place returned by the latest
   * Place Search. Replaced atomically whenever a new search completes.
   * Pass an empty array (or omit) to remove all search-result markers.
   */
  searchResultMarkers?: ListingSearchMarker[];
  /**
   * The id (from ListingSearchMarker) of the search-listing row currently
   * hovered by the mouse, or null/undefined for none. Drives the bounce
   * highlight marker and temporarily hides the row's normal icon.
   */
  hoveredMarkerId?: string | null;
  /**
   * The id (from ListingSearchMarker) of the search-listing row the user has
   * clicked into (detail view open), or null/undefined for none. While set,
   * every other listing pin is hidden and only this one bounces — cleared
   * (all listing pins restored) when the user goes back to the listing.
   */
  selectedListingMarkerId?: string | null;
  /**
   * Restricts which database POIs the POIOverlay fetches/renders.
   * Omitted -> no filtering (all POIs shown). Provided with both flags
   * false -> no POI/OCOP markers are shown at all.
   */
  activeFilters?: { place: boolean; ocop: boolean };
}

export const MapContainer: React.FC<MapContainerProps> = ({
  center = { lat: 16.0544, lng: 108.2022 }, // Default Da Nang Coordinates
  zoom = 12,
  minZoom = 2,
  maxZoom = 22,
  markerPosition = null,
  clickMarker = null,
  routePath = null,
  originMarker = null,
  destinationMarker = null,
  onPoiClick,
  onMapReady,
  onMapClick,
  onCameraMove,
  onZoomChanged,
  onBuiltInPoiClick,
  onPlaceClick,
  onMapEvent,
  className,
  style,
  searchResultMarkers,
  hoveredMarkerId = null,
  selectedListingMarkerId = null,
  activeFilters,
  onGeolocate,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [mapInstance, setMapInstance] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const markerRef = useRef<any>(null);
  const clickMarkerRef = useRef<any>(null);
  const routePolylineRef = useRef<any>(null);
  const originMarkerRef = useRef<any>(null);
  const destinationMarkerRef = useRef<any>(null);
  // Tier 2/3 POIs (no custom category icon_url) go through POIOverlay,
  // which renders `type`-styled POIs via the SDK's own internal vector
  // style pipeline — this is what gives each POI type its native Map4D
  // color; a manually-created POI object with the same `type` falls back
  // to a hardcoded red instead, since it bypasses that pipeline.
  const poiOverlayRef = useRef<any>(null);
  // Search-result markers — temporary, one plain red pin per place returned
  // by the latest Place Search, keyed by listing id.
  const searchResultMarkerRefs = useRef<Map<string, any>>(new Map());
  // ids (from the current searchResultMarkers) whose style is 'icon-url' —
  // their ambient Tier-1 dbPoisRef icon is kept hidden for as long as the
  // listing is showing them, so only the plain red pin is visible for that
  // spot. Consulted by the Tier-1 tile-fetch effect below too, so a marker
  // that only loads *after* the listing already opened also gets hidden.
  const activeIconUrlIdsRef = useRef<Set<string>>(new Set());
  // ids (from the current searchResultMarkers) whose style is NOT 'icon-url'
  // — i.e. 'map4d-type' (native SDK type/color) or 'none' (POIOverlay still
  // renders these with its own generic default pin even with no type/color
  // set). Excluded from POIOverlay's parsed data (see parserData below) so
  // no ambient icon ever renders underneath while the listing shows these as
  // a plain red pin instead.
  const activeOverlayIdsRef = useRef<Set<string>>(new Set());
  // The temporary bouncing marker shown while a listing row is hovered —
  // created fresh on hover-enter, torn down on hover-leave/change.
  const hoverBounceMarkerRef = useRef<any>(null);
  const hoveredMarkerIdRef = useRef<string | null>(null);
  // The persistent bouncing marker shown for the selected (detail-view)
  // listing row — created on selection, torn down when back to listing.
  const selectionBounceMarkerRef = useRef<any>(null);
  // watchPosition id for GPS tracking — only ever started from an explicit
  // click on the SDK's Location Control Button (see the click listener
  // wired up right after map creation below). Must stay null until that
  // click happens: starting it eagerly (e.g. as soon as the map/permission
  // is ready) would let an already-granted browser permission silently
  // activate the Place Search GPS context with no user interaction at all.
  const gpsWatchIdRef = useRef<number | null>(null);

  // Tier 1 POIs (custom category icon_url) can't go through POIOverlay —
  // it ignores external image URLs — so these are standalone map4d.POI
  // objects we create and track ourselves, keyed by poi.id, diffed against
  // the visible tile range on every `idle` event so stale ones actually get
  // removed (the original bug: they used to leak forever across pans/zooms).
  const dbPoisRef = useRef<Map<string, any>>(new Map());

  const onPoiClickRef = useRef(onPoiClick);
  const onBuiltInPoiClickRef = useRef(onBuiltInPoiClick);
  const onPlaceClickRef = useRef(onPlaceClick);
  const onMapEventRef = useRef(onMapEvent);
  const onGeolocateRef = useRef(onGeolocate);
  // The 'cameraChanging' SDK listener (below) is bound exactly once, inside
  // the map-init effect, which never re-runs once mapInstance is set. Without
  // ref indirection it would permanently close over the onCameraMove/
  // onZoomChanged function references from that one render — in App.tsx,
  // handleCameraMove closes over App's mapInstance state, which is still
  // null at that point, so every subsequent camera change would silently
  // no-op and mapBounds would freeze at its initial seed value instead of
  // tracking the real current viewport. Same ref pattern as the callbacks above.
  const onCameraMoveRef = useRef(onCameraMove);
  const onZoomChangedRef = useRef(onZoomChanged);

  const markerPositionRef = useRef(markerPosition);
  useEffect(() => {
    markerPositionRef.current = markerPosition;
  }, [markerPosition]);

  // Keep callback refs updated to prevent marker/POI recreations
  useEffect(() => {
    onPoiClickRef.current = onPoiClick;
  }, [onPoiClick]);

  useEffect(() => {
    onBuiltInPoiClickRef.current = onBuiltInPoiClick;
  }, [onBuiltInPoiClick]);

  useEffect(() => {
    onPlaceClickRef.current = onPlaceClick;
  }, [onPlaceClick]);

  useEffect(() => {
    onMapEventRef.current = onMapEvent;
  }, [onMapEvent]);

  useEffect(() => {
    onGeolocateRef.current = onGeolocate;
  }, [onGeolocate]);

  useEffect(() => {
    onCameraMoveRef.current = onCameraMove;
  }, [onCameraMove]);

  useEffect(() => {
    onZoomChangedRef.current = onZoomChanged;
  }, [onZoomChanged]);

  // Initialize SDK
  useEffect(() => {
    loadMap4dSDK(MAP4D_CONFIG.mapApiKey, MAP4D_CONFIG.sdkVersion)
      .then(() => {
        if ((window as any).map4d && !(window as any).map4d.Size) {
          (window as any).map4d.Size = function (this: any, width: number, height: number) {
            this.width = width;
            this.height = height;
          };
        }
        setLoading(false);
      })
      .catch((err) => {
        console.warn('Map4D Web SDK failed to load with mapApiKey, retrying with apiSecretKey...', err);
        // Fallback retry using verified apiSecretKey
        loadMap4dSDK(MAP4D_CONFIG.apiSecretKey, MAP4D_CONFIG.sdkVersion)
          .then(() => {
            if ((window as any).map4d && !(window as any).map4d.Size) {
              (window as any).map4d.Size = function (this: any, width: number, height: number) {
                this.width = width;
                this.height = height;
              };
            }
            setLoading(false);
          })
          .catch((retryErr) => {
            setError(retryErr.message || 'Failed to load Map4D SDK.');
            setLoading(false);
          });
      });
  }, []);

  // Initialize Map Instance once SDK is loaded and container is ready
  useEffect(() => {
    if (loading || error || !containerRef.current || mapInstance) {
      return;
    }

    try {
      // Map4D Map initialization options
      const mapOptions = {
        center: new (window as any).map4d.LatLng(center.lat, center.lng),
        zoom: zoom,
        minZoom: minZoom,
        maxZoom: maxZoom,
        controls: true,
        geolocate: true,
        controlOptions: (window as any).map4d.ControlOptions.BOTTOM_RIGHT,
      };

      const map = new (window as any).map4d.Map(containerRef.current, mapOptions);
      (window as any).map = map;
      setMapInstance(map);

      // Keep Map4D's own base POIs (parks, hospitals, schools, cafés…) so the map reads like a
      // normal city map; OCOP places are drawn on top by our overlay, and a click on a base POI
      // goes to onBuiltInPoiClick.
      map.setPOIsEnabled(true);

      // Wire the SDK's own Location Control Button ("My Location", rendered
      // as `a.mf-location` by the geolocate:true map option) to the app's
      // GPS state. The button already re-centers the camera internally via
      // the SDK's own geolocation call; this listener additionally starts
      // OUR watchPosition — but only from this explicit click, never
      // automatically — so Current user location becomes available to
      // Place Search only once the user has actually pressed this button.
      // The control node is built synchronously inside `new map4d.Map()`,
      // but poll briefly as a safety net in case that ever changes.
      let geoButtonAttempts = 0;
      const attachGeolocateButtonListener = () => {
        const geoButton = containerRef.current?.querySelector('a.mf-location') as HTMLElement | null;
        if (!geoButton) {
          if (++geoButtonAttempts < 20) requestAnimationFrame(attachGeolocateButtonListener);
          return;
        }
        if (!navigator.geolocation) return;

        let lastLat = 0;
        let lastLng = 0;
        geoButton.addEventListener('click', () => {
          if (gpsWatchIdRef.current !== null) return; // already watching from a previous click

          gpsWatchIdRef.current = navigator.geolocation.watchPosition(
            (position) => {
              const lat = position.coords.latitude;
              const lng = position.coords.longitude;
              // Only fire callback when position actually changes (> ~1 m)
              if (Math.abs(lat - lastLat) > 0.00001 || Math.abs(lng - lastLng) > 0.00001) {
                lastLat = lat;
                lastLng = lng;
                console.log('[MapContainer] GPS position obtained:', lat, lng);
                if (onGeolocateRef.current) {
                  onGeolocateRef.current({ lat, lng });
                }
              }
            },
            (geoErr) => {
              console.warn('[MapContainer] GPS watchPosition error:', geoErr.message);
            },
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
          );
        });
      };
      attachGeolocateButtonListener();

      // Trigger callback with map instance
      if (onMapReady) {
        onMapReady(map);
      }

      // Register a single unified map-level click listener for all interactive target types
      map.addListener('click', (args: any) => {
        console.log('[Map Event - Unified Click] Click arguments received:', args);

        // 1. Check if a custom Database POI was clicked
        if (args && args.poi) {
          const clickedPoi = args.poi;
          const dbPoi = typeof clickedPoi.getUserData === 'function' ? clickedPoi.getUserData() : null;

          if (dbPoi) {
            console.log('[Map Event] Custom Database POI clicked:', dbPoi.id, dbPoi.name);
            if (onPoiClickRef.current) {
              onPoiClickRef.current({
                id: dbPoi.id,
                name: dbPoi.name || '',
                name_en: dbPoi.name_en || null,
                poi_type: dbPoi.poi_type || 'TOURISM',
                lat: Number(dbPoi.lat),
                lng: Number(dbPoi.lng),
                dia_chi: dbPoi.dia_chi || null
              });
            }
            return;
          } else if (clickedPoi.id && typeof clickedPoi.id === 'string' && clickedPoi.id.startsWith('database-poi-')) {
            // POIOverlay-rendered POI (tier 2/3) — these are the SDK's own
            // internal objects, not ours, so there's no getUserData(). The
            // fields below were embedded in the item we handed to
            // POIOverlay's parserData, and come back on the click payload.
            const dbId = clickedPoi.id.replace('database-poi-', '');
            const poiName = clickedPoi.title || (typeof clickedPoi.getTitle === 'function' ? clickedPoi.getTitle() : '') || clickedPoi.name || '';
            const rawLat = clickedPoi.position?.lat ?? (typeof clickedPoi.getPosition === 'function' ? (typeof clickedPoi.getPosition().lat === 'function' ? clickedPoi.getPosition().lat() : clickedPoi.getPosition().lat) : args.location?.lat);
            const rawLng = clickedPoi.position?.lng ?? (typeof clickedPoi.getPosition === 'function' ? (typeof clickedPoi.getPosition().lng === 'function' ? clickedPoi.getPosition().lng() : clickedPoi.getPosition().lng) : args.location?.lng);

            console.log('[Map Event] POIOverlay Database POI clicked:', dbId, poiName);
            if (onPoiClickRef.current) {
              onPoiClickRef.current({
                id: dbId,
                name: poiName,
                name_en: clickedPoi.name_en || null,
                poi_type: clickedPoi.poi_type || 'TOURISM',
                lat: Number(rawLat ?? 0),
                lng: Number(rawLng ?? 0),
                dia_chi: clickedPoi.dia_chi || null
              });
            }
            return;
          } else {
            const poiName = clickedPoi.name || clickedPoi.title || (typeof clickedPoi.getTitle === 'function' ? clickedPoi.getTitle() : '') || '';
            const rawLat = clickedPoi.location?.lat ?? clickedPoi.position?.lat ?? (typeof clickedPoi.getPosition === 'function' ? (typeof clickedPoi.getPosition().lat === 'function' ? clickedPoi.getPosition().lat() : clickedPoi.getPosition().lat) : args.location?.lat);
            const rawLng = clickedPoi.location?.lng ?? clickedPoi.position?.lng ?? (typeof clickedPoi.getPosition === 'function' ? (typeof clickedPoi.getPosition().lng === 'function' ? clickedPoi.getPosition().lng() : clickedPoi.getPosition().lng) : args.location?.lng);

            const poiLat = rawLat ?? 0;
            const poiLng = rawLng ?? 0;

            console.log('[Map Event] Built-in base POI clicked:', poiName);
            if (onBuiltInPoiClickRef.current) {
              const projection = typeof map.getProjection === 'function' ? map.getProjection() : (map.projection || null);
              let pixel = { x: 0, y: 0 };
              if (projection && args.location) {
                const screenPt = projection.fromLatLngToScreen(args.location);
                if (screenPt) {
                  pixel = { x: screenPt.x, y: screenPt.y };
                }
              } else if (args.pixel) {
                pixel = args.pixel;
              }
              onBuiltInPoiClickRef.current({
                id: clickedPoi.id || '',
                name: poiName,
                type: clickedPoi.type || 'POI',
                lat: Number(poiLat),
                lng: Number(poiLng),
                pixel,
                metadata: clickedPoi
              });
            }
            return;
          }
        }

        // 2. Check if a Place was clicked
        if (args && args.place) {
          const place = args.place;
          console.log('[Map Event] Place clicked:', place.name);

          if (onPlaceClickRef.current) {
            onPlaceClickRef.current({
              id: place.id || '',
              name: place.name || '',
              lat: place.location ? place.location.lat : 0,
              lng: place.location ? place.location.lng : 0,
              metadata: place
            });
          }
          return;
        }

        // 3. Fallback to general blank map canvas click
        if (args && args.location && onMapClick) {
          onMapClick({
            lat: args.location.lat,
            lng: args.location.lng,
          });
        }
      }, { marker: true, mappoi: true, place: true, poi: true });

      // Helper to register general Map events safely
      const bindMapEvent = (eventName: string, sdkEventName: string) => {
        try {
          map.addListener(sdkEventName, (args: any) => {
            console.log(`[Map Event - SDK: ${sdkEventName}] ${eventName} triggered`, args);
            if (onMapEventRef.current) {
              onMapEventRef.current(eventName, args);
            }
          });
        } catch (e) {
          console.warn(`Failed to bind map general event ${sdkEventName}:`, e);
        }
      };

      // Register only supported general map interaction events
      bindMapEvent('click', 'click');
      bindMapEvent('hover', 'hover');
      bindMapEvent('drag', 'drag');

      // Map4D SDK 2.6 uses cameraChanging event for both panning and zooming
      // updates. This listener is registered once (this effect never re-runs
      // after mapInstance is set), so it must read callbacks through refs —
      // see onCameraMoveRef/onZoomChangedRef above — rather than closing
      // over the onCameraMove/onZoomChanged prop values directly.
      map.addListener('cameraChanging', () => {
        const camera = map.getCamera();
        const currentZoom = camera.getZoom();
        if (onCameraMoveRef.current) {
          onCameraMoveRef.current(camera);
        }
        if (onZoomChangedRef.current) {
          onZoomChangedRef.current(currentZoom);
        }
      });

    } catch (err: any) {
      console.error('Failed to initialize Map4D map:', err);
      setError('Error initializing Map4D instance.');
    }

    // Cleanup listeners or map instances if needed
    return () => {
      // Map4D listeners do not require explicit cleanup if the container DOM is deleted
      if (gpsWatchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
        gpsWatchIdRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, error, mapInstance]);

  // A stable key that changes only when the *set* of currently-listed
  // non-'icon-url' ids actually changes — used to force the POIOverlay
  // effect below to recreate the overlay (and so re-fetch/re-parse every
  // visible tile) whenever a search opens/closes or its results change,
  // since an already-fetched tile won't otherwise be re-parsed just because
  // activeOverlayIdsRef's contents changed.
  const activeOverlayIdsKey = useMemo(
    () =>
      (searchResultMarkers || [])
        .filter((r) => r.style.kind !== 'icon-url')
        .map((r) => r.id)
        .sort()
        .join(','),
    [searchResultMarkers],
  );

  // Use the current viewport API once per camera idle, rather than the old tile server.
  useEffect(() => {
    if (!mapInstance || (activeFilters && !activeFilters.place && !activeFilters.ocop)) return;
    let controller: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      controller?.abort();
      timer = setTimeout(async () => {
        controller = new AbortController();
        const signal = controller.signal;
        const b = mapInstance.getBounds();
        const ne = b.getNortheast(), sw = b.getSouthwest();
        try {
          const result = await api<{ items: any[] }>("/pois/map?" + params({
            minLat: sw.lat, maxLat: ne.lat, minLng: sw.lng, maxLng: ne.lng, size: 100,
          }), { signal });
          if (signal.aborted) return;
          dbPoisRef.current.forEach(p => p.setMap(null));
          dbPoisRef.current.clear();
          const cap = getTier1TotalCap(Math.floor(mapInstance.getCamera().getZoom()));
          result.items.map(markerRecord).filter(p => {
            const isPlace = p.poi_type === 'TOURISM';
            return (!activeFilters || (isPlace ? activeFilters.place : activeFilters.ocop)) && !activeOverlayIdsRef.current.has(p.id);
          }).slice(0, cap).forEach(poi => {
            const style = resolvePoiStyle(poi);
            const item = new (window as any).map4d.POI({
              position: { lat: poi.lat, lng: poi.lng }, title: poi.name,
              ...(style.icon ? { icon: style.icon } : { type: style.type }),
              color: style.color, visible: true, anchor: { x: 0.5, y: 1 },
            });
            item.setUserData(poi);
            item.setMap(mapInstance);
            dbPoisRef.current.set(poi.id, item);
          });
        } catch (error) {
          if (!signal.aborted) console.error('Không thể tải địa điểm trên bản đồ', error);
        }
      }, 160);
    };
    const listener = mapInstance.addListener('idle', refresh);
    refresh();
    return () => {
      clearTimeout(timer);
      controller?.abort();
      listener.remove();
      dbPoisRef.current.forEach(p => p.setMap(null));
      dbPoisRef.current.clear();
    };
  }, [mapInstance, activeFilters?.place, activeFilters?.ocop, activeOverlayIdsKey]);

  // Synchronize dynamic center and zoom properties together with smooth camera transition
  useEffect(() => {
    if (!mapInstance) return;

    const camera = mapInstance.getCamera();
    const currentCenter = camera.getTarget();
    const currentZoom = camera.getZoom();

    const centerChanged = center && (currentCenter.lat !== center.lat || currentCenter.lng !== center.lng);
    const zoomChanged = zoom !== undefined && currentZoom !== zoom;

    if (centerChanged || zoomChanged) {
      const targetLatLng = center
        ? new (window as any).map4d.LatLng(center.lat, center.lng)
        : camera.getTarget();

      const targetZoom = zoom !== undefined ? zoom : currentZoom;

      const newCamera = new (window as any).map4d.CameraPosition(
        targetLatLng,
        camera.getTilt(),
        camera.getBearing(),
        targetZoom
      );

      mapInstance.moveCamera(newCamera, { animate: true });
    }
  }, [center, zoom, mapInstance]);

  // Synchronize dynamic marker position
  useEffect(() => {
    if (!mapInstance) return;

    // Clear previous marker reference
    if (markerRef.current) {
      markerRef.current.setMap(null);
      markerRef.current = null;
    }

    if (markerPosition) {
      try {
        const marker = new (window as any).map4d.Marker({
          position: new (window as any).map4d.LatLng(markerPosition.lat, markerPosition.lng),
          title: 'Search Result',
          visible: true,
        });
        marker.setMap(mapInstance);
        markerRef.current = marker;
      } catch (err) {
        console.error('Failed to create Map4D Marker:', err);
      }
    }
  }, [markerPosition, mapInstance]);

  // Synchronize click marker position
  useEffect(() => {
    if (!mapInstance) return;

    // Clear previous click marker reference
    if (clickMarkerRef.current) {
      clickMarkerRef.current.setMap(null);
      clickMarkerRef.current = null;
    }

    if (clickMarker) {
      try {
        const marker = new (window as any).map4d.Marker({
          position: new (window as any).map4d.LatLng(clickMarker.lat, clickMarker.lng),
          title: 'Clicked Location',
          visible: true,
          iconView: `
            <div style="display: flex; flex-direction: column; align-items: center; width: 28px; height: 36px;">
              <svg width="28" height="36" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M14 0C6.27 0 0 6.27 0 14C0 24.5 14 36 14 36C14 36 28 24.5 28 14C28 6.27 21.73 0 14 0ZM14 19C11.24 19 9 16.76 9 14C9 11.24 11.24 9 14 9C16.76 9 19 11.24 19 14C19 16.76 16.76 19 14 19Z" fill="#6B7280" stroke="#FFFFFF" stroke-width="2"/>
              </svg>
            </div>
          `,
          anchor: { x: 0.5, y: 1.0 }
        });
        marker.setMap(mapInstance);
        clickMarkerRef.current = marker;
      } catch (err) {
        console.error('Failed to create Map4D Click Marker:', err);
      }
    }
  }, [clickMarker, mapInstance]);

  // Synchronize routing path (polyline) and bounds fitting
  useEffect(() => {
    if (!mapInstance) return;

    // 1. Clear previous polyline
    if (routePolylineRef.current) {
      routePolylineRef.current.setMap(null);
      routePolylineRef.current = null;
    }

    // 2. Clear previous origin/destination markers
    if (originMarkerRef.current) {
      originMarkerRef.current.setMap(null);
      originMarkerRef.current = null;
    }
    if (destinationMarkerRef.current) {
      destinationMarkerRef.current.setMap(null);
      destinationMarkerRef.current = null;
    }

    // 3. Draw new route if provided
    if (routePath && routePath.length > 0) {
      try {
        // Draw route polyline
        const pathLatLngs = routePath.map(
          (coord) => new (window as any).map4d.LatLng(coord.lat, coord.lng)
        );

        const polyline = new (window as any).map4d.Polyline({
          path: pathLatLngs,
          strokeColor: '#3b82f6', // Premium blue color
          strokeWidth: 6,
          strokeOpacity: 0.85,
        });

        polyline.setMap(mapInstance);
        routePolylineRef.current = polyline;

        // Draw origin marker
        if (originMarker) {
          const startMarker = new (window as any).map4d.Marker({
            position: new (window as any).map4d.LatLng(originMarker.lat, originMarker.lng),
            title: 'Origin',
            visible: true,
            iconView: `
              <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; width: 24px; height: 24px;">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <circle cx="12" cy="12" r="10" fill="#FFFFFF" stroke="#3b82f6" stroke-width="3" style="filter: drop-shadow(0px 2px 4px rgba(0, 0, 0, 0.25));"/>
                  <circle cx="12" cy="12" r="5" fill="#3b82f6"/>
                </svg>
              </div>
            `,
            anchor: { x: 0.5, y: 0.5 }
          });
          startMarker.setMap(mapInstance);
          originMarkerRef.current = startMarker;
        }

        // Draw destination marker
        if (destinationMarker) {
          const endMarker = new (window as any).map4d.Marker({
            position: new (window as any).map4d.LatLng(destinationMarker.lat, destinationMarker.lng),
            title: 'Destination',
            visible: true,
            iconView: `
              <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; width: 24px; height: 24px;">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <circle cx="12" cy="12" r="10" fill="#FFFFFF" stroke="#ef4444" stroke-width="3" style="filter: drop-shadow(0px 2px 4px rgba(0, 0, 0, 0.25));"/>
                  <circle cx="12" cy="12" r="5" fill="#ef4444"/>
                </svg>
              </div>
            `,
            anchor: { x: 0.5, y: 0.5 }
          });
          endMarker.setMap(mapInstance);
          destinationMarkerRef.current = endMarker;
        }

        // Fit Bounds to cover the complete route path
        const bounds = new (window as any).map4d.LatLngBounds();
        routePath.forEach((coord) => {
          bounds.extend(new (window as any).map4d.LatLng(coord.lat, coord.lng));
        });

        mapInstance.fitBounds(bounds);

      } catch (err) {
        console.error('Failed to draw Route Polyline and fit camera bounds:', err);
      }
    }
  }, [routePath, originMarker, destinationMarker, mapInstance]);

  // Synchronize temporary search-result markers.
  // When a new search completes, searchResultMarkers is replaced atomically:
  // every result — regardless of DB match (icon-url / map4d-type / none) —
  // gets the exact same plain red pin (no tinting, no original icon shape).
  // For 'icon-url' results, the ambient Tier-1 dbPoisRef icon at that spot
  // is additionally hidden for as long as the listing is open, so only the
  // plain pin shows. Passes an empty array to clear everything (e.g. on
  // clear or no results).
  useEffect(() => {
    if (!mapInstance) return;

    // 1. Restore any Tier-1 icons hidden for the previous search, then
    //    remove that search's pins. (Non-icon-url ambient icons don't need
    //    restoring here — the POIOverlay-recreation effect handles that by
    //    re-fetching/re-parsing tiles once activeOverlayIdsRef changes.)
    activeIconUrlIdsRef.current.forEach((id) => {
      const dbPoi = dbPoisRef.current.get(id);
      if (dbPoi && typeof dbPoi.setVisible === 'function') dbPoi.setVisible(true);
    });
    activeIconUrlIdsRef.current = new Set();

    searchResultMarkerRefs.current.forEach((marker) => {
      try { marker.setMap(null); } catch { /* ignore */ }
    });
    searchResultMarkerRefs.current = new Map();

    // 2. Create new pins only for results with valid coordinates.
    if (!searchResultMarkers || searchResultMarkers.length === 0) {
      activeOverlayIdsRef.current = new Set();
      return;
    }

    const newActiveIconUrlIds = new Set<string>();
    const newActiveOverlayIds = new Set<string>();
    const created = new Map<string, any>();

    searchResultMarkers.forEach((result) => {
      if (
        result == null ||
        typeof result.lat !== 'number' ||
        typeof result.lng !== 'number' ||
        !isFinite(result.lat) ||
        !isFinite(result.lng)
      ) {
        return; // Skip results without valid coordinates.
      }

      if (result.style.kind === 'icon-url') {
        newActiveIconUrlIds.add(result.id);
        const dbPoi = dbPoisRef.current.get(result.id);
        if (dbPoi && typeof dbPoi.setVisible === 'function') dbPoi.setVisible(false);
      } else {
        // 'map4d-type' or 'none' — POIOverlay renders either with its own
        // icon (native type/color, or a generic default pin with neither).
        newActiveOverlayIds.add(result.id);
      }

      try {
        // Keep the branded OCOP icon and green place label for search results too.
        const marker = result.style.kind === 'icon-url'
          ? new (window as any).map4d.POI({
              position: { lat: result.lat, lng: result.lng }, title: result.title,
              icon: result.style.icon, color: result.style.color || '#32b967',
              visible: true, anchor: { x: 0.5, y: 1 },
            })
          : new (window as any).map4d.Marker({
              position: new (window as any).map4d.LatLng(result.lat, result.lng),
              visible: true,
            });
        if (result.style.kind === 'icon-url') {
          marker.setUserData({ id: result.id, name: result.title, lat: result.lat, lng: result.lng, poi_type: 'OCOP_STORE' });
        }
        marker.setMap(mapInstance);
        // If this exact row is the one currently hovered (e.g. the listing
        // was replaced while the mouse never left that row), keep it hidden
        // — the hover effect below (re)creates the bounce marker for it.
        if (hoveredMarkerIdRef.current === result.id && typeof marker.setVisible === 'function') {
          marker.setVisible(false);
        }
        created.set(result.id, marker);
      } catch (err) {
        console.error('[MapContainer] Failed to create search-result marker:', err);
      }
    });

    activeIconUrlIdsRef.current = newActiveIconUrlIds;
    activeOverlayIdsRef.current = newActiveOverlayIds;
    searchResultMarkerRefs.current = created;
  }, [searchResultMarkers, mapInstance]);

  // Keep the latest hoveredMarkerId in a ref for the Tier-1 idle listener
  // closure (bound once, see the tile-fetch effect above).
  useEffect(() => {
    hoveredMarkerIdRef.current = hoveredMarkerId ?? null;
  }, [hoveredMarkerId]);

  // Hover highlight: hide the hovered row's plain rest-state pin and show a
  // temporary bright bouncing pin in its place. Restores on hover-leave/change.
  useEffect(() => {
    if (!mapInstance || !hoveredMarkerId || selectedListingMarkerId) return;

    const restMarker = searchResultMarkerRefs.current.get(hoveredMarkerId);
    if (restMarker && typeof restMarker.setVisible === 'function') restMarker.setVisible(false);

    const result = (searchResultMarkers || []).find((r) => r.id === hoveredMarkerId);
    if (result) {
      try {
        const bounceMarker = new (window as any).map4d.Marker({
          position: new (window as any).map4d.LatLng(result.lat, result.lng),
          visible: true,
          iconView: buildBouncePinIconView(),
          anchor: SEARCH_PIN_ANCHOR,
        });
        bounceMarker.setMap(mapInstance);
        hoverBounceMarkerRef.current = bounceMarker;
      } catch (err) {
        console.error('[MapContainer] Failed to create hover bounce marker:', err);
      }
    }

    return () => {
      if (hoverBounceMarkerRef.current) {
        try { hoverBounceMarkerRef.current.setMap(null); } catch { /* ignore */ }
        hoverBounceMarkerRef.current = null;
      }
      if (restMarker && typeof restMarker.setVisible === 'function') restMarker.setVisible(true);
    };
  }, [hoveredMarkerId, searchResultMarkers, mapInstance, selectedListingMarkerId]);

  // Selection highlight: once a listing row has been clicked into (detail
  // view), hide every listing pin — not just the selected one — and show a
  // single persistent bouncing pin at the selected POI. Restores all listing
  // pins when the user goes back to the listing (selectedListingMarkerId
  // cleared).
  useEffect(() => {
    if (!mapInstance || !selectedListingMarkerId) return;

    searchResultMarkerRefs.current.forEach((marker) => {
      if (marker && typeof marker.setVisible === 'function') marker.setVisible(false);
    });

    const result = (searchResultMarkers || []).find((r) => r.id === selectedListingMarkerId);
    if (result) {
      try {
        const bounceMarker = new (window as any).map4d.Marker({
          position: new (window as any).map4d.LatLng(result.lat, result.lng),
          visible: true,
          iconView: buildBouncePinIconView(),
          anchor: SEARCH_PIN_ANCHOR,
        });
        bounceMarker.setMap(mapInstance);
        selectionBounceMarkerRef.current = bounceMarker;
      } catch (err) {
        console.error('[MapContainer] Failed to create selection bounce marker:', err);
      }
    }

    return () => {
      if (selectionBounceMarkerRef.current) {
        try { selectionBounceMarkerRef.current.setMap(null); } catch { /* ignore */ }
        selectionBounceMarkerRef.current = null;
      }
      searchResultMarkerRefs.current.forEach((marker) => {
        if (marker && typeof marker.setVisible === 'function') marker.setVisible(true);
      });
    };
  }, [selectedListingMarkerId, searchResultMarkers, mapInstance]);


  if (error) {
    return (
      <div
        className="map-error-fallback"
        style={{
          color: '#d9534f',
          padding: '1rem',
          border: '1px solid #d9534f',
          borderRadius: '4px',
          backgroundColor: '#fdf7f7'
        }}
      >
        <h4>Map Rendering Error</h4>
        <p>{error}</p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={className || 'map-canvas-container'}
      style={style || { width: '100%', height: '100%', minHeight: '500px' }}
    >
      {loading && (
        <div
          className="map-loading-indicator"
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            height: '100%',
            color: '#555'
          }}
        >
          <span>Loading Map4D Web SDK...</span>
        </div>
      )}
    </div>
  );
};

export default MapContainer;

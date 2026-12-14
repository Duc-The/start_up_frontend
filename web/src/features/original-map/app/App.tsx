import { openPlaceDirections } from '@/features/original-integration/utils/openPlaceDirections';
import { FavoritePlacesMenu } from '@/features/original-integration/components/FavoritePlaces';
import AccountControl from '@/features/original-integration/components/AccountControl';

// /map/ loads this document straight under the app window; the home page demo nests it one level deeper.
const EMBEDDED_IN_HOME = window.parent !== window.top;
import { useState, useEffect, useRef } from 'react';
import { MapContainer, MapClickHandler, type MapCoordinate, type ListingSearchMarker } from '@original-map/features/map';
import { SearchBar, PlaceDetailCard } from '@original-map/features/search';
import { useDirection, type LocationState } from '@original-map/features/directions';
import { SearchService } from '@original-map/services/map4d/search.service';
import type { SearchSuggestion } from '@original-map/features/search/types/SearchSuggestion';
import { resolveListingMarkerStyles } from '@original-map/features/search/services/resolveListingMarkerStyle';
import { type PlaceDetail } from '@original-map/services/map4d/placeDetail.service';
import PoiClientService, { type POIData, type POIDetailData } from '@original-map/services/supabase/poi.service';
import { PoiDetailCard } from '@original-map/features/poi';
import './styles/App.css';

// Minimum zoom used when auto-panning to an off-screen listing row on hover —
// prevents the bounce marker from staying tiny/lost when the map was zoomed
// out (e.g. showing the whole city).
const MIN_HOVER_PAN_ZOOM = 15;

function App() {
  const [center, setCenter] = useState<MapCoordinate>({ lat: 16.0544, lng: 108.2022 });
  const [zoom, setZoom] = useState<number>(13);
  const [markerPosition, setMarkerPosition] = useState<MapCoordinate | null>(null);

  // 1. Core separated states
  const [selectedPlace, setSelectedPlace] = useState<LocationState | null>(null);
  const [activeDestination, setActiveDestination] = useState<LocationState | null>(null);
  const [routeMode, setRouteMode] = useState<boolean>(false);
  const [secondarySelectedPlace, setSecondarySelectedPlace] = useState<PlaceDetail | null>(null);
  const [clickedLocation, setClickedLocation] = useState<MapCoordinate | null>(null);

  // Database POI states
  const [poiError, setPoiError] = useState<{ message: string; cause: string; solution: string } | null>(null);
  const [selectedPoiDetails, setSelectedPoiDetails] = useState<POIDetailData | null>(null);
  const [poiDetailLoading, setPoiDetailLoading] = useState<boolean>(false);
  const [poiDetailError, setPoiDetailError] = useState<string | null>(null);

  // Backup state to restore on directions close
  const [backupState, setBackupState] = useState<{
    selectedPlace: LocationState | null;
    selectedPoiDetails: POIDetailData | null;
    markerPosition: MapCoordinate | null;
  } | null>(null);

  // Secondary POI card states (used during active route mode)
  const [secondaryPoiDetails, setSecondaryPoiDetails] = useState<POIDetailData | null>(null);
  const [secondaryPoiLoading, setSecondaryPoiLoading] = useState<boolean>(false);

  // Cache resolved GPS location coordinates and geocoded physical address
  const [cachedGps, setCachedGps] = useState<LocationState | null>(null);

  // Signal counter: incremented each time a map POI is clicked so SearchBar
  // can react by switching to 'detail' view (Workflow C).
  const [poiSelectSignal, setPoiSelectSignal] = useState(0);

  const [mapInstance, setMapInstance] = useState<any>(null);

  // Temporary markers representing places returned by the latest Place Search,
  // enriched with each result's DB marker style (Tier-1 icon-url, Tier-2/3
  // map4d built-in type, or no DB match). Replaced atomically on each new
  // search; cleared on clear or no results.
  const [searchResultMarkers, setSearchResultMarkers] = useState<ListingSearchMarker[]>([]);
  // The search-listing row currently hovered by the mouse, if any — drives
  // the bounce/highlight marker on the map.
  const [hoveredListingMarkerId, setHoveredListingMarkerId] = useState<string | null>(null);
  // The search-listing row the user has clicked into (detail view open), if
  // any — hides every other listing pin and bounces just this one. Cleared
  // when going back to the listing or starting a new search.
  const [selectedListingMarkerId, setSelectedListingMarkerId] = useState<string | null>(null);
  // Guards against an older search's async style resolution overwriting a
  // newer search's results.
  const searchResultsGenerationRef = useRef(0);

  // Track current map viewport bounds for geo-filtered Place Search.
  // Updated on every camera move via the onCameraMove callback.
  const [mapBounds, setMapBounds] = useState<{
    ne: MapCoordinate;
    sw: MapCoordinate;
  } | null>(null);



  const handlePoiClick = (poi: POIData) => {
    // 1. If routeMode is active: DO NOT change active route/destination or update search inputs
    if (routeMode) {
      setCenter({ lat: poi.lat, lng: poi.lng });
      setClickedLocation(null); // Prevent raw click marker overlay
      setSecondarySelectedPlace(null); // Dismiss standard secondary card

      setSecondaryPoiLoading(true);
      setSecondaryPoiDetails(null);

      PoiClientService.getPOIDetails(poi.id)
        .then((details) => {
          setSecondaryPoiDetails(details);
          setSecondaryPoiLoading(false);
        })
        .catch((err) => {
          console.error('Failed to fetch detailed POI during route:', err);
          setSecondaryPoiLoading(false);
          // Fallback to simple secondary card
          setSecondarySelectedPlace({
            name: poi.name,
            address: poi.dia_chi || `${poi.lat.toFixed(6)}, ${poi.lng.toFixed(6)}`,
            lat: poi.lat,
            lng: poi.lng,
            category: poi.poi_type,
          });
        });
      return;
    }

    // 2. Default Flow: Update search input with POI name, zoom and show as primary card
    setSelectedPlace({
      lat: poi.lat,
      lng: poi.lng,
      name: poi.name,
      address: poi.dia_chi || `${poi.lat.toFixed(6)}, ${poi.lng.toFixed(6)}`,
      category: poi.poi_type,
    });
    setCenter({ lat: poi.lat, lng: poi.lng });
    setZoom(16);
    setClickedLocation(null);
    setSecondarySelectedPlace(null);
    // Signal SearchBar to open the sidebar in detail view (Workflow C)
    setPoiSelectSignal((s) => s + 1);

    setPoiDetailLoading(true);
    setPoiDetailError(null);
    setSelectedPoiDetails(null);

    PoiClientService.getPOIDetails(poi.id)
      .then((details) => {
        setSelectedPoiDetails(details);
        setPoiDetailLoading(false);
      })
      .catch((err) => {
        console.error('Failed to fetch detailed POI from Supabase:', err);
        setPoiDetailError(err.message || 'POI information is temporarily unavailable.');
        setPoiDetailLoading(false);
        // Fallback: render basic card
        setSecondarySelectedPlace({
          name: poi.name,
          address: poi.dia_chi || `${poi.lat.toFixed(6)}, ${poi.lng.toFixed(6)}`,
          lat: poi.lat,
          lng: poi.lng,
          category: poi.poi_type,
        });
      });
  };

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('poi');
    if (!id || !/^[a-f0-9-]{36}$/i.test(id)) return;
    let cancelled = false;
    PoiClientService.getPOIDetails(id).then(p => { if (!cancelled) handlePoiClick(p); }).catch(() => { if (!cancelled) setPoiDetailError('Không thể mở địa điểm'); });
    return () => { cancelled = true; };
  }, []);

  const handleBuiltInPoiClick = async (builtInPoi: {
    id: string;
    name: string;
    type: string;
    lat: number;
    lng: number;
    pixel: { x: number; y: number };
    metadata: any;
  }) => {
    console.log('[App] Handling Built-in POI Click (Primary Card Flow):', builtInPoi);

    // Set map focus
    setCenter({ lat: builtInPoi.lat, lng: builtInPoi.lng });
    setClickedLocation(null);

    // Update selected place with basic info instantly
    setSelectedPlace({
      lat: builtInPoi.lat,
      lng: builtInPoi.lng,
      name: builtInPoi.name,
      address: 'Resolving address...',
      category: builtInPoi.type || 'POI',
    });
    setZoom(16);
    setSecondarySelectedPlace(null);
    // Signal SearchBar to open the sidebar in detail view (Workflow C)
    setPoiSelectSignal((s) => s + 1);

    setPoiDetailLoading(true);
    setPoiDetailError(null);
    setSelectedPoiDetails(null);

    try {
      const address = await SearchService.reverseGeocode(builtInPoi.lat, builtInPoi.lng);
      // Update selected place with resolved address
      setSelectedPlace({
        lat: builtInPoi.lat,
        lng: builtInPoi.lng,
        name: builtInPoi.name,
        address: address || `Coordinates: ${builtInPoi.lat.toFixed(6)}, ${builtInPoi.lng.toFixed(6)}`,
        category: builtInPoi.type || 'POI',
      });

      const details: POIDetailData = {
        id: builtInPoi.id,
        name: builtInPoi.name,
        name_en: null,
        poi_type: 'TOURISM',
        dia_chi: address || `Coordinates: ${builtInPoi.lat.toFixed(6)}, ${builtInPoi.lng.toFixed(6)}`,
        lat: builtInPoi.lat,
        lng: builtInPoi.lng,
        business_id: null,
        // Built-in Map4D SDK POI — not backed by poi_details_business.
        is_business: false,
        category_id: 0,
        address_type: null,
        dia_chi_en: null,
        source_name: 'Map4D SDK',
        source_url: null,
        is_active: true,
        is_verified: true,
        gio_mo_cua: null,
        website: null,
        so_sao: null,
        luot_danh_gia: null,
        category_name: 'Map4D POI',
        category_color_hex: '#3b82f6',
        nganh_hang: null,
        tam_gia: null,
        sdt: null,
        gioi_thieu: null,
        gioi_thieu_en: null,
        nam_xay_dung: null,
        don_vi_quan_ly: null,
        gia_ve: null,
        media: null,
      };
      setSelectedPoiDetails(details);
      setPoiDetailLoading(false);
    } catch (err: any) {
      console.error('Failed to resolve reverse-geocoding for built-in POI details:', err);
      setPoiDetailError(err.message || 'POI information is temporarily unavailable.');
      setPoiDetailLoading(false);
    }
  };

  const handlePlaceClick = async (place: {
    id: string;
    name: string;
    lat: number;
    lng: number;
    metadata: any;
  }) => {
    console.log('[App] Handling Place Click:', place);

    // Set map focus and click marker position
    setCenter({ lat: place.lat, lng: place.lng });
    setClickedLocation({ lat: place.lat, lng: place.lng });

    // Display in Secondary Card instantly
    setSecondarySelectedPlace({
      name: place.name,
      address: 'Resolving address...',
      lat: place.lat,
      lng: place.lng,
      category: 'Place',
      id: place.id,
      placeInfo: place.metadata ? `Type: ${place.metadata.type || 'Place'}` : 'Place Event'
    });

    try {
      const address = await SearchService.reverseGeocode(place.lat, place.lng);
      setSecondarySelectedPlace((prev) => {
        if (prev && prev.id === place.id) {
          return {
            ...prev,
            address: address || `Coordinates: ${place.lat.toFixed(6)}, ${place.lng.toFixed(6)}`,
          };
        }
        return prev;
      });
    } catch (err) {
      console.error('Failed to geocode place address:', err);
      setSecondarySelectedPlace((prev) => {
        if (prev && prev.id === place.id) {
          return {
            ...prev,
            address: `Coordinates: ${place.lat.toFixed(6)}, ${place.lng.toFixed(6)}`,
          };
        }
        return prev;
      });
    }
  };

  const handleMapEvent = (eventName: string, args: any) => {
    console.log(`[App - Event Log] Map event "${eventName}" captured:`, args);
  };

  // Extract valid place results, resolve each one's DB marker style, and
  // push the enriched list to the map.
  const handlePlaceSearchResults = (results: SearchSuggestion[]) => {
    const generation = ++searchResultsGenerationRef.current;
    setHoveredListingMarkerId(null);
    setSelectedListingMarkerId(null);

    const valid = results.filter(
      (s) =>
        s.location != null &&
        typeof s.location.lat === 'number' &&
        typeof s.location.lng === 'number' &&
        isFinite(s.location.lat) &&
        isFinite(s.location.lng),
    );

    if (valid.length === 0) {
      setSearchResultMarkers([]);
      return;
    }

    resolveListingMarkerStyles(valid)
      .then((styles) => {
        if (searchResultsGenerationRef.current !== generation) return; // stale
        const enriched: ListingSearchMarker[] = valid.map((s) => ({
          id: s.id,
          title: s.title,
          lat: s.location!.lat,
          lng: s.location!.lng,
          style: styles.get(s.id) ?? { kind: 'none' },
        }));
        setSearchResultMarkers(enriched);
      })
      .catch(() => {
        if (searchResultsGenerationRef.current !== generation) return;
        setSearchResultMarkers(
          valid.map((s) => ({ id: s.id, title: s.title, lat: s.location!.lat, lng: s.location!.lng, style: { kind: 'none' } })),
        );
      });
  };

  // Called on mouse enter/leave of a listing row. Highlights the matching
  // marker and, if it's outside the current viewport, pans the map to it
  // (without changing zoom).
  const handleListingItemHover = (suggestion: SearchSuggestion | null) => {
    if (!suggestion) {
      setHoveredListingMarkerId(null);
      return;
    }

    setHoveredListingMarkerId(suggestion.id);

    const location = suggestion.location;
    if (!location || !mapBounds) return;

    const isVisible =
      location.lat <= mapBounds.ne.lat &&
      location.lat >= mapBounds.sw.lat &&
      location.lng <= mapBounds.ne.lng &&
      location.lng >= mapBounds.sw.lng;

    if (!isVisible) {
      setCenter(location);
      // Zoomed-out views (e.g. the whole city) are too far to make the
      // bounce marker visible/useful — bring it in to a reasonable close
      // zoom, but never zoom OUT if the user was already closer than that.
      setZoom((currentZoom) => Math.max(currentZoom, MIN_HOVER_PAN_ZOOM));
    }
  };

  // Seed mapBounds once on map init so the very first search has valid
  // viewport data, even if the user has not yet panned or zoomed the map.
  // The cameraChanging listener (handleCameraMove) keeps it updated after that.
  useEffect(() => {
    if (!mapInstance) return;
    try {
      const bounds = mapInstance.getBounds();
      const ne = bounds.getNortheast();
      const sw = bounds.getSouthwest();
      setMapBounds({
        ne: { lat: ne.lat, lng: ne.lng },
        sw: { lat: sw.lat, lng: sw.lng },
      });
    } catch {
      // Bounds may not be available immediately — handleCameraMove will
      // populate mapBounds once the user interacts with the map.
    }
  }, [mapInstance]);

  // Update map viewport bounds on every camera move for geo-filtered search.
  const handleCameraMove = (_camera: any) => {
    if (!mapInstance) return;
    try {
      const bounds = mapInstance.getBounds();
      const ne = bounds.getNortheast();
      const sw = bounds.getSouthwest();
      setMapBounds({
        ne: { lat: ne.lat, lng: ne.lng },
        sw: { lat: sw.lat, lng: sw.lng },
      });
    } catch (err) {
      // Silently ignore — bounds may not be available during initialization.
    }
  };

  // Track GPS position for search context. Called by MapContainer's
  // geolocation watcher whenever the browser reports a position update.
  // Immediately sets cachedGps so searches can include userLat/userLng
  // right away; address is resolved asynchronously afterwards.
  const handleGeolocate = async (coords: MapCoordinate) => {
    // Set GPS coordinates immediately so the next search has them.
    const immediateState: LocationState = {
      lat: coords.lat,
      lng: coords.lng,
      address: 'Current Location',
      name: 'Current Location',
    };
    setCachedGps(immediateState);

    // Then resolve the address asynchronously.
    try {
      const resolved = await SearchService.reverseGeocode(coords.lat, coords.lng);
      if (resolved) {
        setCachedGps({
          ...immediateState,
          address: resolved,
        });
      }
    } catch {
      // Reverse geocode failure is non-critical — keep fallback address.
    }
  };

  const {
    origin,
    setOrigin,
    destination,
    setDestination,
    routeData,
    calculateRoute,
    clearRoute,
    clearRouteData,
    loading: routeLoading,
    error: routeError,
    setError: setRouteError,
    panelOpen,
    setPanelOpen,
    selectedTransportMode,
    setSelectedTransportMode,
    matrixData,
    matrixLoading,
    calculateMatrix,
  } = useDirection();

  // Synchronize activeDestination with routing destination from useDirection hook
  useEffect(() => {
    setActiveDestination(destination);
  }, [destination]);

  const handleSelectPlace = (latLng: MapCoordinate) => {
    setCenter(latLng);
    setZoom(16);
    setMarkerPosition(latLng);
    setSecondarySelectedPlace(null);
    setClickedLocation(null);
  };

  const handleGPSClickSuccess = (coords: MapCoordinate, address: string) => {
    // Case 1: Save originLocation = current location
    const locationState = {
      lat: coords.lat,
      lng: coords.lng,
      address: address,
      name: 'Current Location',
    };
    setOrigin(locationState);
    setSelectedPlace(locationState);
    setCachedGps(locationState); // Save to cache
    setSecondarySelectedPlace(null);
    setClickedLocation(null);
  };

  const handlePlaceResolved = (place: PlaceDetail, cardType: 'DEFAULT_CLICK_CARD' | 'SEARCH_RESULT_CARD') => {
    if (cardType === 'DEFAULT_CLICK_CARD') {
      // Scenario 1: Default search state (no active search)
      setSelectedPlace({
        lat: place.lat,
        lng: place.lng,
        address: place.address,
        name: place.name,
        category: place.category,
      });
      setMarkerPosition({ lat: place.lat, lng: place.lng });
      // Clear secondary card/marker
      setSecondarySelectedPlace(null);
      setClickedLocation(null);
    } else {
      // Scenario 2/3: Active search/routing state
      setClickedLocation({ lat: place.lat, lng: place.lng });
      setSecondarySelectedPlace(place);
    }
  };

  const handleSelectPlaceSuccess = async (suggestion: SearchSuggestion) => {
    // Product suggestions have no coordinates — skip the place detail flow.
    if (!suggestion.location) return;

    // Hide every other listing pin and bounce just this one while its
    // detail view is open. No-op (harmless) if there's no active listing.
    setSelectedListingMarkerId(suggestion.id);

    // Immediately update selectedPlace for map movement + search input sync.
    setSelectedPlace({
      lat: suggestion.location.lat,
      lng: suggestion.location.lng,
      address: suggestion.description || suggestion.title || '',
      name: suggestion.title,
    });

    // Always attempt to load full POI details so PoiDetailCard is rendered
    // (same pipeline as map click flow).
    setPoiDetailLoading(true);
    setPoiDetailError(null);
    setSelectedPoiDetails(null);

    try {
      const details = await PoiClientService.getPOIDetails(suggestion.id);
      setSelectedPoiDetails(details);
    } catch {
      // POI not found in our database — build a minimal POIDetailData from the
      // search result fields so PoiDetailCard still renders.
      const minimalPoi: POIDetailData = {
        id: suggestion.id,
        name: suggestion.title,
        name_en: null,
        poi_type: 'TOURISM',
        dia_chi: suggestion.description || null,
        lat: suggestion.location.lat,
        lng: suggestion.location.lng,
        business_id: null,
        // POI is not in our database, so it has no poi_details_business row.
        is_business: false,
        category_id: 0,
        address_type: null,
        dia_chi_en: null,
        source_name: 'Map4D Search',
        source_url: null,
        is_active: true,
        is_verified: false,
        gio_mo_cua: null,
        website: null,
        so_sao: null,
        luot_danh_gia: null,
        category_name: null,
        category_color_hex: null,
        nganh_hang: null,
        tam_gia: null,
        sdt: null,
        gioi_thieu: null,
        gioi_thieu_en: null,
        nam_xay_dung: null,
        don_vi_quan_ly: null,
        gia_ve: null,
        media: null,
      };
      setSelectedPoiDetails(minimalPoi);
    } finally {
      setPoiDetailLoading(false);
    }
  };

  const enterRouteMode = (newDestination: LocationState | null) => {
    // Back up current primary state before route entry
    setBackupState({
      selectedPlace,
      selectedPoiDetails,
      markerPosition,
    });

    setRouteMode(true);
    setPanelOpen(true);
    if (newDestination) {
      setDestination(newDestination);
    }
  };

  const handlePoiGetDirections = (poi: POIDetailData | POIData) => {
    openPlaceDirections(poi.id, poi);
  };

  const handleDirectionClick = () => {
    if (selectedPoiDetails?.id && openPlaceDirections(selectedPoiDetails.id, selectedPoiDetails)) return;
    if (panelOpen) {
      handleCloseDirection();
      return;
    }

    enterRouteMode(null);

    if (selectedPlace && selectedPlace.name !== 'Current Location') {
      // Case 2: Search first -> Automatically Origin = current GPS, Destination = selected place
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const coords = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          try {
            const address = await SearchService.reverseGeocode(coords.lat, coords.lng);
            const startAddress = address || 'Current Location';
            const locationState = { lat: coords.lat, lng: coords.lng, address: startAddress };
            setOrigin(locationState);
            setDestination(selectedPlace);
            setCachedGps(locationState); // Save to cache
          } catch {
            const locationState = { lat: coords.lat, lng: coords.lng, address: 'Current Location' };
            setOrigin(locationState);
            setDestination(selectedPlace);
            setCachedGps(locationState); // Save to cache
          }
        },
        () => {
          setOrigin(null);
          setDestination(selectedPlace);
          setRouteError('GPS access denied. Set starting point manually.');
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    } else {
      // Case 3: No context, or Case 1: GPS first
      if (origin) {
        // Case 1: GPS was clicked first, origin is already populated
        setDestination(null);
      } else {
        // Case 3: Open direction panel and set Origin = current GPS, Destination = empty
        navigator.geolocation.getCurrentPosition(
          async (position) => {
            const coords = {
              lat: position.coords.latitude,
              lng: position.coords.longitude,
            };
            try {
              const address = await SearchService.reverseGeocode(coords.lat, coords.lng);
              const startAddress = address || 'Current Location';
              const locationState = { lat: coords.lat, lng: coords.lng, address: startAddress };
              setOrigin(locationState);
              setDestination(null);
              setCachedGps(locationState); // Save to cache
            } catch {
              const locationState = { lat: coords.lat, lng: coords.lng, address: 'Current Location' };
              setOrigin(locationState);
              setDestination(null);
              setCachedGps(locationState); // Save to cache
            }
          },
          () => {
            setOrigin(null);
            setDestination(null);
            setRouteError('GPS access denied. Set starting point manually.');
          },
          { enableHighAccuracy: true, timeout: 8000 }
        );
      }
    }
  };

  const handleCloseDirection = () => {
    setRouteMode(false);
    setPanelOpen(false);
    clearRoute();
    clearRouteData();

    // Restore previous Search, Card, and Location state
    if (backupState) {
      setSelectedPlace(backupState.selectedPlace);
      setSelectedPoiDetails(backupState.selectedPoiDetails);
      setMarkerPosition(backupState.markerPosition);
      setBackupState(null);
    } else {
      setSelectedPlace(null);
      setSelectedPoiDetails(null);
      setMarkerPosition(null);
    }
  };

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      <div className="map-account-bar">
        <FavoritePlacesMenu onSelect={(id) => { PoiClientService.getPOIDetails(id).then(handlePoiClick).catch(() => setPoiDetailError("Không thể mở địa điểm yêu thích")); }} />
        {/* The home page embeds this map as a demo: its own header already has the account button. */}
        {!EMBEDDED_IN_HOME && <AccountControl variant="map" />}
      </div>
      <SearchBar
        currentCenter={center}
        onSelectPlace={handleSelectPlace}
        onGPSClickSuccess={handleGPSClickSuccess}
        onSelectPlaceSuccess={handleSelectPlaceSuccess}
        directionActive={panelOpen}
        onDirectionClick={handleDirectionClick}
        origin={origin}
        setOrigin={setOrigin}
        destination={activeDestination}
        setDestination={setDestination}
        routeData={routeData}
        onCalculateRoute={calculateRoute}
        onClearRoute={clearRouteData}
        routeLoading={routeLoading}
        routeError={routeError}
        onCloseDirection={handleCloseDirection}
        selectedPlace={selectedPlace}
        onCloseInfoCard={() => {
          setSelectedPlace(null);
          setMarkerPosition(null);
          setRouteMode(false);
          setSecondarySelectedPlace(null);
          setClickedLocation(null);
          setSelectedPoiDetails(null);
          setPoiDetailLoading(false);
          setPoiDetailError(null);
          setSelectedListingMarkerId(null);
          setBackupState(null);
          clearRoute();
        }}
        cachedGps={cachedGps}
        mapBounds={mapBounds}
        hasClickCard={false}
        selectedTransportMode={selectedTransportMode}
        setSelectedTransportMode={setSelectedTransportMode}
        matrixData={matrixData}
        matrixLoading={matrixLoading}
        onCalculateMatrix={calculateMatrix}
        selectedPoiDetails={selectedPoiDetails}
        poiDetailLoading={poiDetailLoading}
        poiDetailError={poiDetailError}
        externalPoiSelectSignal={poiSelectSignal}
        onPlaceSearchResults={handlePlaceSearchResults}
        onListingItemHover={handleListingItemHover}
        onListingBack={() => setSelectedListingMarkerId(null)}
      />
      <MapContainer
        center={center}
        zoom={zoom}
        markerPosition={routeMode ? null : markerPosition}
        clickMarker={clickedLocation}
        routePath={routeMode && routeData ? routeData.path : null}
        originMarker={routeMode && origin ? { lat: origin.lat, lng: origin.lng } : null}
        destinationMarker={routeMode && activeDestination ? { lat: activeDestination.lat, lng: activeDestination.lng } : null}
        onPoiClick={handlePoiClick}
        onBuiltInPoiClick={handleBuiltInPoiClick}
        onPlaceClick={handlePlaceClick}
        onMapEvent={handleMapEvent}
        style={{ width: '100%', height: '100%' }}
        onMapReady={setMapInstance}
        onCameraMove={handleCameraMove}
        onGeolocate={handleGeolocate}
        searchResultMarkers={searchResultMarkers}
        hoveredMarkerId={hoveredListingMarkerId}
        selectedListingMarkerId={selectedListingMarkerId}
      />
      {mapInstance && (
        <MapClickHandler
          mapInstance={mapInstance}
          onPlaceResolved={handlePlaceResolved}
          hasContext={routeMode}
        />
      )}
      {secondarySelectedPlace && (
        <PlaceDetailCard
          place={secondarySelectedPlace}
          cardType="SEARCH_RESULT_CARD"
          onClose={() => {
            setSecondarySelectedPlace(null);
            setClickedLocation(null);
          }}
          onGetDirections={() => {
            const locationState = {
              lat: secondarySelectedPlace.lat,
              lng: secondarySelectedPlace.lng,
              address: secondarySelectedPlace.address,
              name: secondarySelectedPlace.name,
            };
            setSecondarySelectedPlace(null);
            setClickedLocation(null);
            enterRouteMode(locationState);
          }}
        />
      )}

      {(secondaryPoiDetails || secondaryPoiLoading) && (
        <PoiDetailCard
          poi={secondaryPoiDetails}
          loading={secondaryPoiLoading}
          isSecondary={true}
          onClose={() => {
            setSecondaryPoiDetails(null);
            setSecondaryPoiLoading(false);
          }}
          onGetDirections={() => handlePoiGetDirections(secondaryPoiDetails!)}
        />
      )}
      {poiError && (
        <div className="database-error-banner" style={{
          position: 'absolute',
          top: '70px',
          left: '20px',
          zIndex: 1000,
          backgroundColor: 'rgba(254, 242, 242, 0.95)',
          border: '1px solid #ef4444',
          borderRadius: '8px',
          padding: '12px 16px',
          maxWidth: '400px',
          boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)',
          backdropFilter: 'blur(4px)',
          fontFamily: 'inherit'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <span style={{ color: '#ef4444', fontWeight: 'bold', fontSize: '14px' }}>⚠️ Database Error</span>
            <button onClick={() => setPoiError(null)} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#ef4444', marginLeft: 'auto', fontSize: '18px', lineHeight: '1' }}>&times;</button>
          </div>
          <div style={{ fontSize: '13px', color: '#1f2937', marginTop: '6px' }}><strong>Error:</strong> {poiError.message}</div>
          <div style={{ fontSize: '12px', color: '#4b5563', marginTop: '4px' }}><strong>Cause:</strong> {poiError.cause}</div>
          <div style={{ fontSize: '12px', color: '#059669', marginTop: '4px' }}><strong>Solution:</strong> {poiError.solution}</div>
        </div>
      )}
    </div>
  );
}

export default App;

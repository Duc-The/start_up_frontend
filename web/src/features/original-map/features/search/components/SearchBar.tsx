import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { type MapCoordinate } from '@original-map/features/map';
import { useDebounce } from '@original-map/hooks/useDebounce';
import SearchResult from './SearchResult';
import { SearchListing } from './SearchListing';
import { DirectionPanel, type LocationState } from '@original-map/features/directions';
import { type RouteResult } from '@original-map/services/map4d/routing.service';
import { PoiDetailCard, ProductDetailPanel, EventDetailPanel, CartSummary, ExperienceRegistrationForm } from '@original-map/features/poi';
import { useCart } from '@original-map/hooks/useCart';
import { type POIDetailData } from '@original-map/services/supabase/poi.service';
import { type ProductItem } from '@original-map/services/supabase/product.service';
import { type EventItem } from '@original-map/services/supabase/event.service';
import { Button, Input } from '@original-map/components/ui';
import { Sheet, SheetContent } from '@original-map/components/ui/sheet';
import { Search, X, Navigation } from 'lucide-react';
import SearchModeSwitcher from './SearchModeSwitcher';
import type { SearchMode } from '../types/SearchMode';
import type { SearchSuggestion } from '../types/SearchSuggestion';
import { SearchEngineAdapter } from '../services/SearchEngineAdapter';
import type { GeoSearchContext } from '../services/SearchEngine';
import { ProductDetailCard } from './product-detail/ProductDetailCard';
import { ProductDetailClientService } from '@original-map/services/supabase/productDetail.service';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface SearchBarProps {
  currentCenter?: MapCoordinate;
  onSelectPlace: (latLng: MapCoordinate) => void;
  onGPSClickSuccess?: (coords: MapCoordinate, address: string) => void;
  /**
   * Called when the user selects an autocomplete suggestion or a listing item.
   * Receives the frozen SearchSuggestion DTO — never a provider-specific type.
   */
  onSelectPlaceSuccess?: (suggestion: SearchSuggestion) => void;
  directionActive: boolean;
  onDirectionClick: () => void;
  origin: LocationState | null;
  setOrigin: (loc: LocationState | null) => void;
  destination: LocationState | null;
  setDestination: (loc: LocationState | null) => void;
  routeData: RouteResult | null;
  onCalculateRoute: (start: MapCoordinate, end: MapCoordinate, mode?: string) => void;
  onClearRoute: () => void;
  routeLoading: boolean;
  routeError: string | null;
  onCloseDirection: () => void;
  selectedPlace: LocationState | null;
  onCloseInfoCard: () => void;
  cachedGps?: LocationState | null;
  /** Current map viewport bounds — updated on every camera move. */
  mapBounds?: { ne: MapCoordinate; sw: MapCoordinate } | null;
  hasClickCard?: boolean;
  selectedTransportMode: string;
  setSelectedTransportMode: (mode: string) => void;
  matrixData: Record<string, { distance: string; duration: string }> | null;
  matrixLoading: boolean;
  onCalculateMatrix: (start: MapCoordinate, end: MapCoordinate) => void;
  selectedPoiDetails?: POIDetailData | null;
  poiDetailLoading?: boolean;
  poiDetailError?: string | null;
  /**
   * Increment this value from App.tsx each time a map POI is clicked.
   * SearchBar reacts by switching to 'detail' view.
   */
  externalPoiSelectSignal?: number;
  /**
   * Called with the full list of SearchSuggestion results immediately after
   * a Place Search (Enter key) completes. Receives an empty array when the
   * search returns no results, fails, or is cleared.
   * Only fired for place-mode searches — not product searches.
   */
  onPlaceSearchResults?: (results: SearchSuggestion[]) => void;
  /**
   * Called when the mouse enters/leaves a listing row, so App.tsx can
   * highlight/bounce the corresponding map marker. Null on mouse leave.
   */
  onListingItemHover?: (result: SearchSuggestion | null) => void;
  /**
   * Called when the user navigates from a place's detail view back to the
   * listing (Back arrow), so App.tsx can restore every listing pin.
   */
  onListingBack?: () => void;
}

// ---------------------------------------------------------------------------
// View state — controls which panel the sidebar renders.
// 'refining'        = user is typing while a previous listing is still visible.
// 'product-detail'  = product selected; Product Info Detail is shown.
// ---------------------------------------------------------------------------
type SearchView = 'idle' | 'autocomplete' | 'listing' | 'refining' | 'detail' | 'product-detail';

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const SearchBar: React.FC<SearchBarProps> = ({
  currentCenter,
  onSelectPlace,
  onGPSClickSuccess: _onGPSClickSuccess,
  onSelectPlaceSuccess,
  directionActive,
  onDirectionClick,
  origin,
  setOrigin,
  destination,
  setDestination,
  routeData,
  onCalculateRoute,
  onClearRoute,
  routeLoading,
  routeError,
  onCloseDirection,
  selectedPlace,
  onCloseInfoCard,
  cachedGps,
  mapBounds,
  hasClickCard,
  selectedTransportMode,
  setSelectedTransportMode,
  matrixData,
  matrixLoading,
  onCalculateMatrix,
  selectedPoiDetails = null,
  poiDetailLoading = false,
  poiDetailError = null,
  externalPoiSelectSignal = 0,
  onPlaceSearchResults,
  onListingItemHover,
  onListingBack,
}) => {
  // ---- Query ----
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 350);
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // ---- Search mode ----
  const [searchMode, setSearchMode] = useState<SearchMode>('place');

  // ---- View state ----
  const [searchView, setSearchView] = useState<SearchView>('idle');
  const searchViewRef = useRef<SearchView>(searchView);
  useEffect(() => { searchViewRef.current = searchView; }, [searchView]);

  // ---- Listing state ----
  const [listingResults, setListingResults] = useState<SearchSuggestion[]>([]);
  const [listingLoading, setListingLoading] = useState(false);
  const [listingQuery, setListingQuery] = useState('');

  // ---- Selected product (Product Detail) ----
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);

  // ---- Selected product from a POI's "Sản phẩm" tab (side panel next to the POI Sheet) ----
  const [selectedPoiProduct, setSelectedPoiProduct] = useState<ProductItem | null>(null);
  useEffect(() => {
    // Close the product panel whenever the underlying POI changes or the detail view closes.
    setSelectedPoiProduct(null);
  }, [selectedPoiDetails?.id, searchView]);

  // ---- Selected event from a POI's "Sự kiện" tab or Overview banner (side panel next to the POI Sheet) ----
  const [selectedPoiEvent, setSelectedPoiEvent] = useState<EventItem | null>(null);
  useEffect(() => {
    // Close the event panel whenever the underlying POI changes or the detail view closes.
    setSelectedPoiEvent(null);
  }, [selectedPoiDetails?.id, searchView]);

  // ---- Cart ----
  const cart = useCart();
  const [cartOpen, setCartOpen] = useState(false);
  // Tracks which POI tab was active when cart was opened, so closing the cart
  // returns the user to that same tab (Products, not Overview).
  const [cartReturnTab, setCartReturnTab] = useState<'overview' | 'menu'>('overview');

  /** Opens the cart and remembers the return tab. */
  const openCart = (returnTab: 'overview' | 'menu' = 'menu') => {
    setCartReturnTab(returnTab);
    setCartOpen(true);
  };

  /** Closes the cart WITHOUT clearing cart contents. */
  const closeCart = () => setCartOpen(false);

  // ---- Experience Registration Form ----
  const [experienceFormOpen, setExperienceFormOpen] = useState(false);

  /** Opens the experience registration form. Closes cart if open. */
  const openExperienceForm = () => {
    setCartOpen(false);
    setExperienceFormOpen(true);
  };

  /** Closes the experience registration form; returns to POI detail. */
  const closeExperienceForm = () => setExperienceFormOpen(false);

  // Close the experience form whenever the underlying POI changes or the detail view closes.
  useEffect(() => {
    setExperienceFormOpen(false);
  }, [selectedPoiDetails?.id, searchView]);

  // ---- Measure the POI Sheet's actual rendered width so ProductDetailPanel can
  // sit flush against its right edge on desktop, regardless of the Sheet's own
  // responsive width classes. The Sheet's content only mounts once `open` is
  // true, so a plain useRef + mount-time effect can miss it — a callback ref
  // re-attaches the observer every time the DOM node actually appears. ----
  const [sheetWidth, setSheetWidth] = useState(0);
  const sheetResizeObserverRef = useRef<ResizeObserver | null>(null);
  const sheetContentRef = useCallback((el: HTMLDivElement | null) => {
    sheetResizeObserverRef.current?.disconnect();
    sheetResizeObserverRef.current = null;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (width) setSheetWidth(width);
    });
    observer.observe(el);
    sheetResizeObserverRef.current = observer;
  }, []);

  // ---- AbortController ref ----
  const autocompleteAbortRef = useRef<AbortController | null>(null);

  // ---- Suppress the next autocomplete fetch triggered by a programmatic
  // query change (e.g. selecting a suggestion sets query = suggestion.title,
  // which would otherwise re-trigger the debounced autocomplete effect and
  // re-open the dropdown right after selection). ----
  const suppressAutocompleteRef = useRef(false);

  // ---- Adapter — stable per mode; locationBias is passed per-call ----
  // The adapter is only recreated when searchMode changes. locationBias is
  // forwarded directly to each call, so the map center can change freely
  // without triggering a new adapter instance.
  const adapter = useMemo(
    () => new SearchEngineAdapter(searchMode),
    [searchMode],
  );

  // ---- locationBias — derived from currentCenter ----
  const locationBias = currentCenter
    ? `${currentCenter.lat},${currentCenter.lng}`
    : undefined;

  // ---- Toast helper ----
  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // ---- Autocomplete effect ----
  useEffect(() => {
    if (suppressAutocompleteRef.current) {
      suppressAutocompleteRef.current = false;
      return;
    }

    if (debouncedQuery.trim().length < 1) {
      setSuggestions([]);
      if (searchViewRef.current === 'autocomplete') setSearchView('idle');
      else if (searchViewRef.current === 'refining') setSearchView('listing');
      return;
    }

    if (
      selectedPlace &&
      (selectedPlace.name === debouncedQuery || selectedPlace.address === debouncedQuery)
    ) {
      setSuggestions([]);
      return;
    }

    const currentView = searchViewRef.current;

    // A completed listing/detail view isn't "typing a query" — locationBias
    // can still change underneath it (e.g. the map panning to a hovered
    // listing row), which would otherwise re-fire this effect and pop the
    // autocomplete dropdown on top of the listing/detail panel.
    if (currentView === 'listing' || currentView === 'detail' || currentView === 'product-detail') {
      return;
    }

    if (currentView !== 'refining') {
      setSearchView('autocomplete');
    }

    const abortController = new AbortController();
    autocompleteAbortRef.current = abortController;

    adapter
      .autocomplete(debouncedQuery, locationBias, abortController.signal)
      .then((results) => setSuggestions(results))
      .catch((err: unknown) => {
        if (err instanceof Error && err.name !== 'AbortError') {
          setSuggestions([]);
          showToast('Failed to fetch autocomplete suggestions.');
        }
      });

    return () => {
      abortController.abort();
      autocompleteAbortRef.current = null;
    };
  }, [debouncedQuery, adapter, locationBias, selectedPlace]);

  // ---- Sync query with selectedPlace ----
  useEffect(() => {
    if (selectedPlace) {
      setQuery(selectedPlace.name || selectedPlace.address || '');
    } else if (searchView === 'idle') {
      setQuery('');
    }
  }, [selectedPlace]);

  // ---- Map POI click → detail view (Workflow C) ----
  useEffect(() => {
    if (!externalPoiSelectSignal) return;
    setSearchView('detail');
  }, [externalPoiSelectSignal]);

  // ---- Mode switch → clear stale results, preserve query text ----
  useEffect(() => {
    setSuggestions([]);
    setListingResults([]);
    setListingQuery('');
    if (searchView === 'listing' || searchView === 'refining') {
      setSearchView('idle');
    }
  }, [searchMode]);

  // ---- Suggestion selected ----
  const handleSuggestionSelect = (suggestion: SearchSuggestion) => {
    suppressAutocompleteRef.current = true;
    setSuggestions([]);

    if (suggestion.type === 'product') {
      // Product Detail: hide dropdown, set product id, switch to product-detail view.
      setQuery(suggestion.title);
      setSelectedProductId(suggestion.id);
      setSearchView('product-detail');
      return;
    }

    // Place suggestion: move the map and open POI detail.
    if (suggestion.location) {
      onSelectPlace(suggestion.location);
    }
    setQuery(suggestion.title);
    setSearchView('detail');
    onSelectPlaceSuccess?.(suggestion);
  };

  // ---- Empty-query search (fires the Meilisearch isEmpty:true rule) ----
  // This is a stable callback that performs a full search with an empty
  // query string, allowing the `search_instant_business` dynamic search rule
  // to return its pinned/curated POI list. It intentionally does NOT guard
  // against empty queries — that is the entire point.
  const triggerEmptySearch = useCallback(async () => {
    if (searchMode !== 'place') return;

    autocompleteAbortRef.current?.abort();
    autocompleteAbortRef.current = null;

    setSuggestions([]);
    setListingQuery('');
    setListingResults([]);
    setListingLoading(true);
    setSearchView('listing');
    setManufacturersReturnProductId(null);

    const geoContext: GeoSearchContext = {};
    if (cachedGps) {
      geoContext.userGps = { lat: cachedGps.lat, lng: cachedGps.lng };
    }
    if (mapBounds) {
      geoContext.bounds = mapBounds;
    }

    console.log('[SearchBar] triggerEmptySearch: firing isEmpty rule');

    try {
      const results = await adapter.search('', locationBias, undefined, geoContext);
      const sliced = results.slice(0, 20);
      setListingResults(sliced);
      onPlaceSearchResults?.(sliced);
    } catch (err: unknown) {
      console.error('Empty search fetch failed:', err);
      setListingResults([]);
      onPlaceSearchResults?.([]);
    } finally {
      setListingLoading(false);
    }
  }, [searchMode, adapter, locationBias, cachedGps, mapBounds, onPlaceSearchResults]);

  // ---- Enter key → full search ----
  const handleEnterSearch = useCallback(async () => {
    const trimmed = query.trim();

    // Allow empty queries in place mode — they trigger the Meilisearch
    // `isEmpty: true` dynamic search rule (search_instant_business).
    if (!trimmed && searchMode !== 'place') return;
    if (!trimmed) {
      await triggerEmptySearch();
      return;
    }

    autocompleteAbortRef.current?.abort();
    autocompleteAbortRef.current = null;

    setSuggestions([]);
    setListingQuery(trimmed);
    setListingResults([]);
    setListingLoading(true);
    setSearchView('listing');
    setManufacturersReturnProductId(null);

    // Build geographic context for Place Search geo-filtered full search.
    // Only populated when map bounds or GPS are available.
    const geoContext: GeoSearchContext = {};
    if (cachedGps) {
      geoContext.userGps = { lat: cachedGps.lat, lng: cachedGps.lng };
    }
    if (mapBounds) {
      geoContext.bounds = mapBounds;
    }

    // DEBUG: Log the exact geoContext being sent with this search
    console.log('[SearchBar] handleEnterSearch:', {
      query: trimmed,
      cachedGps: cachedGps ? { lat: cachedGps.lat, lng: cachedGps.lng } : null,
      mapBounds: mapBounds ? { ne: mapBounds.ne, sw: mapBounds.sw } : null,
      geoContext,
    });

    try {
      const results = await adapter.search(trimmed, locationBias, undefined, geoContext);
      const sliced = results.slice(0, 20);
      setListingResults(sliced);
      // Notify App.tsx so it can display matching markers on the map.
      if (searchMode === 'place') {
        onPlaceSearchResults?.(sliced);
      }
    } catch (err: unknown) {
      console.error('Search listing fetch failed:', err);
      setListingResults([]);
      onPlaceSearchResults?.([]);
      showToast('Failed to fetch search results. Please try again.');
    } finally {
      setListingLoading(false);
    }
  }, [query, searchMode, adapter, locationBias, cachedGps, mapBounds, triggerEmptySearch]);

  // ---- "Khám phá nhà sản xuất" card → Place Search listing populated with
  //      the actual manufacturer POIs (not a generic text search) ----
  //
  // NOTE: switching searchMode triggers the "Mode switch → clear stale
  // results" effect above, which unconditionally wipes listingResults/
  // listingQuery and resets searchView to 'idle'. Setting the listing state
  // in the same tick as setSearchMode('place') would get stomped by that
  // effect, so when a mode switch is needed we stash the request and let a
  // dedicated effect (declared after the clearing effect, so it runs after
  // it) perform the actual fetch once searchMode has settled to 'place'.
  const [pendingManufacturersRequest, setPendingManufacturersRequest] =
    useState<{ productId: string; productName: string } | null>(null);

  // Remembers which product to return to when the user taps the back arrow
  // on the manufacturers listing. Cleared once that back navigation happens
  // (or the user clears/leaves the search entirely).
  const [manufacturersReturnProductId, setManufacturersReturnProductId] = useState<string | null>(null);

  const runManufacturersFetch = useCallback(async (productId: string, productName: string) => {
    setSuggestions([]);
    setQuery(productName);
    setListingQuery(productName);
    setListingResults([]);
    setListingLoading(true);
    setSearchView('listing');

    try {
      const pois = await ProductDetailClientService.getManufacturers(productId);
      const mapped: SearchSuggestion[] = pois.map((poi) => ({
        id: poi.id,
        type: 'place',
        title: poi.name,
        description: poi.address ?? '',
        location: poi.lat != null && poi.lng != null ? { lat: poi.lat, lng: poi.lng } : undefined,
        original: poi,
      }));
      setListingResults(mapped);
      onPlaceSearchResults?.(mapped);
    } catch (err: unknown) {
      console.error('Failed to fetch manufacturers:', err);
      setListingResults([]);
      onPlaceSearchResults?.([]);
      showToast('Không tải được danh sách nhà sản xuất.');
    } finally {
      setListingLoading(false);
    }
  }, [onPlaceSearchResults]);

  const handleDiscoverManufacturers = useCallback((productId: string, productName: string) => {
    setManufacturersReturnProductId(productId);
    if (searchMode !== 'place') {
      setPendingManufacturersRequest({ productId, productName });
      setSearchMode('place');
    } else {
      runManufacturersFetch(productId, productName);
    }
  }, [searchMode, runManufacturersFetch]);

  // Back arrow on the manufacturers listing → return to the product detail
  // the user came from. Setting searchView to 'product-detail' here (not
  // 'listing'/'refining') means the mode-switch clearing effect won't reset
  // it back to 'idle', so no pending-request dance is needed for this one.
  const handleBackFromManufacturers = useCallback(() => {
    if (!manufacturersReturnProductId) return;
    setSearchMode('product');
    setSelectedProductId(manufacturersReturnProductId);
    setManufacturersReturnProductId(null);
    setSearchView('product-detail');
  }, [manufacturersReturnProductId]);

  // Runs after the mode-switch clearing effect has settled searchMode to 'place'.
  useEffect(() => {
    if (searchMode === 'place' && pendingManufacturersRequest) {
      const { productId, productName } = pendingManufacturersRequest;
      setPendingManufacturersRequest(null);
      runManufacturersFetch(productId, productName);
    }
  }, [searchMode, pendingManufacturersRequest, runManufacturersFetch]);

  // ---- Listing item selected ----
  const handleListingSelect = (suggestion: SearchSuggestion) => {
    suppressAutocompleteRef.current = true;
    setSuggestions([]);
    // Clear any active hover highlight — otherwise the bounce marker from
    // the row the user just clicked lingers alongside the new "selected
    // place" marker created below.
    onListingItemHover?.(null);

    if (suggestion.type === 'product') {
      // Product Detail: switch from listing to product-detail view.
      setQuery(suggestion.title);
      setSelectedProductId(suggestion.id);
      setSearchView('product-detail');
      return;
    }

    // Place suggestion: move the map and open POI detail.
    if (suggestion.location) {
      onSelectPlace(suggestion.location);
    }
    setQuery(suggestion.title);
    setSearchView('detail');
    onSelectPlaceSuccess?.(suggestion);
  };

  // ---- Back arrow: product-detail → listing | detail → listing ----
  const handleBack = () => {
    if (searchView === 'product-detail') {
      setSelectedProductId(null);
      setSearchView('listing');
    } else {
      setSearchView('listing');
    }
    onListingBack?.();
  };

  // ---- Clear ----
  const handleClearAll = () => {
    setQuery('');
    setSuggestions([]);
    setListingResults([]);
    setListingQuery('');
    setSelectedProductId(null);
    setManufacturersReturnProductId(null);
    setSearchView('idle');
    onCloseInfoCard();
    // Clear search-result markers from the map.
    onPlaceSearchResults?.([]);
  };

  // ---- Typing handler ----
  const handleQueryChange = (val: string) => {
    setQuery(val);
    if (val === '') {
      // When the user clears the input, fire an empty-query search so the
      // Meilisearch `isEmpty: true` rule (search_instant_business) returns
      // its curated list. Do NOT reset to idle and hide results.
      if (searchMode === 'place') {
        triggerEmptySearch();
      } else {
        handleClearAll();
      }
      return;
    }
    if (searchView === 'listing') setSearchView('refining');
    else if (searchView === 'detail') setSearchView('autocomplete');
  };

  // ---- Auto-trigger empty search on initial mount and on mode switch to place ----
  // This ensures the `isEmpty: true` dynamic search rule fires immediately
  // when the user opens the page without typing anything.
  // The dependency array uses `searchMode` so it also fires when the user
  // switches back to place mode (the mode-switch clearing effect runs first,
  // so by the time this effect runs searchMode is already 'place').
  useEffect(() => {
    if (searchMode === 'place' && query === '') {
      triggerEmptySearch();
    }
    // Intentionally exclude `triggerEmptySearch` from deps — it is stable
    // but adding it would cause unnecessary re-runs. `searchMode` alone is
    // the correct trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchMode]);

  // ---- Derived flags ----
  const isSidebarOpen = !!(
    searchView === 'listing' ||
    searchView === 'refining' ||
    searchView === 'product-detail' ||
    selectedPoiDetails ||
    poiDetailLoading ||
    poiDetailError ||
    selectedPlace ||
    hasClickCard
  );

  const isSearching =
    searchView === 'autocomplete' ||
    searchView === 'listing' ||
    searchView === 'refining' ||
    searchView === 'product-detail';

  const poiOnBack =
    searchView === 'detail' && listingResults.length > 0 ? handleBack : undefined;

  const productOnBack =
    searchView === 'product-detail' && listingResults.length > 0 ? handleBack : undefined;

  // ---- Render ----
  return (
    <>
      {/* SEARCH BAR */}
      <div className="absolute top-6 left-2.5 z-[100] w-[360px] max-w-[85vw] sm:w-[calc(var(--ocop-sidebar-w)-12px)] sm:max-w-none p-3">
        <div className="relative w-full">
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#fd9401]">
            <Search size={18} />
          </div>
          <Input
            type="text"
            className="pl-10 pr-10 bg-background rounded-lg shadow-sm border-1 h-10 text-base"
            placeholder="Search..."
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleEnterSearch();
              }
            }}
          />

          {isSearching ? (
            <Button
              size="icon"
              variant="ghost"
              className="absolute right-2 top-1/2 -translate-y-1/2"
              onClick={handleClearAll}
              aria-label="Clear search"
            >
              <X size={18} />
            </Button>
          ) : (
            <Button
              size="icon"
              variant="ghost"
              className="absolute right-2 top-1/2 -translate-y-1/2"
              onClick={onDirectionClick}
              aria-label="Directions"
            >
              <Navigation className="h-5 w-5 text-[#fd9401]" />
            </Button>
          )}
        </div>

        {/* Mode switcher */}
        <SearchModeSwitcher value={searchMode} onChange={setSearchMode} />

        {/* Autocomplete dropdown */}
        {suggestions.length > 0 && (
          <SearchResult
            suggestions={suggestions}
            onSelectSuggestion={handleSuggestionSelect}
          />
        )}
      </div>

      {/* Direction Panel or Sidebar */}
      {directionActive ? (
        <div className="absolute top-[120px] left-0 z-20 w-3/4 sm:max-w-sm">
          <DirectionPanel
            currentCenter={currentCenter}
            origin={origin}
            setOrigin={setOrigin}
            destination={destination}
            setDestination={setDestination}
            routeData={routeData}
            onCalculateRoute={onCalculateRoute}
            onClear={onClearRoute}
            loading={routeLoading}
            error={routeError}
            onClose={onCloseDirection}
            cachedGps={cachedGps}
            selectedTransportMode={selectedTransportMode}
            setSelectedTransportMode={setSelectedTransportMode}
            matrixData={matrixData}
            matrixLoading={matrixLoading}
            onCalculateMatrix={onCalculateMatrix}
          />
        </div>
      ) : (
        <Sheet open={isSidebarOpen} modal={false} disablePointerDismissal={true}>
          <SheetContent
            ref={sheetContentRef}
            side="left"
            withOverlay={false}
            className="w-[480px] sm:w-[var(--ocop-sidebar-w)] sm:max-w-[var(--ocop-sidebar-w)] data-[side=left]:sm:w-[var(--ocop-sidebar-w)] data-[side=left]:sm:max-w-[var(--ocop-sidebar-w)] p-0 h-screen flex flex-col shadow-lg bg-background border-r"
            showCloseButton={false}
          >
            <div className="flex flex-col flex-1 overflow-hidden">
              <div className="h-[140px] shrink-0" />

              <div className="flex-1 flex flex-col min-h-0 overflow-hidden">

                {/* LISTING */}
                {(searchView === 'listing' || searchView === 'refining') && (
                  <SearchListing
                    results={listingResults}
                    loading={listingLoading}
                    query={listingQuery}
                    onSelectItem={handleListingSelect}
                    onHoverItem={onListingItemHover}
                    onBack={manufacturersReturnProductId ? handleBackFromManufacturers : undefined}
                  />
                )}

                {/* PRODUCT DETAIL */}
                {searchView === 'product-detail' && (
                  <ProductDetailCard
                    productId={selectedProductId}
                    onClose={handleClearAll}
                    onBack={productOnBack}
                    onDiscoverManufacturers={handleDiscoverManufacturers}
                  />
                )}

                {/* POI DETAIL, CART SUMMARY, or EXPERIENCE REGISTRATION FORM */}
                {searchView === 'detail' &&
                  !directionActive &&
                  (selectedPoiDetails || poiDetailLoading || poiDetailError) && (
                    experienceFormOpen ? (
                      <ExperienceRegistrationForm
                        onClose={closeExperienceForm}
                        poiId={
                          selectedPoiDetails?.id && !String(selectedPoiDetails.id).startsWith('map4d:')
                            ? String(selectedPoiDetails.id).replace(/^database-poi-/, '')
                            : null
                        }
                        poiName={selectedPoiDetails?.name ?? null}
                      />
                    ) : cartOpen ? (
                      <CartSummary
                        onClose={closeCart}
                      />
                    ) : (
                      <PoiDetailCard
                        poi={selectedPoiDetails}
                        loading={poiDetailLoading}
                        error={poiDetailError}
                        isSecondary={false}
                        defaultTab={cartReturnTab}
                        onClose={() => {
                          setSelectedPoiProduct(null);
                          setCartOpen(false);
                          setExperienceFormOpen(false);
                          onCloseInfoCard();
                        }}
                        onGetDirections={onDirectionClick}
                        onBack={poiOnBack}
                        onSelectProduct={(item) => {
                          setSelectedPoiEvent(null);
                          setSelectedPoiProduct(item);
                        }}
                        onSelectEvent={(item) => {
                          setSelectedPoiProduct(null);
                          setSelectedPoiEvent(item);
                        }}
                        onOverviewTabSelected={() => setSelectedPoiProduct(null)}
                        onAddToCart={(item) => cart.addItem(item)}
                        onBuyNow={(item) => {
                          cart.addItem(item);
                          openCart('menu');
                        }}
                        onOpenCart={() => openCart('menu')}
                        onRegisterExperience={openExperienceForm}
                        cartItemCount={cart.totalItems}
                      />
                    )
                  )}

              </div>

              {toastMessage && (
                <div className="toast-notification absolute bottom-4 left-4 z-50">
                  {toastMessage}
                </div>
              )}
            </div>
          </SheetContent>
        </Sheet>
      )}

      {!directionActive && searchView === 'detail' && (
        <ProductDetailPanel
          product={selectedPoiProduct}
          anchorLeft={sheetWidth || undefined}
          onClose={() => setSelectedPoiProduct(null)}
        />
      )}

      {!directionActive && searchView === 'detail' && (
        <EventDetailPanel
          event={selectedPoiEvent}
          anchorLeft={sheetWidth || undefined}
          onClose={() => setSelectedPoiEvent(null)}
        />
      )}
    </>
  );
};

export default SearchBar;
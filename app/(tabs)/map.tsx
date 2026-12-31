import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  BackHandler,
  Keyboard,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ViewStyle,
} from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { NavigationIcon, Pencil, X } from "lucide-react-native";
import { Map, MapProvider, type MapRef } from "react-native-maplibre-gl-js";
import {
  POI_CATEGORIES,
  POI_ICON_IDS,
  resolvePoiCategory,
  usePoiChipFilter,
  usePoiIconUris,
  type PoiCategory,
} from "@/lib/geocoding/poiCategories";
import { FILTER_CATEGORIES, FILTER_DEFS } from "@/lib/geocoding/filters";
import {
  ActivePoiFilterChip,
  getCleanCategoryLabel,
  isFilterLabelQuery,
  PoiCategorySuggestionHeader,
  searchPoiCategories,
  usePoiFilterZoomGuard,
} from "@/components/mapComponents/poiCategorySearch";
import {
  getLocation,
  LocationCoords,
  startLocationTracking,
  useLocationStore,
} from "@/lib/geocoding/location";
import { reverseGeocode, reverseGeocodeAddress } from "@/lib/geocoding/geocoding";
import { useAppTheme, type AppThemeReturn } from "@/lib/helper/theme";
import {
  useAdaptivePerformanceProbe,
  useLowPowerMode,
} from "@/lib/performance/lowPowerMode";
import { fonts } from "@/lib/helper/fonts";
import { safeFetchJson } from "@/lib/helper/fetchJson";
import {
  applyRoutePick,
  EMPTY_ROUTE_DRAFT,
  RouteConfigScreen,
  type RouteConfig,
  type RouteDraft,
  type RoutePickTarget,
  type RoutePoint,
} from "@/components/mapComponents/RouteConfigScreen";
import { MapSheetHost } from "@/components/mapComponents/MapSheetHost";
import { MapDialogHost } from "@/components/mapComponents/MapDialogHost";
import { useMapSheet } from "@/components/mapComponents/useMapSheet";
import { type OsrmProfile } from "@/lib/geocoding/osrm";
import { TRANSIT_ATTRIBUTION_URL } from "@/lib/geocoding/transit/config";
import type { TransitItinerary } from "@/lib/geocoding/transit/types";
import { getOsmIdFromNominatim } from "@/lib/geocoding/overpass";
import { RouteOverlay } from "@/components/mapComponents/RouteOverlay";
import {
  RoutePreviewMarkers,
  UserLocationMarker,
} from "@/components/mapComponents/RoutePreviewMarkers";
import { ROUTE_OVERLAY_SCRIPT } from "@/components/mapComponents/routeOverlayWebScript";
import { useRouteOverlayStore } from "@/components/mapComponents/routeOverlayStore";
import { useAuthStore, type CustomPlace } from "@/lib/storage/zustand";
import { resolveCityOrPoiTap } from "@/components/mapComponents/resolveCityOrPoiTap";
import { useLongPressPin } from "@/components/mapComponents/useLongPressPin";
import { CustomPlaceMarkers } from "@/components/mapComponents/CustomPlaceMarkers";
import {
  CHIP_ICONS,
  ChipFilters,
  getStyles,
  markerKey,
  SearchBar,
  SearchHistory,
  SearchResults,
  type CityResult,
} from "@/components/mapComponents/searchBar";
import {
  MapSettings,
  getMapStyle,
} from "@/components/mapComponents/mapSettings";

const QUICK_CHIP_FILTER_IDS = [
  "restaurants",
  "cafes",
  "hotels",
  "attractions",
  "museums",
];

const WEB_MESSAGE_OPTIONS = {
  flushIntervalMs: 80,
  keepOnlyLastMessagePerType: true,
} as const;

const toRouteDraft = (config: RouteConfig): RouteDraft => ({
  startQuery: config.start.label,
  start: config.start,
  stops: config.stops.map((point, index) => ({
    id: `stop-${index}-${point.label}`,
    query: point.label,
    point,
  })),
  endQuery: config.end.label,
  end: config.end,
});

export default function Test() {
  const mapRef = useRef<MapRef | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const pendingIcons = useRef(new Set<string>());
  const [customStyle] = useState(() =>
    getMapStyle(useAuthStore.getState().settings.mapStyle ?? "city"),
  );
  const centeredOnceRef = useRef(false);
  const latestLocationRef = useRef<LocationCoords | undefined>(undefined);
  const inputRef = useRef<TextInput>(null);
  const dismissGuardRef = useRef(false);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const iconUris = usePoiIconUris();
  const theme = useAppTheme();
  const { t, i18n } = useTranslation();
  const searchStyles = useMemo(() => getStyles(theme), [theme]);
  const { enabled: lowPowerEnabled } = useLowPowerMode();
  useAdaptivePerformanceProbe(mapReady);
  const customPlaces = useAuthStore((s) => s.customPlaces);
  const searchHistory = useAuthStore((s) => s.searchHistory);
  const addToSearchHistory = useAuthStore((s) => s.addToSearchHistory);
  const [routeConfigOpen, setRouteConfigOpen] = useState(false);
  const [pickTarget, setPickTarget] = useState<RoutePickTarget | null>(null);
  const [pickBusy, setPickBusy] = useState(false);
  const [routeDraft, setRouteDraft] = useState<RouteDraft>(EMPTY_ROUTE_DRAFT);
  const [pendingRoute, setPendingRoute] = useState<RouteConfig | null>(null);
  const hasTransitItinerary = useRouteOverlayStore(
    (s) => s.transitItinerary !== null,
  );
  const pickTargetRef = useRef<RoutePickTarget | null>(null);
  const pickCenterRef = useRef<[number, number] | null>(null);
  const pickRunRef = useRef(0);
  const insets = useSafeAreaInsets();
  const screenStyles = useMemo(() => getScreenStyles(theme), [theme]);
  const [query, setQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [results, setResults] = useState<CityResult[]>([]);
  const [activeFilter, setActiveFilter] = useState<string | null>(null);

  const iconUriById = useMemo(
    () =>
      Object.fromEntries(
        POI_CATEGORIES.map((category) => [
          POI_ICON_IDS[category.key],
          iconUris[category.key],
        ]),
      ) as Record<string, string | undefined>,
    [iconUris],
  );

  const registerIcon = useCallback(
    async (id: string) => {
      const uri = iconUriById[id];
      if (!uri || pendingIcons.current.has(id)) return;

      pendingIcons.current.add(id);
      try {
        if (!(await mapRef.current?.hasImage(id))) {
          await mapRef.current?.addImage(id, uri, { pixelRatio: 2 });
        }
      } catch (cause) {
        console.warn("POI icon could not be registered", id, cause);
      } finally {
        pendingIcons.current.delete(id);
      }
    },
    [iconUriById],
  );

  const registerAllIcons = useCallback(async () => {
    await Promise.all(
      POI_CATEGORIES.map((category) =>
        registerIcon(POI_ICON_IDS[category.key]),
      ),
    );
  }, [registerIcon]);

  useEffect(() => {
    void registerAllIcons();
  }, [customStyle, registerAllIcons]);

  const centerOnLocationOnce = useCallback(() => {
    if (centeredOnceRef.current) return;
    const coords = latestLocationRef.current;
    if (!coords || !mapRef.current) return;

    centeredOnceRef.current = true;
    mapRef.current.flyTo({ center: coords, zoom: 14, duration: 800 });
  }, []);

  useEffect(() => {
    latestLocationRef.current = getLocation();
    centerOnLocationOnce();
    const unsub = useLocationStore.subscribe((state) => {
      latestLocationRef.current = state.location;
      centerOnLocationOnce();
    });
    const release = startLocationTracking();
    return () => {
      unsub();
      release();
    };
  }, [centerOnLocationOnce]);

  const ensureGlobe = useCallback(async () => {
    if (!mapRef.current) return;
    await mapRef.current.setProjection({ type: "globe" });
  }, []);

  const clearDismissGuard = useCallback(() => {
    dismissGuardRef.current = false;
    if (dismissTimerRef.current !== null) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (dismissTimerRef.current !== null) {
        clearTimeout(dismissTimerRef.current);
      }
    };
  }, []);

  const dismissSearchKeyboard = useCallback(() => {
    if (!Keyboard.isVisible()) return;
    const input = inputRef.current;
    if (!input) return;

    dismissGuardRef.current = true;
    if (dismissTimerRef.current !== null) {
      clearTimeout(dismissTimerRef.current);
    }
    dismissTimerRef.current = setTimeout(clearDismissGuard, 150);

    input.focus();
    input.blur();
    setIsSearching(false);
  }, [clearDismissGuard]);

  const onMapClick = useCallback(
    async (event: any) => {
      if (pickTargetRef.current || useMapSheet.getState().surface) return;
      dismissSearchKeyboard();
      const { lng, lat } = event.lngLat;
      if (!mapRef.current) return;

      try {
        const allFeatures = await mapRef.current.queryRenderedFeatures(
          event.point,
        );

        const picked = resolveCityOrPoiTap(allFeatures as any[], lng, lat);
        if (!picked) return;

        if (picked.kind === "poi") {
          const data = {
            name: picked.name,
            type: picked.type,
            subclass: picked.subclass,
            osm_id: picked.osm_id,
            osm_type: picked.osm_type,
            lat: picked.lat,
            lon: picked.lon,
          };

          useMapSheet.getState().open({ type: "poi", poi: data });

          if (data.osm_id === 0) {
            getOsmIdFromNominatim(data.name, data.lat, data.lon).then(
              (result) => {
                if (!result) return;
                const current = useMapSheet.getState().surface;
                if (
                  current?.type === "poi" &&
                  current.poi.lat === data.lat &&
                  current.poi.lon === data.lon
                ) {
                  useMapSheet.setState({
                    surface: {
                      ...current,
                      poi: {
                        ...current.poi,
                        osm_id: result.osm_id,
                        osm_type: result.osm_type,
                      },
                    },
                  });
                }
              },
            );
          }
          return;
        }

        const city = {
          id: `map-city-${picked.lat.toFixed(5)}-${picked.lon.toFixed(5)}`,
          city: picked.name,
          name: picked.name,
          country: "",
          latitude: picked.lat,
          longitude: picked.lon,
        };
        useMapSheet.getState().open({ type: "city", city });

        reverseGeocodeAddress(picked.lat, picked.lon, i18n.language)
          .then((extra) => {
            if (!extra.country && !extra.region) return;
            const current = useMapSheet.getState().surface;
            if (
              current?.type === "city" &&
              current.city.latitude === picked.lat &&
              current.city.longitude === picked.lon
            ) {
              useMapSheet.setState({
                surface: {
                  ...current,
                  city: {
                    ...current.city,
                    country: extra.country ?? current.city.country,
                    region: extra.region ?? current.city.region,
                  },
                },
              });
            }
          })
          .catch(() => {});
      } catch {}
    },
    [dismissSearchKeyboard, i18n.language],
  );

  const chipFilters = useMemo(
    () =>
      FILTER_DEFS.filter((f) => QUICK_CHIP_FILTER_IDS.includes(f.id)).map(
        (f) => {
          const cat = FILTER_CATEGORIES.find((c) => c.id === f.categoryId);
          const poiCategory = resolvePoiCategory(f.id);
          return {
            id: f.id,
            label: t(f.labelKey),
            color: cat?.color ?? poiCategory?.color ?? "#888",
            icon: poiCategory ? (CHIP_ICONS[poiCategory.key] ?? null) : null,
          };
        },
      ),
    [t],
  );

  usePoiChipFilter(mapRef, activeFilter);
  const releaseFilterMinZoom = usePoiFilterZoomGuard(mapRef, activeFilter);

  const categorySuggestions = useMemo(
    () => searchPoiCategories(query, t, i18n.language),
    [query, t, i18n.language],
  );

  const filteredMarkers = useMemo(() => {
    if (!query || query.length < 2) return [];
    const needle = query.toLowerCase();
    return customPlaces.filter((m) => {
      const cat = markerKey(m) ?? "";
      return [m.name, m.customCategory, m.address, cat]
        .filter(Boolean)
        .some((v) => (v as string).toLowerCase().includes(needle));
    });
  }, [query, customPlaces]);

  const searchRequestIdRef = useRef(0);

  const searchCities = useCallback(
    async (q: string) => {
      const requestId = ++searchRequestIdRef.current;
      setLoadingSearch(true);
      try {
        const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
          q,
        )}&count=8&language=${(i18n.language || "en").split("-")[0]}&format=json`;
        const resp = await fetch(url);
        if (requestId !== searchRequestIdRef.current) return;
        if (!resp.ok) {
          setResults([]);
          return;
        }
        const json = (await safeFetchJson<{ results?: any[] }>(resp)) || {};
        if (requestId !== searchRequestIdRef.current) return;
        setResults(
          (json.results || []).map((it: any) => ({
            id: it.id ?? `${it.latitude}-${it.longitude}`,
            city: it.name,
            name: it.name,
            country: it.country,
            region: it.admin1,
            latitude: it.latitude,
            longitude: it.longitude,
            population: it.population,
          })),
        );
      } catch {
        if (requestId === searchRequestIdRef.current) {
          setResults([]);
        }
      } finally {
        if (requestId === searchRequestIdRef.current) {
          setLoadingSearch(false);
        }
      }
    },
    [i18n.language],
  );

  useEffect(() => {
    if (!isSearching || query.length < 2) {
      const timer = setTimeout(() => setResults([]), 0);
      return () => {
        clearTimeout(timer);
        searchRequestIdRef.current += 1;
      };
    }
    const timer = setTimeout(() => void searchCities(query), 350);
    return () => {
      clearTimeout(timer);
      searchRequestIdRef.current += 1;
    };
  }, [query, searchCities, isSearching]);

  const handleFocus = useCallback(() => {
    if (dismissGuardRef.current) return;
    setIsSearching(true);
  }, []);

  const onBlur = useCallback(() => {
    if (dismissGuardRef.current) {
      clearDismissGuard();
      return;
    }
    setIsSearching(false);
  }, [clearDismissGuard]);

  const handleQueryChange = useCallback((value: string) => {
    setQuery(value);
    setIsSearching(true);
  }, []);

  const clearInput = useCallback(() => {
    setQuery("");
    setResults([]);
    setActiveFilter(null);
    setLoadingSearch(false);
  }, []);

  const handleSelectFilter = useCallback(
    (filterId: string | null) => {
      setActiveFilter(filterId);
      setResults([]);
      setLoadingSearch(false);
      if (!filterId || isFilterLabelQuery(query, activeFilter, t)) {
        setQuery("");
      }
      Keyboard.dismiss();
    },
    [activeFilter, query, t],
  );

  const handleClearFilter = useCallback(() => {
    setActiveFilter(null);
    setQuery("");
    setResults([]);
    setLoadingSearch(false);
    Keyboard.dismiss();
  }, []);

  const handleSelectCategorySuggestion = useCallback(
    (category: PoiCategory) => {
      const matchingChip = chipFilters.find(
        (chip) => resolvePoiCategory(chip.id)?.key === category.key,
      );
      setActiveFilter(matchingChip ? matchingChip.id : category.key);
      setQuery(getCleanCategoryLabel(category, t));
      setResults([]);
      setLoadingSearch(false);
      Keyboard.dismiss();
    },
    [chipFilters, t],
  );

  const activeFilterCategory = useMemo(
    () => resolvePoiCategory(activeFilter),
    [activeFilter],
  );

  const leadingChip = useMemo(() => {
    if (
      !activeFilterCategory ||
      !activeFilter ||
      chipFilters.some((chip) => chip.id === activeFilter)
    ) {
      return null;
    }
    return (
      <ActivePoiFilterChip
        category={activeFilterCategory}
        onClear={handleClearFilter}
      />
    );
  }, [activeFilterCategory, activeFilter, chipFilters, handleClearFilter]);

  const suggestionHeader = useMemo(() => {
    if (categorySuggestions.length === 0) return null;
    return (
      <PoiCategorySuggestionHeader
        categories={categorySuggestions}
        onSelect={handleSelectCategorySuggestion}
      />
    );
  }, [categorySuggestions, handleSelectCategorySuggestion]);

  const handleSelectMarkerSearch = useCallback(
    (place: (typeof customPlaces)[number]) => {
      setResults([]);
      setQuery("");
      setLoadingSearch(false);
      Keyboard.dismiss();
      mapRef.current?.flyTo({
        center: [place.longitude, place.latitude],
        zoom: 14,
        duration: 800,
      });
    },
    [],
  );

  const handleSelectCity = useCallback(
    (city: CityResult) => {
      addToSearchHistory(city.name ?? city.city);
      releaseFilterMinZoom();
      setActiveFilter(null);
      setResults([]);
      setQuery("");
      setLoadingSearch(false);
      Keyboard.dismiss();
      mapRef.current?.flyTo({
        center: [city.longitude, city.latitude],
        zoom: 9,
        duration: 1200,
      });
      useMapSheet.getState().replace({ type: "city", city });
    },
    [addToSearchHistory, releaseFilterMinZoom],
  );

  const handleOpenRouteConfig = useCallback(() => {
    Keyboard.dismiss();
    pickRunRef.current += 1;
    pickTargetRef.current = null;
    setPickBusy(false);
    setPickTarget(null);
    setRouteConfigOpen(true);
  }, []);

  const handleCloseRouteConfig = useCallback(() => {
    setRouteConfigOpen(false);
  }, []);

  const handlePickTarget = useCallback((target: RoutePickTarget) => {
    Keyboard.dismiss();
    pickRunRef.current += 1;
    setPickBusy(false);
    pickTargetRef.current = target;
    pickCenterRef.current = null;
    setPickTarget(target);
    setRouteConfigOpen(false);
  }, []);

  const handleTransitItineraryChange = useCallback(
    (itinerary: TransitItinerary | null) => {
      useRouteOverlayStore.getState().setTransitItinerary(itinerary);
    },
    [],
  );

  const handleClearMapRoute = useCallback(() => {
    useRouteOverlayStore.getState().clearRoutes();
  }, []);

  const handleRouteReady = useCallback(
    (routes: any[], _profile: OsrmProfile) => {
      useRouteOverlayStore.getState().setRoutes(routes);
    },
    [],
  );

  const handleCalculateRoute = useCallback((config: RouteConfig) => {
    pickRunRef.current += 1;
    pickTargetRef.current = null;
    setPickBusy(false);
    useRouteOverlayStore.getState().clearAll();
    setRouteDraft(toRouteDraft(config));
    setPendingRoute(config);
    setRouteConfigOpen(false);
    useMapSheet.getState().replace({ type: "route", config });
  }, []);

  const handleClearRoute = useCallback(() => {
    setPendingRoute(null);
    setRouteDraft(EMPTY_ROUTE_DRAFT);
    useRouteOverlayStore.getState().clearAll();
    useMapSheet.getState().close("action");
  }, []);

  const handleRouteStart = useCallback(
    (start: RoutePoint | null, end: RoutePoint) => {
      setRouteDraft({
        startQuery: start?.label ?? "",
        start,
        stops: [],
        endQuery: end.label,
        end,
      });
      setPendingRoute(null);
      useRouteOverlayStore.getState().clearAll();
      useMapSheet.getState().close("action");
      handleOpenRouteConfig();
    },
    [handleOpenRouteConfig],
  );

  const handlePickRouteCustomPlace = useCallback((place: CustomPlace) => {
    const target = pickTargetRef.current;
    if (!target) return;
    pickRunRef.current += 1;
    pickTargetRef.current = null;
    setPickBusy(false);
    setPickTarget(null);
    setRouteDraft((prev) =>
      applyRoutePick(prev, target, {
        label: place.name || place.address || "Marker",
        coordinate: [place.longitude, place.latitude],
      }),
    );
    setRouteConfigOpen(true);
  }, []);

  const handleCancelPick = useCallback(() => {
    pickRunRef.current += 1;
    pickTargetRef.current = null;
    setPickBusy(false);
    setPickTarget(null);
    setRouteConfigOpen(true);
  }, []);

  const handleConfirmPick = useCallback(async () => {
    const target = pickTargetRef.current;
    if (!target || pickBusy) return;
    const run = ++pickRunRef.current;
    pickTargetRef.current = null;
    setPickBusy(true);
    try {
      let center = pickCenterRef.current;
      if (!center) {
        const current = await mapRef.current?.getCenter?.();
        if (
          current &&
          Number.isFinite(current.lng) &&
          Number.isFinite(current.lat)
        ) {
          center = [current.lng, current.lat];
        }
      }
      if (!center) {
        if (run === pickRunRef.current) pickTargetRef.current = target;
        return;
      }
      const [lng, lat] = center;
      const label = await reverseGeocode(
        lat,
        lng,
        `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
        i18n.language,
      );
      if (run !== pickRunRef.current) return;
      setRouteDraft((prev) =>
        applyRoutePick(prev, target, { label, coordinate: [lng, lat] }),
      );
      setPickTarget(null);
      setRouteConfigOpen(true);
    } finally {
      if (run === pickRunRef.current) setPickBusy(false);
    }
  }, [i18n.language, pickBusy]);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (pickTarget) {
        handleCancelPick();
        return true;
      }
      if (routeConfigOpen) {
        setRouteConfigOpen(false);
        return true;
      }
      const sheetState = useMapSheet.getState();
      if (sheetState.surface) {
        sheetState.close("back");
        return true;
      }
      if (pendingRoute) {
        handleClearRoute();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [routeConfigOpen, pickTarget, pendingRoute, handleCancelPick, handleClearRoute]);

  const longPressBlocked = useCallback(
    () => Boolean(pickTargetRef.current || useMapSheet.getState().surface),
    [],
  );
  const longPress = useLongPressPin({
    enabled: !lowPowerEnabled,
    isBlocked: longPressBlocked,
  });

  const webViewStyle = useMemo<ViewStyle>(
    () => ({ visibility: routeConfigOpen ? "hidden" : "visible" }),
    [routeConfigOpen],
  );

  const mapListeners = useMemo(
    () => ({
      mount: {
        rnListener: () => {
          void registerAllIcons();
          centerOnLocationOnce();
          void ensureGlobe();
        },
      },
      load: {
        objectListener: () => {
          void registerAllIcons();
          centerOnLocationOnce();
          setMapReady(true);
        },
      },
      moveend: {
        objectListener: () => {
          if (!pickTargetRef.current) return;
          void mapRef.current?.getCenter?.().then((center: any) => {
            if (
              center &&
              Number.isFinite(center.lng) &&
              Number.isFinite(center.lat)
            ) {
              pickCenterRef.current = [center.lng, center.lat];
            }
          });
        },
      },
      styleimagemissing: {
        objectListener: (event: { id: string }) => {
          if (event.id.startsWith("atlasys-poi-")) void registerIcon(event.id);
        },
      },
      click: {
        objectListener: (e: any) => onMapClick(e),
      },
      dragstart: {
        objectListener: () => dismissSearchKeyboard(),
      },
      touchstart: {
        objectListener: (e: any) => longPress.onTouchStart(e),
      },
      touchmove: {
        objectListener: (e: any) => longPress.onTouchMove(e),
      },
      touchend: {
        objectListener: () => longPress.onTouchEnd(),
      },
      touchcancel: {
        objectListener: () => longPress.onTouchEnd(),
      },
    }),
    [
      registerAllIcons,
      registerIcon,
      centerOnLocationOnce,
      ensureGlobe,
      onMapClick,
      dismissSearchKeyboard,
      longPress.onTouchStart,
      longPress.onTouchMove,
      longPress.onTouchEnd,
    ],
  );

  const [initialCenter] = useState<LocationCoords | undefined>(() =>
    getLocation(),
  );

  const mapOptions = useMemo(
    () => ({
      style: customStyle,
      center: initialCenter,
      zoom: 14,
    }),
    [customStyle, initialCenter],
  );

  const pickTitle = pickTarget
    ? pickTarget.kind === "start"
      ? t("Route_pick_start_title")
      : pickTarget.kind === "end"
        ? t("Route_pick_end_title")
        : t("Route_pick_stop_title")
    : "";
  const pickColor =
    pickTarget?.kind === "start"
      ? screenStyles.startColor.color
      : pickTarget?.kind === "end"
        ? screenStyles.endColor.color
        : screenStyles.stopColor.color;

  return (
    <GestureHandlerRootView style={s.container}>
      <MapProvider
        style={s.mapProvider}
        webViewStyle={webViewStyle}
        webMessageOptions={WEB_MESSAGE_OPTIONS}
        nativeScripts={ROUTE_OVERLAY_SCRIPT}
      >
        <Map ref={mapRef} options={mapOptions} listeners={mapListeners} />
        <RouteOverlay mapRef={mapRef} mapReady={mapReady} />
        <RoutePreviewMarkers
          config={pendingRoute}
          draft={routeDraft}
          picking={Boolean(pickTarget)}
        />
        <CustomPlaceMarkers
          lowPowerEnabled={lowPowerEnabled}
          isPickingRoute={Boolean(pickTarget)}
          onPickRoutePoint={handlePickRouteCustomPlace}
        />
        <UserLocationMarker
          theme={theme}
          hidden={Boolean(pendingRoute || pickTarget)}
        />
        {hasTransitItinerary && !routeConfigOpen && (
          <Pressable
            style={[
              screenStyles.transitAttribution,
              {
                backgroundColor: theme.isDark
                  ? "rgba(0,0,0,0.55)"
                  : "rgba(255,255,255,0.85)",
              },
            ]}
            onPress={() => Linking.openURL(TRANSIT_ATTRIBUTION_URL)}
            accessibilityRole="link"
            accessibilityLabel="Transitous"
          >
            <Text
              style={[
                screenStyles.transitAttributionText,
                { color: theme.isDark ? theme.white : theme.textColor },
              ]}
            >
              {t("Route_transit_attribution")}
            </Text>
          </Pressable>
        )}
      </MapProvider>

      {!routeConfigOpen && !pickTarget && (
        <>
          {pendingRoute ? (
            <View
              style={[
                screenStyles.routeBar,
                { top: Platform.OS === "ios" ? 50 : 45 },
              ]}
            >
              <View style={screenStyles.routeRow}>
                <View
                  style={[
                    screenStyles.routeDot,
                    { backgroundColor: screenStyles.startColor.color },
                  ]}
                />
                <Text style={[screenStyles.routeRowText, { color: theme.textColor }]} numberOfLines={1}>
                  {pendingRoute.start.label}
                </Text>
              </View>
              <View style={screenStyles.routeRow}>
                <View
                  style={[
                    screenStyles.routeDot,
                    { backgroundColor: screenStyles.endColor.color },
                  ]}
                />
                <Text style={[screenStyles.routeRowText, { color: theme.textColor }]} numberOfLines={1}>
                  {pendingRoute.end.label}
                </Text>
                <Pressable
                  onPress={handleOpenRouteConfig}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t("Route_plan_title")}
                  style={screenStyles.routeBarButton}
                >
                  <Pencil size={16} color={theme.subTextColor} />
                </Pressable>
                <Pressable
                  onPress={handleClearRoute}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t("Route_clear_field")}
                  style={screenStyles.routeBarButton}
                >
                  <X size={18} color={theme.subTextColor} />
                </Pressable>
              </View>
            </View>
          ) : (
            <>
              <View style={searchStyles.searchWrapper}>
                <SearchBar
                  query={query}
                  onQueryChange={handleQueryChange}
                  onBlur={onBlur}
                  onFocus={handleFocus}
                  loadingSearch={loadingSearch}
                  onClear={clearInput}
                  inputRef={inputRef}
                />
                <ChipFilters
                  chipFilters={chipFilters}
                  activeFilter={activeFilter}
                  onSelectFilter={handleSelectFilter}
                  leadingItem={leadingChip}
                />
                {query.length === 0 && searchHistory.length > 0 && isSearching && (
                  <SearchHistory
                    onSelectHistory={setQuery}
                    lowPowerEnabled={lowPowerEnabled}
                  />
                )}
                {isSearching &&
                  query.length > 0 &&
                  (categorySuggestions.length > 0 ||
                    results.length > 0 ||
                    filteredMarkers.length > 0) && (
                    <SearchResults
                      results={results}
                      filteredMarkers={filteredMarkers}
                      onSelectMarker={handleSelectMarkerSearch}
                      onSelectCity={handleSelectCity}
                      onClearResults={() => setResults([])}
                      headerComponent={suggestionHeader}
                    />
                  )}
              </View>

              <Pressable
                onPress={handleOpenRouteConfig}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t("Route_plan_title")}
                style={[screenStyles.routeFab, { bottom: insets.bottom + 16 }]}
              >
                <NavigationIcon size={24} color={theme.white} />
              </Pressable>
            </>
          )}
          <MapSettings
            mapRef={mapRef}
            activeFilter={activeFilter}
            mapReady={mapReady}
          />
        </>
      )}

      {pickTarget && (
        <>
          <View style={[screenStyles.pickBar, { top: insets.top + 8 }]}>
            <Pressable
              onPress={handleCancelPick}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t("Nav_back_to_map")}
              style={screenStyles.pickClose}
            >
              <X size={20} color={theme.textColor} />
            </Pressable>
            <View style={screenStyles.pickInfo}>
              <Text style={screenStyles.pickTitle} numberOfLines={1}>
                {pickTitle}
              </Text>
              <Text style={screenStyles.pickHint} numberOfLines={1}>
                {t("Route_pick_map_hint")}
              </Text>
            </View>
            <Pressable
              onPress={handleConfirmPick}
              disabled={pickBusy}
              hitSlop={8}
              accessibilityRole="button"
              style={[screenStyles.pickOk, pickBusy && screenStyles.pickOkBusy]}
            >
              <Text style={screenStyles.pickOkText}>
                {pickBusy ? "…" : "OK"}
              </Text>
            </Pressable>
          </View>

          <View pointerEvents="none" style={screenStyles.pickPin}>
            <View
              style={[screenStyles.pickPinDot, { backgroundColor: pickColor }]}
            >
              <View style={screenStyles.pickPinCenter} />
            </View>
            <View
              style={[screenStyles.pickPinStem, { backgroundColor: pickColor }]}
            />
          </View>
        </>
      )}

      {routeConfigOpen && (
        <RouteConfigScreen
          initialDraft={routeDraft}
          onPickTarget={handlePickTarget}
          onCalculate={handleCalculateRoute}
          onClose={handleCloseRouteConfig}
        />
      )}

      <MapSheetHost
        onRouteStart={handleRouteStart}
        onClearRoute={handleClearRoute}
        onTransitItineraryChange={handleTransitItineraryChange}
        onRouteReady={handleRouteReady}
        onClearMapRoute={handleClearMapRoute}
      />
      <MapDialogHost />
    </GestureHandlerRootView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  mapProvider: { flex: 1 },
});

const getScreenStyles = (theme: AppThemeReturn) =>
  StyleSheet.create({
    startColor: { color: "#22C55E" },
    stopColor: { color: "#F59E0B" },
    endColor: { color: "#EF4444" },
    routeFab: {
      position: "absolute",
      right: 16,
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: theme.primary,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: theme.black,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.2,
      shadowRadius: 5,
      elevation: 3,
      zIndex: 30,
    },
    routeBar: {
      position: "absolute",
      left: 12,
      right: 12,
      height: 100,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 12,
      backgroundColor: theme.inputBg,
      elevation: 3,
      shadowColor: theme.black,
      shadowOpacity: 0.1,
      shadowRadius: 4,
      zIndex: 50,
    },
    routeRow: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    routeDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    routeRowText: {
      flex: 1,
      fontSize: 15,
      fontFamily: fonts.medium,
      color: theme.textColor,
    },
    routeBarButton: {
      width: 30,
      height: 30,
      borderRadius: 6,
      alignItems: "center",
      justifyContent: "center",
    },
    pickBar: {
      position: "absolute",
      left: 12,
      right: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 10,
      paddingVertical: 10,
      borderRadius: 10,
      backgroundColor: theme.cardBg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.borderColor,
      zIndex: 50,
    },
    pickClose: {
      width: 30,
      height: 30,
      borderRadius: 6,
      alignItems: "center",
      justifyContent: "center",
    },
    pickInfo: {
      flex: 1,
    },
    pickTitle: {
      fontSize: 15,
      fontFamily: fonts.semibold,
      color: theme.textColor,
    },
    pickHint: {
      fontSize: 12,
      fontFamily: fonts.regular,
      color: theme.subTextColor,
      marginTop: 1,
    },
    pickOk: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 8,
      backgroundColor: theme.primary,
    },
    pickOkBusy: {
      opacity: 0.6,
    },
    pickOkText: {
      fontSize: 14,
      fontFamily: fonts.semibold,
      color: theme.white,
    },
    pickPin: {
      position: "absolute",
      top: "50%",
      left: "50%",
      marginLeft: -14,
      marginTop: -42,
      alignItems: "center",
      zIndex: 40,
    },
    pickPinDot: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: theme.white,
    },
    pickPinCenter: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: theme.white,
    },
    pickPinStem: {
      width: 2,
      height: 14,
    },
    transitAttribution: {
      position: "absolute",
      left: 12,
      bottom: 12,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
      zIndex: 60,
    },
    transitAttributionText: {
      fontSize: 10,
      fontFamily: fonts.medium,
    },
  });

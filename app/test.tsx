import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Keyboard, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import {
  Map,
  MapProvider,
  Marker,
  MarkerRef,
  type MapRef,
} from "react-native-maplibre-gl-js";
import type { StyleSpecification } from "maplibre-gl";
import {
  POI_CATEGORIES,
  POI_ICON_IDS,
  POI_SYMBOL_LAYER_ID,
  buildCustomPoiStyle,
  buildPoiChipItems,
  usePoiChipFilter,
  usePoiIconUris,
} from "@/lib/geocoding/poiCategories";
import cityStyle from "@/assets/map/city-style.json";
import { LocationCoords, useLocation } from "@/lib/geocoding/location";
import { useAppTheme } from "@/lib/helper/theme";
import { safeFetchJson } from "@/lib/helper/fetchJson";
import { getOsmIdFromNominatim } from "@/lib/geocoding/overpass";
import { useAuthStore } from "@/lib/storage/zustand";
import { useLowPowerMode } from "@/lib/performance/lowPowerMode";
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

const darken = (hex: string, amount: number) => {
  const c = hex.replace("#", "");
  const r = Math.max(0, parseInt(c.substring(0, 2), 16) * (1 - amount));
  const g = Math.max(0, parseInt(c.substring(2, 4), 16) * (1 - amount));
  const b = Math.max(0, parseInt(c.substring(4, 6), 16) * (1 - amount));
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
};

export default function Test() {
  const mapRef = useRef<MapRef | null>(null);
  const pendingIcons = useRef(new Set<string>());
  const customStyle = useMemo(
    () =>
      buildCustomPoiStyle(cityStyle as StyleSpecification, {
        dark: true,
      }),
    [],
  );
  const location = useLocation();
  const centeredOnceRef = useRef(false);
  const latestLocationRef = useRef(location);
  const markerRef = useRef<MarkerRef | null>(null);
  const iconUris = usePoiIconUris();
  const theme = useAppTheme();
  const { t, i18n } = useTranslation();
  const searchStyles = useMemo(() => getStyles(theme), [theme]);
  const { enabled: lowPowerEnabled } = useLowPowerMode();
  const customPlaces = useAuthStore((s) => s.customPlaces);
  const searchHistory = useAuthStore((s) => s.searchHistory);
  const addToSearchHistory = useAuthStore((s) => s.addToSearchHistory);
  const [query, setQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [results, setResults] = useState<CityResult[]>([]);
  const [activeFilter, setActiveFilter] = useState<string | null>(null);
  const [selectedPoi, setSelectedPoi] = useState<{
    name: string;
    type: string;
    subclass: string;
    osm_id: number;
    osm_type: string;
    lat: number;
    lon: number;
  } | null>(null);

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
    latestLocationRef.current = location;
    centerOnLocationOnce();
  }, [location, centerOnLocationOnce]);

  const ensureGlobe = useCallback(async () => {
    if (!mapRef.current) return;
    await mapRef.current.setProjection({ type: "globe" });
  }, []);

  const onMapClick = useCallback(async (event: any) => {
    Keyboard.dismiss();
    const { lng, lat } = event.lngLat;
    if (!mapRef.current) return;

    try {
      const allFeatures = await mapRef.current.queryRenderedFeatures(
        event.point,
      );

      const poiFeatures = allFeatures.filter(
        (f: any) =>
          f.layer?.id === POI_SYMBOL_LAYER_ID ||
          f.layer?.["source-layer"] === "poi",
      );
      if (!poiFeatures.length) return;

      let closest = null;
      let minDist = Infinity;

      for (const f of poiFeatures) {
        if (f.geometry.type !== "Point") continue;
        const [fLon, fLat] = f.geometry.coordinates;
        const dist = Math.hypot(fLon - lng, fLat - lat);
        if (dist < minDist) {
          minDist = dist;
          closest = f;
        }
      }

      if (!closest || minDist > 0.001) return;

      const [lon, lat2] = (closest.geometry as any).coordinates;
      const osm_id = Number(closest.id ?? closest.properties?.osm_id) || 0;

      const data = {
        name: closest.properties?.name ?? "Unknown_poi",
        type: closest.properties?.class ?? "",
        subclass: closest.properties?.subclass ?? "",
        osm_id,
        osm_type: closest.properties?.osm_type || undefined,
        lat: lat2,
        lon,
      };

      setSelectedPoi(data);

      if (osm_id === 0) {
        getOsmIdFromNominatim(closest.properties?.name ?? "", lat2, lon).then(
          (result) => {
            if (!result) return;
            setSelectedPoi((prev) =>
              prev && prev.lat === lat2 && prev.lon === lon
                ? {
                    ...prev,
                    osm_id: result.osm_id,
                    osm_type: result.osm_type,
                  }
                : prev,
            );
          },
        );
      }
    } catch {}
  }, []);

  useEffect(() => {
    console.log(selectedPoi);
  }, [selectedPoi]);

  const chipFilters = useMemo(() => buildPoiChipItems(t, CHIP_ICONS), [t]);

  usePoiChipFilter(mapRef, activeFilter);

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

  const searchCities = useCallback(
    async (q: string) => {
      setLoadingSearch(true);
      try {
        const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
          q,
        )}&count=8&language=${(i18n.language || "en").split("-")[0]}&format=json`;
        const resp = await fetch(url);
        if (!resp.ok) {
          setResults([]);
          return;
        }
        const json = (await safeFetchJson<{ results?: any[] }>(resp)) || {};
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
        setResults([]);
      } finally {
        setLoadingSearch(false);
      }
    },
    [i18n.language],
  );

  useEffect(() => {
    if (!query || query.length < 2) {
      const timer = setTimeout(() => setResults([]));
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => void searchCities(query), 350);
    return () => clearTimeout(timer);
  }, [query, searchCities]);

  const onBlur = () => {
    Keyboard.dismiss();
    setIsSearching(false);
  };

  const clearInput = () => {
    setQuery("");
    setResults([]);
  };

  const handleSelectMarkerSearch = (place: (typeof customPlaces)[number]) => {
    setResults([]);
    setQuery("");
    Keyboard.dismiss();
    mapRef.current?.flyTo({
      center: [place.longitude, place.latitude],
      zoom: 14,
      duration: 800,
    });
  };

  const handleSelectCity = (city: CityResult) => {
    addToSearchHistory(city.name ?? city.city);
    setResults([]);
    setQuery("");
    Keyboard.dismiss();
    mapRef.current?.flyTo({
      center: [city.longitude, city.latitude],
      zoom: 9,
      duration: 1200,
    });
  };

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
    }),
    [
      registerAllIcons,
      registerIcon,
      centerOnLocationOnce,
      ensureGlobe,
      onMapClick,
    ],
  );

  const [initialCenter] = useState<LocationCoords | undefined>(() => location);

  const mapOptions = useMemo(
    () => ({
      style: customStyle,
      center: initialCenter,
      zoom: 14,
    }),
    [customStyle, initialCenter],
  );

  return (
    <View style={s.container}>
      <MapProvider>
        <Map ref={mapRef} options={mapOptions} listeners={mapListeners} />
        <Marker
          ref={markerRef}
          options={{
            coordinate: location,
            draggable: false,
            element: {
              innerHTML: `
                      <style>
                        .pin {
                          display: flex;
                          align-items: center;
                          justify-content: center;
                          width: 40px;
                          height: 40px;
                           background: radial-gradient(circle at 50% 50%, ${theme.accentColor}, ${darken(theme.accentColor, 0.4)});
                           border-radius: 50% 50% 50% 50% / 50% 50% 50% 50%;
                          box-shadow:
                            0 4px 8px rgba(0, 0, 0, 0.3),
                            inset 0 2px 4px rgba(255, 255, 255, 0.6);
                          position: relative;
                          cursor: pointer;
                          transition: transform 0.2s ease;
                        }
                      </style>
                      <div class="pin" title="Location">
                      </div>
                    `,
            },
          }}
        />
      </MapProvider>
      <View style={searchStyles.searchWrapper}>
        <SearchBar
          query={query}
          onQueryChange={setQuery}
          onBlur={onBlur}
          onFocus={() => setIsSearching(true)}
          loadingSearch={loadingSearch}
          onClear={clearInput}
        />
        <ChipFilters
          chipFilters={chipFilters}
          activeFilter={activeFilter}
          onSelectFilter={setActiveFilter}
        />
        {query.length === 0 && searchHistory.length > 0 && isSearching && (
          <SearchHistory
            onSelectHistory={setQuery}
            lowPowerEnabled={lowPowerEnabled}
          />
        )}
        {(results.length > 0 || filteredMarkers.length > 0) &&
          query.length > 0 && (
            <SearchResults
              results={results}
              filteredMarkers={filteredMarkers}
              onSelectMarker={handleSelectMarkerSearch}
              onSelectCity={handleSelectCity}
              onClearResults={() => setResults([])}
            />
          )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
});

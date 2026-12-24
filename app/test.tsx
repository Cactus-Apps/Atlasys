import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Keyboard, StyleSheet, View } from "react-native";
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
  buildCustomPoiStyle,
  usePoiIconUris,
} from "@/lib/geocoding/poiCategories";
import darkStyle from "@/assets/map/dark-style.json";
import cityStyle from "@/assets/map/city-style.json";
import { LocationCoords, useLocation } from "@/lib/geocoding/location";
import { useAppTheme } from "@/lib/helper/theme";
import { darken } from "./(tabs)/mapscreen";
import { getOsmIdFromNominatim } from "@/lib/geocoding/overpass";

export default function Test() {
  const mapRef = useRef<MapRef | null>(null);
  const pendingIcons = useRef(new Set<string>());
  const customStyle = useMemo(() => {
    const style = buildCustomPoiStyle(cityStyle as StyleSpecification, {
      dark: true,
    });
    return {
      ...style,
      layers: style.layers
        .filter((layer) => layer.id !== "atlasys-poi-halo")
        .map((layer) =>
          layer.type === "symbol" && layer["source-layer"] === "poi"
            ? {
                ...layer,
                layout: {
                  ...layer.layout,
                  "icon-allow-overlap": false,
                  "icon-ignore-placement": false,
                  "icon-padding": 4,
                  "text-allow-overlap": false,
                  "text-optional": true,
                  "text-padding": 2,
                  "symbol-sort-key": ["coalesce", ["get", "rank"], 999],
                },
              }
            : layer,
        ),
    } as StyleSpecification;
  }, []);
  const location = useLocation();
  const centeredOnceRef = useRef(false);
  const latestLocationRef = useRef(location);
  const markerRef = useRef<MarkerRef | null>(null);
  const iconUris = usePoiIconUris();
  const theme = useAppTheme();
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
          f.layer?.id?.startsWith("atlasys-poi-") ||
          f.layer?.id?.startsWith("poi_") ||
          f.layer?.["source-layer"] === "poi",
      );
      if (!poiFeatures.length) return;

      const activeSubclasses = null;

      const filtered = activeSubclasses
        ? poiFeatures.filter(() => activeSubclasses)
        : poiFeatures;

      if (!filtered.length) return;

      let closest = null;
      let minDist = Infinity;

      for (const f of filtered) {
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
      const osm_id = Number(closest.properties?.osm_id) || 0;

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
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
});

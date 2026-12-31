import { memo, useEffect, useMemo } from "react";
import type { MapRef } from "react-native-maplibre-gl-js";
import { useAppTheme } from "@/lib/helper/theme";
import { useRouteOverlayStore } from "@/components/mapComponents/routeOverlayStore";

type Props = {
  mapRef: React.RefObject<MapRef | null>;
  mapReady: boolean;
};

type BoundsTuple = [number, number, number, number];

type BridgePayload = {
  osrm: {
    type: "FeatureCollection";
    features: {
      type: "Feature";
      properties: { color: string; width: number };
      geometry: unknown;
    }[];
  };
  transit: {
    type: "FeatureCollection";
    features: {
      type: "Feature";
      properties: {
        color: string;
        width: number;
        casingWidth: number;
        walking: number;
      };
      geometry: { type: "LineString"; coordinates: [number, number][] };
    }[];
  };
  bounds: BoundsTuple | null;
  fitKey: number;
  padding: { top: number; right: number; bottom: number; left: number };
};

const OVERLAY_PADDING = { top: 175, right: 60, bottom: 140, left: 60 };

function computeBoundsFromLines(lines: number[][][]): BoundsTuple | null {
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;

  for (const line of lines) {
    for (const point of line) {
      const lon = point?.[0];
      const lat = point?.[1];
      if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
      if (lon < minLon) minLon = lon;
      if (lat < minLat) minLat = lat;
      if (lon > maxLon) maxLon = lon;
      if (lat > maxLat) maxLat = lat;
    }
  }

  if (!Number.isFinite(minLon) || !Number.isFinite(minLat)) return null;
  return [minLon, minLat, maxLon, maxLat];
}

function RouteOverlayInner({ mapRef, mapReady }: Props) {
  const routes = useRouteOverlayStore((s) => s.routes);
  const transitItinerary = useRouteOverlayStore((s) => s.transitItinerary);
  const fitVersion = useRouteOverlayStore((s) => s.fitVersion);
  const theme = useAppTheme();

  const bridgePayload = useMemo<BridgePayload>(() => {
    const osrmFeatures: BridgePayload["osrm"]["features"] = [];
    if (routes?.length) {
      for (let i = routes.length - 1; i >= 0; i -= 1) {
        const r = routes[i];
        if (!r?.geometry?.coordinates?.length) continue;
        osrmFeatures.push({
          type: "Feature",
          properties: {
            color: i === 0 ? theme.primaryDark : theme.subTextColor,
            width: i === 0 ? 6 : 3,
          },
          geometry: r.geometry,
        });
      }
    }

    const transitFeatures: BridgePayload["transit"]["features"] = [];
    const lines: number[][][] = [];
    if (transitItinerary) {
      for (const leg of transitItinerary.legs) {
        if (!leg.geometry || leg.geometry.length < 2) continue;
        const width = leg.isWalking ? 4 : 6;
        transitFeatures.push({
          type: "Feature",
          properties: {
            color: leg.color,
            width,
            casingWidth: width + 2.5,
            walking: leg.isWalking ? 1 : 0,
          },
          geometry: { type: "LineString", coordinates: leg.geometry },
        });
        lines.push(leg.geometry);
      }
    }

    let bounds: BoundsTuple | null = null;
    if (transitItinerary && lines.length) {
      bounds = computeBoundsFromLines(lines);
    } else if (routes?.[0]?.geometry?.coordinates) {
      bounds = computeBoundsFromLines([routes[0].geometry.coordinates]);
    }

    return {
      osrm: { type: "FeatureCollection", features: osrmFeatures },
      transit: { type: "FeatureCollection", features: transitFeatures },
      bounds,
      fitKey: fitVersion,
      padding: OVERLAY_PADDING,
    };
  }, [routes, transitItinerary, fitVersion, theme.primaryDark, theme.subTextColor]);

  useEffect(() => {
    if (!mapReady || !mapRef.current) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    const tryPush = () => {
      if (cancelled) return;
      const map = mapRef.current as unknown as {
        __atlasysSyncRouteOverlay?: (p: BridgePayload) => Promise<boolean>;
      } | null;
      if (!map) return;

      let finished = false;
      const timeout = setTimeout(() => {
        if (finished || cancelled) return;
        finished = true;
        scheduleNext();
      }, 600);

      Promise.resolve(map.__atlasysSyncRouteOverlay?.(bridgePayload))
        .then((result) => {
          if (finished || cancelled) return;
          finished = true;
          clearTimeout(timeout);
          if (result !== true) scheduleNext();
        })
        .catch(() => {
          if (finished || cancelled) return;
          finished = true;
          clearTimeout(timeout);
          scheduleNext();
        });
    };

    const scheduleNext = () => {
      if (cancelled || attempt >= 8) return;
      attempt += 1;
      timer = setTimeout(tryPush, 250);
    };

    void tryPush();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [mapRef, mapReady, bridgePayload]);

  return null;
}

export const RouteOverlay = memo(RouteOverlayInner);

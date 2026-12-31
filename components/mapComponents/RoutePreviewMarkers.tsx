import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Marker, type MarkerRef } from "react-native-maplibre-gl-js";
import { getLocation, type LocationCoords, useLocationStore } from "@/lib/geocoding/location";
import { type AppThemeReturn } from "@/lib/helper/theme";
import type {
  RouteConfig,
  RouteDraft,
  RoutePoint,
} from "@/components/mapComponents/RouteConfigScreen";

const darken = (hex: string, amount: number) => {
  const c = hex.replace("#", "");
  const r = Math.max(0, parseInt(c.substring(0, 2), 16) * (1 - amount));
  const g = Math.max(0, parseInt(c.substring(2, 4), 16) * (1 - amount));
  const b = Math.max(0, parseInt(c.substring(4, 6), 16) * (1 - amount));
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
};

const START_HTML = `
  <div style="display:flex; flex-direction:column; align-items:center;">
    <div style="width:40px; height:40px; border-radius:50%; box-shadow: 0 4px 8px rgba(0,0,0,0.3);">
      <svg width="40" height="40" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="startGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#4ADE80"/>
            <stop offset="100%" stop-color="#16A34A"/>
          </radialGradient>
        </defs>
        <circle cx="20" cy="20" r="20" fill="url(#startGrad)"/>
      </svg>
    </div>
  </div>
`;

const END_HTML = `
  <div style="display:flex; flex-direction:column; align-items:center;">
    <div style="width:40px; height:40px; border-radius:50%; box-shadow: 0 4px 8px rgba(0,0,0,0.3);">
      <svg width="40" height="40" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="endGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#F87171"/>
            <stop offset="100%" stop-color="#B91C1C"/>
          </radialGradient>
        </defs>
        <circle cx="20" cy="20" r="20" fill="url(#endGrad)"/>
      </svg>
    </div>
  </div>
`;

const stopHtml = (id: string) => `
  <div style="display:flex; flex-direction:column; align-items:center;">
    <div style="width:40px; height:40px; border-radius:50%; box-shadow: 0 4px 8px rgba(0,0,0,0.3);">
      <svg width="40" height="40" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="${id}" cx="50%" cy="35%" r="60%">
            <stop offset="0%" stop-color="#FBBF24"/>
            <stop offset="100%" stop-color="#D97706"/>
          </radialGradient>
        </defs>
        <circle cx="20" cy="20" r="20" fill="url(#${id})"/>
        <circle cx="20" cy="20" r="5" fill="white" opacity="0.9"/>
      </svg>
    </div>
  </div>
`;

const PointPin = memo(function PointPin({
  coordinate,
  html,
}: {
  coordinate: [number, number];
  html: string;
}) {
  const options = useMemo(
    () => ({
      coordinate,
      draggable: false,
      element: { innerHTML: html },
    }),
    [coordinate, html],
  );

  return <Marker options={options} />;
});

const UserLocationPin = memo(function UserLocationPin({
  theme,
}: {
  theme: AppThemeReturn;
}) {
  const markerRef = useRef<MarkerRef | null>(null);
  const latestCoordsRef = useRef<LocationCoords | undefined>(getLocation());
  const initialRef = useRef<LocationCoords | undefined>(latestCoordsRef.current);
  const [initialCoord, setInitialCoord] = useState<LocationCoords | undefined>(
    initialRef.current,
  );

  useEffect(() => {
    const applyCoords = (coords: LocationCoords | undefined) => {
      if (!coords) return;
      latestCoordsRef.current = coords;
      if (!initialRef.current) {
        initialRef.current = coords;
        setInitialCoord(coords);
      } else {
        void markerRef.current?.setLngLat(coords);
      }
    };

    applyCoords(getLocation());
    const unsub = useLocationStore.subscribe((state) =>
      applyCoords(state.location),
    );
    return () => unsub();
  }, []);

  const innerHTML = useMemo(
    () => `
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
    [theme.accentColor],
  );

  const options = useMemo(
    () =>
      initialCoord
        ? {
            coordinate: initialCoord,
            draggable: false,
            element: { innerHTML },
          }
        : null,
    [initialCoord, innerHTML],
  );

  const listeners = useMemo(
    () => ({
      mount: {
        rnListener: () => {
          const coords = latestCoordsRef.current;
          if (coords) void markerRef.current?.setLngLat(coords);
        },
      },
    }),
    [],
  );

  if (!options) return null;
  return <Marker ref={markerRef} options={options} listeners={listeners} />;
});

export const UserLocationMarker = memo(function UserLocationMarker({
  theme,
  hidden,
}: {
  theme: AppThemeReturn;
  hidden?: boolean;
}) {
  if (hidden) return null;
  return <UserLocationPin theme={theme} />;
});

export const RoutePreviewMarkers = memo(function RoutePreviewMarkers({
  config,
  draft,
  picking,
}: {
  config: RouteConfig | null;
  draft: RouteDraft;
  picking: boolean;
}) {
  const points = useMemo<{
    start: RoutePoint | null;
    end: RoutePoint | null;
    stops: RoutePoint[];
  }>(() => {
    if (config) {
      return {
        start: config.start,
        end: config.end,
        stops: config.stops,
      };
    }
    if (picking) {
      return {
        start: draft.start,
        end: draft.end,
        stops: draft.stops
          .map((stop) => stop.point)
          .filter((point): point is RoutePoint => Boolean(point)),
      };
    }
    return { start: null, end: null, stops: [] };
  }, [config, draft, picking]);

  if (!points.start && !points.end && !points.stops.length) return null;

  return (
    <>
      {points.start && (
        <PointPin coordinate={points.start.coordinate} html={START_HTML} />
      )}
      {points.stops.map((stop, index) => {
        const gradientId = `stopGrad-${index}`;
        return (
          <PointPin
            key={`route-stop-${index}`}
            coordinate={stop.coordinate}
            html={stopHtml(gradientId)}
          />
        );
      })}
      {points.end && (
        <PointPin coordinate={points.end.coordinate} html={END_HTML} />
      )}
    </>
  );
});

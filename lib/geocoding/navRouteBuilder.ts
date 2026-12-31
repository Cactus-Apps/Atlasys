import { useAuthStore } from "@/lib/storage/zustand";
import type { OsrmProfile } from "@/lib/geocoding/osrm";

type RoutePointInput = {
  label: string;
  coordinate: [number, number];
  isHome?: boolean;
};

type OsrmRouteLike = {
  geometry: { type: "LineString"; coordinates: [number, number][] };
  legs?: { steps?: unknown[] }[];
  distance: number;
  duration: number;
};

export function buildNavRouteData(
  route: OsrmRouteLike,
  profile: OsrmProfile,
  start: RoutePointInput,
  end: RoutePointInput,
) {
  const [dLon, dLat] = end.coordinate;
  const { customPlaces } = useAuthStore.getState();
  const homePlace = customPlaces.find((p) => p.category === "home");
  const isHomeDestination =
    !!homePlace &&
    Math.abs(homePlace.longitude - dLon) < 0.0005 &&
    Math.abs(homePlace.latitude - dLat) < 0.0005;

  return {
    id: `nav-${Date.now()}`,
    startName: start.label,
    startCoords: start.coordinate,
    destinationName: end.label,
    destinationCoords: end.coordinate,
    geometry: route.geometry,
    steps: route.legs?.[0]?.steps || [],
    distance: route.distance,
    duration: route.duration,
    profile,
    isHome: !!end.isHome || isHomeDestination,
  };
}

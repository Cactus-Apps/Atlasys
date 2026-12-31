export type PickedPoiFeature = {
  kind: "poi";
  name: string;
  type: string;
  subclass: string;
  osm_id: number;
  osm_type?: string;
  lat: number;
  lon: number;
};

export type PickedCityFeature = {
  kind: "city";
  name: string;
  lat: number;
  lon: number;
  placeClass?: string;
};

export type ResolvedCityOrPoiTap = PickedPoiFeature | PickedCityFeature | null;

const CITY_PLACE_CLASSES = new Set([
  "city",
  "town",
  "village",
  "municipality",
  "suburb",
  "locality",
  "hamlet",
  "borough",
  "quarter",
  "neighbourhood",
]);

const asPoint = (feature: any): [number, number] | null => {
  if (feature?.geometry?.type !== "Point") return null;
  const coords = feature.geometry.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  const lon = Number(coords[0]);
  const lat = Number(coords[1]);
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
  return [lon, lat];
};

const distance2 = (aLon: number, aLat: number, bLon: number, bLat: number) => {
  const dLon = aLon - bLon;
  const dLat = aLat - bLat;
  return dLon * dLon + dLat * dLat;
};

export function resolveCityOrPoiTap(
  features: any[],
  lng: number,
  lat: number,
): ResolvedCityOrPoiTap {
  let closestPoi: PickedPoiFeature | null = null;
  let closestPoiDist = Infinity;
  let closestCity: PickedCityFeature | null = null;
  let closestCityDist = Infinity;

  for (const f of features) {
    const point = asPoint(f);
    if (!point) continue;
    const [fLon, fLat] = point;
    const dist = distance2(fLon, fLat, lng, lat);
    const layerId = String(f?.layer?.id ?? "");
    const sourceLayer = String(f?.layer?.["source-layer"] ?? "");
    const props = f?.properties ?? {};

    const isPoi =
      layerId === "atlasys-poi-symbol" ||
      layerId.startsWith("atlasys-poi-") ||
      layerId.startsWith("poi_") ||
      sourceLayer === "poi";

    if (isPoi) {
      if (dist < closestPoiDist) {
        closestPoiDist = dist;
        closestPoi = {
          kind: "poi",
          name: String(props.name ?? "Unknown_poi"),
          type: String(props.class ?? ""),
          subclass: String(props.subclass ?? ""),
          osm_id: Number(f.id ?? props.osm_id) || 0,
          osm_type: props.osm_type ? String(props.osm_type) : undefined,
          lat: fLat,
          lon: fLon,
        };
      }
      continue;
    }

    const placeClass = String(props.class ?? props.type ?? "").toLowerCase();
    const name = typeof props.name === "string" ? props.name.trim() : "";
    const isCityLike =
      name.length > 0 &&
      (sourceLayer === "place" ||
        CITY_PLACE_CLASSES.has(placeClass) ||
        layerId.toLowerCase().includes("place") ||
        layerId.toLowerCase().includes("city"));

    if (isCityLike && dist < closestCityDist) {
      closestCityDist = dist;
      closestCity = {
        kind: "city",
        name,
        lat: fLat,
        lon: fLon,
        placeClass: placeClass || undefined,
      };
    }
  }

  if (closestPoi && closestPoiDist <= 0.000001) return closestPoi;
  if (closestCity && closestCityDist <= 0.000004) return closestCity;
  // fallback: prefer very close poi, then city
  if (closestPoi && closestPoiDist <= 0.000004) return closestPoi;
  return closestCity;
}

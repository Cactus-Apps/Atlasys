import type { CityPOI } from "./cityoverpass";

export function rankCityPOIs(pois: CityPOI[]): CityPOI[] {
  return pois
    .map((poi) => {
      let score = 0;
      if (poi.image) score += 100000;
      if (poi.stars === 5) score += 80000;
      if (poi.stars && poi.stars >= 4) score += 70000;
      const cat = (poi.category || "").toLowerCase();
      const sub = (poi.subtype || "").toLowerCase();
      if (cat === "museum" || sub === "museum") score += 60000;
      if (poi.cuisine || cat === "food" || sub === "restaurant") score += 60000;
      if (cat === "attraction" || sub === "attraction") score += 30000;
      if (cat === "monument" || sub === "monument") score += 20000;
      if (cat === "artwork" || sub === "artwork") score += 10000;
      if (poi.description) score += 2000;
      if (poi.website) score += 1500;
      if (poi.wikidata || poi.wikipedia) score += 1500;
      if (poi.phone) score += 1000;
      if (poi.openingHours) score += 1000;
      return { poi, score };
    })
    .sort((a, b) => b.score - a.score)
    .map(({ poi }) => poi);
}

export type PoiTier = 0 | 1 | 2 | 3;

export const DEFAULT_TIERS: Record<string, PoiTier> = {
  restaurant: 2,
  sushi: 2,
  bakery: 2,
  cafe: 2,
  bar: 2,
  beer: 2,
  alcohol_shop: 2,
  shop: 2,
  clothing_store: 2,
  grocery: 2,
  finance: 3,
  legal: 3,
  organization: 3,
  construction: 3,
  media: 3,
  logistics: 3,
  office: 3,
  government: 2,
  school: 2,
  hospital: 1,
  atm: 2,
  post: 2,
  lodging: 2,
  campsite: 1,
  car: 2,
  taxi: 2,
  fuel: 2,
  bus: 3,
  railway: 1,
  aerialway: 1,
  entrance: 2,
  harbor: 2,
  attraction: 1,
  viewpoint: 2,
  information: 2,
  lighthouse: 1,
  monument: 1,
  mountain: 1,
  water: 1,
  art_gallery: 2,
  museum: 1,
  music: 2,
  castle: 1,
  sport: 2,
  stadium: 1,
  swimming: 2,
  golf: 2,
  park: 1,
  zoo: 1,
  cemetery: 2,
  parking: 2,
  industry: 3,
  generic: 3,
};

export const SUBCLASS_TIERS: Record<string, PoiTier> = {
  dentist: 2,
  doctors: 2,
  pharmacy: 2,
  veterinary: 3,
  community_centre: 3,
  public_building: 3,
  tram_stop: 3,
  subway_entrance: 3,
  bbq: 3,
  picnic_site: 3,
  dog_park: 3,
  wetland: 3,
  bus_station: 2,
  bus_stop: 3,
  toilets: 3,
  post_box: 3,
  waste_basket: 0,
  telephone: 0,
  bollard: 0,
  bench: 0,
  fire_hydrant: 0,
  street_lamp: 0,
  drinking_water: 3,
  recycling: 3,
  bicycle_parking: 3,
  bicycle_rental: 3,
  shelter: 3,
  fountain: 3,
  hairdresser: 3,
};

export const TIER_1_ZOOM = 7;
export const TIER_2_ZOOM = 14;
export const TIER_3_ZOOM = 16;
export const POI_FULL_ZOOM = 18;
export const POI_CHIP_MIN_ZOOM = 11;
export const POI_LAYER_MAX_ZOOM = 24;
export const POI_MIN_ZOOM = TIER_1_ZOOM;

export const POI_TIER_BY_ZOOM = [
  "step",
  ["zoom"],
  0,
  TIER_1_ZOOM,
  1,
  TIER_2_ZOOM,
  2,
  TIER_3_ZOOM,
  3,
];

export const POI_RANK_BY_ZOOM = [
  "step",
  ["zoom"],
  4,
  TIER_2_ZOOM,
  8,
  TIER_3_ZOOM,
  20,
  POI_FULL_ZOOM,
  40,
];

export function buildPoiTierExpression(
  parentByClass: Record<string, { key: string }>,
): unknown[] {
  const tiers: Record<string, PoiTier> = Object.fromEntries(
    Object.entries(parentByClass).map(([value, category]) => [
      value,
      DEFAULT_TIERS[category.key] ?? 3,
    ]),
  );
  Object.assign(tiers, SUBCLASS_TIERS);
  const pairs = Object.entries(tiers).flat();
  return [
    "match",
    ["get", "subclass"],
    ...pairs,
    ["match", ["get", "class"], ...pairs, 3],
  ];
}

export function buildPoiSortKey(tierExpression: unknown[]): unknown[] {
  return [
    "+",
    ["*", tierExpression, 10000],
    ["coalesce", ["get", "rank"], 9999],
  ];
}

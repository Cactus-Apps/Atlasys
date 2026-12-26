import { useEffect, useState } from "react";
import { Asset } from "expo-asset";
import { EncodingType, readAsStringAsync } from "expo-file-system/legacy";
import { type StyleSpecification } from "maplibre-gl";
import type { ChipFilterItem } from "@/components/mapComponents/searchBar";

export type PoiCategory = {
  key: string;
  label: string;
  color: string;
  icon: number;
  categoryId: string;
  classes: string[];
  labelKey: string;
  quickChip?: boolean;
};

const CategoryIDs = {
  food: "food",
  activities: "activities",
  nature: "nature",
  shopping: "shopping",
  services: "services",
  health: "health",
  transit: "transit",
  tourism: "tourism",
  transport: "transport",
  school: "school",
};

export const COLORS = {
  home: "#2563EB", // Home and Location
  work: "#F59E0B", // Work
  food: "#E67E22", // restaurant, sushi, bakery, cafe, bar, pub, alcohol
  shop: "#4199D4", // shop, grocery
  health: "#D62828", // health
  transport: "#2563EB", // bus, rail, aerialway, entrance, harbor
  car: "#57534E", // car, taxi, fuel, parking
  nature: "#2E7D32", // park, campsite, golf, sport, stadium, mountain, zoo
  water: "#0097A7", // water, swimming
  tourism: "#C2185B", // attraction, monument, art, museum, castle, lighthouse, music, lodging
  service: "#546E7A", //  government, finance, legal, organization, construction, media, logistics, office
  neutral: "#8B8178", // info, viewpoint, cemetery, industry, atm, post
  clothing: "#8E44AD", // clothing
  school: "#2A6F97", // school
};

export const POI_CATEGORIES: PoiCategory[] = [
  {
    key: "restaurant",
    label: "Restaurant",
    color: COLORS.food,
    icon: require("@/assets/map/icons/poi-restaurant.png"),
    classes: ["restaurant", "fast_food", "food_court", "food"],
    categoryId: CategoryIDs.food,
    labelKey: "Filter_restaurants",
    quickChip: true,
  },
  {
    key: "sushi",
    labelKey: "Filter_sushi",
    label: "Sushi",
    color: COLORS.food,
    icon: require("@/assets/map/icons/poi-sushi.png"),
    classes: ["sushi"],
    categoryId: CategoryIDs.food,
  },
  {
    key: "bakery",
    labelKey: "Filter_bakery",
    label: "Bakery",
    color: COLORS.food,
    icon: require("@/assets/map/icons/poi-bakery.png"),
    classes: ["bakery"],
    categoryId: CategoryIDs.food,
  },
  {
    key: "cafe",
    labelKey: "Filter_cafes",
    quickChip: true,
    label: "Cafe",
    color: COLORS.food,
    icon: require("@/assets/map/icons/poi-cafe.png"),
    classes: ["cafe", "ice_cream"],
    categoryId: CategoryIDs.food,
  },
  {
    key: "bar",
    labelKey: "Filter_bars",
    label: "Bar",
    color: COLORS.food,
    icon: require("@/assets/map/icons/poi-bar.png"),
    classes: ["bar", "nightclub"],
    categoryId: CategoryIDs.food,
  },
  {
    key: "beer",
    labelKey: "Filter_bars",
    label: "Pub",
    color: COLORS.food,
    icon: require("@/assets/map/icons/poi-beer.png"),
    classes: ["beer", "biergarten", "pub"],
    categoryId: CategoryIDs.food,
  },
  {
    key: "alcohol_shop",
    labelKey: "Filter_bars",
    label: "Alcohol",
    color: COLORS.food,
    icon: require("@/assets/map/icons/poi-beer.png"),
    classes: ["alcohol_shop", "alcohol", "beverages", "wine"],
    categoryId: CategoryIDs.food,
  },
  {
    key: "shop",
    labelKey: "Filter_shop",
    label: "Shop",
    color: COLORS.shop,
    icon: require("@/assets/map/icons/poi-shop.png"),
    classes: [
      "antiques",
      "beauty",
      "bed",
      "camera",
      "carpet",
      "computer",
      "copyshop",
      "cosmetics",
      "garden_centre",
      "doityourself",
      "erotic",
      "electronics",
      "florist",
      "furniture",
      "video_games",
      "video",
      "gift",
      "hardware",
      "hearing_aids",
      "hifi",
      "interior_decoration",
      "locksmith",
      "lamps",
      "massage",
      "motorcycle",
      "mobile_phone",
      "optician",
      "paint",
      "perfumery",
      "perfume",
      "pet",
      "photo",
      "stationery",
      "tattoo",
      "ticket",
      "toys",
      "travel_agency",
      "weapons",
      "laundry",
      "dry_cleaning",
      "bicycle",
      "hairdresser",
      "houseware",
      "trade",
    ],
    categoryId: CategoryIDs.shopping,
  },
  {
    key: "clothing_store",
    labelKey: "Filter_clothing",
    label: "Clothing",
    color: COLORS.clothing,
    icon: require("@/assets/map/icons/poi-clothing_store.png"),
    classes: [
      "clothing_store",
      "bag",
      "clothes",
      "accessories",
      "boutique",
      "charity",
      "fabric",
      "jewelry",
      "outdoor",
      "second_hand",
      "shoes",
      "sports",
      "tailor",
      "watches",
    ],
    categoryId: CategoryIDs.shopping,
  },
  {
    key: "grocery",
    labelKey: "Filter_groceries",
    label: "Grocery",
    color: COLORS.shop,
    icon: require("@/assets/map/icons/poi-grocery.png"),
    classes: [
      "grocery",
      "supermarket",
      "deli",
      "delicatessen",
      "department_store",
      "greengrocer",
      "marketplace",
      "chemist",
      "chocolate",
      "coffee",
      "convenience",
      "confectionery",
      "farm",
      "frozen_food",
      "general",
      "kiosk",
      "mall",
      "newsagent",
      "tobacco",
      "wholesale",
      "butcher",
      "seafood",
      "cheese",
      "pastry",
      "tea",
      "variety_store",
    ],
    categoryId: CategoryIDs.shopping,
  },
  {
    key: "finance",
    labelKey: "Filter_finance",
    label: "Finance & Insurance",
    color: COLORS.service,
    icon: require("@/assets/map/icons/poi-finance.png"),
    classes: [
      "accountant",
      "financial",
      "financial_advisor",
      "health_insurance",
      "insurance",
      "tax_advisor",
    ],
    categoryId: CategoryIDs.services,
  },
  {
    key: "legal",
    labelKey: "Filter_legal",
    label: "Legal & Security",
    color: COLORS.service,
    icon: require("@/assets/map/icons/poi-legal.png"),
    classes: [
      "bail_bond_agent",
      "lawyer",
      "notary",
      "private_investigator",
      "security",
      "courthouse",
    ],
    categoryId: CategoryIDs.services,
  },
  {
    key: "organization",
    labelKey: "Filter_organizations",
    label: "Organizations",
    color: COLORS.service,
    icon: require("@/assets/map/icons/poi-organization.png"),
    classes: [
      "association",
      "cooperative",
      "foundation",
      "ngo",
      "political_party",
      "religion",
      "union",
    ],
    categoryId: CategoryIDs.services,
  },
  {
    key: "construction",
    labelKey: "Filter_construction",
    label: "Construction & Real Estate",
    color: COLORS.service,
    icon: require("@/assets/map/icons/poi-construction.png"),
    classes: [
      "architect",
      "construction_company",
      "engineer",
      "estate_agent",
      "geodesist",
      "interior_design",
      "property_management",
      "surveyor",
    ],
    categoryId: CategoryIDs.services,
  },
  {
    key: "media",
    labelKey: "Filter_media",
    label: "IT & Media",
    color: COLORS.service,
    icon: require("@/assets/map/icons/poi-media.png"),
    classes: [
      "advertising_agency",
      "graphic_design",
      "it",
      "marketing",
      "newspaper",
      "publisher",
      "telecommunication",
      "web_design",
    ],
    categoryId: CategoryIDs.services,
  },
  {
    key: "logistics",
    labelKey: "Filter_logistics",
    label: "Logistics",
    color: COLORS.service,
    icon: require("@/assets/map/icons/poi-logistics.png"),
    classes: ["courier", "logistics", "moving_company"],
    categoryId: CategoryIDs.services,
  },
  {
    key: "office",
    labelKey: "Filter_office",
    label: "Office",
    color: COLORS.service,
    icon: require("@/assets/map/icons/poi-generic.png"),
    classes: [
      "company",
      "consulting",
      "coworking",
      "employment_agency",
      "energy_supplier",
      "forestry",
      "guide",
      "translator",
      "travel_agent",
      "water_utility",
      "wedding_planner",
    ],
    categoryId: CategoryIDs.services,
  },
  {
    key: "government",
    labelKey: "Filter_government",
    label: "Government",
    color: COLORS.service,
    icon: require("@/assets/map/icons/poi-government.png"),
    classes: [
      "town_hall",
      "townhall",
      "public_building",
      "community_centre",
      "diplomatic",
      "government",
      "harbour_master",
      "quango",
      "police",
      "fire_station",
      "embassy",
    ],
    categoryId: CategoryIDs.services,
  },
  {
    key: "school",
    labelKey: "Filter_schools",
    label: "School",
    color: COLORS.school,
    icon: require("@/assets/map/icons/poi-school.png"),
    classes: [
      "school",
      "kindergarten",
      "college",
      "university",
      "library",
      "books",
      "educational_institution",
      "research",
      "tutoring",
    ],
    categoryId: CategoryIDs.school,
  },
  {
    key: "hospital",
    labelKey: "Filter_hospitals",
    label: "Health",
    color: COLORS.health,
    icon: require("@/assets/map/icons/poi-health.png"),
    classes: [
      "hospital",
      "nursing_home",
      "clinic",
      "dentist",
      "doctors",
      "pharmacy",
      "veterinary",
      "physician",
      "therapist",
    ],
    categoryId: CategoryIDs.health,
  },
  {
    key: "atm",
    labelKey: "Filter_atm",
    label: "Bank / ATM",
    color: COLORS.neutral,
    icon: require("@/assets/map/icons/poi-atm.png"),
    classes: ["atm", "bank"],
    categoryId: CategoryIDs.services,
  },
  {
    key: "post",
    labelKey: "Filter_post",
    label: "Post",
    color: COLORS.neutral,
    icon: require("@/assets/map/icons/poi-post.png"),
    classes: ["post", "post_box", "post_office", "parcel_locker"],
    categoryId: CategoryIDs.services,
  },
  {
    key: "lodging",
    labelKey: "Filter_hotels",
    quickChip: true,
    label: "Lodging",
    color: COLORS.tourism,
    icon: require("@/assets/map/icons/poi-lodging.png"),
    classes: [
      "lodging",
      "hotel",
      "motel",
      "bed_and_breakfast",
      "guest_house",
      "hostel",
      "chalet",
      "alpine_hut",
      "dormitory",
    ],
    categoryId: CategoryIDs.tourism,
  },
  {
    key: "campsite",
    labelKey: "Filter_campsites",
    label: "Campsite",
    color: COLORS.nature,
    icon: require("@/assets/map/icons/poi-campsite.png"),
    classes: ["campsite", "camp_site", "caravan_site"],
    categoryId: CategoryIDs.nature,
  },
  {
    key: "car",
    labelKey: "Filter_automotive",
    label: "Car",
    color: COLORS.car,
    icon: require("@/assets/map/icons/poi-car.png"),
    classes: [
      "car",
      "car_repair",
      "car_parts",
      "car_rental",
      "car_wash",
      "car_sharing",
    ],
    categoryId: CategoryIDs.services,
  },
  {
    key: "taxi",
    labelKey: "Filter_taxi",
    label: "Taxi",
    color: COLORS.car,
    icon: require("@/assets/map/icons/poi-taxi.png"),
    classes: ["taxi"],
    categoryId: CategoryIDs.services,
  },
  {
    key: "fuel",
    labelKey: "Filter_fuel",
    label: "Fuel",
    color: COLORS.car,
    icon: require("@/assets/map/icons/poi-fuel.png"),
    classes: ["fuel", "charging_station"],
    categoryId: CategoryIDs.services,
  },
  {
    key: "bus",
    labelKey: "Filter_bus",
    label: "Bus",
    color: COLORS.transport,
    icon: require("@/assets/map/icons/poi-bus.png"),
    classes: ["bus", "bus_stop", "bus_station"],
    categoryId: CategoryIDs.transport,
  },
  {
    key: "railway",
    labelKey: "Filter_train",
    label: "Rail",
    color: COLORS.transport,
    icon: require("@/assets/map/icons/poi-transit.png"),
    classes: [
      "railway",
      "station",
      "halt",
      "tram_stop",
      "subway",
      "railway_light",
      "railway_metro",
    ],
    categoryId: CategoryIDs.transport,
  },
  {
    key: "aerialway",
    labelKey: "Filter_aerialway",
    label: "Aerialway",
    color: COLORS.transport,
    icon: require("@/assets/map/icons/poi-aerialway.png"),
    classes: ["aerialway", "airport", "airfield", "heliport"],
    categoryId: CategoryIDs.transport,
  },
  {
    key: "entrance",
    labelKey: "Filter_entrance",
    label: "Entrance",
    color: COLORS.transport,
    icon: require("@/assets/map/icons/poi-entrance.png"),
    classes: ["entrance", "subway_entrance", "train_station_entrance"],
    categoryId: CategoryIDs.transport,
  },
  {
    key: "harbor",
    labelKey: "Filter_harbor",
    label: "Harbor / Ferry",
    color: COLORS.transport,
    icon: require("@/assets/map/icons/poi-harbor.png"),
    classes: ["harbor", "marina", "dock", "ferry", "ferry_terminal"],
    categoryId: CategoryIDs.transport,
  },
  {
    key: "attraction",
    labelKey: "Filter_attractions",
    quickChip: true,
    label: "Attraction",
    color: COLORS.tourism,
    icon: require("@/assets/map/icons/poi-attraction.png"),
    classes: [
      "attraction",
      "amusement_park",
      "theme_park",
      "tower",
      "windmill",
    ],
    categoryId: CategoryIDs.tourism,
  },
  {
    key: "viewpoint",
    labelKey: "Filter_attractions",
    label: "Viewpoint",
    color: COLORS.neutral,
    icon: require("@/assets/map/icons/poi-viewpoint.png"),
    classes: ["viewpoint"],
    categoryId: CategoryIDs.services,
  },
  {
    key: "information",
    labelKey: "Filter_information",
    label: "Info",
    color: COLORS.neutral,
    icon: require("@/assets/map/icons/poi-information.png"),
    classes: ["information"],
    categoryId: CategoryIDs.services,
  },
  {
    key: "lighthouse",
    labelKey: "Filter_attractions",
    label: "Lighthouse",
    color: COLORS.tourism,
    icon: require("@/assets/map/icons/poi-lighthouse.png"),
    classes: ["lighthouse"],
    categoryId: CategoryIDs.tourism,
  },
  {
    key: "monument",
    labelKey: "Filter_attractions",
    label: "Monument",
    color: COLORS.tourism,
    icon: require("@/assets/map/icons/poi-monument.png"),
    classes: ["monument", "memorial"],
    categoryId: CategoryIDs.tourism,
  },
  {
    key: "mountain",
    labelKey: "Filter_mountains",
    label: "Mountain",
    color: COLORS.nature,
    icon: require("@/assets/map/icons/poi-mountain.png"),
    classes: ["volcano", "mountain"],
    categoryId: CategoryIDs.nature,
  },
  {
    key: "water",
    labelKey: "Filter_water",
    label: "Water",
    color: COLORS.water,
    icon: require("@/assets/map/icons/poi-water.png"),
    classes: ["water", "wetland", "spring", "waterfall"],
    categoryId: CategoryIDs.nature,
  },
  {
    key: "art_gallery",
    labelKey: "Filter_art",
    label: "Art / Culture",
    color: COLORS.tourism,
    icon: require("@/assets/map/icons/poi-art_gallery.png"),
    classes: [
      "art_gallery",
      "art",
      "artwork",
      "gallery",
      "arts_centre",
      "cinema",
    ],
    categoryId: CategoryIDs.tourism,
  },
  {
    key: "museum",
    labelKey: "Filter_museums",
    quickChip: true,
    label: "Museum",
    color: COLORS.tourism,
    icon: require("@/assets/map/icons/poi-museum.png"),
    classes: ["theatre", "museum"],
    categoryId: CategoryIDs.tourism,
  },
  {
    key: "music",
    labelKey: "Filter_livemusic",
    label: "Music",
    color: COLORS.tourism,
    icon: require("@/assets/map/icons/poi-music.png"),
    classes: ["music", "musical_instrument"],
    categoryId: CategoryIDs.tourism,
  },
  {
    key: "castle",
    labelKey: "Filter_attractions",
    label: "Castle",
    color: COLORS.tourism,
    icon: require("@/assets/map/icons/poi-castle.png"),
    classes: ["castle", "ruins"],
    categoryId: CategoryIDs.tourism,
  },
  {
    key: "sport",
    labelKey: "Filter_gym",
    label: "Sport",
    color: COLORS.nature,
    icon: require("@/assets/map/icons/poi-sport.png"),
    classes: [
      "american_football",
      "soccer",
      "baseball",
      "basketball",
      "tennis",
      "cricket",
      "pitch",
      "skiing",
      "sports_centre",
      "fitness_centre",
    ],
    categoryId: CategoryIDs.nature,
  },
  {
    key: "stadium",
    labelKey: "Filter_gym",
    label: "Stadium",
    color: COLORS.nature,
    icon: require("@/assets/map/icons/poi-stadium.png"),
    classes: ["stadium"],
    categoryId: CategoryIDs.nature,
  },
  {
    key: "swimming",
    labelKey: "Filter_swimming",
    label: "Swimming",
    color: COLORS.water,
    icon: require("@/assets/map/icons/poi-swimming.png"),
    classes: ["swimming", "swimming_area", "swimming_pool", "water_park"],
    categoryId: CategoryIDs.activities,
  },
  {
    key: "golf",
    labelKey: "Filter_golf",
    label: "Golf",
    color: COLORS.nature,
    icon: require("@/assets/map/icons/poi-golf.png"),
    classes: ["golf", "golf_course", "miniature_golf"],
    categoryId: CategoryIDs.nature,
  },
  {
    key: "park",
    labelKey: "Filter_parks",
    label: "Park",
    color: COLORS.nature,
    icon: require("@/assets/map/icons/poi-park.png"),
    classes: ["park", "bbq", "garden", "dog_park", "picnic_site", "playground"],
    categoryId: CategoryIDs.nature,
  },
  {
    key: "zoo",
    labelKey: "Filter_attractions",
    label: "Zoo",
    color: COLORS.nature,
    icon: require("@/assets/map/icons/poi-zoo.png"),
    classes: [
      "zoo",
      "enclosure",
      "petting_zoo",
      "aviary",
      "wildlife_park",
      "birds",
      "safari_park",
      "butterfly",
      "falconry",
      "reptile",
      "terrarium",
      "aquarium",
    ],
    categoryId: CategoryIDs.nature,
  },
  {
    key: "cemetery",
    labelKey: "Filter_cemetery",
    label: "Cemetery",
    color: COLORS.neutral,
    icon: require("@/assets/map/icons/poi-cemetery.png"),
    classes: ["cemetery", "grave_yard"],
    categoryId: CategoryIDs.services,
  },
  {
    key: "parking",
    labelKey: "Filter_parking",
    label: "Parking",
    color: COLORS.car,
    icon: require("@/assets/map/icons/poi-parking.png"),
    classes: ["parking", "parking_garage"],
    categoryId: CategoryIDs.services,
  },
  {
    key: "industry",
    labelKey: "Filter_industry",
    label: "Industry",
    color: COLORS.neutral,
    icon: require("@/assets/map/icons/poi-industry.png"),
    classes: ["industry", "warehouse"],
    categoryId: CategoryIDs.services,
  },
  {
    key: "generic",
    labelKey: "Filter_other",
    label: "Other",
    color: COLORS.neutral,
    icon: require("@/assets/map/icons/poi-generic.png"),
    classes: [
      "prison",
      "toilets",
      "drinking_water",
      "telephone",
      "commercial",
      "building",
      "dam",
      "shelter",
      "ranger_station",
      "bicycle_rental",
      "recycling",
      "bicycle_parking",
      "fountain",
    ],
    categoryId: CategoryIDs.services,
  },
];

export const POI_ICON_IDS: Record<string, string> = Object.fromEntries(
  POI_CATEGORIES.map((category) => [
    category.key,
    `atlasys-poi-${category.key}`,
  ]),
);

const PARENT_BY_CLASS: Record<string, PoiCategory> = {};
for (const category of POI_CATEGORIES) {
  for (const value of [category.key, ...category.classes]) {
    PARENT_BY_CLASS[value] = category;
  }
}

export const POI_LEGEND = POI_CATEGORIES.map((category) => ({
  id: POI_ICON_IDS[category.key],
  label: category.label,
  color: category.color,
}));

export const POI_QUICK_CHIP_IDS = POI_CATEGORIES.filter(
  (category) => category.quickChip,
).map((category) => category.key);

const POI_CATEGORY_BY_KEY: Record<string, PoiCategory> = Object.fromEntries(
  POI_CATEGORIES.map((category) => [category.key, category]),
);

export function buildPoiChipItems(
  translate: (key: string) => string,
  icons: Record<string, ChipFilterItem["icon"]> = {},
  ids: readonly string[] = POI_QUICK_CHIP_IDS,
): ChipFilterItem[] {
  return ids.flatMap((id) => {
    const category = POI_CATEGORY_BY_KEY[id];
    if (!category) return [];
    return [
      {
        id: category.key,
        label: translate(category.labelKey),
        color: category.color,
        icon: icons[category.key] ?? null,
      },
    ];
  });
}

export type PoiTier = 0 | 1 | 2 | 3;

const DEFAULT_TIERS: Record<string, PoiTier> = {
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

const SUBCLASS_TIERS: Record<string, PoiTier> = {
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

function buildCategoryMatchExpression<T>(
  valueOf: (category: PoiCategory) => T,
  fallback: T,
): unknown[] {
  const pairs = Object.entries(PARENT_BY_CLASS).flatMap(([value, category]) => [
    value,
    valueOf(category),
  ]);
  return [
    "match",
    ["get", "subclass"],
    ...pairs,
    ["match", ["get", "class"], ...pairs, fallback],
  ];
}

export function buildPoiIconImageExpression(): unknown[] {
  return buildCategoryMatchExpression(
    (category) => POI_ICON_IDS[category.key],
    POI_ICON_IDS.generic,
  );
}

export function buildPoiColorExpression(): unknown[] {
  return buildCategoryMatchExpression((category) => category.color, "#6C757D");
}

export function buildPoiTierExpression(): unknown[] {
  const tiers: Record<string, PoiTier> = Object.fromEntries(
    Object.entries(PARENT_BY_CLASS).map(([value, category]) => [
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

const POI_SOURCE_ID = "openmaptiles";
const POI_SOURCE_LAYER = "poi";
export const POI_SYMBOL_LAYER_ID = "atlasys-poi-symbols";

const TIER_1_ZOOM = 7;
const TIER_2_ZOOM = 14;
const TIER_3_ZOOM = 16;
const POI_FULL_ZOOM = 18;
const POI_CHIP_MIN_ZOOM = 11;
const POI_LAYER_MAX_ZOOM = 24;

const POI_MIN_ZOOM = TIER_1_ZOOM;
const POI_TIER_BY_ZOOM = [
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
const POI_RANK_BY_ZOOM = [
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

function buildPoiNameExpression(): unknown[] {
  return ["any", ["has", "name:latin"], ["has", "name_en"], ["has", "name"]];
}

function buildChipMatchExpression(values: string[]): unknown[] {
  const pairs = [...new Set(values)].flatMap((value) => [value, true]);
  return [
    "match",
    ["get", "subclass"],
    ...pairs,
    ["match", ["get", "class"], ...pairs, false],
  ];
}

export function buildPoiFilter(activeFilter?: string | null): unknown[] {
  const tier = buildPoiTierExpression();
  const base: unknown[] = [
    "all",
    ["match", ["geometry-type"], ["Point", "MultiPoint"], true, false],
    [">", tier, 0],
  ];
  const category = activeFilter ? POI_CATEGORY_BY_KEY[activeFilter] : undefined;
  if (category) {
    return [
      ...base,
      buildChipMatchExpression([category.key, ...category.classes]),
      ["any", buildPoiNameExpression(), [">=", ["zoom"], POI_FULL_ZOOM]],
    ];
  }
  return [
    ...base,
    [
      "any",
      [
        "all",
        buildPoiNameExpression(),
        ["<=", tier, POI_TIER_BY_ZOOM],
        ["<=", ["coalesce", ["get", "rank"], 999], POI_RANK_BY_ZOOM],
      ],
      [">=", ["zoom"], POI_FULL_ZOOM],
    ],
  ];
}

export type PoiFilterMapTarget = {
  setFilter(layerId: string, filter: unknown): unknown;
  setLayerZoomRange?(
    layerId: string,
    minzoom: number,
    maxzoom: number,
  ): unknown;
};

export function applyPoiChipFilter(
  map: PoiFilterMapTarget | null | undefined,
  activeFilter: string | null,
): void {
  if (!map) return;
  const chipActive = Boolean(
    activeFilter && POI_CATEGORY_BY_KEY[activeFilter],
  );
  void Promise.resolve(
    map.setFilter(POI_SYMBOL_LAYER_ID, buildPoiFilter(activeFilter)),
  )
    .then(() =>
      map.setLayerZoomRange?.(
        POI_SYMBOL_LAYER_ID,
        chipActive ? POI_CHIP_MIN_ZOOM : POI_MIN_ZOOM,
        POI_LAYER_MAX_ZOOM,
      ),
    )
    .catch(() => {});
}

export function usePoiChipFilter(
  mapRef: { current: PoiFilterMapTarget | null },
  activeFilter: string | null,
): void {
  useEffect(() => {
    applyPoiChipFilter(mapRef.current, activeFilter);
  }, [mapRef, activeFilter]);
}

function buildPoiSortKey(): unknown[] {
  return [
    "+",
    ["*", buildPoiTierExpression(), 10000],
    ["coalesce", ["get", "rank"], 9999],
  ];
}

const POI_DARK_OUTLINE = "#0B1020";

export type PoiStyleOptions = { dark?: boolean; activeFilter?: string | null };

function isDarkStyle(style: StyleSpecification): boolean {
  const id = (style as { id?: string }).id ?? "";
  return `${style.name ?? ""} ${id}`.toLowerCase().includes("dark");
}

function buildPoiSymbolLayer(
  dark: boolean,
  activeFilter?: string | null,
): StyleSpecification["layers"][number] {
  const chipActive = Boolean(
    activeFilter && POI_CATEGORY_BY_KEY[activeFilter],
  );
  return {
    id: POI_SYMBOL_LAYER_ID,
    type: "symbol",
    source: POI_SOURCE_ID,
    "source-layer": POI_SOURCE_LAYER,
    minzoom: chipActive ? POI_CHIP_MIN_ZOOM : POI_MIN_ZOOM,
    filter: buildPoiFilter(activeFilter),
    layout: {
      "icon-image": buildPoiIconImageExpression(),
      "icon-size": 1,
      "icon-allow-overlap": false,
      "icon-ignore-placement": false,
      "icon-padding": 4,
      "text-field": [
        "coalesce",
        ["get", "name:latin"],
        ["get", "name_en"],
        ["get", "name"],
      ],
      "text-font": ["Noto Sans Bold"],
      "text-size": 12,
      "text-max-width": 12,
      "text-anchor": "top",
      "text-offset": [0, 0.8],
      "text-allow-overlap": false,
      "text-optional": true,
      "text-padding": 2,
      "symbol-sort-key": buildPoiSortKey(),
    },
    paint: {
      "text-color": buildPoiColorExpression(),
      "text-halo-color": dark ? POI_DARK_OUTLINE : "#FFFFFF",
      "text-halo-width": dark ? 1.4 : 1.2,
    },
  } as unknown as StyleSpecification["layers"][number];
}

export function buildCustomPoiStyle(
  style: StyleSpecification,
  options?: PoiStyleOptions,
): StyleSpecification {
  const dark = options?.dark ?? isDarkStyle(style);
  const sources = { ...style.sources };
  if (!sources[POI_SOURCE_ID]) {
    sources[POI_SOURCE_ID] = {
      type: "vector",
      url: "https://tiles.openfreemap.org/planet",
    };
  }

  const layers = style.layers.filter(
    (layer) =>
      !("source-layer" in layer && layer["source-layer"] === POI_SOURCE_LAYER),
  ) as StyleSpecification["layers"];

  const index = layers.findIndex((l) => l.id.startsWith("place-"));
  layers.splice(
    index >= 0 ? index : layers.length,
    0,
    buildPoiSymbolLayer(dark, options?.activeFilter),
  );

  return { ...style, sources, layers };
}

function guessMime(uri: string): string {
  if (/\.png($|\?)/i.test(uri)) return "image/png";
  if (/\.jpe?g($|\?)/i.test(uri)) return "image/jpeg";
  if (/\.webp($|\?)/i.test(uri)) return "image/webp";
  return "application/octet-stream";
}

async function assetToDataUri(id: number): Promise<string> {
  const asset = Asset.fromModule(id);
  await asset.downloadAsync();
  const uri = asset.localUri ?? asset.uri;
  const base64 = await readAsStringAsync(uri, {
    encoding: EncodingType.Base64,
  });
  return `data:${guessMime(uri)};base64,${base64}`;
}

export function usePoiIconUris(): Record<string, string | null> {
  const [uris, setUris] = useState<Record<string, string | null>>({});

  useEffect(() => {
    let cancelled = false;
    Promise.all(
      POI_CATEGORIES.map(
        async (category) =>
          [category.key, await assetToDataUri(category.icon)] as const,
      ),
    )
      .then((entries) => {
        if (!cancelled) setUris(Object.fromEntries(entries));
      })
      .catch((cause) => {
        console.warn("POI icons could not be loaded", cause);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return uris;
}

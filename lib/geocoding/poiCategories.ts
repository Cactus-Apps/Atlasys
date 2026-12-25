import { useEffect, useState } from "react";
import { Asset } from "expo-asset";
import { type StyleSpecification } from "maplibre-gl";

export type PoiCategory = {
  key: string;
  label: string;
  color: string;
  icon: number;
  classes: string[];
};

const COLORS = {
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
  },
  {
    key: "sushi",
    label: "Sushi",
    color: COLORS.food,
    icon: require("@/assets/map/icons/poi-sushi.png"),
    classes: ["sushi"],
  },
  {
    key: "bakery",
    label: "Bakery",
    color: COLORS.food,
    icon: require("@/assets/map/icons/poi-bakery.png"),
    classes: ["bakery"],
  },
  {
    key: "cafe",
    label: "Cafe",
    color: COLORS.food,
    icon: require("@/assets/map/icons/poi-cafe.png"),
    classes: ["cafe", "ice_cream"],
  },
  {
    key: "bar",
    label: "Bar",
    color: COLORS.food,
    icon: require("@/assets/map/icons/poi-bar.png"),
    classes: ["bar", "nightclub"],
  },
  {
    key: "beer",
    label: "Pub",
    color: COLORS.food,
    icon: require("@/assets/map/icons/poi-beer.png"),
    classes: ["beer", "biergarten", "pub"],
  },
  {
    key: "alcohol_shop",
    label: "Alcohol",
    color: COLORS.food,
    icon: require("@/assets/map/icons/poi-beer.png"),
    classes: ["alcohol_shop", "alcohol", "beverages", "wine"],
  },
  {
    key: "shop",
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
  },
  {
    key: "clothing_store",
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
  },
  {
    key: "grocery",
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
  },
  {
    key: "finance",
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
  },
  {
    key: "legal",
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
  },
  {
    key: "organization",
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
  },
  {
    key: "construction",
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
  },
  {
    key: "media",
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
  },
  {
    key: "logistics",
    label: "Logistics",
    color: COLORS.service,
    icon: require("@/assets/map/icons/poi-logistics.png"),
    classes: ["courier", "logistics", "moving_company"],
  },
  {
    key: "office",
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
  },
  {
    key: "government",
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
  },
  {
    key: "school",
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
  },
  {
    key: "hospital",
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
  },
  {
    key: "atm",
    label: "Bank / ATM",
    color: COLORS.neutral,
    icon: require("@/assets/map/icons/poi-atm.png"),
    classes: ["atm", "bank"],
  },
  {
    key: "post",
    label: "Post",
    color: COLORS.neutral,
    icon: require("@/assets/map/icons/poi-post.png"),
    classes: ["post", "post_box", "post_office", "parcel_locker"],
  },
  {
    key: "lodging",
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
  },
  {
    key: "campsite",
    label: "Campsite",
    color: COLORS.nature,
    icon: require("@/assets/map/icons/poi-campsite.png"),
    classes: ["campsite", "camp_site", "caravan_site"],
  },
  {
    key: "car",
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
  },
  {
    key: "taxi",
    label: "Taxi",
    color: COLORS.car,
    icon: require("@/assets/map/icons/poi-taxi.png"),
    classes: ["taxi"],
  },
  {
    key: "fuel",
    label: "Fuel",
    color: COLORS.car,
    icon: require("@/assets/map/icons/poi-fuel.png"),
    classes: ["fuel", "charging_station"],
  },
  {
    key: "bus",
    label: "Bus",
    color: COLORS.transport,
    icon: require("@/assets/map/icons/poi-bus.png"),
    classes: ["bus", "bus_stop", "bus_station"],
  },
  {
    key: "railway",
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
  },
  {
    key: "aerialway",
    label: "Aerialway",
    color: COLORS.transport,
    icon: require("@/assets/map/icons/poi-aerialway.png"),
    classes: ["aerialway", "airport", "airfield", "heliport"],
  },
  {
    key: "entrance",
    label: "Entrance",
    color: COLORS.transport,
    icon: require("@/assets/map/icons/poi-entrance.png"),
    classes: ["entrance", "subway_entrance", "train_station_entrance"],
  },
  {
    key: "harbor",
    label: "Harbor / Ferry",
    color: COLORS.transport,
    icon: require("@/assets/map/icons/poi-harbor.png"),
    classes: ["harbor", "marina", "dock", "ferry", "ferry_terminal"],
  },
  {
    key: "attraction",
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
  },
  {
    key: "viewpoint",
    label: "Viewpoint",
    color: COLORS.neutral,
    icon: require("@/assets/map/icons/poi-viewpoint.png"),
    classes: ["viewpoint"],
  },
  {
    key: "information",
    label: "Info",
    color: COLORS.neutral,
    icon: require("@/assets/map/icons/poi-information.png"),
    classes: ["information"],
  },
  {
    key: "lighthouse",
    label: "Lighthouse",
    color: COLORS.tourism,
    icon: require("@/assets/map/icons/poi-lighthouse.png"),
    classes: ["lighthouse"],
  },
  {
    key: "monument",
    label: "Monument",
    color: COLORS.tourism,
    icon: require("@/assets/map/icons/poi-monument.png"),
    classes: ["monument", "memorial"],
  },
  {
    key: "mountain",
    label: "Mountain",
    color: COLORS.nature,
    icon: require("@/assets/map/icons/poi-mountain.png"),
    classes: ["volcano", "mountain"],
  },
  {
    key: "water",
    label: "Water",
    color: COLORS.water,
    icon: require("@/assets/map/icons/poi-water.png"),
    classes: ["water", "wetland", "spring", "waterfall"],
  },
  {
    key: "art_gallery",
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
  },
  {
    key: "museum",
    label: "Museum",
    color: COLORS.tourism,
    icon: require("@/assets/map/icons/poi-museum.png"),
    classes: ["theatre", "museum"],
  },
  {
    key: "music",
    label: "Music",
    color: COLORS.tourism,
    icon: require("@/assets/map/icons/poi-music.png"),
    classes: ["music", "musical_instrument"],
  },
  {
    key: "castle",
    label: "Castle",
    color: COLORS.tourism,
    icon: require("@/assets/map/icons/poi-castle.png"),
    classes: ["castle", "ruins"],
  },
  {
    key: "sport",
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
  },
  {
    key: "stadium",
    label: "Stadium",
    color: COLORS.nature,
    icon: require("@/assets/map/icons/poi-stadium.png"),
    classes: ["stadium"],
  },
  {
    key: "swimming",
    label: "Swimming",
    color: COLORS.water,
    icon: require("@/assets/map/icons/poi-swimming.png"),
    classes: ["swimming", "swimming_area", "swimming_pool", "water_park"],
  },
  {
    key: "golf",
    label: "Golf",
    color: COLORS.nature,
    icon: require("@/assets/map/icons/poi-golf.png"),
    classes: ["golf", "golf_course", "miniature_golf"],
  },
  {
    key: "park",
    label: "Park",
    color: COLORS.nature,
    icon: require("@/assets/map/icons/poi-park.png"),
    classes: ["park", "bbq", "garden", "dog_park", "picnic_site", "playground"],
  },
  {
    key: "zoo",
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
  },
  {
    key: "cemetery",
    label: "Cemetery",
    color: COLORS.neutral,
    icon: require("@/assets/map/icons/poi-cemetery.png"),
    classes: ["cemetery", "grave_yard"],
  },
  {
    key: "parking",
    label: "Parking",
    color: COLORS.car,
    icon: require("@/assets/map/icons/poi-parking.png"),
    classes: ["parking", "parking_garage"],
  },
  {
    key: "industry",
    label: "Industry",
    color: COLORS.neutral,
    icon: require("@/assets/map/icons/poi-industry.png"),
    classes: ["industry", "warehouse"],
  },
  {
    key: "generic",
    label: "Other",
    color: COLORS.neutral,
    icon: require("@/assets/map/icons/poi-generic.png"),
    classes: [
      "prison",
      "toilets",
      "drinking_water",
      "telephone",
      "hairdresser",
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

export function buildPoiIconImageExpression(): unknown[] {
  return [
    "match",
    ["get", "class"],
    ...Object.entries(PARENT_BY_CLASS).flatMap(([value, category]) => [
      value,
      POI_ICON_IDS[category.key],
    ]),
    POI_ICON_IDS.generic,
  ];
}

export function buildPoiColorExpression(): unknown[] {
  return [
    "match",
    ["get", "class"],
    ...Object.entries(PARENT_BY_CLASS).flatMap(([value, category]) => [
      value,
      category.color,
    ]),
    "#6C757D",
  ];
}

const POI_SOURCE_ID = "openmaptiles";
const POI_SOURCE_LAYER = "poi";
const POI_SYMBOL_LAYER_ID = "atlasys-poi-symbols";
const POI_HALO_LAYER_ID = "atlasys-poi-halo";

const POI_MIN_ZOOM = 10;

const POI_RANK_BY_ZOOM = [
  "interpolate",
  ["linear"],
  ["zoom"],
  10,
  1,
  12,
  2,
  14,
  4,
  16,
  8,
  18,
  16,
];

const POI_FILTER = [
  "all",
  ["match", ["geometry-type"], ["Point", "MultiPoint"], true, false],
  ["has", "rank"],
  ["<", ["get", "rank"], POI_RANK_BY_ZOOM],
];

const POI_DARK_OUTLINE = "#0B1020";

export type PoiStyleOptions = { dark?: boolean };

function isDarkStyle(style: StyleSpecification): boolean {
  const id = (style as { id?: string }).id ?? "";
  return `${style.name ?? ""} ${id}`.toLowerCase().includes("dark");
}

function buildPoiHaloLayer(
  dark: boolean,
): StyleSpecification["layers"][number] {
  const color = buildPoiColorExpression();
  return {
    id: POI_HALO_LAYER_ID,
    type: "circle",
    source: POI_SOURCE_ID,
    "source-layer": POI_SOURCE_LAYER,
    minzoom: POI_MIN_ZOOM,
    filter: POI_FILTER,
    paint: {
      "circle-color": color,
      "circle-radius": 12,
      "circle-opacity": dark ? 0.95 : 0.3,
      "circle-stroke-color": "#666",
      "circle-stroke-width": 1,
    },
  } as unknown as StyleSpecification["layers"][number];
}

function buildPoiSymbolLayer(
  dark: boolean,
): StyleSpecification["layers"][number] {
  return {
    id: POI_SYMBOL_LAYER_ID,
    type: "symbol",
    source: POI_SOURCE_ID,
    "source-layer": POI_SOURCE_LAYER,
    minzoom: POI_MIN_ZOOM,
    filter: POI_FILTER,
    layout: {
      "icon-image": buildPoiIconImageExpression(),
      "icon-size": 1,
      "icon-allow-overlap": true,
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
      "text-optional": true,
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

  const layers = style.layers.map((layer) =>
    layer.type === "symbol" && layer["source-layer"] === POI_SOURCE_LAYER
      ? {
          ...layer,
          layout: {
            ...layer.layout,
            "icon-image": buildPoiIconImageExpression(),
            "icon-size": 1,
            "icon-allow-overlap": true,
          },
        }
      : layer,
  ) as StyleSpecification["layers"];

  const firstPoiIndex = layers.findIndex(
    (layer) =>
      layer.type === "symbol" && layer["source-layer"] === POI_SOURCE_LAYER,
  );

  if (firstPoiIndex >= 0) {
    layers.splice(firstPoiIndex, 0, buildPoiHaloLayer(dark));
  } else {
    layers.push(buildPoiHaloLayer(dark), buildPoiSymbolLayer(dark));
  }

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
  const response = await fetch(uri);
  const blob = await response.blob();
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onloadend = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.readAsDataURL(blob);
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
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  return uris;
}

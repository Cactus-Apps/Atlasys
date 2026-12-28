import React, { memo, useCallback, useEffect, useMemo, useRef } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Image as ExpoImage } from "expo-image";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react-native";
import type { MapRef } from "react-native-maplibre-gl-js";
import type { PoiCategory } from "@/lib/geocoding/poiCategories";
import { POI_CATEGORIES, resolvePoiCategory } from "@/lib/geocoding/poiCategories";
import { POI_CHIP_MIN_ZOOM } from "@/lib/geocoding/poiRanking";
import { useAppTheme, type AppThemeReturn } from "@/lib/helper/theme";
import { fonts } from "@/lib/helper/fonts";

const MAX_SUGGESTIONS = 4;
const MIN_QUERY_LENGTH = 2;
const MIN_VISIBLE_ZOOM = 12;
const TARGET_FILTER_ZOOM = 13;
const DEFAULT_MAP_MIN_ZOOM = 0;
const FLY_TO_DURATION_MS = 600;

type SupportedLanguage = "de" | "en" | "es";

const CATEGORY_KEYWORDS: Record<SupportedLanguage, Record<string, string[]>> = {
  de: {
    restaurant: ["essen", "mittagessen", "abendessen", "restaurant", "gastronomie", "pizza", "pizzeria", "burger", "fast food", "imbiss", "döner", "take away", "lieferdienst"],
    sushi: ["sushi", "japanisch", "japanische küche", "ramen", "sashimi", "asia"],
    bakery: ["bäckerei", "brot", "brötchen", "gebäck", "croissant", "kuchen", "baguette", "pastry"],
    cafe: ["kaffee", "café", "espresso", "latte", "cappuccino", "eis", "eisdiele", "ice cream", "cafeteria", "coffee"],
    bar: ["kneipe", "bar", "cocktail", "nachtclub", "club", "nightlife", "nachtleben", "disco", "discothek", "pub", "lounge"],
    beer: ["bier", "biergarten", "brauerei", "brauhaus", "pils", "bierbar", "beer"],
    alcohol_shop: ["wein", "weinhandlung", "weinkeller", "spirituosen", "schnaps", "getränkemarkt", "whisky", "wine", "liquor"],
    shop: ["einkaufen", "shopping", "geschäft", "laden", "store", "boutique", "einkaufszentrum", "einzelhandel"],
    clothing_store: ["kleidung", "mode", "clothes", "fashion", "schuhe", "shoes", "boutique", "jeans", "textilien"],
    grocery: ["supermarkt", "lebensmittel", "markt", "wochenmarkt", "gemüse", "obst", "discounter", "groceries"],
    finance: ["versicherung", "finanzen", "steuer", "steuerberater", "finanzberatung", "kredit", "hypothek", "investment", "insurance", "tax"],
    legal: ["anwalt", "recht", "kanzlei", "notar", "jurist", "rechtsberatung", "lawyer", "abogado"],
    organization: ["verein", "organisation", "nonprofit", "gemeinnützig", "ngo", "stiftung", "initiative"],
    construction: ["immobilien", "bau", "architekt", "hausbau", "baufirma", "makler", "sanierung", "real estate"],
    media: ["internet", "it", "computer", "medien", "software", "elektronik", "hardware", "technik", "telekommunikation"],
    logistics: ["paket", "paketdienst", "dhl", "kurier", "versand", "spedition", "fracht", "lieferung", "logistik", "ups", "parcel"],
    office: ["büro", "coworking", "agentur", "bürobedarf", "arbeitsplatz", "verwaltung"],
    government: ["polizei", "feuerwehr", "rathaus", "behörde", "amt", "stadtverwaltung", "rettungsdienst", "zoll", "gericht", "police", "policia"],
    school: ["schule", "kita", "kindergarten", "uni", "universität", "bibliothek", "bildung", "hochschule", "grundschule", "education", "escuela"],
    hospital: ["apotheke", "arzt", "ärzte", "zahnarzt", "klinik", "krankenhaus", "medizin", "notaufnahme", "gesundheit", "praxis", "ambulanz", "pharmacy", "doctor", "dentist", "farmacia"],
    atm: ["bank", "geldautomat", "geld", "cash", "sparkasse", "bankautomat", "banco"],
    post: ["paketstation", "paketbox", "brief", "briefkasten", "post", "postamt", "einschreiben", "post office", "correos"],
    lodging: ["unterkunft", "schlafen", "übernachtung", "pension", "hotel", "hostel", "gästehaus", "ferienwohnung", "airbnb", "motel", "stay", "alojamiento"],
    campsite: ["camping", "campen", "zelt", "wohnmobil", "caravan", "campingplatz", "stellplatz", "zelten"],
    car: ["autowerkstatt", "werkstatt", "auto", "reparatur", "mietwagen", "autovermietung", "mechaniker", "kfz", "reifen", "waschanlage", "car rental", "car repair", "mechanic"],
    taxi: ["taxi", "cab", "fahrt", "ride", "uber", "bolt", "fahrservice"],
    fuel: ["tanken", "benzin", "diesel", "tankstelle", "ladesäule", "ladestation", "ladepunkt", "supercharger", "ev", "gas station", "petrol", "gasolinera"],
    bus: ["bushaltestelle", "haltestelle", "bus", "autobus", "omnibus", "busbahnhof", "fernbus", "bus stop"],
    railway: ["zug", "bahn", "bahnhof", "s-bahn", "u-bahn", "sbahn", "ubahn", "straßenbahn", "tram", "ice", "train", "station", "metro", "subway", "tren", "estacion"],
    aerialway: ["flughafen", "airport", "flug", "fliegen", "flight", "terminal", "seilbahn", "gondel", "aeropuerto"],
    entrance: ["eingang", "zugang", "einfahrt", "tor", "pforte", "entry", "entrance"],
    harbor: ["fähre", "ferry", "hafen", "port", "boot", "boat", "marina", "anleger", "schiff", "yacht"],
    attraction: ["sehenswürdigkeit", "sehenswuerdigkeit", "sightseeing", "tourist", "wahrzeichen", "landmark", "freizeitpark", "attraktion", "ausflug", "tourismus"],
    viewpoint: ["aussicht", "aussichtspunkt", "aussichtsturm", "panorama", "blick", "view", "lookout"],
    information: ["info", "touristeninfo", "tourist information", "information", "infopunkt", "auskunft", "besucherzentrum"],
    lighthouse: ["leuchtturm", "leuchtfeuer", "lighthouse"],
    monument: ["denkmal", "statue", "skulptur", "monument", "säule", "ehrenmal"],
    mountain: ["berg", "berge", "wandern", "hiking", "hike", "gipfel", "gebirge", "alpen", "wanderweg", "trail"],
    water: ["see", "fluss", "wasserfall", "teich", "bach", "kanal", "meer", "gewässer", "natur", "lake", "river", "waterfall"],
    art_gallery: ["kunst", "galerie", "gallery", "kino", "cinema", "theater", "arte", "ausstellung", "kunsthalle", "oper"],
    museum: ["museum", "museen", "ausstellung", "exhibition", "sammlung", "freilichtmuseum"],
    music: ["live musik", "live music", "konzert", "concert", "musik", "band", "festival", "jazz", "konzertsaal"],
    castle: ["schloss", "burg", "ruine", "palace", "palast", "festung", "burgruine", "castillo"],
    sport: ["fitness", "gym", "fitnessstudio", "fußball", "fussball", "soccer", "tennis", "training", "sport", "basketball", "klettern", "yoga", "gimnasio"],
    stadium: ["stadion", "stadium", "arena", "spielstätte", "tribüne"],
    swimming: ["schwimmen", "schwimmbad", "pool", "baden", "freibad", "hallenbad", "schwimmhalle", "badesee", "strand", "beach", "piscina", "sauna"],
    golf: ["golfplatz", "golf", "golfclub", "golfkurs", "driving range"],
    park: ["grünfläche", "grunflache", "spielplatz", "garten", "garden", "playground", "parque", "park", "volkspark", "stadtpark", "naturschutzgebiet"],
    zoo: ["tierpark", "tiere", "aquarium", "animals", "zoo", "tiergarten", "wildpark", "streichelzoo"],
    cemetery: ["friedhof", "bestattung", "grab", "grabstätte", "krematorium", "cemetery"],
    parking: ["parken", "parkplatz", "parking", "tiefgarage", "garage", "parkhaus", "stellplatz", "aparcamiento", "estacionamiento"],
    industry: ["fabrik", "factory", "industrie", "werk", "produktion", "gewerbegebiet", "lager"],
  },
  en: {
    restaurant: ["food", "dinner", "lunch", "restaurant", "dining", "eat", "pizza", "pizzeria", "burger", "fast food", "takeaway", "takeout", "delivery", "diner", "bistro"],
    sushi: ["sushi", "japanese", "japanese food", "ramen", "sashimi", "asian"],
    bakery: ["bakery", "bread", "pastry", "croissant", "cake", "baked goods", "baguette", "buns", "patisserie"],
    cafe: ["coffee", "cafe", "espresso", "latte", "cappuccino", "ice cream", "gelato", "cafeteria", "tea", "teahouse"],
    bar: ["bar", "pub", "cocktail", "nightclub", "club", "nightlife", "disco", "lounge", "tavern", "kneipe"],
    beer: ["beer", "brewery", "pub", "beer garden", "ale", "lager", "craft beer", "taproom", "biergarten"],
    alcohol_shop: ["wine", "liquor", "spirits", "alcohol", "wine shop", "liquor store", "whiskey", "bottle shop"],
    shop: ["shopping", "shop", "store", "retail", "boutique", "mall", "market", "einkaufen"],
    clothing_store: ["clothes", "clothing", "fashion", "shoes", "apparel", "boutique", "jeans", "tailor", "kleidung"],
    grocery: ["supermarket", "groceries", "grocery", "market", "food market", "produce", "convenience store", "deli", "farmers market"],
    finance: ["insurance", "finance", "financial", "tax", "accountant", "tax advisor", "mortgage", "loan", "investment"],
    legal: ["lawyer", "law", "legal", "attorney", "solicitor", "notary", "court", "abogado"],
    organization: ["organization", "organisation", "nonprofit", "non profit", "ngo", "charity", "foundation", "association", "volunteer"],
    construction: ["real estate", "construction", "builder", "architecture", "architect", "contractor", "property", "realtor", "renovation", "housing"],
    media: ["internet", "it", "computer", "media", "software", "electronics", "tech", "hardware", "digital", "telecom"],
    logistics: ["parcel", "logistics", "courier", "shipping", "delivery", "freight", "dhl", "ups", "fedex", "warehouse"],
    office: ["office", "coworking", "agency", "office supplies", "workspace", "shared office", "business center"],
    government: ["police", "fire station", "city hall", "government", "municipal", "courthouse", "embassy", "customs", "bureau", "policia"],
    school: ["school", "kindergarten", "university", "college", "library", "education", "preschool", "academy", "escuela"],
    hospital: ["pharmacy", "doctor", "dentist", "clinic", "hospital", "medicine", "medical", "health", "urgent care", "emergency", "practitioner"],
    atm: ["bank", "atm", "cash", "money", "cash machine", "cashpoint", "withdrawal", "banco"],
    post: ["post office", "post", "mail", "parcel locker", "mailbox", "letter", "registered mail", "correos"],
    lodging: ["lodging", "hotel", "hostel", "overnight", "stay", "accommodation", "motel", "inn", "bed and breakfast", "guesthouse", "vacation rental", "airbnb"],
    campsite: ["camping", "campsite", "campground", "tent", "caravan", "rv park", "camper"],
    car: ["car repair", "car rental", "mechanic", "auto", "garage", "car wash", "tires", "tyres", "dealership", "car service", "vehicle", "rental car"],
    taxi: ["taxi", "cab", "ride", "ride share", "uber", "lyft", "bolt", "fahrt"],
    fuel: ["gas station", "fuel", "petrol", "gas", "diesel", "charging", "charger", "ev charging", "supercharger", "refuel", "electric vehicle", "gasolinera"],
    bus: ["bus stop", "bus", "bus station", "coach", "transit", "public transport", "autobus", "omnibus", "shuttle", "haltestelle"],
    railway: ["train", "station", "metro", "subway", "railway", "rail", "tram", "light rail", "platform", "s-bahn", "u-bahn", "tren", "estacion"],
    aerialway: ["airport", "flight", "fly", "airfield", "terminal", "cable car", "gondola", "ski lift", "airline", "flughafen", "aeropuerto"],
    entrance: ["entrance", "entry", "gate", "door", "access", "eingang", "zugang"],
    harbor: ["ferry", "harbor", "harbour", "port", "boat", "marina", "dock", "pier", "ship", "yacht", "mooring", "hafen"],
    attraction: ["sightseeing", "tourist", "landmark", "attraction", "amusement park", "theme park", "tour", "sight", "sehenswurdigkeit"],
    viewpoint: ["viewpoint", "view", "panorama", "lookout", "overlook", "scenic", "vista", "aussicht", "aussichtspunkt"],
    information: ["info", "information", "tourist information", "visitor center", "information center", "help desk", "touristeninfo"],
    lighthouse: ["lighthouse", "beacon", "leuchtturm"],
    monument: ["monument", "statue", "memorial", "sculpture", "denkmal", "plaque", "column"],
    mountain: ["mountain", "hike", "hiking", "peak", "summit", "trail", "alps", "hill", "climbing", "berg", "berge"],
    water: ["lake", "river", "waterfall", "water", "nature", "pond", "stream", "canal", "sea", "see", "fluss"],
    art_gallery: ["art", "gallery", "cinema", "theater", "theatre", "movie", "exhibition", "opera", "arte"],
    museum: ["museum", "exhibition", "exhibit", "collection", "heritage", "history museum", "science museum"],
    music: ["live music", "concert", "music", "band", "gig", "festival", "jazz", "venue", "symphony"],
    castle: ["castle", "palace", "ruin", "fortress", "schloss", "burg", "citadel", "manor"],
    sport: ["fitness", "gym", "soccer", "football", "tennis", "training", "sport", "sports", "basketball", "running", "climbing", "yoga", "gimnasio"],
    stadium: ["stadium", "arena", "sports ground", "ballpark", "field", "stadion"],
    swimming: ["swimming", "swimming pool", "pool", "bathing", "beach", "lido", "aquatic center", "swim", "water park", "piscina"],
    golf: ["golf", "golf course", "golf club", "driving range", "mini golf", "putting green"],
    park: ["park", "garden", "playground", "green space", "public park", "nature reserve", "botanical garden", "parque", "spielplatz"],
    zoo: ["zoo", "aquarium", "animals", "animal", "wildlife", "wildlife park", "petting zoo", "aviary", "tierpark"],
    cemetery: ["cemetery", "graveyard", "burial", "grave", "crematorium", "memorial park", "friedhof"],
    parking: ["parking", "parking lot", "car park", "garage", "valet", "park and ride", "parken", "parkplatz", "tiefgarage", "aparcamiento"],
    industry: ["factory", "industry", "industrial", "manufacturing", "plant", "works", "warehouse", "fabrik"],
  },
  es: {
    restaurant: ["comida", "restaurante", "almuerzo", "cena", "desayuno", "pizza", "pizzeria", "hamburguesa", "burger", "comida rapida", "para llevar", "delivery", "taperia", "tapas"],
    sushi: ["sushi", "japones", "comida japonesa", "ramen", "sashimi", "asiatica"],
    bakery: ["panaderia", "pan", "bolleria", "pasteleria", "croissant", "pastel", "tarta", "baguette", "bread", "pastry"],
    cafe: ["cafe", "cafeteria", "coffee", "espresso", "latte", "cortado", "helado", "heladeria", "te", "ice cream"],
    bar: ["bar", "pub", "cocktail", "cocteleria", "club nocturno", "discoteca", "vida nocturna", "taberna", "nachtleben"],
    beer: ["cerveza", "cerveceria", "fabrica de cerveza", "cerveza artesanal", "biergarten", "pub", "beer"],
    alcohol_shop: ["vino", "vineria", "licores", "licoreria", "destileria", "bebidas", "whisky", "wine", "liquor"],
    shop: ["compras", "tienda", "shopping", "boutique", "centro comercial", "comercio", "store", "einkaufen"],
    clothing_store: ["ropa", "moda", "calzado", "zapatos", "boutique", "jeans", "textil", "sastreria", "clothes", "shoes"],
    grocery: ["supermercado", "mercado", "alimentos", "comestibles", "fruteria", "verduleria", "tienda de comestibles", "bodega", "hipermercado", "supermarket", "groceries"],
    finance: ["seguros", "finanzas", "financiera", "impuestos", "asesor fiscal", "contabilidad", "hipoteca", "prestamo", "inversion", "insurance", "tax"],
    legal: ["abogado", "derecho", "juridico", "notaria", "bufete", "tribunal", "asesoria legal", "lawyer"],
    organization: ["organizacion", "ong", "asociacion", "fundacion", "sin animo de lucro", "beneficencia", "cooperativa", "nonprofit"],
    construction: ["inmobiliaria", "construccion", "arquitecto", "obra", "contratista", "reforma", "vivienda", "propiedad", "promotora", "real estate"],
    media: ["internet", "informatica", "ordenadores", "medios", "software", "electronica", "tecnologia", "hardware", "digital", "telecomunicaciones"],
    logistics: ["paquete", "mensajeria", "envios", "logistica", "transporte", "carga", "dhl", "ups", "fedex", "almacen", "parcel"],
    office: ["oficina", "coworking", "agencia", "material de oficina", "espacio de trabajo", "centro de negocios", "despacho"],
    government: ["policia", "bomberos", "ayuntamiento", "administracion", "gobierno", "juzgado", "embajada", "aduana", "oficina publica", "police", "fire station"],
    school: ["escuela", "guarderia", "kindergarten", "universidad", "biblioteca", "educacion", "colegio", "instituto", "academia", "formacion", "library", "education"],
    hospital: ["farmacia", "medico", "dentista", "clinica", "hospital", "medicina", "salud", "urgencias", "centro de salud", "odontologo", "pharmacy", "doctor"],
    atm: ["banco", "cajero", "cajero automatico", "dinero", "efectivo", "cash", "atm", "bank"],
    post: ["correos", "oficina de correos", "paquete", "buzon", "carta", "casillero", "paqueteria", "post office"],
    lodging: ["alojamiento", "hotel", "hostal", "posada", "pernocta", "dormir", "apartamento turistico", "casa rural", "motel", "airbnb", "estancia", "stay", "overnight"],
    campsite: ["camping", "acampada", "tienda de campana", "caravana", "autocaravana", "campamento", "zona de camping"],
    car: ["taller", "mecanico", "coche", "auto", "reparacion", "alquiler de coches", "rent a car", "concesionario", "neumaticos", "lavado de coches", "vehiculo", "car repair", "car rental"],
    taxi: ["taxi", "cab", "viaje", "carrera", "uber", "bolt", "cabify", "servicio de taxi", "ride"],
    fuel: ["gasolinera", "gasolina", "gas", "diesel", "combustible", "cargador", "carga electrica", "punto de recarga", "supercharger", "vehiculo electrico", "estacion de servicio", "gas station", "petrol"],
    bus: ["parada de autobus", "autobus", "bus", "estacion de autobuses", "omnibus", "autocar", "transporte publico", "lanzadera", "bus stop"],
    railway: ["tren", "estacion", "metro", "ferrocarril", "tranvia", "andén", "cercanias", "subway", "train", "station", "s-bahn", "u-bahn"],
    aerialway: ["aeropuerto", "vuelo", "volar", "terminal", "aerodromo", "teleférico", "gondola", "aerolinea", "airport", "flight"],
    entrance: ["entrada", "acceso", "porton", "puerta", "ingreso", "entrance", "eingang"],
    harbor: ["ferry", "puerto", "barco", "embarcadero", "marina", "muelle", "lancha", "yate", "transbordador", "harbor", "port", "boat"],
    attraction: ["atraccion", "turismo", "turistico", "monumento", "parque de atracciones", "visita", "punto de interes", "sightseeing", "landmark", "tourist"],
    viewpoint: ["mirador", "vista", "panorama", "punto de vista", "viewpoint", "view", "aussichtspunkt"],
    information: ["informacion", "oficina de turismo", "turismo", "centro de informacion", "atencion al visitante", "info", "tourist information"],
    lighthouse: ["faro", "lighthouse", "leuchtturm"],
    monument: ["monumento", "estatua", "escultura", "memorial", "homenaje", "columna", "statue", "denkmal"],
    mountain: ["montana", "senderismo", "senda", "cima", "pico", "escalada", "sierra", "hiking", "berg"],
    water: ["lago", "rio", "cascada", "agua", "naturaleza", "embalse", "arroyo", "canal", "mar", "lake", "river", "waterfall"],
    art_gallery: ["arte", "galeria", "cine", "teatro", "exposicion", "sala de arte", "opera", "gallery", "cinema", "theater"],
    museum: ["museo", "museos", "exposicion", "coleccion", "patrimonio", "exhibition", "museum"],
    music: ["musica en vivo", "concierto", "musica", "banda", "festival", "jazz", "sala de conciertos", "live music", "concert"],
    castle: ["castillo", "palacio", "ruina", "fortaleza", "alcazar", "ciudadela", "castle", "palace", "schloss"],
    sport: ["gimnasio", "fitness", "futbol", "soccer", "tennis", "entrenamiento", "deporte", "baloncesto", "atletismo", "escalada", "yoga", "gym", "training"],
    stadium: ["estadio", "arena", "coliseo", "campo de futbol", "stadium", "stadion"],
    swimming: ["piscina", "nadar", "natacion", "playa", "bano", "piscina cubierta", "parque acuatico", "balneario", "pool", "beach", "strand"],
    golf: ["campo de golf", "golf", "club de golf", "minigolf", "pitch and putt", "golfplatz"],
    park: ["parque", "jardin", "area de juegos", "parque infantil", "zona verde", "reserva natural", "jardin botanico", "park", "garden", "playground"],
    zoo: ["zoo", "parque zoologico", "acuario", "animales", "fauna", "zoologico", "aquarium", "animals"],
    cemetery: ["cementerio", "camposanto", "sepultura", "tumba", "crematorio", "cemetery", "friedhof"],
    parking: ["aparcamiento", "estacionamiento", "parking", "garaje", "plaza de parking", "parking subterraneo", "parken", "parkplatz", "garage"],
    industry: ["fabrica", "industria", "planta", "produccion", "taller industrial", "zona industrial", "poligono industrial", "factory"],
  },
};

function resolveKeywordLanguage(language: string): SupportedLanguage {
  const base = language.split("-")[0]?.toLowerCase();
  return base === "de" || base === "es" ? base : "en";
}

type TranslateFn = (key: string, options?: Record<string, unknown>) => string;

type IndexEntry = {
  category: PoiCategory;
  label: string;
  normalizedLabel: string;
  normalizedBaseLabel: string;
  labelTokens: string[];
  keywords: string[];
  dedupeKey: string;
  order: number;
  quickChip: boolean;
};

let cachedLanguage = "";
let cachedT: TranslateFn | null = null;
let cachedIndex: IndexEntry[] = [];

export function normalizePoiSearchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function getCleanCategoryLabel(
  category: PoiCategory,
  t: TranslateFn,
): string {
  const full = t(category.labelKey);
  const head = full.split(" & ")[0]?.trim();
  return head || full || category.label;
}

function buildIndex(t: TranslateFn, language: string): IndexEntry[] {
  const languageKeywords = CATEGORY_KEYWORDS[resolveKeywordLanguage(language)];
  return POI_CATEGORIES.map((category, order) => {
    const fullLabel = t(category.labelKey);
    const label = getCleanCategoryLabel(category, t);
    const normalizedFull = normalizePoiSearchText(fullLabel);
    const keywords = Array.from(
      new Set(
        (languageKeywords[category.key] ?? [])
          .map(normalizePoiSearchText)
          .filter(Boolean),
      ),
    );
    return {
      category,
      label,
      normalizedLabel: normalizePoiSearchText(label),
      normalizedBaseLabel: normalizePoiSearchText(category.label),
      labelTokens: normalizedFull.split(" ").filter(Boolean),
      keywords,
      dedupeKey: category.labelKey,
      order,
      quickChip: Boolean(category.quickChip),
    };
  });
}

function getIndex(t: TranslateFn, language: string): IndexEntry[] {
  if (cachedT !== t || cachedLanguage !== language) {
    cachedT = t;
    cachedLanguage = language;
    cachedIndex = buildIndex(t, language);
  }
  return cachedIndex;
}

function scoreEntry(entry: IndexEntry, q: string): number {
  if (entry.normalizedLabel.startsWith(q)) return 1000;
  if (entry.labelTokens.some((token) => token.startsWith(q))) return 850;
  if (entry.keywords.includes(q)) return 820;
  if (entry.normalizedLabel.includes(q)) return 680;
  if (
    q.length >= 4 &&
    entry.keywords.some(
      (keyword) => keyword.startsWith(q) && keyword.length / q.length <= 2,
    )
  ) {
    return 650;
  }
  if (entry.normalizedBaseLabel.startsWith(q)) return 600;
  if (q.length >= 3 && entry.normalizedBaseLabel.includes(q)) return 450;
  return 0;
}

export function searchPoiCategories(
  query: string,
  t: TranslateFn,
  language = "en",
): PoiCategory[] {
  const q = normalizePoiSearchText(query);
  if (q.length < MIN_QUERY_LENGTH) return [];

  const scored: { entry: IndexEntry; score: number }[] = [];
  const index = getIndex(t, language);

  for (const entry of index) {
    const score = scoreEntry(entry, q);
    if (score > 0) scored.push({ entry, score });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.entry.quickChip !== b.entry.quickChip) {
      return a.entry.quickChip ? -1 : 1;
    }
    return a.entry.order - b.entry.order;
  });

  const seenLabels = new Set<string>();
  const results: PoiCategory[] = [];

  for (const { entry } of scored) {
    if (seenLabels.has(entry.dedupeKey)) continue;
    seenLabels.add(entry.dedupeKey);
    results.push(entry.category);
    if (results.length >= MAX_SUGGESTIONS) break;
  }

  return results;
}

export function isFilterLabelQuery(
  query: string,
  activeFilter: string | null,
  t: TranslateFn,
): boolean {
  if (!activeFilter || !query.trim()) return false;
  const category = resolvePoiCategory(activeFilter);
  if (!category) return false;
  const q = normalizePoiSearchText(query);
  return (
    q === normalizePoiSearchText(getCleanCategoryLabel(category, t)) ||
    q === normalizePoiSearchText(t(category.labelKey))
  );
}

export function usePoiFilterZoomGuard(
  mapRef: React.RefObject<MapRef | null>,
  activeFilter: string | null,
): () => void {
  const isFilterActiveRef = useRef(Boolean(activeFilter));

  const releaseMinZoom = useCallback(() => {
    isFilterActiveRef.current = false;
    const map = mapRef.current;
    if (!map) return;
    map.setMinZoom(DEFAULT_MAP_MIN_ZOOM).catch(() => {});
  }, [mapRef]);

  useEffect(() => {
    const map = mapRef.current;
    isFilterActiveRef.current = Boolean(activeFilter);
    if (!map || !activeFilter) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    const applyZoomLimit = async () => {
      try {
        const zoom = await map.getZoom();
        if (disposed) return;
        if (zoom < MIN_VISIBLE_ZOOM) {
          map
            .flyTo({ zoom: TARGET_FILTER_ZOOM, duration: FLY_TO_DURATION_MS })
            .catch(() => {});
          timer = setTimeout(() => {
            if (disposed || !isFilterActiveRef.current) return;
            map.setMinZoom(POI_CHIP_MIN_ZOOM).catch(() => {});
          }, FLY_TO_DURATION_MS + 40);
          return;
        }
        await map.setMinZoom(POI_CHIP_MIN_ZOOM);
      } catch {}
    };
    void applyZoomLimit();

    return () => {
      disposed = true;
      if (timer !== null) clearTimeout(timer);
      map.setMinZoom(DEFAULT_MAP_MIN_ZOOM).catch(() => {});
    };
  }, [mapRef, activeFilter]);

  return releaseMinZoom;
}

type SuggestionRowProps = {
  category: PoiCategory;
  onSelect: (category: PoiCategory) => void;
  styles: ReturnType<typeof getStyles>;
  theme: AppThemeReturn;
  t: TranslateFn;
};

const SuggestionRow = memo(function SuggestionRow({
  category,
  onSelect,
  styles,
  theme,
  t,
}: SuggestionRowProps) {
  const handlePress = useCallback(() => {
    onSelect(category);
  }, [category, onSelect]);

  const label = getCleanCategoryLabel(category, t);

  return (
    <TouchableOpacity
      onPress={handlePress}
      activeOpacity={0.7}
      accessibilityRole="button"
      style={[
        styles.suggestionRow,
        { borderBottomColor: theme.borderColor },
      ]}
    >
      <View
        style={[
          styles.suggestionIconWrap,
          { backgroundColor: category.color + "18" },
        ]}
      >
        <ExpoImage
          source={category.icon}
          style={styles.suggestionIcon}
          contentFit="contain"
        />
      </View>
      <Text style={styles.suggestionText} numberOfLines={1}>
        {t("Search_category_nearby", { category: label })}
      </Text>
    </TouchableOpacity>
  );
});

type SuggestionHeaderProps = {
  categories: PoiCategory[];
  onSelect: (category: PoiCategory) => void;
};

export const PoiCategorySuggestionHeader = memo(
  function PoiCategorySuggestionHeader({
    categories,
    onSelect,
  }: SuggestionHeaderProps) {
    const theme = useAppTheme();
    const styles = useMemo(() => getStyles(theme), [theme]);
    const { t } = useTranslation();

    if (categories.length === 0) return null;

    return (
      <View>
        {categories.map((category) => (
          <SuggestionRow
            key={category.key}
            category={category}
            onSelect={onSelect}
            styles={styles}
            theme={theme}
            t={t}
          />
        ))}
      </View>
    );
  },
);

type ActivePoiFilterChipProps = {
  category: PoiCategory;
  onClear: () => void;
};

export const ActivePoiFilterChip = memo(function ActivePoiFilterChip({
  category,
  onClear,
}: ActivePoiFilterChipProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => getStyles(theme), [theme]);
  const { t } = useTranslation();
  const label = getCleanCategoryLabel(category, t);

  return (
    <TouchableOpacity
      onPress={onClear}
      activeOpacity={0.8}
      accessibilityRole="button"
      style={[
        styles.activeChip,
        { backgroundColor: category.color, borderColor: category.color },
      ]}
    >
      <View style={styles.activeChipIconWrap}>
        <ExpoImage
          source={category.icon}
          style={styles.activeChipIcon}
          contentFit="contain"
        />
      </View>
      <Text style={styles.activeChipText} numberOfLines={1}>
        {label}
      </Text>
      <X size={14} color="#fff" strokeWidth={2.6} />
    </TouchableOpacity>
  );
});

const getStyles = (theme: AppThemeReturn) =>
  StyleSheet.create({
    suggestionRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    suggestionIconWrap: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
    },
    suggestionIcon: {
      width: 22,
      height: 22,
    },
    suggestionText: {
      flex: 1,
      fontSize: 14,
      fontFamily: fonts.regular,
      color: theme.textColor,
    },
    activeChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 20,
      borderWidth: 2,
    },
    activeChipIconWrap: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: "#fff",
      alignItems: "center",
      justifyContent: "center",
    },
    activeChipIcon: {
      width: 17,
      height: 17,
    },
    activeChipText: {
      fontSize: 13,
      color: "#fff",
      fontFamily: fonts.semibold,
    },
  });

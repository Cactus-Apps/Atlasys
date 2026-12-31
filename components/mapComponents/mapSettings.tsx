import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { Car, Check, ChevronDown, ChevronUp, Layers } from "lucide-react-native";
import type { MapRef } from "react-native-maplibre-gl-js";
import type { RasterSourceSpecification, StyleSpecification } from "maplibre-gl";
import cityStyle from "@/assets/map/city-style.json";
import darkStyle from "@/assets/map/dark-style.json";
import satelliteStyle from "@/assets/map/satellite-style.json";
import {
  applyPoiChipFilter,
  buildCustomPoiStyle,
} from "@/lib/geocoding/poiCategories";
import {
  TRAFFIC_ATTRIBUTION,
  trafficTileTemplate,
} from "@/lib/geocoding/traffic/config";
import { useTrafficConfig } from "@/lib/geocoding/traffic/useTrafficConfig";
import { useLowPowerMode } from "@/lib/performance/lowPowerMode";
import { useAppTheme, type AppThemeReturn } from "@/lib/helper/theme";
import { fonts } from "@/lib/helper/fonts";
import { useAuthStore } from "@/lib/storage/zustand";

export type MapStyleKey = "city" | "dark" | "satellite";

export type MapStyleOption = {
  key: MapStyleKey;
  labelKey: string;
  colors: [string, string, string];
};

export type MapSettingsProps = {
  mapRef: React.RefObject<MapRef | null>;
  activeFilter?: string | null;
  initialStyleKey?: MapStyleKey;
  mapReady?: boolean;
  onStyleChange?: (key: MapStyleKey) => void;
};

const TRAFFIC_MIN_ZOOM = 7;

const GLOBE_PROJECTION = { type: "globe" } as const;
const MERCATOR_PROJECTION = { type: "mercator" } as const;

export const MAP_STYLE_OPTIONS: readonly MapStyleOption[] = [
  {
    key: "city",
    labelKey: "Map_theme_city",
    colors: ["#F5F0EB", "#E5B93C", "#B8D8E8"],
  },
  {
    key: "dark",
    labelKey: "Map_theme_dark",
    colors: ["#262e42", "#475569", "#1d2a44"],
  },
  {
    key: "satellite",
    labelKey: "Map_theme_satellite",
    colors: ["#2d4a2d", "#4a6a3a", "#1a3a5c"],
  },
];

const RAW_STYLES: Record<MapStyleKey, StyleSpecification> = {
  city: cityStyle as unknown as StyleSpecification,
  dark: darkStyle as unknown as StyleSpecification,
  satellite: satelliteStyle as unknown as StyleSpecification,
};

const baseStyleCache = new Map<string, StyleSpecification>();
const trafficStyleCache = new Map<string, StyleSpecification>();

const TRAFFIC_FLOW_LAYER = {
  id: "traffic-flow-layer",
  type: "raster",
  source: "traffic-flow",
  minzoom: TRAFFIC_MIN_ZOOM,
  paint: { "raster-opacity": 0.8 },
} as unknown as StyleSpecification["layers"][number];

const TRAFFIC_INCIDENTS_LAYER = {
  id: "traffic-incidents-layer",
  type: "raster",
  source: "traffic-incidents",
  minzoom: TRAFFIC_MIN_ZOOM,
  paint: { "raster-opacity": 0.8 },
} as unknown as StyleSpecification["layers"][number];

let trafficSources: {
  flow: RasterSourceSpecification;
  incidents: RasterSourceSpecification | null;
} | null = null;

function getTrafficSources() {
  if (trafficSources) return trafficSources;
  const flowTiles = trafficTileTemplate("flow");
  if (!flowTiles) return null;

  const incidentTiles = trafficTileTemplate("incidents");
  trafficSources = {
    flow: {
      type: "raster",
      tiles: [flowTiles],
      tileSize: 256,
      minzoom: TRAFFIC_MIN_ZOOM,
      maxzoom: 18,
      attribution: TRAFFIC_ATTRIBUTION,
    },
    incidents: incidentTiles
      ? {
          type: "raster",
          tiles: [incidentTiles],
          tileSize: 256,
          minzoom: TRAFFIC_MIN_ZOOM,
          maxzoom: 22,
          attribution: TRAFFIC_ATTRIBUTION,
        }
      : null,
  };
  return trafficSources;
}

export function getMapStyle(
  key: MapStyleKey,
  activeFilter: string | null = null,
): StyleSpecification {
  const cacheKey = `${key}|${activeFilter ?? ""}`;
  let cached = baseStyleCache.get(cacheKey);
  if (!cached) {
    cached = buildCustomPoiStyle(RAW_STYLES[key], {
      dark: key !== "city",
      activeFilter,
    });
    baseStyleCache.set(cacheKey, cached);
  }
  return cached;
}

function getStyleWithTraffic(
  key: MapStyleKey,
  activeFilter: string | null,
  includeTraffic: boolean,
  incidentsEnabled: boolean,
): StyleSpecification {
  const base = getMapStyle(key, activeFilter);
  const sources = includeTraffic ? getTrafficSources() : null;
  if (!sources) return base;

  const withIncidents = Boolean(
    incidentsEnabled && sources.incidents,
  );
  const cacheKey = `${key}|${activeFilter ?? ""}|traffic|${withIncidents ? 1 : 0}`;
  const cached = trafficStyleCache.get(cacheKey);
  if (cached) return cached;

  const nextSources: StyleSpecification["sources"] = {
    ...base.sources,
    "traffic-flow": sources.flow,
  };
  const trafficLayers = [TRAFFIC_FLOW_LAYER];
  if (withIncidents && sources.incidents) {
    nextSources["traffic-incidents"] = sources.incidents;
    trafficLayers.push(TRAFFIC_INCIDENTS_LAYER);
  }

  const firstSymbolIndex = base.layers.findIndex(
    (layer) => layer.type === "symbol",
  );
  const insertAt =
    firstSymbolIndex >= 0 ? firstSymbolIndex : base.layers.length;
  const layers = [
    ...base.layers.slice(0, insertAt),
    ...trafficLayers,
    ...base.layers.slice(insertAt),
  ];

  const spec: StyleSpecification = { ...base, sources: nextSources, layers };
  trafficStyleCache.set(cacheKey, spec);
  return spec;
}

type StyleOptionRowProps = {
  option: MapStyleOption;
  label: string;
  selected: boolean;
  onSelect: (key: MapStyleKey) => void;
  styles: ReturnType<typeof getStyles>;
  theme: AppThemeReturn;
};

const StyleOptionRow = memo(function StyleOptionRow({
  option,
  label,
  selected,
  onSelect,
  styles,
  theme,
}: StyleOptionRowProps) {
  const handlePress = useCallback(() => {
    onSelect(option.key);
  }, [onSelect, option.key]);

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.optionRow,
        selected && { backgroundColor: theme.primaryLight },
      ]}
    >
      <View
        style={[
          styles.swatch,
          { backgroundColor: option.colors[0], borderColor: theme.borderColor },
        ]}
      >
        <View
          style={[styles.swatchRoad, { backgroundColor: option.colors[1] }]}
        />
        <View
          style={[styles.swatchWater, { backgroundColor: option.colors[2] }]}
        />
      </View>
      <Text
        style={[
          styles.optionLabel,
          {
            color: selected ? theme.primary : theme.textColor,
            fontFamily: selected ? fonts.semibold : fonts.regular,
          },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
      {selected && <Check size={16} color={theme.primary} />}
    </Pressable>
  );
});

function MapSettingsInner({
  mapRef,
  activeFilter = null,
  initialStyleKey = "city",
  mapReady = true,
  onStyleChange,
}: MapSettingsProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => getStyles(theme), [theme]);
  const { t } = useTranslation();

  const [open, setOpen] = useState(false);
  const styleKey = useAuthStore(
    (s) => s.settings.mapStyle ?? initialStyleKey,
  );

  const trafficConfig = useTrafficConfig();
  const { enabled: lowPowerEnabled } = useLowPowerMode();
  const trafficPreference = useAuthStore((s) => s.settings.traffic ?? false);
  const updateSettings = useAuthStore((s) => s.updateSettings);

  const trafficAvailable = trafficConfig.available;
  const trafficVisible =
    trafficPreference && trafficAvailable && !lowPowerEnabled;

  const lastAppliedSignatureRef = useRef<string | null>(null);
  const activeFilterRef = useRef<string | null>(activeFilter);

  useEffect(() => {
    activeFilterRef.current = activeFilter;
  }, [activeFilter]);

  useEffect(() => {
    if (!mapReady) return;
    const signature = `${styleKey}|${trafficVisible ? 1 : 0}|${trafficConfig.incidentsEnabled ? 1 : 0}|${lowPowerEnabled ? 1 : 0}`;
    if (lastAppliedSignatureRef.current === signature) return;
    lastAppliedSignatureRef.current = signature;

    const map = mapRef.current;
    if (!map) return;

    const spec = getStyleWithTraffic(
      styleKey,
      activeFilterRef.current,
      trafficVisible,
      trafficConfig.incidentsEnabled,
    );
    const projection = lowPowerEnabled
      ? MERCATOR_PROJECTION
      : GLOBE_PROJECTION;

    let cancelled = false;
    const apply = async () => {
      try {
        await map.setStyle(spec, { diff: true });
        if (cancelled) return;
        await map.setProjection(projection);
        if (cancelled) return;
        await applyPoiChipFilter(map, activeFilterRef.current);
      } catch {}
    };
    void apply();

    return () => {
      cancelled = true;
    };
  }, [
    styleKey,
    trafficVisible,
    trafficConfig.incidentsEnabled,
    lowPowerEnabled,
    mapReady,
    mapRef,
  ]);

  const closeMenu = useCallback(() => {
    setOpen(false);
  }, []);

  const toggleMenu = useCallback(() => {
    Keyboard.dismiss();
    setOpen((prev) => !prev);
  }, []);

  const handleSelectStyle = useCallback(
    (key: MapStyleKey) => {
      setOpen(false);
      if (key !== styleKey) {
        updateSettings({ mapStyle: key });
        onStyleChange?.(key);
      }
    },
    [onStyleChange, styleKey, updateSettings],
  );

  const handleToggleTraffic = useCallback(
    (value: boolean) => {
      updateSettings({ traffic: value });
    },
    [updateSettings],
  );

  const optionLabels = useMemo(
    () =>
      MAP_STYLE_OPTIONS.map((option) => ({
        option,
        label: t(option.labelKey),
      })),
    [t],
  );

  const activeSwitch = trafficPreference && trafficAvailable;
  const trafficSubtitleKey = trafficAvailable
    ? "Map_traffic_subtitle"
    : "Map_traffic_unavailable";

  return (
    <View
      pointerEvents="box-none"
      style={[styles.root, open ? styles.rootOpen : styles.rootClosed]}
    >
      {open && (
        <Pressable
          style={styles.backdrop}
          onPress={closeMenu}
          accessibilityLabel="Close map settings"
        />
      )}
      <View style={styles.anchor} pointerEvents="box-none">
        <Pressable
          onPress={toggleMenu}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={t("Map_style_sheet_title")}
          style={[
            styles.triggerButton,
            open && styles.triggerButtonOpen,
          ]}
        >
          <Layers size={20} color={open ? theme.primary : theme.textColor} />
          {open ? (
            <ChevronUp size={14} color={theme.subTextColor} />
          ) : (
            <ChevronDown size={14} color={theme.subTextColor} />
          )}
        </Pressable>

        {open && (
          <View style={styles.menuCard}>
            <Text style={styles.sectionTitle}>{t("Map_style_sheet_title")}</Text>

            {optionLabels.map(({ option, label }) => (
              <StyleOptionRow
                key={option.key}
                option={option}
                label={label}
                selected={option.key === styleKey}
                onSelect={handleSelectStyle}
                styles={styles}
                theme={theme}
              />
            ))}

            <View style={styles.separator} />

            <View style={styles.trafficRow}>
              <View
                style={[
                  styles.trafficIconWrap,
                  {
                    backgroundColor: activeSwitch
                      ? theme.primaryLight
                      : theme.iconBg,
                  },
                ]}
              >
                <Car
                  size={16}
                  color={activeSwitch ? theme.primary : theme.subTextColor}
                />
              </View>
              <View style={styles.trafficTextWrap}>
                <Text style={styles.trafficTitle} numberOfLines={1}>
                  {t("Map_traffic_title")}
                </Text>
                <Text style={styles.trafficSubtitle} numberOfLines={1}>
                  {t(trafficSubtitleKey)}
                </Text>
              </View>
              <Switch
                value={activeSwitch}
                onValueChange={handleToggleTraffic}
                disabled={!trafficAvailable}
                trackColor={{
                  false: theme.cardBgSecondary,
                  true: theme.primaryLight,
                }}
                thumbColor={activeSwitch ? theme.primary : theme.white}
                ios_backgroundColor={
                  Platform.OS === "ios" ? theme.cardBgSecondary : undefined
                }
              />
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

export const MapSettings = memo(MapSettingsInner);
export default MapSettings;

const getStyles = (theme: AppThemeReturn) => {
  const { cardBg, textColor, subTextColor, borderColor, black } = theme;

  return StyleSheet.create({
    root: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      elevation: 0,
    },
    rootClosed: {
      zIndex: 40,
    },
    rootOpen: {
      zIndex: 60,
      elevation: 20,
    },
    backdrop: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "transparent",
    },
    anchor: {
      position: "absolute",
      top: Platform.OS === "ios" ? 150 : 144,
      right: 12,
      alignItems: "flex-end",
    },
    triggerButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      height: 40,
      paddingHorizontal: 10,
      borderRadius: 12,
      backgroundColor: cardBg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: borderColor,
      shadowColor: black,
      shadowOpacity: 0.12,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 2 },
      elevation: 4,
    },
    triggerButtonOpen: {
      borderColor: theme.primary,
    },
    menuCard: {
      marginTop: 8,
      width: 256,
      borderRadius: 16,
      padding: 10,
      backgroundColor: cardBg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: borderColor,
      shadowColor: black,
      shadowOpacity: 0.16,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: 10,
    },
    sectionTitle: {
      fontSize: 11,
      fontFamily: fonts.semibold,
      color: subTextColor,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      paddingHorizontal: 6,
      paddingTop: 2,
      paddingBottom: 6,
    },
    optionRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 8,
      paddingVertical: 8,
      borderRadius: 10,
    },
    swatch: {
      width: 30,
      height: 30,
      borderRadius: 8,
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
    },
    swatchRoad: {
      position: "absolute",
      top: "45%",
      left: 0,
      right: 0,
      height: 3,
    },
    swatchWater: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: "35%",
      height: "30%",
    },
    optionLabel: {
      flex: 1,
      fontSize: 14,
    },
    separator: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: borderColor,
      marginVertical: 8,
      marginHorizontal: 4,
    },
    trafficRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 6,
      paddingVertical: 4,
    },
    trafficIconWrap: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
    },
    trafficTextWrap: {
      flex: 1,
      paddingRight: 4,
    },
    trafficTitle: {
      fontSize: 14,
      fontFamily: fonts.semibold,
      color: textColor,
    },
    trafficSubtitle: {
      fontSize: 10,
      fontFamily: fonts.regular,
      color: subTextColor,
      marginTop: 1,
    },
  });
};

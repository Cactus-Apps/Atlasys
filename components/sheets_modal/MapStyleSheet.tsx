import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  Platform,
  Switch,
} from "react-native";
import { X, Car } from "lucide-react-native";
import { useAppTheme } from "@/lib/helper/theme";
import { fonts } from "@/lib/helper/fonts";
import { useTranslation } from "react-i18next";
import cityStyle from "@/assets/map/city-style.json";
import sateliteStyle from "@/assets/map/satellite-style.json";
import type { StyleSpecification } from "maplibre-gl";

export type MapTheme = {
  key: string;
  labelKey: string;
  url: string | StyleSpecification;
  colors: string[];
};

export const MAP_THEMES: MapTheme[] = [
  {
    key: "bright",
    labelKey: "Map_theme_bright",
    url: "https://tiles.openfreemap.org/styles/bright",
    colors: ["#a8d5a2", "#f5f0e8", "#c8e6f5"],
  },
  {
    key: "dark",
    labelKey: "Map_theme_dark",
    url: "https://tiles.openfreemap.org/styles/dark",
    colors: ["#2d4a3e", "#1a1a2e", "#16213e"],
  },
  {
    key: "liberty",
    labelKey: "Map_theme_liberty",
    url: "https://tiles.openfreemap.org/styles/liberty",
    colors: ["#c8d8a8", "#e8d5b0", "#b8c8d8"],
  },
  {
    key: "Satelite",
    labelKey: "Map_theme_satellite",
    url: sateliteStyle as StyleSpecification,
    colors: ["#4a6a3a", "#2d4a2d", "#1a3a5c"],
  },
  {
    key: "city",
    labelKey: "Map_theme_city",
    url: cityStyle as StyleSpecification,
    colors: ["#c8d8a8", "#f5f0eb", "#b8d8e8"],
  },
];

interface Props {
  open: boolean;
  currentTheme: string;
  onSelect: (theme: MapTheme) => void;
  onClose: () => void;
  trafficEnabled?: boolean;
  trafficAvailable?: boolean;
  onToggleTraffic?: (value: boolean) => void;
}

export default function MapStyleSheet({
  open,
  currentTheme,
  onSelect,
  onClose,
  trafficEnabled = false,
  trafficAvailable = false,
  onToggleTraffic,
}: Props) {
  const { t } = useTranslation();
  const theme = useAppTheme();

  return (
    <Modal
      visible={open}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {/* Dimmed Overlay */}
      <TouchableOpacity style={s.overlay} activeOpacity={1} onPress={onClose} />

      {/* Sheet */}
      <View style={[s.sheet, { backgroundColor: theme.cardBg }]}>
        {/* Handle */}
        <View style={[s.handle, { backgroundColor: theme.subTextColor }]} />

        {/* Header */}
        <View style={s.header}>
          <Text style={[s.title, { color: theme.textColor }]}>
            {t("Map_style_sheet_title")}
          </Text>
          <TouchableOpacity
            onPress={onClose}
            style={[s.closeBtn, { backgroundColor: theme.iconBg }]}
          >
            <X size={18} color={theme.subTextColor} />
          </TouchableOpacity>
        </View>

        {/* Traffic toggle */}
        <View style={[s.trafficRow, { borderColor: theme.borderColor }]}>
          <View
            style={[
              s.trafficIcon,
              {
                backgroundColor:
                  trafficEnabled && trafficAvailable
                    ? theme.primaryLight
                    : theme.iconBg,
              },
            ]}
          >
            <Car
              size={18}
              color={
                trafficEnabled && trafficAvailable
                  ? theme.primary
                  : theme.subTextColor
              }
            />
          </View>
          <View style={s.trafficTextWrap}>
            <Text style={[s.trafficTitle, { color: theme.textColor }]}>
              {t("Map_traffic_title")}
            </Text>
            <Text style={[s.trafficSubtitle, { color: theme.subTextColor }]}>
              {t(
                trafficAvailable
                  ? "Map_traffic_subtitle"
                  : "Map_traffic_unavailable",
              )}
            </Text>
          </View>
          <Switch
            value={trafficEnabled && trafficAvailable}
            onValueChange={(value) => onToggleTraffic?.(value)}
            disabled={!trafficAvailable || !onToggleTraffic}
            trackColor={{
              false: theme.cardBgSecondary,
              true: theme.primaryLight,
            }}
            thumbColor={
              trafficEnabled && trafficAvailable ? theme.primary : theme.white
            }
            ios_backgroundColor={
              Platform.OS === "ios" ? theme.cardBgSecondary : undefined
            }
          />
        </View>
        <View style={[s.separator, { backgroundColor: theme.borderColor }]} />

        {/* Theme previews */}
        <ScrollView
          horizontal={false}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={s.previewRow}
        >
          {MAP_THEMES.map((mt) => {
            const isActive = mt.key === currentTheme;
            return (
              <TouchableOpacity
                key={mt.key}
                onPress={() => onSelect(mt)}
                style={s.previewItem}
              >
                <View
                  style={[
                    s.previewImageWrapper,
                    isActive && s.previewImageWrapperActive,
                  ]}
                >
                  {/* Stylized map preview */}
                  <View style={{ flex: 1, backgroundColor: mt.colors[1] }}>
                    {/* Road-like strokes */}
                    <View
                      style={{
                        position: "absolute",
                        top: "40%",
                        left: 0,
                        right: 0,
                        height: 3,
                        backgroundColor: mt.colors[0],
                        opacity: 0.8,
                      }}
                    />
                    <View
                      style={{
                        position: "absolute",
                        top: "60%",
                        left: 0,
                        right: 0,
                        height: 2,
                        backgroundColor: mt.colors[0],
                        opacity: 0.6,
                      }}
                    />
                    <View
                      style={{
                        position: "absolute",
                        top: 0,
                        bottom: 0,
                        left: "30%",
                        width: 2,
                        backgroundColor: mt.colors[0],
                        opacity: 0.6,
                      }}
                    />
                    <View
                      style={{
                        position: "absolute",
                        top: 0,
                        bottom: 0,
                        left: "65%",
                        width: 3,
                        backgroundColor: mt.colors[0],
                        opacity: 0.8,
                      }}
                    />
                    {/* Water */}
                    <View
                      style={{
                        position: "absolute",
                        bottom: 0,
                        left: 0,
                        right: "40%",
                        height: "25%",
                        backgroundColor: mt.colors[2],
                        opacity: 0.7,
                        borderTopRightRadius: 12,
                      }}
                    />
                    {/* Buildings */}
                    <View
                      style={{
                        position: "absolute",
                        top: "15%",
                        left: "35%",
                        width: 14,
                        height: 14,
                        backgroundColor: mt.colors[0],
                        opacity: 0.5,
                      }}
                    />
                    <View
                      style={{
                        position: "absolute",
                        top: "20%",
                        left: "52%",
                        width: 10,
                        height: 10,
                        backgroundColor: mt.colors[0],
                        opacity: 0.4,
                      }}
                    />
                  </View>
                </View>
                <Text
                  style={[
                    s.previewLabel,
                    { color: isActive ? theme.tabIndicator : theme.textColor },
                    isActive && { fontFamily: fonts.bold },
                  ]}
                >
                  {t(mt.labelKey)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

export async function buildSatelliteStyle(): Promise<StyleSpecification> {
  const response = await fetch("https://tiles.openfreemap.org/styles/bright");
  if (!response.ok) {
    throw new Error(`Failed to fetch satellite style: ${response.status}`);
  }
  const style = await response.json();

  style.sources["satellite"] = {
    type: "raster",
    tiles: [
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    ],
    tileSize: 256,
    attribution: "© Esri, Maxar, Earthstar Geographics",
  };

  const symbolLayers = style.layers
    .filter((layer: any) => layer.type === "symbol")
    .map((layer: any) => ({
      ...layer,
      paint: {
        ...layer.paint,
        "text-color": "#ffffff",
        "text-halo-color": "#000000",
        "text-halo-width": 1.5,
      },
    }));

  style.layers = [
    {
      id: "satellite-layer",
      type: "raster",
      source: "satellite",
    },
    ...symbolLayers,
  ];

  return style;
}

const SATELLITE_RASTER_SOURCE = {
  type: "raster" as const,
  tiles: [
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  ],
  tileSize: 256,
  attribution: "© Esri, Maxar, Earthstar Geographics",
};

const SAT_LABEL_REPAINT = {
  "text-color": "#ffffff",
  "text-halo-color": "#000000",
  "text-halo-width": 1.5,
};

export async function buildSatellite3DStyle(): Promise<StyleSpecification> {
  const response = await fetch("https://tiles.openfreemap.org/styles/liberty");
  if (!response.ok) {
    throw new Error(`Failed to fetch liberty style: ${response.status}`);
  }
  const style = await response.json();

  style.sources["satellite"] = SATELLITE_RASTER_SOURCE;

  const nonSymbolFillLine = style.layers.filter(
    (l: any) => l.type !== "symbol",
  );
  const symbolLayers = style.layers
    .filter((l: any) => l.type === "symbol")
    .map((l: any) => ({
      ...l,
      paint: { ...l.paint, ...SAT_LABEL_REPAINT },
    }));

  const satelliteInsertIndex = nonSymbolFillLine.findIndex(
    (l: any) => l.id === "road_area_pattern",
  );
  const insertAt =
    satelliteInsertIndex >= 0 ? satelliteInsertIndex : nonSymbolFillLine.length;

  nonSymbolFillLine.splice(insertAt, 0, {
    id: "satellite-3d",
    type: "raster",
    source: "satellite",
  });

  style.layers = [...nonSymbolFillLine, ...symbolLayers];

  return style;
}

const s = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  sheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === "ios" ? 40 : 24,
    paddingTop: 12,
    boxShadow: "0 0 20px rgba(0,0,0,0.2)",
    elevation: 20,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 16,
    opacity: 0.4,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  title: { fontSize: 20, fontFamily: fonts.bold },
  closeBtn: { borderRadius: 20, padding: 6 },
  trafficRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 16,
  },
  trafficIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  trafficTextWrap: { flex: 1 },
  trafficTitle: { fontSize: 14, fontFamily: fonts.semibold, marginBottom: 2 },
  trafficSubtitle: { fontSize: 12, fontFamily: fonts.regular },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginBottom: 16,
    opacity: 0.6,
  },
  previewRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    paddingBottom: 8,
    justifyContent: "flex-start",
  },
  previewItem: { alignItems: "center", width: 100 },
  previewImageWrapper: {
    width: 100,
    height: 80,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 2.5,
    borderColor: "transparent",
  },
  previewImageWrapperActive: { borderColor: "#007AFF" },
  previewImage: { width: "100%", height: "100%" },
  previewLabel: { marginTop: 8, fontSize: 13 },
});

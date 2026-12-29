import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import {
  LocateFixed,
  MapPin,
  MapPinned,
  Plus,
  Trash2,
  X,
} from "lucide-react-native";
import { useAppTheme, type AppThemeReturn } from "@/lib/helper/theme";
import { fonts } from "@/lib/helper/fonts";
import { getLocation } from "@/lib/geocoding/location";

export type RoutePoint = {
  label: string;
  coordinate: [number, number];
};

export type RouteStopDraft = {
  id: string;
  query: string;
  point: RoutePoint | null;
};

export type RouteDraft = {
  startQuery: string;
  start: RoutePoint | null;
  stops: RouteStopDraft[];
  endQuery: string;
  end: RoutePoint | null;
};

export type RoutePickTarget =
  | { kind: "start" }
  | { kind: "stop"; id: string }
  | { kind: "end" };

export type RouteConfig = {
  start: RoutePoint;
  stops: RoutePoint[];
  end: RoutePoint;
};

export const EMPTY_ROUTE_DRAFT: RouteDraft = {
  startQuery: "",
  start: null,
  stops: [],
  endQuery: "",
  end: null,
};

export function applyRoutePick(
  draft: RouteDraft,
  target: RoutePickTarget,
  point: RoutePoint,
): RouteDraft {
  if (target.kind === "start") {
    return { ...draft, startQuery: point.label, start: point };
  }
  if (target.kind === "end") {
    return { ...draft, endQuery: point.label, end: point };
  }
  return {
    ...draft,
    stops: draft.stops.map((stop) =>
      stop.id === target.id
        ? { ...stop, query: point.label, point }
        : stop,
    ),
  };
}

type SearchResult = {
  display_name: string;
  lat: string;
  lon: string;
  address?: Record<string, string>;
};

type FormattedResult = {
  title: string;
  subtitle: string;
  label: string;
};

function formatResult(item: SearchResult): FormattedResult {
  const addr = item.address ?? {};
  const parts = item.display_name
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const locality =
    addr.city || addr.town || addr.village || addr.municipality || "";
  const region = addr.state || addr.region || addr.county || "";
  const country = addr.country || "";
  const title = addr.name || locality || parts[0] || item.display_name;
  const hierarchy = [locality, region, country].filter(
    (value, index, all) =>
      Boolean(value) && value !== title && all.indexOf(value) === index,
  );
  const subtitle = hierarchy.length
    ? hierarchy.join(", ")
    : parts
        .slice(1, 4)
        .filter((part) => part !== title)
        .join(", ");
  return {
    title,
    subtitle,
    label: [title, subtitle].filter(Boolean).join(", "),
  };
}

async function searchNominatim(
  query: string,
  language: string,
): Promise<SearchResult[]> {
  if (query.length < 2) return [];
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&addressdetails=1&limit=6&accept-language=${encodeURIComponent(language)}`,
      {
        headers: {
          "User-Agent": `GPS/1.0 (${process.env.EXPO_PUBLIC_WIKIPEDIA_EMAIL ?? "gps@app"})`,
        },
      },
    );
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

const START_TARGET: RoutePickTarget = { kind: "start" };
const END_TARGET: RoutePickTarget = { kind: "end" };

type FieldRowProps = {
  target: RoutePickTarget;
  placeholder: string;
  color: string;
  value: string;
  hasPoint: boolean;
  isActive: boolean;
  showMyLocation?: boolean;
  isStop?: boolean;
  mapLabel: string;
  clearLabel: string;
  myLocationLabel: string;
  removeLabel: string;
  onFocus: (target: RoutePickTarget, value: string) => void;
  onChange: (target: RoutePickTarget, value: string) => void;
  onClear: (target: RoutePickTarget) => void;
  onPickMap: (target: RoutePickTarget) => void;
  onMyLocation?: () => void;
  onRemoveStop?: () => void;
  styles: ReturnType<typeof getStyles>;
};

const FieldRow = memo(function FieldRow({
  target,
  placeholder,
  color,
  value,
  hasPoint,
  isActive,
  showMyLocation,
  isStop,
  mapLabel,
  clearLabel,
  myLocationLabel,
  removeLabel,
  onFocus,
  onChange,
  onClear,
  onPickMap,
  onMyLocation,
  onRemoveStop,
  styles,
}: FieldRowProps) {
  const dotStyle = hasPoint
    ? [styles.dot, { backgroundColor: color }]
    : [styles.dot, { borderColor: color }];

  return (
    <View>
      <View style={styles.fieldRow}>
        <View style={styles.dotSlot}>
          <View style={dotStyle} />
        </View>
        <TextInput
          style={styles.input}
          value={value}
          placeholder={placeholder}
          placeholderTextColor={styles.placeholder.color}
          autoCorrect={false}
          spellCheck={false}
          returnKeyType="search"
          onFocus={() => onFocus(target, value)}
          onChangeText={(text) => onChange(target, text)}
        />
        {value.length > 0 && (
          <Pressable
            onPress={() => onClear(target)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={clearLabel}
            style={styles.smallButton}
          >
            <X size={15} color={styles.placeholder.color} />
          </Pressable>
        )}
        {isStop && onRemoveStop && (
          <Pressable
            onPress={onRemoveStop}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={removeLabel}
            style={styles.smallButton}
          >
            <Trash2 size={15} color={styles.removeIcon.color} />
          </Pressable>
        )}
      </View>
      <View style={styles.fieldActions}>
        {showMyLocation && onMyLocation && (
          <Pressable
            onPress={onMyLocation}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={myLocationLabel}
            style={styles.actionButton}
          >
            <LocateFixed size={14} color={styles.icon.color} />
            <Text style={styles.actionText}>{myLocationLabel}</Text>
          </Pressable>
        )}
        <Pressable
          onPress={() => onPickMap(target)}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={mapLabel}
          style={[styles.actionButton, isActive && styles.actionButtonActive]}
        >
          <MapPinned size={14} color={styles.icon.color} />
          <Text style={styles.actionText}>{mapLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
});

type RouteConfigScreenProps = {
  initialDraft: RouteDraft;
  onPickTarget: (target: RoutePickTarget) => void;
  onCalculate: (config: RouteConfig) => void;
  onClose: () => void;
};

function RouteConfigScreenInner({
  initialDraft,
  onPickTarget,
  onCalculate,
  onClose,
}: RouteConfigScreenProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => getStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();

  const [draft, setDraft] = useState<RouteDraft>(initialDraft);
  const [activeTarget, setActiveTarget] = useState<RoutePickTarget | null>(null);
  const [activeQuery, setActiveQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const searchIdRef = useRef(0);

  useEffect(() => {
    if (!activeTarget || activeQuery.length < 2) {
      searchIdRef.current += 1;
      return;
    }
    const requestId = ++searchIdRef.current;
    const timer = setTimeout(async () => {
      setSearching(true);
      const found = await searchNominatim(
        activeQuery,
        (i18n.language || "en").split("-")[0],
      );
      if (requestId !== searchIdRef.current) return;
      setResults(found);
      setSearching(false);
    }, 350);
    return () => {
      clearTimeout(timer);
      searchIdRef.current += 1;
    };
  }, [activeTarget, activeQuery, i18n.language]);

  const handleFocus = useCallback(
    (target: RoutePickTarget, value: string) => {
      setActiveTarget(target);
      setActiveQuery(value);
      setResults([]);
      setSearching(false);
    },
    [],
  );

  const handleChange = useCallback(
    (target: RoutePickTarget, value: string) => {
      setActiveTarget(target);
      setActiveQuery(value);
      if (value.length < 2) {
        setResults([]);
        setSearching(false);
      }
      setDraft((prev) => {
        if (target.kind === "start") {
          return { ...prev, startQuery: value, start: null };
        }
        if (target.kind === "end") {
          return { ...prev, endQuery: value, end: null };
        }
        return {
          ...prev,
          stops: prev.stops.map((stop) =>
            stop.id === target.id
              ? { ...stop, query: value, point: null }
              : stop,
          ),
        };
      });
    },
    [],
  );

  const handleClear = useCallback((target: RoutePickTarget) => {
    setDraft((prev) => {
      if (target.kind === "start") {
        return { ...prev, startQuery: "", start: null };
      }
      if (target.kind === "end") {
        return { ...prev, endQuery: "", end: null };
      }
      return {
        ...prev,
        stops: prev.stops.map((stop) =>
          stop.id === target.id ? { ...stop, query: "", point: null } : stop,
        ),
      };
    });
    setActiveTarget(null);
    setResults([]);
    setActiveQuery("");
  }, []);

  const commitResult = useCallback(
    (item: SearchResult) => {
      if (!activeTarget) return;
      const lng = parseFloat(item.lon);
      const lat = parseFloat(item.lat);
      if (!Number.isFinite(lng) || !Number.isFinite(lat)) return;
      const point: RoutePoint = {
        label: formatResult(item).label,
        coordinate: [lng, lat],
      };
      setDraft((prev) => applyRoutePick(prev, activeTarget, point));
      setActiveQuery(point.label);
      setResults([]);
      Keyboard.dismiss();
    },
    [activeTarget],
  );

  const handleAddStop = useCallback(() => {
    const id = `stop-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setDraft((prev) => ({
      ...prev,
      stops: [...prev.stops, { id, query: "", point: null }],
    }));
  }, []);

  const handleRemoveStop = useCallback((id: string) => {
    setDraft((prev) => ({
      ...prev,
      stops: prev.stops.filter((stop) => stop.id !== id),
    }));
    setActiveTarget((prev) =>
      prev?.kind === "stop" && prev.id === id ? null : prev,
    );
    setResults([]);
  }, []);

  const handleMyLocation = useCallback(() => {
    const coords = getLocation();
    if (!coords) return;
    const [lng, lat] = coords;
    setDraft((prev) =>
      applyRoutePick(prev, START_TARGET, {
        label: t("Poi_my_location"),
        coordinate: [lng, lat],
      }),
    );
    setActiveTarget(null);
    setResults([]);
  }, [t]);

  const canCalculate = Boolean(draft.start && draft.end);

  const handleCalculate = useCallback(() => {
    if (!draft.start || !draft.end) return;
    const stops = draft.stops
      .map((stop) => stop.point)
      .filter((point): point is RoutePoint => point !== null);
    onCalculate({ start: draft.start, stops, end: draft.end });
  }, [draft, onCalculate]);

  const isTargetActive = useCallback(
    (target: RoutePickTarget) =>
      activeTarget?.kind === target.kind &&
      (target.kind !== "stop" ||
        (activeTarget.kind === "stop" &&
          activeTarget.id === (target as { id: string }).id)),
    [activeTarget],
  );

  const showResults =
    activeTarget !== null && (results.length > 0 || searching);

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          onPress={onClose}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t("Nav_back_to_map")}
          style={styles.headerButton}
        >
          <X size={20} color={styles.text.color} />
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {t("Route_plan_title")}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <KeyboardAvoidingView
        style={styles.body}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="always"
          keyboardDismissMode="on-drag"
        >
          <View style={styles.card}>
            <FieldRow
              target={START_TARGET}
              placeholder={t("Route_placeholder_start")}
              color={styles.startDot.color}
              value={draft.startQuery}
              hasPoint={draft.start !== null}
              isActive={isTargetActive(START_TARGET)}
              showMyLocation
              mapLabel={t("Route_pick_on_map")}
              clearLabel={t("Route_clear_field")}
              myLocationLabel={t("Route_use_my_location")}
              removeLabel={t("Route_remove_stop_row")}
              onFocus={handleFocus}
              onChange={handleChange}
              onClear={handleClear}
              onPickMap={onPickTarget}
              onMyLocation={handleMyLocation}
              styles={styles}
            />
            {draft.stops.map((stop) => {
              const target: RoutePickTarget = { kind: "stop", id: stop.id };
              return (
                <View key={stop.id}>
                  <View style={styles.divider} />
                  <FieldRow
                    target={target}
                    placeholder={t("Route_placeholder_stop")}
                    color={styles.stopDot.color}
                    value={stop.query}
                    hasPoint={stop.point !== null}
                    isActive={isTargetActive(target)}
                    isStop
                    mapLabel={t("Route_pick_on_map")}
                    clearLabel={t("Route_clear_field")}
                    myLocationLabel={t("Route_use_my_location")}
                    removeLabel={t("Route_remove_stop_row")}
                    onFocus={handleFocus}
                    onChange={handleChange}
                    onClear={handleClear}
                    onPickMap={onPickTarget}
                    onRemoveStop={() => handleRemoveStop(stop.id)}
                    styles={styles}
                  />
                </View>
              );
            })}
            <View style={styles.divider} />
            <FieldRow
              target={END_TARGET}
              placeholder={t("Route_placeholder_end")}
              color={styles.endDot.color}
              value={draft.endQuery}
              hasPoint={draft.end !== null}
              isActive={isTargetActive(END_TARGET)}
              mapLabel={t("Route_pick_on_map")}
              clearLabel={t("Route_clear_field")}
              myLocationLabel={t("Route_use_my_location")}
              removeLabel={t("Route_remove_stop_row")}
              onFocus={handleFocus}
              onChange={handleChange}
              onClear={handleClear}
              onPickMap={onPickTarget}
              styles={styles}
            />
          </View>

          <Pressable
            onPress={handleAddStop}
            hitSlop={8}
            accessibilityRole="button"
            style={styles.addStopRow}
          >
            <Plus size={16} color={styles.icon.color} />
            <Text style={styles.addStopText}>{t("Route_add_stop")}</Text>
          </Pressable>

          {showResults && (
            <View style={styles.resultsCard}>
              {searching && (
                <ActivityIndicator
                  size="small"
                  color={styles.icon.color}
                  style={styles.searchSpinner}
                />
              )}
              {results.map((item) => {
                const formatted = formatResult(item);
                return (
                  <Pressable
                    key={`${item.lat},${item.lon}`}
                    onPressIn={() => commitResult(item)}
                    style={styles.resultRow}
                  >
                    <MapPin size={15} color={styles.icon.color} />
                    <View style={styles.resultTexts}>
                      <Text style={styles.resultTitle} numberOfLines={1}>
                        {formatted.title}
                      </Text>
                      {formatted.subtitle.length > 0 && (
                        <Text style={styles.resultSubtitle} numberOfLines={2}>
                          {formatted.subtitle}
                        </Text>
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
          <Pressable
            onPress={handleCalculate}
            disabled={!canCalculate}
            accessibilityRole="button"
            style={[
              styles.calculateButton,
              !canCalculate && styles.calculateButtonDisabled,
            ]}
          >
            <Text
              style={[
                styles.calculateText,
                !canCalculate && styles.calculateTextDisabled,
              ]}
            >
              {t("Route_calculate_button")}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

export const RouteConfigScreen = memo(RouteConfigScreenInner);

const getStyles = (theme: AppThemeReturn) =>
  StyleSheet.create({
    root: {
      ...StyleSheet.absoluteFill,
      backgroundColor: theme.bg,
      zIndex: 100,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
      paddingBottom: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.borderColor,
      backgroundColor: theme.cardBg,
    },
    headerButton: {
      width: 36,
      height: 36,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    headerSpacer: {
      width: 36,
    },
    title: {
      flex: 1,
      textAlign: "center",
      fontSize: 16,
      fontFamily: fonts.semibold,
      color: theme.textColor,
    },
    body: {
      flex: 1,
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 24,
    },
    card: {
      backgroundColor: theme.cardBg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.borderColor,
      borderRadius: 10,
      overflow: "hidden",
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.borderColor,
      marginLeft: 40,
    },
    fieldRow: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: 46,
      paddingHorizontal: 12,
      gap: 8,
    },
    dotSlot: {
      width: 12,
      alignItems: "center",
    },
    dot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      borderWidth: 2,
    },
    startDot: { color: "#22C55E" },
    stopDot: { color: "#F59E0B" },
    endDot: { color: "#EF4444" },
    input: {
      flex: 1,
      fontSize: 15,
      fontFamily: fonts.regular,
      color: theme.textColor,
      paddingVertical: 8,
    },
    placeholder: { color: theme.subTextColor },
    icon: { color: theme.subTextColor },
    removeIcon: { color: "#EF4444" },
    text: { color: theme.textColor },
    smallButton: {
      width: 28,
      height: 28,
      borderRadius: 6,
      alignItems: "center",
      justifyContent: "center",
    },
    fieldActions: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      paddingLeft: 32,
      paddingRight: 12,
      paddingBottom: 10,
    },
    actionButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 10,
      height: 30,
      borderRadius: 6,
      backgroundColor: theme.iconBg,
    },
    actionButtonActive: {
      backgroundColor: theme.cardBgSecondary,
    },
    actionText: {
      fontSize: 12,
      fontFamily: fonts.medium,
      color: theme.textColor,
    },
    addStopRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      alignSelf: "flex-start",
      paddingHorizontal: 12,
      paddingVertical: 12,
    },
    addStopText: {
      fontSize: 14,
      fontFamily: fonts.medium,
      color: theme.textColor,
    },
    resultsCard: {
      backgroundColor: theme.cardBg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.borderColor,
      borderRadius: 10,
      marginTop: 8,
      overflow: "hidden",
    },
    searchSpinner: {
      paddingVertical: 10,
    },
    resultRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.borderColor,
    },
    resultTexts: {
      flex: 1,
    },
    resultTitle: {
      fontSize: 14,
      fontFamily: fonts.semibold,
      color: theme.textColor,
    },
    resultSubtitle: {
      fontSize: 12,
      fontFamily: fonts.regular,
      color: theme.subTextColor,
      marginTop: 2,
    },
    footer: {
      paddingHorizontal: 16,
      paddingTop: 10,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.borderColor,
      backgroundColor: theme.cardBg,
    },
    calculateButton: {
      height: 46,
      borderRadius: 10,
      backgroundColor: theme.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    calculateButtonDisabled: {
      backgroundColor: theme.cardBgSecondary,
    },
    calculateText: {
      fontSize: 15,
      fontFamily: fonts.semibold,
      color: "#FFFFFF",
    },
    calculateTextDisabled: {
      color: theme.subTextColor,
    },
  });

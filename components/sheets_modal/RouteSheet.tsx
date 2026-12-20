import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Animated,
} from "react-native";
import BottomSheet, {
  BottomSheetScrollView,
  BottomSheetTextInput,
} from "@gorhom/bottom-sheet";
import { useAppTheme } from "@/lib/helper/theme";
import { fonts } from "@/lib/helper/fonts";
import { fetchOsrmRoutes, type OsrmProfile } from "@/lib/geocoding/osrm";
import {
  Car,
  Bike,
  Footprints,
  MapPin,
  Navigation,
  ArrowLeftRight,
  Plus,
  X,
  Bus,
  CalendarClock,
} from "lucide-react-native";
import { useTranslation } from "react-i18next";
import type { CustomPlace } from "@/lib/storage/zustand";
import {
  placeCategoryColor,
  placeCategoryMeta,
} from "@/components/sheets_modal/DropPinSheet";
import TransitDateTimePicker from "@/components/transit/TransitDateTimePicker";
import TransitItineraryCard from "@/components/transit/TransitItineraryCard";
import TransitItineraryDetails from "@/components/transit/TransitItineraryDetails";
import { fetchTransitItineraries } from "@/lib/geocoding/transit/client";
import { TRANSIT_ENABLED } from "@/lib/geocoding/transit/config";
import type { TransitItinerary } from "@/lib/geocoding/transit/types";
import { logError } from "@/lib/logs/errorLog";

type RoutePoint = {
  label: string;
  coordinate: [number, number];
  isHome?: boolean;
};

export type RouteStop = {
  label: string;
  coordinate?: [number, number];
  isHome?: boolean;
};
type Profile = "driving" | "cycling" | "walking" | "transit";
type FieldName = "start" | "end" | "stop";

interface Props {
  open: boolean;
  start: RoutePoint | null;
  end: RoutePoint | null;
  stops: RouteStop[];
  onClose: () => void;
  onPickStart: () => void;
  onPickEnd: () => void;
  onPickStop: (index: number) => void;
  onSwap: () => void;
  onRouteReady: (routes: any[], profile: OsrmProfile) => void;
  pickMode: FieldName | null;
  pickStopIndex: number | null;
  onSetStart: (point: RoutePoint) => void;
  onSetEnd: (point: RoutePoint) => void;
  onSetStop: (index: number, point: RoutePoint) => void;
  onAddStop: () => void;
  onRemoveStop: (index: number) => void;
  onStartNavigation: () => void;
  customPlaces: CustomPlace[];
  onTransitItineraryChange?: (itinerary: TransitItinerary | null) => void;
  onClearRoute?: () => void;
}

const PROFILE_DEFS: {
  key: Profile;
  labelKey: string;
  Icon: any;
  color: string;
}[] = [
  {
    key: "driving",
    labelKey: "Route_profile_driving",
    Icon: Car,
    color: "#3B82F6",
  },
  {
    key: "cycling",
    labelKey: "Route_profile_cycling",
    Icon: Bike,
    color: "#10B981",
  },
  {
    key: "walking",
    labelKey: "Route_profile_walking",
    Icon: Footprints,
    color: "#F59E0B",
  },
  {
    key: "transit",
    labelKey: "Route_profile_transit",
    Icon: Bus,
    color: "#EF4444",
  },
];

const MODE_INDICATOR_INSET = 12;

type SearchResult = { display_name: string; lat: string; lon: string };

const MARKER_PRIORITY = ["home", "work", "school"];

export default function RouteSheet({
  open,
  start,
  end,
  stops,
  onClose,
  onPickStart,
  onPickEnd,
  onPickStop,
  onSwap,
  onRouteReady,
  pickMode,
  pickStopIndex,
  onSetStart,
  onSetEnd,
  onSetStop,
  onAddStop,
  onRemoveStop,
  onStartNavigation,
  customPlaces,
  onTransitItineraryChange,
  onClearRoute,
}: Props) {
  const sheetRef = useRef<BottomSheet>(null);
  const requestIdRef = useRef(0);
  const { t, i18n } = useTranslation();
  const profiles = React.useMemo(
    () =>
      (TRANSIT_ENABLED
        ? PROFILE_DEFS
        : PROFILE_DEFS.filter((item) => item.key !== "transit")
      ).map((p) => ({
        ...p,
        label: t(p.labelKey),
      })),
    [t],
  );
  const [profile, setProfile] = useState<Profile>("driving");
  const [modeRowWidth, setModeRowWidth] = useState(0);
  const [modeIndicatorX] = useState(() => new Animated.Value(0));
  const [loading, setLoading] = useState(false);
  const [routeInfo, setRouteInfo] = useState<{
    distance: number;
    duration: number;
  } | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [transitDeparture, setTransitDeparture] = useState(() => new Date());
  const [transitPickerOpen, setTransitPickerOpen] = useState(false);
  const [transitItineraries, setTransitItineraries] = useState<
    TransitItinerary[]
  >([]);
  const [selectedTransitId, setSelectedTransitId] = useState<string | null>(
    null,
  );
  const [transitDetailsOpen, setTransitDetailsOpen] = useState(false);

  const theme = useAppTheme();
  const s = getStyles(theme);

  const selectedTransitItinerary = React.useMemo(
    () =>
      transitItineraries.find((item) => item.id === selectedTransitId) ?? null,
    [transitItineraries, selectedTransitId],
  );

  const modeIndex = Math.max(
    profiles.findIndex((item) => item.key === profile),
    0,
  );
  const activeProfile = profiles[modeIndex];
  const profileColor =
    PROFILE_DEFS.find((item) => item.key === profile)?.color ??
    PROFILE_DEFS[0].color;
  const modeTabWidth = profiles.length > 0 ? modeRowWidth / profiles.length : 0;
  const modeLineWidth = Math.max(modeTabWidth - MODE_INDICATOR_INSET * 2, 24);

  useEffect(() => {
    if (!modeTabWidth) return;
    Animated.timing(modeIndicatorX, {
      toValue: modeIndex * modeTabWidth + (modeTabWidth - modeLineWidth) / 2,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [modeIndex, modeIndicatorX, modeLineWidth, modeTabWidth]);

  const transitDepartureLabel = React.useMemo(() => {
    try {
      return new Intl.DateTimeFormat(i18n.language || "en", {
        weekday: "short",
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }).format(transitDeparture);
    } catch {
      return transitDeparture.toLocaleString();
    }
  }, [transitDeparture, i18n.language]);

  // Search fields
  const [startQuery, setStartQuery] = useState("");
  const [endQuery, setEndQuery] = useState("");
  const [startResults, setStartResults] = useState<SearchResult[]>([]);
  const [endResults, setEndResults] = useState<SearchResult[]>([]);
  const [searchingStart, setSearchingStart] = useState(false);
  const [searchingEnd, setSearchingEnd] = useState(false);
  const [focusedField, setFocusedField] = useState<FieldName | null>(null);
  const [stopQueries, setStopQueries] = useState<string[]>([]);
  const [stopResults, setStopResults] = useState<SearchResult[][]>([]);
  const [stopSearching, setStopSearching] = useState<boolean[]>([]);
  const [focusedStopIndex, setFocusedStopIndex] = useState(0);

  useEffect(() => {
    if (open) {
      // Small delay so the sheet is mounted
      const timer = setTimeout(() => {
        sheetRef.current?.snapToIndex(1);
      }, 50);
      return () => clearTimeout(timer);
    } else {
      sheetRef.current?.close();
    }
  }, [open]);

  // Sync labels in fields when set externally (e.g. via map tap)
  useEffect(() => {
    if (start) {
      const timer = setTimeout(() => setStartQuery(start.label));
      return () => clearTimeout(timer);
    }
  }, [start]);
  useEffect(() => {
    if (end) {
      const timer = setTimeout(() => setEndQuery(end.label));
      return () => clearTimeout(timer);
    }
  }, [end]);

  // Keep stop-local search state in sync with committed stops
  useEffect(() => {
    const timer = setTimeout(() => {
      setStopQueries((prev) => {
        const next = [...prev];
        for (let i = 0; i < stops.length; i++) {
          if (i >= next.length) next.push(stops[i].label);
          else if (stops[i].label) next[i] = stops[i].label;
        }
        return next.slice(0, stops.length);
      });
      setStopResults((prev) => {
        const next = [...prev];
        while (next.length < stops.length) next.push([]);
        return next.slice(0, stops.length);
      });
      setStopSearching((prev) => {
        const next = [...prev];
        while (next.length < stops.length) next.push(false);
        return next.slice(0, stops.length);
      });
    });
    return () => clearTimeout(timer);
  }, [stops]);

  const setStopQuery = (i: number, v: string) =>
    setStopQueries((prev) => {
      const next = [...prev];
      while (next.length <= i) next.push("");
      next[i] = v;
      return next;
    });
  const setStopResultsAt = (i: number, v: SearchResult[]) =>
    setStopResults((prev) => {
      const next = [...prev];
      while (next.length <= i) next.push([]);
      next[i] = v;
      return next;
    });
  const setStopSearchingAt = (i: number, v: boolean) =>
    setStopSearching((prev) => {
      const next = [...prev];
      while (next.length <= i) next.push(false);
      next[i] = v;
      return next;
    });

  // Nominatim search
  const searchNominatim = async (query: string): Promise<SearchResult[]> => {
    if (query.length < 2) return [];
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=5&accept-language=${encodeURIComponent(i18n.language || "en")}`,
        {
          headers: {
            "User-Agent": `GPS/1.0 (${process.env.EXPO_PUBLIC_WIKIPEDIA_EMAIL ?? "gps@app"})`,
          },
        },
      );
      const text = await res.text();
      if (!text || !res.ok) return [];
      const data = JSON.parse(text);
      return Array.isArray(data) ? data : [];
    } catch (err: any) {
      logError(err, "RouteSheet");
      return [];
    }
  };

  useEffect(() => {
    if (focusedField !== "start") return;
    if (!startQuery || startQuery.length < 2) {
      const timer = setTimeout(() => setStartResults([]));
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(async () => {
      setSearchingStart(true);
      const results = await searchNominatim(startQuery);
      setStartResults(results);
      setSearchingStart(false);
    }, 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startQuery, focusedField]);

  useEffect(() => {
    if (focusedField !== "end") return;
    if (!endQuery || endQuery.length < 2) {
      const timer = setTimeout(() => setEndResults([]));
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(async () => {
      setSearchingEnd(true);
      const results = await searchNominatim(endQuery);
      setEndResults(results);
      setSearchingEnd(false);
    }, 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endQuery, focusedField]);

  useEffect(() => {
    if (focusedField !== "stop") return;
    const q = stopQueries[focusedStopIndex] ?? "";
    if (!q || q.length < 2) {
      const timer = setTimeout(() => setStopResultsAt(focusedStopIndex, []));
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(async () => {
      setStopSearchingAt(focusedStopIndex, true);
      const results = await searchNominatim(q);
      setStopResultsAt(focusedStopIndex, results);
      setStopSearchingAt(focusedStopIndex, false);
    }, 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusedField, focusedStopIndex, stopQueries]);

  async function fetchRoute() {
    if (!start || !end) return;
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setRouteError(null);
    try {
      const waypoints = stops
        .filter((st): st is RoutePoint => Boolean(st.coordinate))
        .map((st) => st.coordinate);

      if (profile === "transit") {
        setTransitItineraries([]);
        setSelectedTransitId(null);
        onTransitItineraryChange?.(null);

        const itineraries = await fetchTransitItineraries(
          start.coordinate,
          end.coordinate,
          waypoints,
          transitDeparture,
        );

        if (requestId !== requestIdRef.current) return;
        if (itineraries === null) {
          setRouteError(t("Route_transit_error"));
          return;
        }
        if (!itineraries.length) {
          setRouteError(t("Route_transit_no_route"));
          return;
        }

        setTransitItineraries(itineraries);
        setSelectedTransitId(itineraries[0].id);
        onTransitItineraryChange?.(itineraries[0]);
        return;
      }

      const routes = await fetchOsrmRoutes(
        start.coordinate,
        end.coordinate,
        profile as OsrmProfile,
        waypoints,
      );
      if (requestId !== requestIdRef.current) return;
      if (!routes?.length) {
        setRouteError(t("Route_not_found"));
        return;
      }
      setRouteInfo({
        distance: routes[0].distance,
        duration: routes[0].duration,
      });
      onRouteReady(routes, profile as OsrmProfile);
    } catch (err: any) {
      logError(err, "RouteSheet");
      if (requestId !== requestIdRef.current) return;
      setRouteError(
        profile === "transit"
          ? t("Route_transit_error")
          : t("Route_error_load"),
      );
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }

  useEffect(() => {
    if (!start || !end) {
      const timer = setTimeout(() => setRouteInfo(null));
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => fetchRoute(), 100);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, end, profile, stops, transitDeparture]);

  const selectResult = (
    result: SearchResult,
    field: "start" | "end" | "stop",
  ) => {
    const point: RoutePoint = {
      label: result.display_name.split(",").slice(0, 2).join(", "),
      coordinate: [parseFloat(result.lon), parseFloat(result.lat)],
    };
    if (field === "start") {
      onSetStart(point);
      setStartQuery(point.label);
      setStartResults([]);
    } else if (field === "end") {
      onSetEnd(point);
      setEndQuery(point.label);
      setEndResults([]);
    } else {
      onSetStop(focusedStopIndex, point);
      setStopQuery(focusedStopIndex, point.label);
      setStopResultsAt(focusedStopIndex, []);
    }
    setFocusedField(null);
  };

  const selectMarker = (
    marker: CustomPlace,
    field: "start" | "end" | "stop",
  ) => {
    const point: RoutePoint = {
      label: marker.name || marker.address || "Marker",
      coordinate: [marker.longitude, marker.latitude],
      isHome: marker.category === "home",
    };
    if (field === "start") {
      onSetStart(point);
      setStartQuery(point.label);
      setStartResults([]);
    } else if (field === "end") {
      onSetEnd(point);
      setEndQuery(point.label);
      setEndResults([]);
    } else {
      onSetStop(focusedStopIndex, point);
      setStopQuery(focusedStopIndex, point.label);
      setStopResultsAt(focusedStopIndex, []);
    }
    setFocusedField(null);
  };

  const markerKey = (m: CustomPlace) =>
    m.category === "custom" ? m.categoryIcon : m.category;

  const sortedMarkers = React.useMemo(() => {
    const rank = (m: CustomPlace) => {
      const idx = MARKER_PRIORITY.indexOf(markerKey(m) ?? "");
      return idx === -1 ? 99 : idx;
    };
    return [...customPlaces].sort(
      (a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name),
    );
  }, [customPlaces]);

  const matchesMarker = (m: CustomPlace, q: string) => {
    const needle = q.toLowerCase();
    return [m.name, m.customCategory, markerKey(m), m.address]
      .filter(Boolean)
      .some((v) => (v as string).toLowerCase().includes(needle));
  };

  const formatDuration = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return h > 0
      ? t("Route_duration_hours_mins", { h, m })
      : t("Route_duration_mins", { m });
  };
  const formatDistance = (m: number) =>
    m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`;

  const renderMarkerSuggestionItem = (
    marker: CustomPlace,
    field: "start" | "end" | "stop",
  ) => {
    const metaKey = markerKey(marker);
    const color = placeCategoryColor(metaKey);
    const Icon = placeCategoryMeta(metaKey)?.icon;
    return (
      <TouchableOpacity
        key={marker.id}
        style={s.markerSuggestionItem}
        onPress={() => selectMarker(marker, field)}
      >
        <View
          style={[s.markerSuggestionIcon, { backgroundColor: color + "20" }]}
        >
          {Icon ? (
            <Icon size={16} color={color} />
          ) : (
            <MapPin size={16} color={color} />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.suggestMain} numberOfLines={1}>
            {marker.name || marker.address || t("Place_default_name")}
          </Text>
          <Text style={s.suggestSub} numberOfLines={1}>
            {marker.address ||
              (marker.category === "custom"
                ? marker.customCategory
                : marker.category)}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderMarkerSuggestions = (field: "start" | "end" | "stop") => {
    const query =
      field === "start"
        ? startQuery
        : field === "end"
          ? endQuery
          : (stopQueries[focusedStopIndex] ?? "");
    const searching =
      field === "start"
        ? searchingStart
        : field === "end"
          ? searchingEnd
          : (stopSearching[focusedStopIndex] ?? false);
    const results =
      field === "start"
        ? startResults
        : field === "end"
          ? endResults
          : (stopResults[focusedStopIndex] ?? []);
    if (focusedField !== field) return null;

    if (!query || query.trim().length < 2) {
      if (sortedMarkers.length === 0) return null;
      return (
        <View style={s.suggestBox}>
          <View style={s.suggestSectionHeader}>
            <Text style={s.suggestSectionTitle}>{t("Route_my_markers")}</Text>
          </View>
          {sortedMarkers.map((m) => renderMarkerSuggestionItem(m, field))}
        </View>
      );
    }

    const matching = sortedMarkers.filter((m) => matchesMarker(m, query));
    const showMarkers = matching.length > 0;
    const showNominatim = results.length > 0 || searching;

    if (!showMarkers && !showNominatim) return null;

    return (
      <View style={s.suggestBox}>
        {showMarkers && (
          <>
            <View style={s.suggestSectionHeader}>
              <Text style={s.suggestSectionTitle}>{t("Route_my_markers")}</Text>
            </View>
            {matching.map((m) => renderMarkerSuggestionItem(m, field))}
          </>
        )}
        {searching && (
          <View style={s.markerLoadingRow}>
            <ActivityIndicator size="small" color={theme.subTextColor} />
            <Text style={s.suggestSub}>{t("Searching")}</Text>
          </View>
        )}
        {results.map((r, i) => (
          <TouchableOpacity
            key={`n-${i}`}
            style={s.suggestItem}
            onPress={() => selectResult(r, field)}
          >
            <Navigation
              size={14}
              color={theme.subTextColor}
              style={{ marginTop: 2 }}
            />
            <View style={{ flex: 1 }}>
              <Text style={s.suggestMain} numberOfLines={1}>
                {r.display_name.split(",")[0]}
              </Text>
              <Text style={s.suggestSub} numberOfLines={1}>
                {r.display_name.split(",").slice(1, 3).join(",")}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  function onSheetClose() {
    onClose();
    setEndQuery("");
    setStartQuery("");
    setTransitItineraries([]);
    setSelectedTransitId(null);
    setTransitDetailsOpen(false);
    onTransitItineraryChange?.(null);
  }

  return (
    <>
      <BottomSheet
        ref={sheetRef}
        index={-1}
        snapPoints={["25%", "40%", "48%", "55%", "80%"]}
        onClose={onSheetClose}
        backgroundStyle={{
          borderTopLeftRadius: theme.isModern ? 32 : 24,
          borderTopRightRadius: theme.isModern ? 32 : 24,
          backgroundColor: theme.bg,
        }}
        handleIndicatorStyle={{
          backgroundColor: theme.subTextColor,
          width: 40,
        }}
        keyboardBehavior="extend"
      >
        <BottomSheetScrollView
          contentContainerStyle={s.container}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={s.header}>
            <Text style={s.title}>{t("Route_plan_title")}</Text>
            <TouchableOpacity onPress={onSheetClose} style={s.closeBtn}>
              <X size={20} color={theme.subTextColor} />
            </TouchableOpacity>
          </View>

          <View
            style={s.modeRow}
            onLayout={(event) =>
              setModeRowWidth(event.nativeEvent.layout.width)
            }
          >
            <View
              style={[s.modeTrack, { backgroundColor: theme.borderColor }]}
            />
            {profiles.map(({ key, label, Icon, color }) => {
              const active = profile === key;
              return (
                <TouchableOpacity
                  key={key}
                  style={s.modeBtn}
                  onPress={() => {
                    if (active) return;
                    setProfile(key);
                    setRouteError(null);
                    if (key === "transit") {
                      setRouteInfo(null);
                      onClearRoute?.();
                    } else {
                      setTransitItineraries([]);
                      setSelectedTransitId(null);
                      onTransitItineraryChange?.(null);
                    }
                  }}
                >
                  <Icon size={20} color={active ? color : theme.subTextColor} />
                  {active && (
                    <Text numberOfLines={1} style={[s.modeLabel, { color }]}>
                      {label}
                    </Text>
                  )}
                </TouchableOpacity>
              );
            })}
            {modeRowWidth > 0 && (
              <Animated.View
                pointerEvents="none"
                style={[
                  s.modeIndicator,
                  {
                    width: modeLineWidth,
                    backgroundColor: activeProfile?.color ?? theme.primary,
                    transform: [{ translateX: modeIndicatorX }],
                  },
                ]}
              />
            )}
          </View>

          {profile === "transit" && (
            <TouchableOpacity
              style={[s.dateButton, { borderColor: theme.borderColor }]}
              onPress={() => setTransitPickerOpen(true)}
            >
              <CalendarClock size={17} color={profileColor} />
              <View style={s.dateButtonText}>
                <Text style={s.dateLabel}>{t("Route_transit_depart_at")}</Text>
                <Text style={s.dateValue}>{transitDepartureLabel}</Text>
              </View>
            </TouchableOpacity>
          )}

          <View style={s.fields}>
            <View
              style={[
                s.fieldWrapper,
                focusedField === "start" && s.fieldWrapperActive,
              ]}
            >
              <View style={[s.dot, { backgroundColor: theme.success }]} />
              <BottomSheetTextInput
                style={s.fieldInput}
                placeholder={t("Route_placeholder_start")}
                placeholderTextColor={theme.subTextColor}
                value={startQuery}
                onChangeText={setStartQuery}
                onFocus={() => setFocusedField("start")}
              />
              {searchingStart ? (
                <ActivityIndicator size="small" color={theme.subTextColor} />
              ) : (
                <TouchableOpacity
                  onPress={() => {
                    sheetRef.current?.snapToIndex(0);
                    onPickStart();
                  }}
                >
                  <MapPin
                    size={16}
                    color={
                      pickMode === "start" ? theme.primary : theme.subTextColor
                    }
                  />
                </TouchableOpacity>
              )}
            </View>

            {/* Start suggestions */}
            {renderMarkerSuggestions("start")}

            {/* Intermediate stops */}
            {stops.map((_stop, index) => (
              <React.Fragment key={index}>
                <View
                  style={[
                    s.fieldWrapper,
                    s.stopField,
                    focusedField === "stop" &&
                      focusedStopIndex === index &&
                      s.fieldWrapperActive,
                  ]}
                >
                  <View style={[s.dot, { backgroundColor: theme.warning }]} />
                  <BottomSheetTextInput
                    style={s.fieldInput}
                    placeholder={t("Route_placeholder_stop")}
                    placeholderTextColor={theme.subTextColor}
                    value={stopQueries[index] ?? ""}
                    onChangeText={(v) => setStopQuery(index, v)}
                    onFocus={() => {
                      setFocusedField("stop");
                      setFocusedStopIndex(index);
                    }}
                  />
                  {stopSearching[index] ? (
                    <ActivityIndicator
                      size="small"
                      color={theme.subTextColor}
                    />
                  ) : (
                    <TouchableOpacity
                      onPress={() => {
                        setFocusedField("stop");
                        setFocusedStopIndex(index);
                        sheetRef.current?.snapToIndex(0);
                        onPickStop(index);
                      }}
                    >
                      <MapPin
                        size={16}
                        color={
                          pickMode === "stop" && pickStopIndex === index
                            ? theme.primary
                            : theme.subTextColor
                        }
                      />
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    onPress={() => onRemoveStop(index)}
                    accessibilityLabel={t("Route_remove_stop")}
                  >
                    <X size={16} color={theme.subTextColor} />
                  </TouchableOpacity>
                </View>
                {focusedStopIndex === index && renderMarkerSuggestions("stop")}
              </React.Fragment>
            ))}

            {/* Connector + Swap + Add stop */}
            <View style={s.connectorRow}>
              <View style={s.connectorLine} />
              <TouchableOpacity onPress={onSwap} style={s.swapBtn}>
                <ArrowLeftRight size={16} color={profileColor} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={onAddStop}
                style={[s.addBtn, { backgroundColor: profileColor }]}
                accessibilityLabel={t("Route_add_stop")}
              >
                <Plus size={18} color={theme.white} />
              </TouchableOpacity>
            </View>

            <View
              style={[
                s.fieldWrapper,
                focusedField === "end" && s.fieldWrapperActive,
              ]}
            >
              <View style={[s.dot, { backgroundColor: theme.danger }]} />
              <BottomSheetTextInput
                style={s.fieldInput}
                placeholder={t("Route_placeholder_end")}
                placeholderTextColor={theme.subTextColor}
                value={endQuery}
                onChangeText={setEndQuery}
                onFocus={() => setFocusedField("end")}
              />
              {searchingEnd ? (
                <ActivityIndicator size="small" color={theme.subTextColor} />
              ) : (
                <TouchableOpacity
                  onPress={() => {
                    sheetRef.current?.snapToIndex(0);
                    onPickEnd();
                  }}
                >
                  <MapPin
                    size={16}
                    color={
                      pickMode === "end" ? theme.primary : theme.subTextColor
                    }
                  />
                </TouchableOpacity>
              )}
            </View>

            {/* Destination suggestions */}
            {renderMarkerSuggestions("end")}
          </View>

          {pickMode && (
            <View style={s.pickHint}>
              <Navigation size={16} color={theme.primary} />
              <Text style={s.pickHintText}>
                {pickMode === "start"
                  ? t("Route_pick_map_tap_hint_start")
                  : pickMode === "end"
                    ? t("Route_pick_map_tap_hint_end")
                    : t("Route_pick_map_tap_hint_stop")}
              </Text>
            </View>
          )}

          {loading && (
            <View style={s.infoBox}>
              <ActivityIndicator color={theme.primary} />
              <Text style={s.infoText}>
                {profile === "transit"
                  ? t("Route_transit_loading")
                  : t("Route_calculating")}
              </Text>
            </View>
          )}
          {!loading &&
            profile === "transit" &&
            transitItineraries.length > 0 && (
              <View style={s.transitList}>
                <Text style={s.transitListTitle}>
                  {t("Route_transit_results")}
                </Text>
                {transitItineraries.map((itinerary) => (
                  <TransitItineraryCard
                    key={itinerary.id}
                    itinerary={itinerary}
                    selected={itinerary.id === selectedTransitId}
                    onPress={() => {
                      setSelectedTransitId(itinerary.id);
                      onTransitItineraryChange?.(itinerary);
                      setTransitDetailsOpen(true);
                    }}
                  />
                ))}
                <TouchableOpacity
                  onPress={() => setTransitPickerOpen(true)}
                  style={s.transitFooter}
                >
                  <Text style={s.transitFooterText}>
                    {t("Route_transit_change_time")}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          {!loading && profile !== "transit" && routeInfo && (
            <View style={s.resultBox}>
              <View style={s.resultItem}>
                <Text style={s.resultValue}>
                  {formatDuration(routeInfo.duration)}
                </Text>
                <Text style={s.resultLabel}>{t("Route_duration_label")}</Text>
              </View>
              <View style={s.resultDivider} />
              <View style={s.resultItem}>
                <Text style={s.resultValue}>
                  {formatDistance(routeInfo.distance)}
                </Text>
                <Text style={s.resultLabel}>{t("Route_distance_label")}</Text>
              </View>
            </View>
          )}
          {!loading && profile !== "transit" && routeInfo && start && end && (
            <TouchableOpacity
              onPress={onStartNavigation}
              style={{
                marginTop: 12,
                backgroundColor: theme.success,
                borderRadius: 14,
                paddingVertical: 16,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
              }}
            >
              <Navigation size={20} color={theme.white} />
              <Text
                style={{
                  color: theme.white,
                  fontFamily: fonts.bold,
                  fontSize: 16,
                }}
              >
                {t("Poi_start_route")}
              </Text>
            </TouchableOpacity>
          )}
          {!loading && routeError && (
            <View style={s.errorBox}>
              <Text style={s.errorText}>{routeError}</Text>
            </View>
          )}
          {start && end && (
            <TouchableOpacity
              onPress={fetchRoute}
              style={{
                marginTop: 16,
                backgroundColor: theme.primary,
                borderRadius: 14,
                paddingVertical: 16,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
              }}
            >
              {loading ? (
                <ActivityIndicator color={theme.white} />
              ) : (
                <>
                  <Navigation size={20} color={theme.white} />
                  <Text
                    style={{
                      color: theme.white,
                      fontFamily: fonts.bold,
                      fontSize: 16,
                    }}
                  >
                    {profile === "transit"
                      ? t("Route_transit_search_button")
                      : t("Route_calculate_button")}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </BottomSheetScrollView>
      </BottomSheet>
      {transitPickerOpen && (
        <TransitDateTimePicker
          visible
          value={transitDeparture}
          onClose={() => setTransitPickerOpen(false)}
          onApply={(date) => {
            setTransitDeparture(date);
            setTransitPickerOpen(false);
          }}
        />
      )}
      <TransitItineraryDetails
        visible={transitDetailsOpen}
        itinerary={selectedTransitItinerary}
        onClose={() => setTransitDetailsOpen(false)}
      />
    </>
  );
}

const getStyles = (theme: ReturnType<typeof useAppTheme>) => {
  const {
    cardBg,
    textColor,
    subTextColor,
    borderColor,
    isModern,
    iconBg,
    primary,
    primaryLight,
    tabIndicator,
    danger,
    dangerLight,
  } = theme;

  return StyleSheet.create({
    container: { paddingHorizontal: 20, paddingBottom: 40 },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 16,
    },
    title: { fontSize: 20, fontFamily: fonts.bold, color: textColor },
    closeBtn: { backgroundColor: iconBg, borderRadius: 20, padding: 6 },
    modeRow: {
      flexDirection: "row",
      marginBottom: 20,
      position: "relative",
    },
    modeTrack: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      height: StyleSheet.hairlineWidth,
      borderRadius: 1,
    },
    modeIndicator: {
      position: "absolute",
      bottom: 0,
      left: 0,
      height: 3,
      borderRadius: 2,
    },
    modeBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 10,
    },
    modeLabel: { fontSize: 13, fontFamily: fonts.semibold },
    dateButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: isModern ? 16 : 12,
      borderWidth: 1.5,
      backgroundColor: cardBg,
      marginBottom: 14,
    },
    dateButtonText: { flex: 1 },
    dateLabel: { fontSize: 11, color: subTextColor, fontFamily: fonts.medium },
    dateValue: {
      fontSize: 14,
      color: textColor,
      fontFamily: fonts.semibold,
      marginTop: 1,
    },
    transitList: { marginTop: 2 },
    transitListTitle: {
      fontSize: 12,
      fontFamily: fonts.bold,
      color: subTextColor,
      textTransform: "uppercase",
      letterSpacing: 1,
    },
    transitFooter: { alignSelf: "center", paddingVertical: 12 },
    transitFooterText: {
      fontSize: 13,
      color: primary,
      fontFamily: fonts.semibold,
    },
    fields: { marginBottom: 16 },
    fieldWrapper: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: cardBg,
      borderRadius: isModern ? 18 : 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderWidth: 1.5,
      borderColor: borderColor,
    },
    fieldWrapperActive: {
      borderColor: tabIndicator,
      backgroundColor: primaryLight,
    },
    dot: { width: 12, height: 12, borderRadius: 6, flexShrink: 0 },
    fieldInput: { flex: 1, fontSize: 15, color: textColor, paddingVertical: 2 },
    connectorRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingLeft: 19,
      gap: 8,
      marginVertical: 4,
    },
    connectorLine: { width: 2, height: 20, backgroundColor: borderColor },
    swapBtn: {
      marginLeft: "auto",
      backgroundColor: iconBg,
      borderRadius: 20,
      padding: 6,
    },
    addBtn: {
      borderRadius: 20,
      padding: 6,
    },
    stopField: { marginTop: 4 },
    suggestBox: {
      backgroundColor: cardBg,
      borderRadius: isModern ? 18 : 12,
      marginTop: 4,
      marginBottom: 4,
      borderWidth: 1,
      borderColor: borderColor,
      overflow: "hidden",
      shadowColor: "#000",
      shadowOpacity: 0.06,
      shadowRadius: 4,
      elevation: 3,
    },
    suggestItem: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
      padding: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: borderColor,
    },
    suggestMain: { fontSize: 14, fontFamily: fonts.semibold, color: textColor },
    suggestSub: { fontSize: 12, color: subTextColor, marginTop: 1 },
    pickHint: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      padding: 12,
      backgroundColor: primaryLight,
      borderRadius: isModern ? 16 : 12,
      marginBottom: 12,
    },
    pickHintText: {
      color: tabIndicator,
      fontSize: 13,
      fontFamily: fonts.medium,
      flex: 1,
    },
    infoBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 14,
      backgroundColor: cardBg,
      borderRadius: isModern ? 16 : 12,
      borderColor: borderColor,
      borderWidth: 1,
    },
    infoText: { color: subTextColor, fontSize: 14 },
    resultBox: {
      flexDirection: "row",
      backgroundColor: primaryLight,
      borderRadius: isModern ? 24 : 16,
      padding: 20,
      alignItems: "center",
    },
    resultItem: { flex: 1, alignItems: "center" },
    resultValue: {
      fontSize: 22,
      fontFamily: fonts.bold,
      color: primary,
    },
    resultLabel: { fontSize: 12, color: subTextColor, marginTop: 2 },
    resultDivider: {
      width: 1,
      height: 40,
      backgroundColor: borderColor,
    },
    errorBox: {
      padding: 14,
      backgroundColor: dangerLight,
      borderRadius: isModern ? 16 : 12,
    },
    errorText: { color: danger, fontSize: 14 },
    suggestSectionHeader: {
      paddingTop: 10,
      paddingHorizontal: 12,
    },
    suggestSectionTitle: {
      fontSize: 11,
      fontFamily: fonts.bold,
      color: subTextColor,
      textTransform: "uppercase",
      letterSpacing: 1,
      marginBottom: 4,
    },
    markerSuggestionItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: borderColor,
    },
    markerSuggestionIcon: {
      width: 30,
      height: 30,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    },
    markerLoadingRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      padding: 12,
    },
  });
};

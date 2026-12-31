import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  Bike,
  Bus,
  CalendarClock,
  Car,
  Footprints,
  Navigation,
  X,
} from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { useAppTheme, type AppThemeReturn } from "@/lib/helper/theme";
import { fonts } from "@/lib/helper/fonts";
import { fetchOsrmRoutes, type OsrmProfile } from "@/lib/geocoding/osrm";
import { fetchTransitItineraries } from "@/lib/geocoding/transit/client";
import { TRANSIT_ENABLED } from "@/lib/geocoding/transit/config";
import type { TransitItinerary } from "@/lib/geocoding/transit/types";
import { logError } from "@/lib/logs/errorLog";
import { useAuthStore } from "@/lib/storage/zustand";
import { buildNavRouteData } from "@/lib/geocoding/navRouteBuilder";
import TransitDateTimePicker from "@/components/transit/TransitDateTimePicker";
import TransitItineraryCard from "@/components/transit/TransitItineraryCard";
import TransitItineraryDetails from "@/components/transit/TransitItineraryDetails";
import { useMapDialog } from "@/components/mapComponents/MapDialogHost";
import {
  useRouteOverlayStore,
  type RouteSheetProfile,
} from "@/components/mapComponents/routeOverlayStore";
import type { RouteConfig } from "@/components/mapComponents/RouteConfigScreen";

type Profile = RouteSheetProfile;

type Props = {
  config: RouteConfig;
  onClose: () => void;
  onClearRoute?: () => void;
  onTransitItineraryChange?: (itinerary: TransitItinerary | null) => void;
  onRouteReady?: (routes: any[], profile: OsrmProfile) => void;
  onClearMapRoute?: () => void;
};

const PROFILE_DEFS: {
  key: Profile;
  labelKey: string;
  Icon: typeof Car;
  color: string;
}[] = [
  { key: "driving", labelKey: "Route_profile_driving", Icon: Car, color: "#3B82F6" },
  { key: "cycling", labelKey: "Route_profile_cycling", Icon: Bike, color: "#10B981" },
  { key: "walking", labelKey: "Route_profile_walking", Icon: Footprints, color: "#F59E0B" },
  { key: "transit", labelKey: "Route_profile_transit", Icon: Bus, color: "#EF4444" },
];

export function RouteSheetContent({
  config,
  onClose,
  onClearRoute,
  onTransitItineraryChange,
  onRouteReady,
  onClearMapRoute,
}: Props) {
  const { t, i18n } = useTranslation();
  const theme = useAppTheme();
  const router = useRouter();
  const styles = useMemo(() => getStyles(theme), [theme]);
  const openDialog = useMapDialog((s) => s.open);
  const closeDialog = useMapDialog((s) => s.close);
  const requestIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const routesRef = useRef<any[]>([]);
  const callbacksRef = useRef({
    onTransitItineraryChange,
    onRouteReady,
    onClearMapRoute,
  });
  useEffect(() => {
    callbacksRef.current = {
      onTransitItineraryChange,
      onRouteReady,
      onClearMapRoute,
    };
  }, [onTransitItineraryChange, onRouteReady, onClearMapRoute]);

  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
      abortRef.current?.abort();
      routesRef.current = [];
      callbacksRef.current.onTransitItineraryChange?.(null);
      callbacksRef.current.onClearMapRoute?.();
    };
  }, []);

  const profiles = useMemo(
    () =>
      (TRANSIT_ENABLED
        ? PROFILE_DEFS
        : PROFILE_DEFS.filter((item) => item.key !== "transit")
      ).map((p) => ({ ...p, label: t(p.labelKey) })),
    [t],
  );

  const [profile, setProfile] = useState<Profile>(() => {
    const saved = useRouteOverlayStore.getState().sheetProfile;
    return saved === "transit" && !TRANSIT_ENABLED ? "driving" : saved;
  });
  const [loading, setLoading] = useState(true);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [routeInfo, setRouteInfo] = useState<{
    distance: number;
    duration: number;
  } | null>(null);
  const [customDepartureMs, setCustomDepartureMsState] = useState<number | null>(
    () => {
      const saved = useRouteOverlayStore.getState().customDepartureMs;
      return saved !== null && saved > Date.now() - 60_000 ? saved : null;
    },
  );
  const [sessionNow] = useState(() => new Date());
  const [transitPickerOpen, setTransitPickerOpen] = useState(false);
  const [transitItineraries, setTransitItineraries] = useState<
    TransitItinerary[]
  >([]);
  const [selectedTransitId, setSelectedTransitId] = useState<string | null>(
    null,
  );
  const [transitDetailsOpen, setTransitDetailsOpen] = useState(false);

  const transitDeparture = useMemo(
    () => (customDepartureMs !== null ? new Date(customDepartureMs) : sessionNow),
    [customDepartureMs, sessionNow],
  );

  const selectProfile = useCallback((next: Profile) => {
    setProfile(next);
    useRouteOverlayStore.getState().setSheetProfile(next);
  }, []);

  const selectedTransitItinerary = useMemo(
    () =>
      transitItineraries.find((item) => item.id === selectedTransitId) ?? null,
    [transitItineraries, selectedTransitId],
  );

  const transitDepartureLabel = useMemo(() => {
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

  const formatDuration = useCallback(
    (sec: number) => {
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      return h > 0
        ? t("Route_duration_hours_mins", { h, m })
        : t("Route_duration_mins", { m });
    },
    [t],
  );

  const formatDistance = useCallback(
    (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`),
    [],
  );

  const fetchRoute = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    routesRef.current = [];

    const requestId = ++requestIdRef.current;
    const isStale = () =>
      requestId !== requestIdRef.current || controller.signal.aborted;

    setLoading(true);
    setRouteError(null);
    try {
      const waypoints = config.stops.map((stop) => stop.coordinate);

      if (profile === "transit") {
        setRouteInfo(null);
        setTransitItineraries([]);
        setSelectedTransitId(null);
        callbacksRef.current.onClearMapRoute?.();
        callbacksRef.current.onTransitItineraryChange?.(null);

        const itineraries = await fetchTransitItineraries(
          config.start.coordinate,
          config.end.coordinate,
          waypoints,
          customDepartureMs !== null ? new Date(customDepartureMs) : new Date(),
          { signal: controller.signal },
        );

        if (isStale()) return;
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
        callbacksRef.current.onTransitItineraryChange?.(itineraries[0]);
        return;
      }

      setTransitItineraries([]);
      setSelectedTransitId(null);
      setRouteInfo(null);
      callbacksRef.current.onTransitItineraryChange?.(null);
      callbacksRef.current.onClearMapRoute?.();
      const routes = await fetchOsrmRoutes(
        config.start.coordinate,
        config.end.coordinate,
        profile,
        waypoints,
      );
      if (isStale()) return;
      if (!routes?.length) {
        setRouteInfo(null);
        setRouteError(t("Route_not_found"));
        return;
      }
      routesRef.current = routes;
      setRouteInfo({
        distance: routes[0].distance,
        duration: routes[0].duration,
      });
      callbacksRef.current.onRouteReady?.(routes, profile);
    } catch (err: any) {
      if (isStale()) return;
      if (err?.name !== "AbortError") {
        logError(err, "RouteSheetContent");
      }
      setRouteError(
        profile === "transit"
          ? t("Route_transit_error")
          : t("Route_error_load"),
      );
    } finally {
      if (!isStale()) setLoading(false);
    }
  }, [config.end, config.start, config.stops, profile, t, customDepartureMs]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchRoute();
    }, 100);
    return () => clearTimeout(timer);
  }, [fetchRoute]);

  const handleClear = useCallback(() => {
    if (onClearRoute) onClearRoute();
    else onClose();
  }, [onClearRoute, onClose]);

  const startNavigationNow = useCallback(() => {
    if (profile === "transit") return;
    const route = routesRef.current[0];
    if (!route?.geometry) return;
    useAuthStore
      .getState()
      .setNavRoute(
        buildNavRouteData(route, profile, config.start, config.end),
      );
    closeDialog();
    router.push("/city/navigation");
  }, [closeDialog, config.end, config.start, profile, router]);

  const handleStartNavigation = useCallback(() => {
    if (profile === "transit" || !routesRef.current[0]?.geometry) return;
    if (useAuthStore.getState().navDisclaimerAccepted) {
      startNavigationNow();
    } else {
      openDialog({
        type: "navDisclaimer",
        onAccept: startNavigationNow,
      });
    }
  }, [openDialog, profile, startNavigationNow]);

  return (
    <>
      <View style={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={1}>
          {t("Route_plan_title")}
        </Text>
        <TouchableOpacity
          onPress={handleClear}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t("Nav_back_to_map")}
          style={styles.headerButton}
        >
          <X size={20} color={theme.textColor} />
        </TouchableOpacity>
      </View>

      <View style={styles.profileRow}>
        {profiles.map(({ key, label, Icon, color }) => {
          const active = profile === key;
          return (
            <TouchableOpacity
              key={key}
              onPress={() => {
                if (active) return;
                selectProfile(key);
                setRouteError(null);
                if (key === "transit") {
                  setRouteInfo(null);
                  callbacksRef.current.onClearMapRoute?.();
                } else {
                  setTransitItineraries([]);
                  setSelectedTransitId(null);
                  callbacksRef.current.onTransitItineraryChange?.(null);
                }
              }}
              style={[styles.profileButton, active && styles.profileButtonActive]}
            >
              <Icon size={18} color={active ? color : theme.subTextColor} />
              {active && (
                <Text style={[styles.profileLabel, { color }]} numberOfLines={1}>
                  {label}
                </Text>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {profile === "transit" && (
        <TouchableOpacity
          onPress={() => setTransitPickerOpen(true)}
          style={[styles.dateButton, { borderColor: theme.borderColor }]}
        >
          <CalendarClock size={17} color={PROFILE_DEFS[3].color} />
          <View style={styles.dateText}>
            <Text style={[styles.dateLabel, { color: theme.subTextColor }]}>
              {t("Route_transit_depart_at")}
            </Text>
            <Text style={[styles.dateValue, { color: theme.textColor }]}>
              {transitDepartureLabel}
            </Text>
          </View>
        </TouchableOpacity>
      )}

      {loading && (
        <View style={styles.infoBox}>
          <ActivityIndicator color={theme.primary} />
          <Text style={[styles.infoText, { color: theme.subTextColor }]}>
            {profile === "transit"
              ? t("Route_transit_loading")
              : t("Route_calculating")}
          </Text>
        </View>
      )}

      {!loading && profile === "transit" && transitItineraries.length > 0 && (
        <View style={styles.transitList}>
          <Text style={[styles.transitListTitle, { color: theme.textColor }]}>
            {t("Route_transit_results")}
          </Text>
          {transitItineraries.map((itinerary) => (
            <TransitItineraryCard
              key={itinerary.id}
              itinerary={itinerary}
              selected={itinerary.id === selectedTransitId}
              onPress={() => {
                setSelectedTransitId(itinerary.id);
                callbacksRef.current.onTransitItineraryChange?.(itinerary);
                setTransitDetailsOpen(true);
              }}
            />
          ))}
          <TouchableOpacity
            onPress={() => setTransitPickerOpen(true)}
            style={styles.transitFooter}
          >
            <Text style={[styles.transitFooterText, { color: theme.primary }]}>
              {t("Route_transit_change_time")}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {!loading && profile !== "transit" && routeInfo && (
        <View style={styles.resultBox}>
          <View style={styles.resultItem}>
            <Text style={[styles.resultValue, { color: theme.textColor }]}>
              {formatDuration(routeInfo.duration)}
            </Text>
            <Text style={[styles.resultLabel, { color: theme.subTextColor }]}>
              {t("Route_duration_label")}
            </Text>
          </View>
          <View style={[styles.resultDivider, { backgroundColor: theme.borderColor }]} />
          <View style={styles.resultItem}>
            <Text style={[styles.resultValue, { color: theme.textColor }]}>
              {formatDistance(routeInfo.distance)}
            </Text>
            <Text style={[styles.resultLabel, { color: theme.subTextColor }]}>
              {t("Route_distance_label")}
            </Text>
          </View>
        </View>
      )}

      {!loading && profile !== "transit" && routeInfo && (
        <TouchableOpacity
          onPress={handleStartNavigation}
          style={[styles.navButton, { backgroundColor: theme.success }]}
        >
          <Navigation size={20} color={theme.white} />
          <Text style={styles.navButtonText}>{t("Poi_start_route")}</Text>
        </TouchableOpacity>
      )}

      {!loading && routeError && (
        <View style={[styles.errorBox, { backgroundColor: theme.dangerLight }]}>
          <Text style={[styles.errorText, { color: theme.danger }]}>
            {routeError}
          </Text>
        </View>
      )}

      </View>

      {transitPickerOpen && (
        <TransitDateTimePicker
          visible={transitPickerOpen}
          value={transitDeparture}
          onClose={() => setTransitPickerOpen(false)}
          onApply={(date) => {
            setCustomDepartureMsState(date.getTime());
            useRouteOverlayStore.getState().setCustomDepartureMs(date.getTime());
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

const getStyles = (theme: AppThemeReturn) =>
  StyleSheet.create({
    content: {
      paddingBottom: 48,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 12,
      gap: 8,
    },
    title: {
      flex: 1,
      fontSize: 18,
      fontFamily: fonts.semibold,
      color: theme.textColor,
    },
    headerButton: {
      width: 34,
      height: 34,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.cardBgSecondary,
    },
    profileRow: {
      flexDirection: "row",
      paddingHorizontal: 16,
      gap: 6,
      marginBottom: 16,
    },
    profileButton: {
      flex: 1,
      height: 48,
      borderRadius: 10,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: theme.iconBg,
    },
    profileButtonActive: {
      backgroundColor: theme.cardBgSecondary,
    },
    profileLabel: {
      fontSize: 12,
      fontFamily: fonts.semibold,
    },
    dateButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginHorizontal: 20,
      marginBottom: 16,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 10,
      borderWidth: StyleSheet.hairlineWidth,
    },
    dateText: {
      flex: 1,
    },
    dateLabel: {
      fontSize: 11,
      fontFamily: fonts.semibold,
      textTransform: "uppercase",
    },
    dateValue: {
      fontSize: 14,
      fontFamily: fonts.medium,
      marginTop: 2,
    },
    infoBox: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      paddingVertical: 24,
    },
    infoText: {
      fontSize: 14,
      fontFamily: fonts.medium,
    },
    transitList: {
      paddingHorizontal: 20,
      gap: 10,
    },
    transitListTitle: {
      fontSize: 15,
      fontFamily: fonts.semibold,
      marginBottom: 2,
    },
    transitFooter: {
      alignItems: "center",
      paddingVertical: 10,
    },
    transitFooterText: {
      fontSize: 14,
      fontFamily: fonts.semibold,
    },
    resultBox: {
      flexDirection: "row",
      alignItems: "center",
      marginHorizontal: 20,
      paddingVertical: 16,
      borderRadius: 12,
      backgroundColor: theme.cardBgSecondary,
    },
    resultItem: {
      flex: 1,
      alignItems: "center",
    },
    resultDivider: {
      width: StyleSheet.hairlineWidth,
      height: 36,
    },
    resultValue: {
      fontSize: 22,
      fontFamily: fonts.bold,
    },
    resultLabel: {
      fontSize: 12,
      fontFamily: fonts.medium,
      marginTop: 4,
    },
    navButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      marginHorizontal: 20,
      marginTop: 14,
      paddingVertical: 15,
      borderRadius: 12,
    },
    navButtonText: {
      color: theme.white,
      fontFamily: fonts.bold,
      fontSize: 15,
    },
    errorBox: {
      marginHorizontal: 20,
      marginTop: 14,
      padding: 12,
      borderRadius: 10,
    },
    errorText: {
      fontSize: 14,
      fontFamily: fonts.medium,
      textAlign: "center",
    },
  });

import React, { memo, useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  Accessibility,
  Bookmark,
  BookmarkCheck,
  ChefHat,
  Clock,
  Globe,
  Info,
  Mail,
  MapPin,
  Phone,
  Route,
  Share2,
  Star,
  X,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "@/lib/helper/theme";
import { fonts } from "@/lib/helper/fonts";
import {
  fetchPOIDetails,
  parseOpeningHours,
  type OverpassPOIDetails,
} from "@/lib/geocoding/overpass";
import { fetchPOIWikiImage } from "@/lib/geocoding/cityoverpass";
import { useAuthStore } from "@/lib/storage/zustand";
import { deleteCachedThumbnail } from "@/lib/storage/thumbnailCache";
import type { SelectedPoi } from "@/components/mapComponents/useMapSheet";
import type { RoutePoint } from "@/components/mapComponents/RouteConfigScreen";

type Props = {
  poi: SelectedPoi;
  onClose: () => void;
  onRouteStart: (start: RoutePoint | null, end: RoutePoint) => void;
};

const InfoRow = memo(function InfoRow({
  icon,
  label,
  value,
  onPress,
  valueColor,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  onPress?: () => void;
  valueColor?: string;
}) {
  const theme = useAppTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={onPress ? 0.6 : 1}
      style={s.infoRow}
    >
      <View style={[s.infoIcon, { backgroundColor: theme.cardBgSecondary }]}>
        {icon}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[s.infoLabel, { color: theme.subTextColor }]}>
          {label}
        </Text>
        <Text
          style={[
            s.infoValue,
            { color: valueColor ?? theme.textColor },
            onPress && { textDecorationLine: "underline" },
          ]}
          numberOfLines={2}
        >
          {value}
        </Text>
      </View>
    </TouchableOpacity>
  );
});

function PoiSheetContentInner({ poi, onClose, onRouteStart }: Props) {
  const { t } = useTranslation();
  const theme = useAppTheme();
  const [details, setDetails] = useState<OverpassPOIDetails | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchPOIDetails(
      poi.osm_id,
      poi.osm_type,
      2,
      poi.name,
      poi.lat,
      poi.lon,
    )
      .then((data) => {
        if (!cancelled) {
          setDetails(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [poi.osm_id, poi.osm_type, poi.name, poi.lat, poi.lon]);

  const addPoi = useAuthStore((s) => s.addPoi);
  const removePoi = useAuthStore((s) => s.removePoi);
  const poiSaved = useAuthStore((s) =>
    s.savedPois.some((p) => p.osmId === poi.osm_id),
  );
  const crowdedActions = !!details?.phone || !!details?.website;

  const togglePoiSave = useCallback(async () => {
    if (poi.osm_id <= 0) return;
    const osmId = poi.osm_id;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (poiSaved) {
      const saved = useAuthStore.getState().savedPois.find(
        (p) => p.osmId === osmId,
      );
      removePoi(osmId);
      deleteCachedThumbnail(`poi-${osmId}`, saved?.image || undefined);
      return;
    }

    let detail = details;
    if (!detail) {
      try {
        detail = await fetchPOIDetails(
          osmId,
          poi.osm_type,
          2,
          poi.name,
          poi.lat,
          poi.lon,
        );
      } catch {
        detail = null;
      }
    }

    let image: string | null = null;
    try {
      image = await fetchPOIWikiImage(detail?.wikidata, detail?.wikipedia);
    } catch {
      image = null;
    }

    addPoi({
      osmId,
      osmType: poi.osm_type,
      name: poi.name,
      category: poi.type || "",
      subclass: poi.subclass || "",
      latitude: poi.lat,
      longitude: poi.lon,
      image,
      openingHours: detail?.openingHours || null,
      description: detail?.description || null,
      website: detail?.website || null,
    });
  }, [addPoi, details, poi, poiSaved, removePoi]);

  const handleShare = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const elementType = poi.osm_id > 0 ? "node" : "way";
    await Share.share({
      message: `${poi.name}\nhttps://www.openstreetmap.org/${elementType}/${Math.abs(poi.osm_id)}`,
    });
  }, [poi]);

  const handleRoute = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onRouteStart(null, {
      label: poi.name,
      coordinate: [poi.lon, poi.lat],
    });
    onClose();
  }, [onClose, onRouteStart, poi]);

  return (
    <View style={s.content}>
      <View style={s.header}>
        <View style={{ flex: 1 }}>
          <Text style={[s.name, { color: theme.textColor }]} numberOfLines={2}>
            {poi.name}
          </Text>
          <View style={s.badgeRow}>
            <View style={[s.badge, { backgroundColor: theme.primaryLight }]}>
              <Text style={[s.badgeText, { color: theme.primary }]}>
                {poi.subclass || poi.type}
              </Text>
            </View>
            {details?.openingHours && (() => {
              const openStatus = parseOpeningHours(details.openingHours);
              return (
                <View
                  style={[
                    s.badge,
                    { backgroundColor: openStatus.color + "20" },
                  ]}
                >
                  <View
                    style={[s.dot, { backgroundColor: openStatus.color }]}
                  />
                  <Text style={[s.badgeText, { color: openStatus.color }]}>
                    {openStatus.label}
                  </Text>
                </View>
              );
            })()}
          </View>
          {details?.description && (
            <Text style={[s.description, { color: theme.subTextColor }]}>
              {details.description}
            </Text>
          )}
        </View>
        <TouchableOpacity
          onPress={onClose}
          style={[s.closeBtn, { backgroundColor: theme.cardBgSecondary }]}
        >
          <X size={18} color={theme.subTextColor} strokeWidth={2.5} />
        </TouchableOpacity>
      </View>

      <View style={s.actions}>
        <TouchableOpacity
          onPress={handleRoute}
          style={[s.primaryBtn, { backgroundColor: theme.primary }]}
        >
          <Route color="#fff" size={20} />
          <Text style={s.primaryBtnText}>{t("Poi_start_route")}</Text>
        </TouchableOpacity>
        {!crowdedActions && (
          <TouchableOpacity
            onPress={togglePoiSave}
            disabled={poi.osm_id <= 0}
            style={[
              s.iconBtn,
              {
                backgroundColor: poiSaved
                  ? theme.primary + "22"
                  : theme.cardBgSecondary,
                opacity: poi.osm_id <= 0 ? 0.4 : 1,
              },
            ]}
          >
            {poiSaved ? (
              <BookmarkCheck color={theme.primary} size={20} />
            ) : (
              <Bookmark color={theme.primary} size={20} />
            )}
          </TouchableOpacity>
        )}
        <TouchableOpacity
          onPress={handleShare}
          style={[s.iconBtn, { backgroundColor: theme.cardBgSecondary }]}
        >
          <Share2 color={theme.primary} size={20} />
        </TouchableOpacity>
        {details?.phone && (
          <TouchableOpacity
            onPress={() => Linking.openURL(`tel:${details.phone}`)}
            style={[s.iconBtn, { backgroundColor: theme.successLight }]}
          >
            <Phone color={theme.success} size={20} />
          </TouchableOpacity>
        )}
        {details?.website && (
          <TouchableOpacity
            onPress={() =>
              Linking.openURL(
                details.website!.startsWith("http")
                  ? details.website!
                  : `https://${details.website}`,
              )
            }
            style={[s.iconBtn, { backgroundColor: theme.infoLight }]}
          >
            <Globe color={theme.info} size={20} />
          </TouchableOpacity>
        )}
      </View>

      {crowdedActions && (
        <TouchableOpacity
          onPress={togglePoiSave}
          disabled={poi.osm_id <= 0}
          style={[
            s.saveBtn,
            {
              backgroundColor: poiSaved
                ? theme.primary + "22"
                : theme.cardBgSecondary,
              opacity: poi.osm_id <= 0 ? 0.4 : 1,
            },
          ]}
        >
          {poiSaved ? (
            <BookmarkCheck color={theme.primary} size={20} />
          ) : (
            <Bookmark color={theme.primary} size={20} />
          )}
          <Text style={[s.saveBtnText, { color: theme.primary }]}>
            {poiSaved ? t("Poi_saved") : t("Poi_save")}
          </Text>
        </TouchableOpacity>
      )}

      <View style={[s.divider, { backgroundColor: theme.borderColor }]} />

      {loading && (
        <View style={s.loadingRow}>
          <ActivityIndicator color={theme.primary} size="small" />
          <Text style={[s.loadingText, { color: theme.subTextColor }]}>
            {t("Poi_loading_details")}
          </Text>
        </View>
      )}

      {!loading && details && (() => {
        const openStatus = details.openingHours
          ? parseOpeningHours(details.openingHours)
          : null;
        const address = [
          details.street && details.housenumber
            ? `${details.street} ${details.housenumber}`
            : details.street,
          details.postcode && details.city
            ? `${details.postcode} ${details.city}`
            : details.city,
        ]
          .filter(Boolean)
          .join(", ");

        return (
          <View style={s.infoSection}>
            {details.openingHours && (
              <InfoRow
                icon={<Clock size={16} color={theme.primary} />}
                label={t("Poi_label_opening_hours")}
                value={details.openingHours}
                valueColor={openStatus?.color}
              />
            )}
            {address ? (
              <InfoRow
                icon={<MapPin size={16} color={theme.primary} />}
                label={t("Poi_label_address")}
                value={address}
                onPress={() =>
                  Linking.openURL(
                    `https://www.openstreetmap.org/?mlat=${poi.lat}&mlon=${poi.lon}`,
                  )
                }
              />
            ) : null}
            {details.phone && (
              <InfoRow
                icon={<Phone size={16} color={theme.success} />}
                label={t("Poi_label_phone")}
                value={details.phone}
                onPress={() => Linking.openURL(`tel:${details.phone}`)}
                valueColor={theme.success}
              />
            )}
            {details.website && (
              <InfoRow
                icon={<Globe size={16} color={theme.info} />}
                label={t("Poi_label_website")}
                value={details.website.replace(/^https?:\/\//, "")}
                onPress={() =>
                  Linking.openURL(
                    details.website!.startsWith("http")
                      ? details.website!
                      : `https://${details.website}`,
                  )
                }
                valueColor={theme.info}
              />
            )}
            {details.email && (
              <InfoRow
                icon={<Mail size={16} color={theme.purple} />}
                label={t("Poi_label_email")}
                value={details.email}
                onPress={() => Linking.openURL(`mailto:${details.email}`)}
                valueColor={theme.purple}
              />
            )}
            {details.cuisine && (
              <InfoRow
                icon={<ChefHat size={16} color={theme.warning} />}
                label={t("Poi_label_cuisine")}
                value={details.cuisine}
              />
            )}
            {details.stars && (
              <InfoRow
                icon={<Star size={16} color={theme.warning} />}
                label={t("Poi_label_category")}
                value={t("Poi_stars_value", {
                  stars: "★".repeat(parseInt(details.stars)),
                  n: details.stars,
                })}
              />
            )}
            {details.wheelchair && (
              <InfoRow
                icon={<Accessibility size={16} color={theme.info} />}
                label={t("Poi_label_accessibility")}
                value={
                  details.wheelchair === "yes"
                    ? t("Poi_wheelchair_yes")
                    : details.wheelchair === "limited"
                      ? t("Poi_wheelchair_limited")
                      : t("Poi_wheelchair_no")
                }
                valueColor={
                  details.wheelchair === "yes"
                    ? theme.success
                    : details.wheelchair === "limited"
                      ? theme.warning
                      : theme.danger
                }
              />
            )}
            <InfoRow
              icon={<MapPin size={16} color={theme.subTextColor} />}
              label={t("Poi_label_coordinates")}
              value={`${poi.lat.toFixed(5)}, ${poi.lon.toFixed(5)}`}
            />
            <InfoRow
              icon={<Info size={16} color={theme.subTextColor} />}
              label={t("Poi_label_source")}
              value={t("Poi_osm_edit_hint")}
              onPress={() => {
                const elementType = poi.osm_id > 0 ? "node" : "way";
                Linking.openURL(
                  `https://www.openstreetmap.org/${elementType}/${Math.abs(poi.osm_id)}`,
                );
              }}
              valueColor={theme.subTextColor}
            />
          </View>
        );
      })()}

      {!loading && !details && (
        <Text style={[s.noDetails, { color: theme.subTextColor }]}>
          {t("Poi_no_details")}
        </Text>
      )}
    </View>
  );
}

export const PoiSheetContent = memo(PoiSheetContentInner);

const s = StyleSheet.create({
  content: {
    paddingBottom: 48,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
    gap: 12,
  },
  name: {
    fontSize: 22,
    fontFamily: fonts.bold,
    letterSpacing: -0.3,
    marginBottom: 8,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeText: {
    fontSize: 12,
    fontFamily: fonts.semibold,
    textTransform: "capitalize",
  },
  description: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
    marginTop: 2,
  },
  actions: {
    flexDirection: "row",
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 16,
    alignItems: "center",
  },
  primaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
  },
  primaryBtnText: {
    color: "#fff",
    fontFamily: fonts.bold,
    fontSize: 15,
  },
  iconBtn: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  saveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 16,
    height: 48,
    borderRadius: 14,
  },
  saveBtnText: {
    fontSize: 15,
    fontFamily: fonts.semibold,
  },
  divider: {
    height: 1,
    marginHorizontal: 20,
    marginBottom: 12,
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  loadingText: {
    fontSize: 14,
  },
  infoSection: {
    paddingHorizontal: 20,
    gap: 4,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 10,
  },
  infoIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
    marginTop: 2,
  },
  infoLabel: {
    fontSize: 11,
    fontFamily: fonts.semibold,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 14,
    fontFamily: fonts.medium,
    lineHeight: 20,
  },
  noDetails: {
    textAlign: "center",
    fontSize: 14,
    paddingVertical: 24,
  },
});

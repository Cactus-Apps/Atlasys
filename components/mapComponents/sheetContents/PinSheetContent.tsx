import React, { memo, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { MapPin, Route, Save, Trash2, X } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "@/lib/helper/theme";
import { fonts } from "@/lib/helper/fonts";
import { reverseGeocode } from "@/lib/geocoding/geocoding";
import { ALL_CATEGORIES } from "@/lib/geocoding/places_categories";
import { useAuthStore } from "@/lib/storage/zustand";
import type { RoutePoint } from "@/components/mapComponents/RouteConfigScreen";

export const placeCategoryMeta = (key?: string | null) =>
  ALL_CATEGORIES.find((c) => c.key === key);

export const placeCategoryColor = (key?: string | null) =>
  placeCategoryMeta(key)?.color ?? "#64748B";

export const placeCategoryLabel = (
  key: string | null | undefined,
  t: (key: string) => string,
) => {
  const cat = placeCategoryMeta(key);
  return cat ? t(cat.labelKey) : t("Place_cat_other");
};

export const placeCategorySvgIcon = (key?: string | null) =>
  placeCategoryMeta(key)?.svgIcon ?? placeCategoryMeta("other")?.svgIcon;

export type PinData = {
  id?: string;
  name?: string;
  category?: string;
  customCategory?: string;
  categoryIcon?: string;
  latitude: number;
  longitude: number;
};

const ICON_PICKER = ALL_CATEGORIES.filter((c) => c.key !== "other");

type Props = {
  mode: "create" | "view";
  placeId?: string;
  coordinate?: [number, number];
  onClose: () => void;
  onRouteStart: (start: RoutePoint | null, end: RoutePoint) => void;
};

function PinSheetContentInner({
  mode,
  placeId,
  coordinate,
  onClose,
  onRouteStart,
}: Props) {
  const { t, i18n } = useTranslation();
  const theme = useAppTheme();
  const place = useAuthStore((s) =>
    placeId ? (s.customPlaces.find((p) => p.id === placeId) ?? null) : null,
  );
  const updateCustomPlace = useAuthStore((s) => s.updateCustomPlace);
  const removeCustomPlace = useAuthStore((s) => s.removeCustomPlace);

  const lat = place?.latitude ?? coordinate?.[1];
  const lon = place?.longitude ?? coordinate?.[0];

  const [address, setAddress] = useState<string | null>(place?.address ?? null);
  const [category, setCategory] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [subOpen, setSubOpen] = useState(false);
  const [customCategory, setCustomCategory] = useState("");
  const [categoryIcon, setCategoryIcon] = useState<string | null>(null);
  const hydratedIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!placeId || hydratedIdRef.current === placeId) return;
    if (!place && mode === "view") return;
    hydratedIdRef.current = placeId;
    setAddress(place?.address ?? null);
    setSubOpen(false);
    setName(place?.name ?? "");
    setCategory(place?.category || null);
    setCustomCategory(
      place?.category === "custom" ? (place.customCategory ?? "") : "",
    );
    setCategoryIcon(
      place?.category === "custom" ? (place.categoryIcon ?? null) : null,
    );
  }, [placeId, mode, place]);

  useEffect(() => {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    let cancelled = false;
    reverseGeocode(
      lat as number,
      lon as number,
      undefined,
      i18n.language || "en",
    ).then((a) => {
      if (!cancelled) setAddress(a);
    });
    return () => {
      cancelled = true;
    };
  }, [placeId, lat, lon, i18n.language]);

  const selectedCat = ALL_CATEGORIES.find((c) => c.key === category);
  const selectedIcon = ALL_CATEGORIES.find((c) => c.key === categoryIcon);

  const handleSave = () => {
    if (!placeId || !Number.isFinite(lat) || !Number.isFinite(lon)) return;
    const finalName = name.trim() || address || t("Place_default_name");
    const isCustom = category === "custom";

    if (isCustom && !categoryIcon) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }

    updateCustomPlace(placeId, {
      name: finalName,
      category: isCustom ? "custom" : (category ?? ""),
      customCategory: isCustom ? customCategory.trim() : undefined,
      categoryIcon: isCustom ? (categoryIcon ?? undefined) : undefined,
      address: address ?? undefined,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onClose();
  };

  const handleDelete = () => {
    if (!placeId) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    removeCustomPlace(placeId);
    onClose();
  };

  const handleRoute = () => {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    const label =
      place?.name || name.trim() || address || t("Place_default_name");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onRouteStart(null, { label, coordinate: [lon as number, lat as number] });
  };

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return <View style={{ height: 120 }} />;
  }

  return (
    <View style={{ paddingBottom: 24 }}>
      <View style={s.header}>
        <View style={s.headerIcon}>
          <MapPin size={22} color={theme.primary} />
        </View>
        <Text style={[s.title, { color: theme.textColor }]}>
          {mode === "create"
            ? t("Place_add_title")
            : place?.name || t("Place_default_name")}
        </Text>
        <TouchableOpacity
          onPress={onClose}
          style={[s.closeBtn, { backgroundColor: theme.cardBgSecondary }]}
        >
          <X size={18} color={theme.subTextColor} strokeWidth={2.5} />
        </TouchableOpacity>
      </View>

      {mode === "view" && (category ? selectedIcon || selectedCat : null) && (
        <View style={[s.badgeRow, { paddingHorizontal: 20 }]}>
          <View
            style={[
              s.badge,
              {
                backgroundColor:
                  (selectedIcon?.color ?? selectedCat?.color ?? "#64748B") +
                  "20",
              },
            ]}
          >
            {(() => {
              const Icon = selectedIcon?.icon ?? selectedCat?.icon;
              const badgeColor =
                selectedIcon?.color ?? selectedCat?.color ?? "#64748B";
              return (
                <>
                  {Icon && <Icon size={14} color={badgeColor} />}
                  <Text style={[s.badgeText, { color: badgeColor }]}>
                    {category === "custom"
                      ? customCategory || t("Place_cat_other")
                      : placeCategoryLabel(category, t)}
                  </Text>
                </>
              );
            })()}
          </View>
        </View>
      )}

      <View style={s.addressRow}>
        <MapPin size={16} color={theme.subTextColor} />
        {address ? (
          <Text
            style={[s.addressText, { color: theme.subTextColor }]}
            numberOfLines={2}
          >
            {address}
          </Text>
        ) : (
          <ActivityIndicator size="small" color={theme.primary} />
        )}
      </View>
      <Text style={[s.coords, { color: theme.chevronColor }]}>
        {(lat as number).toFixed(5)}, {(lon as number).toFixed(5)}
      </Text>

      {mode === "create" ? (
        <>
          <Text style={[s.label, { color: theme.subTextColor }]}>
            {t("Place_label_category")}
          </Text>
          <View style={s.chips}>
            {ALL_CATEGORIES.map((cat: any) => {
              const isOther = cat.key === "other";
              const active = isOther ? subOpen : cat.key === category;
              return (
                <TouchableOpacity
                  key={cat.key}
                  onPress={() => {
                    Haptics.selectionAsync();
                    if (isOther) {
                      const next = !subOpen;
                      setSubOpen(next);
                      setCategory(
                        next
                          ? "custom"
                          : category === "custom"
                            ? null
                            : category,
                      );
                    } else {
                      setCategory(cat.key);
                      setSubOpen(false);
                    }
                  }}
                  style={[
                    s.chip,
                    {
                      backgroundColor: active
                        ? cat.color + "22"
                        : theme.cardBgSecondary,
                      borderColor: active ? cat.color : theme.borderColor,
                    },
                  ]}
                >
                  <cat.icon
                    size={16}
                    color={active ? cat.color : theme.textColor}
                  />
                  <Text
                    style={[
                      s.chipText,
                      {
                        color: active ? cat.color : theme.textColor,
                        fontFamily: active ? fonts.semibold : fonts.medium,
                      },
                    ]}
                  >
                    {t(cat.labelKey)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {subOpen && (
            <>
              <Text style={[s.subLabel, { color: theme.subTextColor }]}>
                {t("Place_label_other")}
              </Text>
              <Text style={[s.fieldLabel, { color: theme.subTextColor }]}>
                {t("Place_custom_label")}
              </Text>
              <TextInput
                value={customCategory}
                onChangeText={setCustomCategory}
                placeholder={t("Place_custom_label_placeholder")}
                placeholderTextColor={theme.chevronColor}
                cursorColor={theme.accentColor}
                style={[
                  s.input,
                  {
                    backgroundColor: theme.inputBg,
                    color: theme.textColor,
                    borderColor: theme.borderColor,
                  },
                ]}
              />
              <Text style={[s.fieldLabel, { color: theme.subTextColor }]}>
                {t("Place_custom_icon")}
              </Text>
              <View style={s.iconGrid}>
                {ICON_PICKER.map((ic) => {
                  const active = ic.key === categoryIcon;
                  return (
                    <TouchableOpacity
                      key={ic.key}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setCategoryIcon(ic.key);
                      }}
                      style={[
                        s.iconCell,
                        {
                          backgroundColor: active
                            ? ic.color + "22"
                            : theme.cardBgSecondary,
                          borderColor: active ? ic.color : theme.borderColor,
                        },
                      ]}
                    >
                      <ic.icon size={22} color={ic.color} />
                    </TouchableOpacity>
                  );
                })}
              </View>
              {!categoryIcon && (
                <Text style={[s.hint, { color: theme.danger }]}>
                  {t("Place_custom_icon_required")}
                </Text>
              )}
            </>
          )}

          <Text style={[s.label, { color: theme.subTextColor }]}>
            {t("Place_label_name")}
          </Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={address || t("Place_name_placeholder")}
            placeholderTextColor={theme.chevronColor}
            cursorColor={theme.accentColor}
            style={[
              s.input,
              {
                backgroundColor: theme.inputBg,
                color: theme.textColor,
                borderColor: theme.borderColor,
              },
            ]}
          />

          <TouchableOpacity
            onPress={handleSave}
            style={[s.saveBtn, { backgroundColor: theme.primary }]}
          >
            <Save size={20} color="#fff" />
            <Text style={s.saveBtnText}>{t("Place_save")}</Text>
          </TouchableOpacity>
        </>
      ) : (
        <View style={s.actions}>
          <TouchableOpacity
            onPress={handleRoute}
            style={[s.routeBtn, { backgroundColor: theme.primary }]}
          >
            <Route size={20} color="#fff" />
            <Text style={s.routeBtnText}>{t("Poi_start_route")}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleDelete}
            style={[s.deleteBtn, { backgroundColor: theme.dangerLight }]}
          >
            <Trash2 size={20} color={theme.danger} />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

export const PinSheetContent = memo(PinSheetContentInner);

const s = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 8,
    gap: 12,
  },
  headerIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "rgba(37, 99, 235, 0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  title: { flex: 1, fontSize: 20, fontFamily: fonts.bold, letterSpacing: -0.3 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  badgeRow: { flexDirection: "row", marginBottom: 4 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  badgeText: { fontSize: 13, fontFamily: fonts.semibold },
  addressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    marginTop: 8,
    minHeight: 22,
  },
  addressText: {
    flex: 1,
    fontSize: 14,
    fontFamily: fonts.medium,
    lineHeight: 20,
  },
  coords: {
    fontSize: 12,
    fontFamily: fonts.medium,
    paddingHorizontal: 44,
    marginTop: 2,
  },
  label: {
    fontSize: 12,
    fontFamily: fonts.semibold,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginTop: 18,
    marginBottom: 10,
    paddingHorizontal: 20,
  },
  subLabel: {
    fontSize: 12,
    fontFamily: fonts.semibold,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginTop: 14,
    marginBottom: 10,
    paddingHorizontal: 20,
  },
  fieldLabel: {
    fontSize: 12,
    fontFamily: fonts.medium,
    marginBottom: 6,
    paddingHorizontal: 20,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 20,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1.5,
  },
  chipText: { fontSize: 13 },
  input: {
    marginHorizontal: 20,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    fontSize: 15,
    fontFamily: fonts.medium,
  },
  iconGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    paddingHorizontal: 20,
  },
  iconCell: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  hint: {
    fontSize: 12,
    fontFamily: fonts.medium,
    paddingHorizontal: 20,
    marginTop: 8,
  },
  saveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginHorizontal: 20,
    marginTop: 24,
    paddingVertical: 14,
    borderRadius: 16,
  },
  saveBtnText: { fontSize: 16, fontFamily: fonts.semibold, color: "#fff" },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 20,
    marginTop: 24,
  },
  routeBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
  },
  routeBtnText: { fontSize: 16, fontFamily: fonts.semibold, color: "#fff" },
  deleteBtn: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
});

import { useMemo } from "react";
import { Image as ExpoImage } from "expo-image";
import { useTranslation } from "react-i18next";
import {
  BedDouble,
  Coffee,
  HistoryIcon,
  Landmark,
  MapPin,
  Search,
  Sparkles,
  UtensilsCrossed,
  X,
} from "lucide-react-native";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useAppTheme, type AppThemeReturn } from "@/lib/helper/theme";
import { fonts } from "@/lib/helper/fonts";
import { useAuthStore, type CustomPlace } from "@/lib/storage/zustand";
import {
  placeCategoryColor,
  placeCategoryMeta,
} from "@/components/sheets_modal/DropPinSheet";

export type CityResult = {
  id: number | string;
  city: string;
  name?: string;
  country: string;
  region?: string;
  latitude: number;
  longitude: number;
  population?: number;
};

export interface FilterCategory {
  id: string;
  labelKey: string;
  icon: string;
  color: string;
}

export interface FilterItem {
  id: string;
  labelKey: string;
  subclass: string[];
  categoryId: string;
}

export interface ChipFilterItem {
  id: string;
  label: string;
  color: string;
  icon: React.ComponentType<any> | null;
}

export interface SearchBarProps {
  query: string;
  onQueryChange: (value: string) => void;
  onBlur?: () => void;
  onFocus?: () => void;
  loadingSearch: boolean;
  onClear: () => void;
  inputRef?: React.Ref<TextInput>;
}

export interface ChipFiltersProps {
  chipFilters: ChipFilterItem[];
  activeFilter: string | null;
  onSelectFilter: (filterId: string | null) => void;
  onOpenFilterModal?: () => void;
  leadingItem?: React.ReactNode;
}

export interface SearchHistoryProps {
  onSelectHistory: (item: string) => void;
  lowPowerEnabled?: boolean;
}

export interface SearchResultsProps {
  results: CityResult[];
  filteredMarkers: CustomPlace[];
  onSelectMarker: (place: CustomPlace) => void;
  onSelectCity: (city: CityResult) => void;
  onClearResults: () => void;
  headerComponent?: React.ReactElement | null;
}

export const CHIP_ICONS: Record<string, React.ComponentType<any>> = {
  restaurant: UtensilsCrossed,
  cafe: Coffee,
  lodging: BedDouble,
  attraction: Sparkles,
  museum: Landmark,
};

export const markerKey = (m: CustomPlace) =>
  m.category === "custom" ? m.categoryIcon : m.category;

const useSearchBarStyles = () => {
  const theme = useAppTheme();
  const styles = useMemo(() => getStyles(theme), [theme]);
  return { theme, styles };
};

export function SearchBar({
  query,
  onQueryChange,
  onBlur,
  onFocus,
  loadingSearch,
  onClear,
  inputRef,
}: SearchBarProps) {
  const { theme, styles } = useSearchBarStyles();
  const { t } = useTranslation();

  return (
    <View style={styles.searchContainer}>
      <Search size={25} color={theme.subTextColor} />
      <TextInput
        ref={inputRef}
        placeholder={t("Search")}
        placeholderTextColor={theme.subTextColor}
        cursorColor={theme.accentColor}
        style={styles.input}
        value={query}
        onChangeText={onQueryChange}
        onBlur={onBlur}
        onFocus={onFocus}
      />
      {!loadingSearch && query.length > 0 && (
        <TouchableOpacity onPress={onClear}>
          <X size={18} color={theme.subTextColor} />
        </TouchableOpacity>
      )}
      {loadingSearch && (
        <ActivityIndicator size="small" color={theme.primary} />
      )}
      <View style={styles.avatarView}>
        <ExpoImage
          source={require("@/assets/images/icons/Vector-light.png")}
          style={{ height: 20, width: 20, alignSelf: "flex-start" }}
          contentFit="scale-down"
          transition={20}
        />
      </View>
    </View>
  );
}

export function ChipFilters({
  chipFilters,
  activeFilter,
  onSelectFilter,
  leadingItem,
}: ChipFiltersProps) {
  const { styles } = useSearchBarStyles();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.filterRow}
    >
      {leadingItem}
      {chipFilters.map((item) => {
        const isActive = activeFilter === item.id;
        return (
          <TouchableOpacity
            key={item.id}
            style={[
              styles.filterChip,
              isActive && {
                backgroundColor: item.color,
                borderColor: item.color,
              },
            ]}
            onPress={() => onSelectFilter(isActive ? null : item.id)}
          >
            {item.icon ? (
              <item.icon
                size={16}
                color={isActive ? "#fff" : item.color}
                strokeWidth={2}
              />
            ) : (
              <View
                style={[
                  styles.filterDot,
                  {
                    backgroundColor: isActive ? "#fff" : item.color,
                  },
                ]}
              />
            )}
            <Text
              style={[styles.filterText, isActive && styles.filterTextActive]}
            >
              {item.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

export function SearchHistory({
  onSelectHistory,
  lowPowerEnabled = false,
}: SearchHistoryProps) {
  const { theme, styles } = useSearchBarStyles();
  const { t } = useTranslation();
  const searchHistory = useAuthStore((s) => s.searchHistory);
  const clearSearchHistory = useAuthStore((s) => s.clearSearchHistory);
  const removeFromSearchHistory = useAuthStore(
    (s) => s.removeFromSearchHistory,
  );

  return (
    <Animated.View
      entering={lowPowerEnabled ? undefined : FadeInDown}
      style={styles.suggestionBox}
    >
      <View style={styles.historyHeader}>
        <HistoryIcon size={16} color={theme.subTextColor} />
        <Text style={styles.historyHeaderText}>{t("Recently_searched")}</Text>
        <TouchableOpacity onPress={() => clearSearchHistory()}>
          <X size={16} color={theme.subTextColor} />
        </TouchableOpacity>
      </View>
      {searchHistory.map((item, idx) => (
        <TouchableOpacity
          key={idx}
          style={styles.suggestionItem2}
          onPress={() => onSelectHistory(item)}
        >
          <Text style={styles.suggTitle}>{item}</Text>
          <TouchableOpacity
            onPress={() => removeFromSearchHistory(item)}
            style={{
              marginLeft: "auto",
              padding: 4,
              borderRadius: 4,
              backgroundColor: "rgba(0,0,0,0.1)",
            }}
          >
            <X size={16} color={theme.subTextColor} />
          </TouchableOpacity>
        </TouchableOpacity>
      ))}
    </Animated.View>
  );
}

export function SearchResults({
  results,
  filteredMarkers,
  onSelectMarker,
  onSelectCity,
  onClearResults,
  headerComponent,
}: SearchResultsProps) {
  const { styles } = useSearchBarStyles();
  const { t } = useTranslation();

  return (
    <View style={styles.suggestionBox}>
      <FlatList
        ListHeaderComponent={headerComponent}
        data={[
          ...filteredMarkers.map((m) => ({
            type: "marker" as const,
            m,
          })),
          ...results.map((r) => ({ type: "city" as const, r })),
        ]}
        keyExtractor={(item) =>
          item.type === "marker" ? `m-${item.m.id}` : `c-${String(item.r.id)}`
        }
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) =>
          item.type === "marker" ? (
            <TouchableOpacity
              style={styles.suggestionItem}
              onPress={() => onSelectMarker(item.m)}
            >
              <View
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: placeCategoryColor(markerKey(item.m)) + "22",
                }}
              >
                <MapPin
                  size={16}
                  color={placeCategoryColor(markerKey(item.m))}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.suggTitle} numberOfLines={1}>
                  {item.m.name || item.m.address}
                </Text>
                <Text style={styles.suggSub} numberOfLines={1}>
                  {item.m.address ||
                    item.m.customCategory ||
                    t(
                      placeCategoryMeta(markerKey(item.m))?.labelKey ??
                        "Place_cat_other",
                    )}
                </Text>
              </View>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.suggestionItem}
              onPress={() => {
                onClearResults();
                onSelectCity(item.r);
              }}
            >
              <Text style={styles.suggTitle}>{item.r.name ?? item.r.city}</Text>
              <Text style={styles.suggSub}>
                {item.r.region ? item.r.region + ", " : ""}
                {item.r.country}
              </Text>
            </TouchableOpacity>
          )
        }
      />
    </View>
  );
}

export const getStyles = (theme: AppThemeReturn) => {
  const {
    cardBg,
    textColor,
    subTextColor,
    borderColor,
    inputBg,
    white,
    black,
  } = theme;

  return StyleSheet.create({
    searchWrapper: {
      position: "absolute",
      top: Platform.OS === "ios" ? 50 : 45,
      left: 12,
      right: 12,
      zIndex: 50,
    },
    input: {
      flex: 1,
      height: 44,
      marginHorizontal: 10,
      fontSize: 16,
      color: textColor,
      alignSelf: "center",
    },
    searchContainer: {
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 6,
      justifyContent: "center",
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: inputBg,
      elevation: 3,
      shadowColor: black,
      shadowOpacity: 0.1,
      shadowRadius: 4,
    },
    filterRow: {
      paddingTop: 8,
      paddingBottom: 4,
      gap: 8,
      flexDirection: "row",
    },
    filterChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 6,
      backgroundColor: inputBg,
      borderRadius: 20,
      borderColor: inputBg,
      borderWidth: 2,
    },
    filterDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    filterText: {
      fontSize: 13,
      color: textColor,
    },
    filterTextActive: {
      color: white,
      fontFamily: fonts.semibold,
    },
    historyHeader: {
      flexDirection: "row",
      alignItems: "center",
      padding: 12,
      gap: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: borderColor,
    },
    historyHeaderText: {
      fontSize: 12,
      fontFamily: fonts.semibold,
      color: subTextColor,
      textTransform: "uppercase",
      paddingRight: 170,
    },
    avatarView: {
      alignSelf: "center",
      marginLeft: 10,
    },
    suggestionBox: {
      marginTop: 0,
      maxHeight: 220,
      backgroundColor: cardBg,
      borderRadius: 8,
      zIndex: 50,
      elevation: 8,
      shadowColor: black,
      shadowOpacity: 0.12,
      shadowRadius: 6,
    },
    suggestionItem: {
      padding: 12,
      borderBottomWidth: 1,
      borderBottomColor: borderColor,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    suggestionItem2: {
      padding: 12,
      borderBottomWidth: 1,
      borderBottomColor: borderColor,
      alignItems: "center",
      flexDirection: "row",
    },
    suggTitle: {
      fontSize: 16,
      fontFamily: fonts.semibold,
      color: textColor,
    },
    suggSub: {
      fontSize: 12,
      color: subTextColor,
      marginTop: 2,
    },
  });
};

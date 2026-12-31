import React, { memo, useCallback, useEffect, useMemo, useRef } from "react";
import { StyleSheet, View } from "react-native";
import BottomSheet, { BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { useAppTheme, type AppThemeReturn } from "@/lib/helper/theme";
import { useMapSheet, type MapSheetSurface } from "@/components/mapComponents/useMapSheet";
import { PoiSheetContent } from "@/components/mapComponents/sheetContents/PoiSheetContent";
import {
  CitySheetContent,
  type WikiArticleImage,
} from "@/components/mapComponents/sheetContents/CitySheetContent";
import { RouteSheetContent } from "@/components/mapComponents/sheetContents/RouteSheetContent";
import { PinSheetContent } from "@/components/mapComponents/sheetContents/PinSheetContent";
import { useMapDialog } from "@/components/mapComponents/MapDialogHost";
import type { RoutePoint } from "@/components/mapComponents/RouteConfigScreen";
import type { OsrmProfile } from "@/lib/geocoding/osrm";
import type { TransitItinerary } from "@/lib/geocoding/transit/types";

const DEFAULT_SNAP_POINTS = ["15%", "25%", "50%", "80%", "100%"];

const DEFAULT_INDEX_BY_TYPE: Record<MapSheetSurface["type"], number> = {
  poi: 2,
  city: 2,
  pin: 3,
  route: 2,
};

type MapSheetHostProps = {
  onRouteStart?: (start: RoutePoint | null, end: RoutePoint) => void;
  onClearRoute?: () => void;
  onTransitItineraryChange?: (itinerary: TransitItinerary | null) => void;
  onRouteReady?: (routes: any[], profile: OsrmProfile) => void;
  onClearMapRoute?: () => void;
};

const noop = () => undefined;

function MapSheetHostInner({
  onRouteStart = noop,
  onClearRoute = noop,
  onTransitItineraryChange = noop,
  onRouteReady = noop,
  onClearMapRoute = noop,
}: MapSheetHostProps) {
  const surface = useMapSheet((s) => s.surface);
  const close = useMapSheet((s) => s.close);
  const openDialog = useMapDialog((s) => s.open);
  const sheetRef = useRef<BottomSheet>(null);
  const theme = useAppTheme();
  const styles = useMemo(() => getStyles(theme), [theme]);

  const surfaceKey = surface?.key ?? null;
  const surfaceType = surface?.type ?? null;

  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    if (!surfaceKey || !surfaceType) {
      sheet.close();
      return;
    }
    const index = DEFAULT_INDEX_BY_TYPE[surfaceType];
    const timer = setTimeout(() => {
      sheetRef.current?.snapToIndex(index);
    }, 50);
    return () => clearTimeout(timer);
  }, [surfaceKey, surfaceType]);

  const handleSheetClosed = useCallback(() => {
    const state = useMapSheet.getState();
    if (state.surface !== null) {
      state.close("dismiss");
    }
  }, []);

  const handleCloseContent = useCallback(() => {
    close("dismiss");
  }, [close]);

  const handleOpenImageGallery = useCallback(
    (images: WikiArticleImage[], index: number) => {
      openDialog({ type: "imageGallery", images, index });
    },
    [openDialog],
  );

  const renderContent = () => {
    if (!surface) return null;
    switch (surface.type) {
      case "poi":
        return (
          <PoiSheetContent
            poi={surface.poi}
            onClose={handleCloseContent}
            onRouteStart={onRouteStart}
          />
        );
      case "city":
        return (
          <CitySheetContent
            city={surface.city}
            onClose={handleCloseContent}
            onRouteStart={onRouteStart}
            onOpenImageGallery={handleOpenImageGallery}
          />
        );
      case "pin":
        return (
          <PinSheetContent
            mode={surface.mode}
            placeId={surface.placeId}
            coordinate={surface.coordinate}
            onClose={handleCloseContent}
            onRouteStart={onRouteStart}
          />
        );
      case "route":
        return (
          <RouteSheetContent
            config={surface.config}
            onClose={handleCloseContent}
            onClearRoute={onClearRoute}
            onTransitItineraryChange={onTransitItineraryChange}
            onRouteReady={onRouteReady}
            onClearMapRoute={onClearMapRoute}
          />
        );
      default:
        return null;
    }
  };

  return (
    <BottomSheet
      ref={sheetRef}
      index={-1}
      snapPoints={DEFAULT_SNAP_POINTS}
      onClose={handleSheetClosed}
      backgroundStyle={styles.background}
      handleIndicatorStyle={styles.handleIndicator}
    >
      <BottomSheetScrollView key={surfaceKey ?? "empty"} style={styles.scroll}>
        <View style={styles.content}>{renderContent()}</View>
      </BottomSheetScrollView>
    </BottomSheet>
  );
}

export const MapSheetHost = memo(MapSheetHostInner);

const getStyles = (theme: AppThemeReturn) =>
  StyleSheet.create({
    background: {
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      backgroundColor: theme.bg,
    },
    handleIndicator: {
      backgroundColor: theme.subTextColor,
      width: 40,
    },
    scroll: {
      flex: 1,
    },
    content: {
      flex: 1,
    },
  });

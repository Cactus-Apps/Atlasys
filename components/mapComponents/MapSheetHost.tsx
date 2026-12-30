import React, { memo, useCallback, useEffect, useMemo, useRef } from "react";
import { StyleSheet, View } from "react-native";
import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet";
import { useAppTheme, type AppThemeReturn } from "@/lib/helper/theme";
import { useMapSheet, type MapSheetSurface } from "@/components/mapComponents/useMapSheet";
import { PoiSheetContent } from "@/components/mapComponents/sheetContents/PoiSheetContent";
import {
  CitySheetContent,
  type WikiArticleImage,
} from "@/components/mapComponents/sheetContents/CitySheetContent";
import { useMapDialog } from "@/components/mapComponents/MapDialogHost";
import type { RoutePoint } from "@/components/mapComponents/RouteConfigScreen";

const DEFAULT_SNAP_POINTS = ["15%", "25%", "50%", "80%", "100%"];
const PIN_SNAP_POINTS = ["30%", "55%", "85%"];

const SNAP_POINTS_BY_TYPE: Record<MapSheetSurface["type"], string[]> = {
  poi: DEFAULT_SNAP_POINTS,
  city: DEFAULT_SNAP_POINTS,
  pin: PIN_SNAP_POINTS,
  route: DEFAULT_SNAP_POINTS,
};

const DEFAULT_INDEX_BY_TYPE: Record<MapSheetSurface["type"], number> = {
  poi: 2,
  city: 2,
  pin: 1,
  route: 2,
};

type MapSheetHostProps = {
  onRouteStart?: (start: RoutePoint | null, end: RoutePoint) => void;
};

const noopRouteStart = () => undefined;

function MapSheetHostInner({ onRouteStart = noopRouteStart }: MapSheetHostProps) {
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
    const points = SNAP_POINTS_BY_TYPE[surfaceType];
    const index = Math.min(DEFAULT_INDEX_BY_TYPE[surfaceType], points.length - 1);
    sheet.snapToIndex(index);
  }, [surfaceKey, surfaceType]);

  const handleChange = useCallback(
    (index: number) => {
      if (index === -1) close("dismiss");
    },
    [close],
  );

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        opacity={0.35}
        enableTouchThrough={false}
        pressBehavior="close"
      />
    ),
    [],
  );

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
            onClose={close}
            onRouteStart={onRouteStart}
          />
        );
      case "city":
        return (
          <CitySheetContent
            city={surface.city}
            onClose={close}
            onRouteStart={onRouteStart}
            onOpenImageGallery={handleOpenImageGallery}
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
      snapPoints={
        surfaceType ? SNAP_POINTS_BY_TYPE[surfaceType] : DEFAULT_SNAP_POINTS
      }
      enablePanDownToClose
      onChange={handleChange}
      backdropComponent={renderBackdrop}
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

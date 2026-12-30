import React, { memo, useCallback, useMemo } from "react";
import {
  Dimensions,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Image as ExpoImage } from "expo-image";
import { X } from "lucide-react-native";
import { create } from "zustand";
import { useAppTheme } from "@/lib/helper/theme";
import type { WikiArticleImage } from "@/components/mapComponents/sheetContents/CitySheetContent";

const { width, height } = Dimensions.get("window");

export type MapDialogSurface =
  | { key: number; type: "imageGallery"; images: WikiArticleImage[]; index: number }
  | { key: number; type: "navDisclaimer" };

type WithoutKey<T> = T extends unknown ? Omit<T, "key"> : never;
export type MapDialogInput = WithoutKey<MapDialogSurface>;

type MapDialogState = {
  dialog: MapDialogSurface | null;
  open: (input: MapDialogInput) => void;
  close: () => void;
};

let dialogKeyCounter = 0;

export const useMapDialog = create<MapDialogState>((set) => ({
  dialog: null,
  open: (input) =>
    set({ dialog: { ...input, key: ++dialogKeyCounter } as MapDialogSurface }),
  close: () => set((state) => (state.dialog ? { dialog: null } : state)),
}));

function MapDialogHostInner() {
  const dialog = useMapDialog((s) => s.dialog);
  const close = useMapDialog((s) => s.close);
  const theme = useAppTheme();
  const styles = useMemo(() => getStyles(theme), [theme]);
  const handleClose = useCallback(() => close(), [close]);

  return (
    <Modal
      visible={dialog !== null}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      <View style={styles.background}>
        <Pressable style={styles.overlay} onPress={handleClose} />
        {dialog?.type === "imageGallery" && (
          <View style={styles.content}>
            <FlatList
              horizontal
              pagingEnabled
              data={dialog.images}
              initialScrollIndex={dialog.index}
              getItemLayout={(_, index) => ({
                length: width,
                offset: width * index,
                index,
              })}
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item, index) => `full-${item.fullUrl}-${index}`}
              renderItem={({ item }) => (
                <View style={styles.imageWrapper}>
                  <ExpoImage
                    source={{ uri: item.fullUrl }}
                    style={styles.image}
                    contentFit="contain"
                    transition={300}
                  />
                </View>
              )}
            />
            <TouchableOpacity style={styles.closeButton} onPress={handleClose}>
              <X color={theme.white} size={28} />
            </TouchableOpacity>
          </View>
        )}
      </View>
    </Modal>
  );
}

export const MapDialogHost = memo(MapDialogHostInner);

const getStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    background: {
      flex: 1,
      backgroundColor: theme.overlayDark,
      justifyContent: "center",
      alignItems: "center",
    },
    overlay: {
      position: "absolute",
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
    },
    content: {
      width: "100%",
      height: "100%",
      justifyContent: "center",
      alignItems: "center",
    },
    imageWrapper: {
      width,
      height,
      justifyContent: "center",
      alignItems: "center",
    },
    image: {
      width,
      height: width * 1.5,
    },
    closeButton: {
      position: "absolute",
      top: 50,
      right: 20,
      backgroundColor: theme.overlay,
      padding: 10,
      borderRadius: 25,
    },
  });

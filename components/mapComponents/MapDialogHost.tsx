import React, { memo, useCallback, useMemo } from "react";
import {
  Dimensions,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Image as ExpoImage } from "expo-image";
import { X } from "lucide-react-native";
import { create } from "zustand";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "@/lib/helper/theme";
import { fonts } from "@/lib/helper/fonts";
import type { WikiArticleImage } from "@/components/mapComponents/sheetContents/CitySheetContent";
import { useAuthStore } from "@/lib/storage/zustand";

const { width, height } = Dimensions.get("window");

export type MapDialogSurface =
  | { key: number; type: "imageGallery"; images: WikiArticleImage[]; index: number }
  | { key: number; type: "navDisclaimer"; onAccept?: () => void };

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
  const { t } = useTranslation();
  const theme = useAppTheme();
  const styles = useMemo(() => getStyles(theme), [theme]);
  const handleClose = useCallback(() => close(), [close]);
  const handleAcceptNavDisclaimer = useCallback(() => {
    const current = useMapDialog.getState().dialog;
    close();
    useAuthStore.getState().setNavDisclaimerAccepted(true);
    if (current?.type === "navDisclaimer") current.onAccept?.();
  }, [close]);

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
        {dialog?.type === "navDisclaimer" && (
          <View style={styles.disclaimerCard}>
            <Text style={[styles.disclaimerTitle, { color: theme.textColor }]}>
              {t("Nav_disclaimer_title")}
            </Text>
            <ScrollView style={styles.disclaimerScroll}>
              <Text style={[styles.disclaimerBody, { color: theme.subTextColor }]}>
                {t("Nav_disclaimer_body")}
              </Text>
            </ScrollView>
            <View style={styles.disclaimerActions}>
              <TouchableOpacity
                onPress={handleClose}
                style={[styles.disclaimerButton, { backgroundColor: theme.cardBgSecondary }]}
              >
                <Text style={[styles.disclaimerButtonText, { color: theme.textColor }]}>
                  {t("Nav_disclaimer_decline")}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleAcceptNavDisclaimer}
                style={[styles.disclaimerButton, { backgroundColor: theme.primary }]}
              >
                <Text style={[styles.disclaimerButtonText, { color: theme.white }]}>
                  {t("Nav_disclaimer_accept")}
                </Text>
              </TouchableOpacity>
            </View>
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
    disclaimerCard: {
      width: "90%",
      maxWidth: 460,
      maxHeight: "80%",
      backgroundColor: theme.cardBg,
      borderRadius: 16,
      padding: 20,
    },
    disclaimerTitle: {
      fontSize: 18,
      fontFamily: fonts.semibold,
      marginBottom: 12,
    },
    disclaimerScroll: {
      flexGrow: 0,
    },
    disclaimerBody: {
      fontSize: 14,
      fontFamily: fonts.regular,
      lineHeight: 20,
    },
    disclaimerActions: {
      flexDirection: "row",
      gap: 10,
      marginTop: 18,
    },
    disclaimerButton: {
      flex: 1,
      height: 46,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 8,
    },
    disclaimerButtonText: {
      fontSize: 14,
      fontFamily: fonts.semibold,
      textAlign: "center",
    },
  });

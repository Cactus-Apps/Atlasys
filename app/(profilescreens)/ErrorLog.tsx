import { useCallback, useEffect, useState } from "react";
import {
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import * as Sharing from "expo-sharing";
import { ChevronLeft, Download, FileText, Trash2 } from "lucide-react-native";
import { useAppTheme } from "@/lib/helper/theme";
import { fonts } from "@/lib/helper/fonts";
import {
  clearErrorLog,
  getErrorLogFile,
  logError,
  readErrorLog,
} from "@/lib/logs/errorLog";

export default function ErrorLogScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const theme = useAppTheme();
  const [content, setContent] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const loadLog = useCallback(async () => {
    try {
      const text = await readErrorLog();
      setContent(text.trim() ? text : t("ErrorLog_empty"));
    } catch (err) {
      logError(err, "error-log");
      setContent(t("ErrorLog_empty"));
    }
  }, [t]);

  useEffect(() => {
    Promise.resolve().then(() => loadLog());
  }, [loadLog]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadLog();
    setRefreshing(false);
  };

  const handleClear = () => {
    clearErrorLog();
    void loadLog();
  };

  const handleDownload = async () => {
    try {
      const file = getErrorLogFile();
      if (!file.exists) {
        file.create({ intermediates: true, overwrite: true });
      }
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, {
          mimeType: "text/plain",
          dialogTitle: "app-errors.log",
          UTI: "public.plain-text",
        });
      }
    } catch (err) {
      logError(err, "error-log");
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 16,
          paddingVertical: 12,
        }}
      >
        <TouchableOpacity
          onPress={() => router.navigate("/Storage")}
          style={{ padding: 8 }}
        >
          <ChevronLeft size={24} color={theme.textColor} />
        </TouchableOpacity>
        <Text
          style={{
            fontSize: 18,
            fontFamily: fonts.bold,
            color: theme.textColor,
          }}
        >
          {t("ErrorLog_title")}
        </Text>
        <TouchableOpacity
          onPress={handleClear}
          style={{ padding: 8 }}
          accessibilityLabel={t("ErrorLog_clear")}
        >
          <Trash2 size={20} color={theme.danger} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ flex: 1, paddingHorizontal: 20, paddingTop: 8 }}
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginBottom: 16,
          }}
        >
          <FileText size={18} color={theme.subTextColor} />
          <Text
            style={{
              flex: 1,
              fontSize: 12,
              fontFamily: fonts.medium,
              color: theme.subTextColor,
            }}
          >
            {t("ErrorLog_sub")}
          </Text>
        </View>
        <TouchableOpacity
          onPress={handleDownload}
          activeOpacity={0.7}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            backgroundColor: theme.primary,
            paddingVertical: 14,
            borderRadius: theme.isModern ? 18 : 14,
            marginBottom: 16,
          }}
        >
          <Download size={18} color={theme.white} />
          <Text
            style={{
              fontSize: 14,
              fontFamily: fonts.bold,
              color: theme.white,
            }}
          >
            {t("ErrorLog_download")}
          </Text>
        </TouchableOpacity>
        <Text
          selectable
          style={{
            fontFamily: fonts.medium,
            fontSize: 12,
            lineHeight: 18,
            color: theme.textColor,
            backgroundColor: theme.cardBg,
            borderRadius: theme.isModern ? 24 : 20,
            padding: 16,
            borderWidth: 1,
            borderColor: theme.borderColor,
          }}
        >
          {content}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

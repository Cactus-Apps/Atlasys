import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Linking,
  PixelRatio,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Image as ExpoImage } from "expo-image";
import {
  Cloud,
  CloudLightningIcon,
  CloudRainIcon,
  CloudSunIcon,
  Heart,
  ImageIcon,
  Info,
  Route,
  Share2,
  Snowflake,
  Sun,
  X,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
import LottieView from "lottie-react-native";
import { useTranslation } from "react-i18next";
import { useAppTheme, type AppThemeReturn } from "@/lib/helper/theme";
import { fonts } from "@/lib/helper/fonts";
import { safeFetchJson } from "@/lib/helper/fetchJson";
import { useAuthStore } from "@/lib/storage/zustand";
import { useWeatherForecast } from "@/lib/hooks/useWeatherForecast";
import { useLowPowerMode } from "@/lib/performance/lowPowerMode";
import CityMapsButton from "@/components/city/CityMapsIcon";
import WeeklyForecast from "@/components/overlays/WeeklyForecast";
import type { CityResult } from "@/components/mapComponents/searchBar";
import type { RoutePoint } from "@/components/mapComponents/RouteConfigScreen";

const { width } = Dimensions.get("window");

export type WikiArticleImage = {
  previewUrl: string;
  fullUrl: string;
};

type ArticleData = {
  title: string;
  thumbnail: string | null;
  extract: string;
  images: WikiArticleImage[];
};

type Props = {
  city: CityResult;
  onClose: () => void;
  onRouteStart: (start: RoutePoint | null, end: RoutePoint) => void;
  onOpenImageGallery: (images: WikiArticleImage[], index: number) => void;
};

const stripUrlQuery = (url?: string) =>
  url ? url.split("?")[0].split("#")[0] : url;

function isJunkImage(url: string) {
  const lower = url.toLowerCase();
  return [
    "locator_map",
    "location_map",
    "relief_map",
    "topographic_map",
    "orthophoto",
    "planisphere",
    "_map.",
    "karte.",
    "carte_",
    "kaart_",
    "карта",
    "flag_of",
    "flagge_",
    "drapeau_",
    "bandera_",
    "bandeira_",
    "ensign",
    "pennant",
    "coat_of_arms",
    "coats_of",
    "wappen_",
    "coa_",
    "heraldry",
    "blazon",
    "escudo_de",
    "armoiries_de",
    "klimadiagramm",
    "climograph",
    "climatograph",
    "koppen",
    "thornthwaite",
    "climate_chart",
    "climate_graph",
    "icon",
    "logo",
    "favicon",
    "commons-logo",
    "wikimedia_logo",
    "wikipedia_logo",
    ".svg",
    "buergermeister",
    "mayor_of",
    "portrait_of_the",
    "governor_of",
    "senator_of",
    "spd_logo",
    "cdu_logo",
    "csu_logo",
    "afd_logo",
    "partei_logo",
    "stadium_",
    "arena_",
    "kupferstich",
    "engraving_of",
    "lithograph_of",
    "woodcut_of",
    "blank_",
    "placeholder",
    "no_image",
    "noimage",
    "missing_image",
    "transparent",
  ].some((word) => lower.includes(word));
}

function getWeatherIcon(code: number) {
  if (code <= 2) return <Sun size={20} color="#FFD700" />;
  if (code <= 3) return <CloudSunIcon size={20} color="#948b59" />;
  if (code <= 48) return <Cloud size={20} color="#94A3B8" />;
  if (code <= 63) return <CloudRainIcon size={20} color="#3B82F6" />;
  if (code <= 77) return <Snowflake size={20} color="#3e6095" />;
  if (code <= 82) return <CloudRainIcon size={20} color="#3B82F6" />;
  if (code <= 99) return <CloudLightningIcon size={20} color="#94A3B8" />;
  return <Cloud size={20} color="#94A3B8" />;
}

function CitySheetContentInner({
  city,
  onClose,
  onRouteStart,
  onOpenImageGallery,
}: Props) {
  const { t, i18n } = useTranslation();
  const theme = useAppTheme();
  const styles = useMemo(() => getStyles(theme), [theme]);
  const router = useRouter();
  const lowPowerEnabled = useLowPowerMode();
  const weather = useWeatherForecast(city);

  const cityName = city.name ?? city.city;
  const [article, setArticle] = useState<ArticleData | null>(null);
  const [articleExpanded, setArticleExpanded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isPlayingAnimation, setIsPlayingAnimation] = useState(false);
  const heartRef = useRef<LottieView>(null);
  const addPlace = useAuthStore((s) => s.addPlace);
  const removePlace = useAuthStore((s) => s.removePlace);
  const localSaved = useAuthStore((s) => s.isPlaceSaved(cityName));

  useEffect(() => {
    const headers = {
      "User-Agent": `Atlasys/1.0 (${process.env.EXPO_PUBLIC_WIKIPEDIA_EMAIL || "anonymous"})`,
      Accept: "application/json",
    };
    const controller = new AbortController();
    let cancelled = false;
    let articlePublished = false;

    const fetchWikipediaData = async () => {
      try {
        const wikiLang = (i18n.language || "en").split("-")[0];
        const searchRes = await fetch(
          `https://${wikiLang}.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(cityName)}&limit=1&format=json&origin=*`,
          { headers, signal: controller.signal },
        );
        const searchData = await safeFetchJson<[string, string[]]>(searchRes);
        if (cancelled) return;
        if (!searchData?.[1]?.length) {
          setArticle(null);
          return;
        }
        const pageTitle = searchData[1][0];

        const win = Dimensions.get("window");
        const dpr = Math.min(PixelRatio.get(), 3);
        const galleryThumbPx = Math.min(
          840,
          Math.max(440, Math.ceil(win.width * 0.7 * dpr)),
        );
        const fullscreenThumbPx = Math.min(
          1680,
          Math.max(
            galleryThumbPx,
            Math.ceil(Math.max(win.width, win.height) * dpr),
          ),
        );

        const extractRes = await fetch(
          `https://${wikiLang}.wikipedia.org/w/api.php?action=query&prop=extracts|pageprops&exintro&explaintext&titles=${encodeURIComponent(pageTitle)}&format=json&origin=*`,
          { headers, signal: controller.signal },
        );
        const extractData = await safeFetchJson<{
          query?: { pages?: Record<string, any> };
        }>(extractRes);
        if (cancelled) return;
        const pages = extractData?.query?.pages ?? {};
        const pageId = Object.keys(pages)[0];
        const extract = pages[pageId]?.extract;

        setArticle({
          title: pageTitle,
          extract: extract || t("No_summary_available"),
          thumbnail: null,
          images: [],
        });
        articlePublished = true;

        let imageTitles: string[] = [];
        try {
          const qid = pages[pageId]?.pageprops?.wikibase_item;
          if (qid) {
            const wdRes = await fetch(
              `https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`,
              { headers, signal: controller.signal },
            );
            const wdData = await safeFetchJson(wdRes);
            const cat = wdData?.entities?.[qid]?.sitelinks?.commonswiki?.title;
            if (cat) {
              const cmRes = await fetch(
                `https://commons.wikimedia.org/w/api.php?action=query&list=categorymembers&cmtitle=${encodeURIComponent(cat)}&cmtype=file&cmlimit=50&format=json&origin=*`,
                { headers, signal: controller.signal },
              );
              const cmData = await safeFetchJson(cmRes);
              imageTitles =
                cmData?.query?.categorymembers?.map((cm: any) => cm.title) ||
                [];
            }
          }
        } catch {
          imageTitles = [];
        }

        if (!imageTitles.length) {
          const imagesPropRes = await fetch(
            `https://${wikiLang}.wikipedia.org/w/api.php?action=query&prop=images&titles=${encodeURIComponent(pageTitle)}&imlimit=50&format=json&origin=*`,
            { headers, signal: controller.signal },
          );
          const imagesPropData = await safeFetchJson(imagesPropRes);
          imageTitles =
            imagesPropData?.query?.pages?.[pageId]?.images?.map(
              (img: any) => img.title,
            ) || [];
        }

        let imageUrls: WikiArticleImage[] = [];
        if (imageTitles.length > 0) {
          const titlesQuery = imageTitles
            .map((title: string) => encodeURIComponent(title))
            .join("|");
          const imageInfoUrl = (w: number) =>
            `https://${wikiLang}.wikipedia.org/w/api.php?action=query&titles=${titlesQuery}&prop=imageinfo&iiprop=url|thumburl&iiurlwidth=${w}&format=json&origin=*`;

          const [imagesInfoPreviewRes, imagesInfoFullRes] = await Promise.all([
            fetch(imageInfoUrl(galleryThumbPx), {
              headers,
              signal: controller.signal,
            }),
            fetch(imageInfoUrl(fullscreenThumbPx), {
              headers,
              signal: controller.signal,
            }),
          ]);
          const [imagesInfoPreviewData, imagesInfoFullData] = await Promise.all(
            [safeFetchJson(imagesInfoPreviewRes), safeFetchJson(imagesInfoFullRes)],
          );

          const mapInfos = (data: any) => {
            const m: Record<string, { url?: string; thumburl?: string }> = {};
            if (!data?.query?.pages) return m;
            Object.values(data.query.pages).forEach((p: any) => {
              const info = p.imageinfo?.[0];
              if (info?.url) m[p.title] = { url: info.url, thumburl: info.thumburl };
            });
            return m;
          };

          const previewMap = mapInfos(imagesInfoPreviewData);
          const fullMap = mapInfos(imagesInfoFullData);

          imageTitles.forEach((title: string) => {
            const p = previewMap[title];
            const f = fullMap[title];
            const canonicalUrl = stripUrlQuery(f?.url ?? p?.url);
            if (
              !canonicalUrl ||
              isJunkImage(canonicalUrl) ||
              !/\.(jpg|jpeg|png)$/.test(canonicalUrl)
            ) {
              return;
            }
            const previewUrl = stripUrlQuery(p?.thumburl || p?.url);
            const fullUrl = stripUrlQuery(f?.thumburl || f?.url || previewUrl);
            if (previewUrl && fullUrl) imageUrls.push({ previewUrl, fullUrl });
          });
        }

        const cityNameLower = pageTitle.toLowerCase().replace(/\s/g, "_");
        const preferredImage = imageUrls.find((img) =>
          img.previewUrl.toLowerCase().includes(cityNameLower),
        );
        const finalThumbnail =
          preferredImage?.previewUrl ?? imageUrls[0]?.previewUrl ?? null;

        if (cancelled) return;
        setArticle({
          title: pageTitle,
          extract: extract || t("No_summary_available"),
          thumbnail: finalThumbnail,
          images: imageUrls,
        });
      } catch {
        if (!cancelled && !articlePublished) setArticle(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    const timer = setTimeout(() => void fetchWikipediaData());
    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [cityName, i18n.language, t]);

  const openURL = useCallback(async () => {
    const title = cityName.replace(/ /g, "_");
    const wikiLang = (i18n.language || "en").split("-")[0];
    const url = `https://${wikiLang}.wikipedia.org/wiki/${encodeURIComponent(title)}`;
    const supported = await Linking.canOpenURL(url);
    if (supported) await Linking.openURL(url);
    else Alert.alert(t("Wikipedia_could_not_open"));
  }, [cityName, i18n.language, t]);

  const toggleFavorite = useCallback(() => {
    if (!localSaved) {
      if (!lowPowerEnabled) {
        setIsPlayingAnimation(true);
        heartRef.current?.play();
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      addPlace({
        name: cityName,
        latitude: city.latitude,
        longitude: city.longitude,
        region: city.region,
        country: city.country,
        thumbnail: article?.thumbnail,
      });
    } else {
      removePlace(cityName);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  }, [addPlace, article?.thumbnail, city, cityName, localSaved, lowPowerEnabled, removePlace]);

  const shareCity = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const url = `https://de.wikipedia.org/wiki/${encodeURIComponent(cityName.replace(/ /g, "_"))}`;
    await Share.share({
      message: `Loook at thaaat 🤩: ${cityName}\n${url}`,
      url,
    });
  }, [cityName]);

  const openCityMap = () => {
    const cityId = cityName
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-]/g, "");
    const q =
      `name=${encodeURIComponent(cityName)}&latitude=${city.latitude}&longitude=${city.longitude}` +
      (city.region ? `&region=${encodeURIComponent(city.region)}` : "") +
      (city.country ? `&country=${encodeURIComponent(city.country)}` : "") +
      (article?.thumbnail
        ? `&thumbnail=${encodeURIComponent(article.thumbnail)}`
        : "");
    router.push(`/city/${cityId}?${q}` as any);
  };

  const handleRoute = useCallback(() => {
    onRouteStart(null, {
      label: cityName,
      coordinate: [city.longitude, city.latitude],
    });
    onClose();
  }, [city, cityName, onClose, onRouteStart]);

  return (
    <View style={styles.content}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cityTitle} numberOfLines={1}>
            {cityName}
          </Text>
          {weather && (
            <View style={styles.weatherBadge}>
              {getWeatherIcon(weather.code)}
              <Text style={styles.weatherText}>{weather.temp}°C</Text>
            </View>
          )}
        </View>
        <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
          <X size={20} color={theme.textColor} strokeWidth={2.5} />
        </TouchableOpacity>
      </View>

      <View style={styles.headerActions}>
        <TouchableOpacity
          onPress={handleRoute}
          style={[styles.routeBtn, { backgroundColor: theme.primary }]}
        >
          <Route color={theme.white} size={22} />
          <Text style={styles.routeBtnText}>{t("Poi_start_route")}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={toggleFavorite}
          style={[styles.iconBtn, { backgroundColor: theme.cardBgSecondary }]}
        >
          <LottieView
            source={require("@/assets/animations/heart-animation.json")}
            style={styles.heartAnimation}
            loop={false}
            ref={heartRef}
            autoPlay={false}
            onAnimationFinish={() => setIsPlayingAnimation(false)}
          />
          {!isPlayingAnimation && (
            <Heart
              color={localSaved ? theme.danger : theme.subTextColor}
              fill={localSaved ? theme.danger : "transparent"}
              size={24}
            />
          )}
        </TouchableOpacity>
        <TouchableOpacity
          onPress={shareCity}
          style={[styles.iconBtn, { backgroundColor: theme.cardBgSecondary }]}
        >
          <Share2 color={theme.primary} size={24} />
        </TouchableOpacity>
      </View>

      {loading && (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={theme.primary} />
          <Text style={[styles.loadingText, { color: theme.subTextColor }]}>
            {t("Poi_loading_details")}
          </Text>
        </View>
      )}

      {!loading && article?.thumbnail && (
        <View style={styles.heroImageContainer}>
          <ExpoImage
            source={{ uri: article.thumbnail }}
            style={styles.heroImage}
            contentFit="cover"
            transition={300}
          />
        </View>
      )}

      <View style={styles.body}>
        {!loading && article && article.images.length > 0 && (
          <View style={styles.imageSection}>
            <View style={styles.sectionHeader}>
              <ImageIcon color={theme.primary} size={20} />
              <Text style={styles.sectionTitle}>
                {t("City_images", { count: article.images.length })}
              </Text>
            </View>
            <FlatList
              horizontal
              data={article.images}
              showsHorizontalScrollIndicator={false}
              nestedScrollEnabled
              keyExtractor={(item, index) => `${item.previewUrl}-${index}`}
              renderItem={({ item, index }) => (
                <TouchableOpacity
                  style={styles.imageWrapper}
                  onPress={() => onOpenImageGallery(article.images, index)}
                  activeOpacity={0.8}
                >
                  <ExpoImage
                    source={{ uri: item.previewUrl }}
                    style={styles.image}
                    contentFit="cover"
                    transition={300}
                  />
                </TouchableOpacity>
              )}
              contentContainerStyle={styles.imageList}
            />
          </View>
        )}

        <CityMapsButton onPress={openCityMap} />

        {!loading && article && (
          <>
            <Text style={styles.wikiSectionHeading}>{article.title}</Text>
            <Text
              style={styles.extractText}
              numberOfLines={articleExpanded ? undefined : 4}
              ellipsizeMode="tail"
            >
              {article.extract}
            </Text>
            <TouchableOpacity
              onPress={articleExpanded ? openURL : () => setArticleExpanded(true)}
              style={styles.readMoreButton}
            >
              <Text style={styles.readMoreLink}>
                {articleExpanded ? t("Read_on_wikipedia") : t("Read_more")}
              </Text>
            </TouchableOpacity>
            <WeeklyForecast weather={weather} maxDays={lowPowerEnabled ? 3 : 7} />
            <View style={styles.wikiFooter}>
              <View style={styles.wikiFooterRow}>
                <Info size={14} color={theme.subTextColor} />
                <Text style={styles.wikiFooterLabel}>{t("Data_provided_by")}</Text>
              </View>
              <View style={styles.wikiFooterLinks}>
                <TouchableOpacity
                  onPress={() => Linking.openURL("https://www.openstreetmap.org/")}
                  style={styles.wikiFooterLink}
                >
                  <Text style={styles.wikiFooterLinkText}>OpenStreetMap</Text>
                </TouchableOpacity>
                <Text style={styles.wikiFooterDot}>·</Text>
                <TouchableOpacity
                  onPress={() => {
                    const wikiLang = (i18n.language || "en").split("-")[0];
                    Linking.openURL(`https://${wikiLang}.wikipedia.org/`);
                  }}
                  style={styles.wikiFooterLink}
                >
                  <Text style={styles.wikiFooterLinkText}>Wikipedia</Text>
                </TouchableOpacity>
                <Text style={styles.wikiFooterDot}>·</Text>
                <TouchableOpacity
                  onPress={() => Linking.openURL("https://open-meteo.com/")}
                  style={styles.wikiFooterLink}
                >
                  <Text style={styles.wikiFooterLinkText}>Open-Meteo</Text>
                </TouchableOpacity>
              </View>
            </View>
          </>
        )}
      </View>
    </View>
  );
}

export const CitySheetContent = memo(CitySheetContentInner);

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
      gap: 12,
    },
    cityTitle: {
      flex: 1,
      fontSize: 23,
      fontFamily: fonts.semibold,
      color: theme.textColor,
    },
    weatherBadge: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-start",
      gap: 4,
      backgroundColor: theme.cardBgSecondary,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
      marginTop: 6,
    },
    weatherText: {
      fontSize: 14,
      fontFamily: fonts.bold,
      color: theme.subTextColor,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.cardBgSecondary,
      flexShrink: 0,
    },
    headerActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 20,
      marginBottom: 16,
    },
    routeBtn: {
      flex: 1,
      height: 48,
      borderRadius: 12,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
    },
    routeBtnText: {
      fontFamily: fonts.medium,
      fontSize: 16,
      color: theme.white,
    },
    iconBtn: {
      width: 48,
      height: 48,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    heartAnimation: {
      width: 50,
      height: 50,
      position: "absolute",
      opacity: 1,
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
    heroImageContainer: {
      width: "100%",
      height: 220,
      backgroundColor: theme.cardBgSecondary,
    },
    heroImage: {
      width: "100%",
      height: "100%",
    },
    body: {
      padding: 20,
    },
    imageSection: {
      marginBottom: 24,
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginBottom: 12,
    },
    sectionTitle: {
      fontSize: 18,
      fontFamily: fonts.bold,
      color: theme.textColor,
    },
    imageList: {
      paddingRight: 20,
    },
    imageWrapper: {
      width: width * 0.7,
      height: 200,
      marginRight: 15,
      borderRadius: 16,
      overflow: "hidden",
      backgroundColor: theme.cardBgSecondary,
    },
    image: {
      width: "100%",
      height: "100%",
    },
    wikiSectionHeading: {
      fontSize: 18,
      fontFamily: fonts.bold,
      color: theme.textColor,
      marginBottom: 10,
      marginTop: 16,
    },
    extractText: {
      fontSize: 16,
      lineHeight: 24,
      color: theme.textColor,
      textAlign: "justify",
    },
    readMoreButton: {
      marginTop: 8,
      alignSelf: "flex-start",
    },
    readMoreLink: {
      color: theme.primary,
      fontFamily: fonts.semibold,
      fontSize: 14,
    },
    wikiFooter: {
      marginTop: 24,
      paddingTop: 16,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.borderColor,
      alignItems: "center",
      gap: 8,
    },
    wikiFooterRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    wikiFooterLabel: {
      fontSize: 12,
      fontFamily: fonts.medium,
      color: theme.subTextColor,
    },
    wikiFooterLinks: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    wikiFooterLink: {
      paddingVertical: 2,
    },
    wikiFooterLinkText: {
      fontSize: 13,
      fontFamily: fonts.semibold,
      color: theme.primary,
    },
    wikiFooterDot: {
      fontSize: 13,
      color: theme.subTextColor,
    },
  });

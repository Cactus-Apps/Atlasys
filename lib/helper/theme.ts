import { useColorScheme } from "react-native";
import { useAuthStore } from "@/lib/storage/zustand";
import { useMemo } from "react";

type ThemeTokens = {
  isDark: boolean;
  bg: string;
  cardBg: string;
  cardBgSecondary: string;
  textColor: string;
  subTextColor: string;
  borderColor: string;
  iconBg: string;
  inputBg: string;
  accentColor: string;
  startbg: string;
  startPrimary: string;
  accentColorbg: string;
};

export type AppTheme = "light" | "dark" | "midnight";

const THEMES: Record<AppTheme, ThemeTokens> = {
  light: {
    isDark: false,
    bg: "#F2F5F8",
    cardBg: "#FFFFFF",
    cardBgSecondary: "#E8EDF2",
    textColor: "#10151B",
    subTextColor: "#5C6978",
    borderColor: "rgba(16, 21, 27, 0.08)",
    iconBg: "rgba(16, 21, 27, 0.05)",
    inputBg: "#E8EDF2",
    accentColor: "#2563EB",
    startbg: "#DDDDDD",
    startPrimary: "#333333",
    accentColorbg: "rgba(37, 99, 235, 0.5)",
  },

  dark: {
    isDark: true,
    bg: "#10151B",
    cardBg: "#171E26",
    cardBgSecondary: "#1D2630",
    textColor: "#F2F5F8",
    subTextColor: "#8B98A7",
    borderColor: "rgba(255, 255, 255, 0.08)",
    iconBg: "rgba(255, 255, 255, 0.06)",
    inputBg: "#1D2630",
    accentColor: "#2563EB",
    startbg: "#333333",
    startPrimary: "#DDDDDD",
    accentColorbg: "rgba(37, 99, 235, 0.5)",
  },
  midnight: {
    isDark: true,
    bg: "#000000",
    cardBg: "#0A0A0A",
    cardBgSecondary: "#111111",
    textColor: "#FFFFFF",
    subTextColor: "#666666",
    borderColor: "rgba(255,255,255,0.08)",
    iconBg: "rgba(255,255,255,0.06)",
    inputBg: "#111111",
    accentColor: "#2563EB",
    startbg: "#333333",
    startPrimary: "#DDDDDD",
    accentColorbg: "rgb(108, 99, 255, 0.5)",
  },
};

// ── Semantic colors (not tied to a single theme) ────────────────────────────────
const SEMANTIC = {
  danger: "#ef4444",
  dangerDark: "#B91C1C",
  success: "#22C55E",
  successDark: "#15803D",
  warning: "#F59E0B",
  warningDark: "#D97706",
  info: "#3B82F6",
  purple: "#8B5CF6",
  overlay: "rgba(0, 0, 0, 0.5)",
  overlayDark: "rgba(0, 0, 0, 0.95)",
  white: "#FFFFFF",
  black: "#000000",
  tabIndicator: "#007AFF",
  primary: "#2563EB",
  primaryDark: "#1D4ED8",
  orionStore: "#6B6FE3",
};

// ── Hook ──────────────────────────────────────────────────────────────────────
export function useAppTheme() {
  const systemScheme = useColorScheme();
  const theme = useAuthStore((s) => s.settings.theme) ?? "light";

  return useMemo(() => {
    const resolvedTheme: AppTheme =
      theme === ("system" as any)
        ? systemScheme === "dark"
          ? "dark"
          : "light"
        : theme;

    const tokens = THEMES[resolvedTheme] ?? THEMES.light;
    const { isDark } = tokens;

    const primaryLight = isDark ? "rgba(37, 99, 235, 0.2)" : "#EFF6FF";
    const dangerLight = isDark ? "rgba(239, 68, 68, 0.1)" : "#FEF2F2";
    const successLight = isDark ? "rgba(34, 197, 94, 0.1)" : "#F0FDF4";
    const warningLight = isDark ? "rgba(245, 158, 11, 0.1)" : "#FFFBEB";
    const infoLight = isDark ? "rgba(59, 130, 246, 0.1)" : "#EFF6FF";
    const purpleLight = isDark ? "rgba(139, 92, 246, 0.1)" : "#F5F3FF";
    const chevronColor = isDark ? "#4b5563" : "#94a3b8";

    return {
      theme: resolvedTheme,

      ...tokens,

      ...SEMANTIC,
      primaryLight,
      dangerLight,
      successLight,
      warningLight,
      infoLight,
      purpleLight,
      chevronColor,
    };
  }, [theme, systemScheme]);
}

export type AppThemeReturn = ReturnType<typeof useAppTheme>;

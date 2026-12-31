import { useCallback, useEffect, useRef } from "react";
import * as Haptics from "expo-haptics";
import { useAuthStore } from "@/lib/storage/zustand";
import { useMapSheet } from "@/components/mapComponents/useMapSheet";

type LongPressPoint = { x: number; y: number; lat: number; lon: number };

type Options = {
  enabled?: boolean;
  isBlocked?: () => boolean;
  delayMs?: number;
  moveTolerancePx?: number;
};

const DEFAULT_DELAY_MS = 280;
const DEFAULT_MOVE_TOLERANCE_PX = 18;

export function useLongPressPin({
  enabled = true,
  isBlocked,
  delayMs = DEFAULT_DELAY_MS,
  moveTolerancePx = DEFAULT_MOVE_TOLERANCE_PX,
}: Options) {
  const startRef = useRef<LongPressPoint | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enabledRef = useRef(enabled);
  const blockedRef = useRef(isBlocked);

  enabledRef.current = enabled;
  blockedRef.current = isBlocked;

  const clear = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startRef.current = null;
  }, []);

  useEffect(() => clear, [clear]);

  const trigger = useCallback((point: LongPressPoint) => {
    if (!enabledRef.current || blockedRef.current?.()) return;

    const store = useAuthStore.getState();
    const draftIds = store.customPlaces
      .filter((p) => !p.category)
      .map((p) => p.id);
    for (const id of draftIds) {
      store.removeCustomPlace(id);
    }

    store.addCustomPlace({
      name: "",
      category: "",
      latitude: point.lat,
      longitude: point.lon,
    });

    const created = useAuthStore.getState().customPlaces[0];
    if (!created) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    useMapSheet.getState().open({
      type: "pin",
      mode: "create",
      placeId: created.id,
      coordinate: [point.lon, point.lat],
    });
  }, []);

  const onTouchStart = useCallback(
    (e: any) => {
      if (!enabledRef.current || blockedRef.current?.()) return;
      if (e?.points?.length > 1) return;
      const lngLat = e?.lngLat;
      const point = e?.point;
      if (
        !lngLat ||
        !Number.isFinite(lngLat.lng) ||
        !Number.isFinite(lngLat.lat)
      ) {
        return;
      }

      clear();
      const start: LongPressPoint = {
        x: Number(point?.x ?? 0),
        y: Number(point?.y ?? 0),
        lat: lngLat.lat,
        lon: lngLat.lng,
      };
      startRef.current = start;
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        const current = startRef.current;
        startRef.current = null;
        if (!current) return;
        trigger(current);
      }, delayMs);
    },
    [clear, delayMs, trigger],
  );

  const onTouchMove = useCallback(
    (e: any) => {
      const start = startRef.current;
      if (!start) return;
      if (e?.points?.length > 1) {
        clear();
        return;
      }
      const x = Number(e?.point?.x ?? 0);
      const y = Number(e?.point?.y ?? 0);
      if (Math.hypot(x - start.x, y - start.y) > moveTolerancePx) {
        clear();
      }
    },
    [clear, moveTolerancePx],
  );

  const onTouchEnd = useCallback(() => {
    clear();
  }, [clear]);

  return { onTouchStart, onTouchMove, onTouchEnd };
}

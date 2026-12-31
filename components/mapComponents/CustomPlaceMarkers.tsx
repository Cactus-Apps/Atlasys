import { memo, useMemo } from "react";
import { Marker } from "react-native-maplibre-gl-js";
import { useAuthStore, type CustomPlace } from "@/lib/storage/zustand";
import { useMapSheet } from "@/components/mapComponents/useMapSheet";
import {
  placeCategoryColor,
  placeCategorySvgIcon,
} from "./sheetContents/PinSheetContent";

const pinHtml = (color: string, iconSvg?: string, simplified = false) => {
  const icon = iconSvg
    ? `<svg xmlns="http://www.w3.org/2000/svg" width="${simplified ? 16 : 18}" height="${simplified ? 16 : 18}" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${iconSvg}</svg>`
    : "";
  if (simplified) {
    return `
      <div style="
        display:flex;align-items:center;justify-content:center;
        width:34px;height:34px;border-radius:50%;
        background:${color};border:2px solid #fff;
        box-shadow:0 2px 5px rgba(0,0,0,0.25);
      ">${icon}</div>`;
  }
  return `
    <div style="
      display:flex;align-items:center;justify-content:center;
      width:40px;height:40px;border-radius:50%;
      background:radial-gradient(circle at 35% 35%, ${color}dd, ${color});
      box-shadow:0 4px 8px rgba(0,0,0,0.28), inset 0 2px 4px rgba(255,255,255,0.45);
    ">${icon}</div>`;
};

type Props = {
  lowPowerEnabled: boolean;
  isPickingRoute: boolean;
  onPickRoutePoint: (place: CustomPlace) => void;
};

const PlaceMarker = memo(function PlaceMarker({
  place,
  lowPowerEnabled,
  isPickingRoute,
  onPickRoutePoint,
}: {
  place: CustomPlace;
  lowPowerEnabled: boolean;
  isPickingRoute: boolean;
  onPickRoutePoint: (place: CustomPlace) => void;
}) {
  const categoryKey =
    place.category === "custom" ? place.categoryIcon : place.category;
  const color = categoryKey ? placeCategoryColor(categoryKey) : "#EF4444";
  const svgIcon = placeCategorySvgIcon(categoryKey);

  const options = useMemo(
    () => ({
      coordinate: [place.longitude, place.latitude] as [number, number],
      draggable: false,
      anchor: "bottom" as const,
      element: { innerHTML: pinHtml(color, svgIcon, lowPowerEnabled) },
    }),
    [place.longitude, place.latitude, color, svgIcon, lowPowerEnabled],
  );

  const listeners = useMemo(
    () => ({
      click: {
        elementListener: () => {
          if (isPickingRoute) {
            onPickRoutePoint(place);
            return;
          }
          useMapSheet.getState().open({
            type: "pin",
            mode: "view",
            placeId: place.id,
            coordinate: [place.longitude, place.latitude],
          });
        },
      },
    }),
    [isPickingRoute, onPickRoutePoint, place],
  );

  return <Marker options={options} listeners={listeners} />;
});

function CustomPlaceMarkersInner({
  lowPowerEnabled,
  isPickingRoute,
  onPickRoutePoint,
}: Props) {
  const customPlaces = useAuthStore((s) => s.customPlaces);

  return (
    <>
      {customPlaces.map((place) => (
        <PlaceMarker
          key={place.id}
          place={place}
          lowPowerEnabled={lowPowerEnabled}
          isPickingRoute={isPickingRoute}
          onPickRoutePoint={onPickRoutePoint}
        />
      ))}
    </>
  );
}

export const CustomPlaceMarkers = memo(CustomPlaceMarkersInner);

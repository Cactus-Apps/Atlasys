import { create } from "zustand";
import type { OsrmProfile } from "@/lib/geocoding/osrm";
import type { TransitItinerary } from "@/lib/geocoding/transit/types";

export type RouteSheetProfile = OsrmProfile | "transit";

type RouteOverlayState = {
  routes: any[] | null;
  transitItinerary: TransitItinerary | null;
  fitVersion: number;
  sheetProfile: RouteSheetProfile;
  customDepartureMs: number | null;
  setRoutes: (routes: any[] | null) => void;
  clearRoutes: () => void;
  setTransitItinerary: (itinerary: TransitItinerary | null) => void;
  clearTransitItinerary: () => void;
  clearAll: () => void;
  setSheetProfile: (profile: RouteSheetProfile) => void;
  setCustomDepartureMs: (value: number | null) => void;
};

export const useRouteOverlayStore = create<RouteOverlayState>((set) => ({
  routes: null,
  transitItinerary: null,
  fitVersion: 0,
  sheetProfile: "driving",
  customDepartureMs: null,
  setRoutes: (routes) => {
    if (routes && routes.length) {
      set((state) => ({ routes, fitVersion: state.fitVersion + 1 }));
    } else {
      set({ routes: null });
    }
  },
  clearRoutes: () => set({ routes: null }),
  setTransitItinerary: (itinerary) => {
    set((state) => ({
      transitItinerary: itinerary,
      fitVersion:
        itinerary && itinerary.id !== state.transitItinerary?.id
          ? state.fitVersion + 1
          : state.fitVersion,
    }));
  },
  clearTransitItinerary: () => set({ transitItinerary: null }),
  clearAll: () => set({ routes: null, transitItinerary: null }),
  setSheetProfile: (sheetProfile) => set({ sheetProfile }),
  setCustomDepartureMs: (customDepartureMs) => set({ customDepartureMs }),
}));

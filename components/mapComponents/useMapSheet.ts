import { create } from "zustand";
import type { CityResult } from "@/components/mapComponents/searchBar";
import type { RoutePoint } from "@/components/mapComponents/RouteConfigScreen";

export type SelectedPoi = {
  name: string;
  type: string;
  subclass: string;
  osm_id: number;
  osm_type?: string;
  lat: number;
  lon: number;
};

export type MapSheetSurface =
  | { key: number; type: "poi"; poi: SelectedPoi }
  | { key: number; type: "city"; city: CityResult }
  | {
      key: number;
      type: "pin";
      mode: "create" | "view";
      placeId?: string;
      coordinate?: [number, number];
    }
  | {
      key: number;
      type: "route";
      seed?: { start?: RoutePoint; end?: RoutePoint };
    };

type WithoutKey<T> = T extends unknown ? Omit<T, "key"> : never;

export type MapSheetInput = WithoutKey<MapSheetSurface>;
export type SheetCloseReason = "dismiss" | "action" | "back";

type MapSheetState = {
  surface: MapSheetSurface | null;
  stack: MapSheetSurface[];
  closeReason: SheetCloseReason | null;
  open: (input: MapSheetInput) => void;
  replace: (input: MapSheetInput) => void;
  close: (reason?: SheetCloseReason) => void;
  goBack: () => void;
};

let keyCounter = 0;
const createSurface = (input: MapSheetInput): MapSheetSurface =>
  ({ ...input, key: ++keyCounter }) as MapSheetSurface;

const MAX_STACK = 2;

export const useMapSheet = create<MapSheetState>((set) => ({
  surface: null,
  stack: [],
  closeReason: null,
  open: (input) => {
    const next = createSurface(input);
    set((state) => ({
      surface: next,
      stack: state.surface
        ? [...state.stack, state.surface].slice(-MAX_STACK)
        : state.stack,
      closeReason: null,
    }));
  },
  replace: (input) => {
    const next = createSurface(input);
    set({
      surface: next,
      stack: [],
      closeReason: null,
    });
  },
  close: (reason = "dismiss") =>
    set((state) =>
      state.surface === null && state.stack.length === 0
        ? state
        : { surface: null, stack: [], closeReason: reason },
    ),
  goBack: () =>
    set((state) => {
      if (state.stack.length === 0) {
        return state.surface === null
          ? state
          : { surface: null, stack: [], closeReason: "back" as const };
      }
      const stack = state.stack.slice(0, -1);
      const previous = state.stack[state.stack.length - 1];
      return { surface: previous, stack, closeReason: null };
    }),
}));

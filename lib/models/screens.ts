// What each screen's loader (lib/actions/screens.ts) sends. The browser keeps these (IndexedDB), so a screen opens
// from what it showed last time and refreshes in the background. Things that come from the URL (a tab, a day) aren't
// in here: the view adds them.

import type {
  CalendarEvent,
  CatalogEntry,
  Challenge,
  Chore,
  DayKey,
  Goal,
  Place,
  ShoppingItem,
  Together,
  TogetherSummary,
  WishItem,
} from "./index";
import type { Documents, Gallery, StorageUsage } from "./files";

export interface HomeScreenData {
  together: Together;
  today: DayKey;
  chores: Chore[];
  toBuy: number;
  wantToGo: number;
  events: CalendarEvent[];
  togethers: TogetherSummary[];
  challenges: Challenge[];
}

export interface ListsScreenData {
  together: Together;
  today: DayKey;
  shopping: ShoppingItem[];
  catalog: CatalogEntry[];
  chores: Chore[];
}

export interface CalendarScreenData {
  together: Together;
  today: DayKey;
  selected: DayKey;
  events: CalendarEvent[];
  chores: Chore[];
}

export interface PlacesScreenData {
  places: Place[];
}

/** a place without what Google says about it: Google's terms don't allow keeping that, so it's fetched each time */
export interface PlaceScreenData {
  together: Together;
  place: Place;
  plans: CalendarEvent[];
}

export interface WishlistScreenData {
  together: Together;
  mine: WishItem[];
  goals: Goal[];
  partners: WishItem[];
}

export interface ChallengesScreenData {
  together: Together;
  today: DayKey;
  challenges: Challenge[];
}

export interface ChallengeScreenData {
  together: Together;
  today: DayKey;
  challenge: Challenge;
}

export interface TogetherScreenData {
  together: Together;
  usage: StorageUsage | null;
}

export interface TogethersScreenData {
  togethers: TogetherSummary[];
}

export interface ProfileScreenData {
  together: Together;
  vapidPublicKey: string | null;
}

export interface DocumentsScreenData {
  together: Together;
  documents: Documents;
}

export interface GalleryScreenData {
  together: Together;
  gallery: Gallery;
}

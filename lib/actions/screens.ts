"use server";

import { serverBackend } from "@/lib/backend/server";
import { gridRange } from "@/lib/calendar/month";
import { addDays, dayDate, todayKey } from "@/lib/format";
import type {
  CalendarScreenData,
  ChallengeScreenData,
  ChallengesScreenData,
  DataResult,
  DocumentsScreenData,
  GalleryScreenData,
  HomeScreenData,
  ListsScreenData,
  PlaceScreenData,
  PlacesScreenData,
  ProfileScreenData,
  ScreenResult,
  Together,
  TogetherScreenData,
  TogethersScreenData,
  WishlistScreenData,
} from "@/lib/models";

// Screen loaders: one server action per screen, so opening a screen is one round trip (server actions run one at a
// time, so six separate reads would be six trips). The view-model keeps the result in the browser's query cache
// (app/(app)/_lib/use-screen.ts), shows it straight away next time, and calls the loader again in the background.

/** why a screen has no data; thrown inside a loader and returned by `screen` */
class Miss extends Error {
  constructor(readonly result: Exclude<ScreenResult<never>, { data: unknown }>) {
    super("screen miss");
  }
}

async function screen<T>(load: () => Promise<T>): Promise<ScreenResult<T>> {
  try {
    return { data: await load() };
  } catch (error) {
    if (error instanceof Miss) return error.result;
    throw error;
  }
}

/** the signed-in member's Together; no Together sends them to onboarding */
async function together(): Promise<Together> {
  const { data, error } = await serverBackend.getTogether();
  if (error) throw new Miss({ error: `Couldn't load your Together: ${error}` });
  if (!data) throw new Miss({ onboarding: true });
  return data;
}

function need<T>(result: DataResult<T>, what: string): T {
  if (!result.data) throw new Miss({ error: `Couldn't load ${what}: ${result.error ?? "no data"}` });
  return result.data;
}

/**
 * Starts a screen's reads at the same time as the Together (row-level security already limits them to it), then
 * waits for the Together first so "no Together yet" wins.
 */
async function withTogether<R>(reads: Promise<R>): Promise<[Together, R]> {
  // the reads may still be running when the Together check throws; don't leave their result unhandled
  reads.catch(() => undefined);
  const t = await together();
  return [t, await reads];
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export async function loadHome(): Promise<ScreenResult<HomeScreenData>> {
  return screen(async () => {
    const today = todayKey();
    const [t, [chores, shopping, places, events, togethers, challenges]] = await withTogether(
      Promise.all([
        serverBackend.getChores(),
        serverBackend.getShoppingItems(),
        serverBackend.getPlaces(),
        serverBackend.getEvents({ from: today, to: addDays(today, 14) }),
        serverBackend.listMyTogethers(),
        serverBackend.getChallenges(),
      ]),
    );
    return {
      together: t,
      today,
      chores: need(chores, "your chores"),
      toBuy: need(shopping, "the shopping list").filter((i) => !i.done).length,
      wantToGo: need(places, "your places").filter((p) => p.status === "want").length,
      events: need(events, "the calendar"),
      // the Switch square still works without the list; it just shows no dot
      togethers: togethers.data ?? [],
      // the flame pill still links to Challenges without them
      challenges: challenges.data ?? [],
    };
  });
}

export async function loadLists(): Promise<ScreenResult<ListsScreenData>> {
  return screen(async () => {
    const [t, [shopping, catalog, chores]] = await withTogether(
      Promise.all([serverBackend.getShoppingItems(), serverBackend.getItemCatalog(), serverBackend.getChores()]),
    );
    return {
      together: t,
      today: todayKey(),
      shopping: need(shopping, "the shopping list"),
      catalog: need(catalog, "item suggestions"),
      chores: need(chores, "your chores"),
    };
  });
}

/** `day` (?day=2026-11-14) opens on that day; otherwise today */
export async function loadCalendar(day: string | null): Promise<ScreenResult<CalendarScreenData>> {
  return screen(async () => {
    const today = todayKey();
    const selected = day && DAY.test(day) && !Number.isNaN(Date.parse(day)) ? day : today;
    const d = dayDate(selected);
    const { from, to } = gridRange(d.getUTCFullYear(), d.getUTCMonth());
    const [t, [events, chores]] = await withTogether(Promise.all([serverBackend.getEvents({ from, to }), serverBackend.getChores()]));
    return { together: t, today, selected, events: need(events, "the calendar"), chores: need(chores, "your chores") };
  });
}

export async function loadPlaces(): Promise<ScreenResult<PlacesScreenData>> {
  return screen(async () => {
    const [, places] = await withTogether(serverBackend.getPlaces());
    return { places: need(places, "your places") };
  });
}

export async function loadPlace(id: string): Promise<ScreenResult<PlaceScreenData>> {
  return screen(async () => {
    const [t, [place, plans]] = await withTogether(
      Promise.all([serverBackend.getPlace({ id }), serverBackend.getPlacePlans({ placeId: id, from: todayKey() })]),
    );
    if (!place.data) throw new Miss({ notFound: true });
    // the place still shows if its plans don't load; they come back on the next load
    return { together: t, place: place.data, plans: plans.data ?? [] };
  });
}

export async function loadWishlist(): Promise<ScreenResult<WishlistScreenData>> {
  return screen(async () => {
    const [t, goals] = await withTogether(serverBackend.getGoals());
    // their wishlist needs to know who they are, so this one waits for the Together
    const partner = t.members.find((m) => m.id !== t.meId) ?? null;
    const [mine, partners] = await Promise.all([
      serverBackend.getWishes({ ownerId: t.meId }),
      partner ? serverBackend.getWishes({ ownerId: partner.id }) : Promise.resolve({ data: [] }),
    ]);
    return {
      together: t,
      mine: need(mine, "your wishlist"),
      goals: need(goals, "your goals"),
      partners: need(partners, "their wishlist"),
    };
  });
}

export async function loadChallenges(): Promise<ScreenResult<ChallengesScreenData>> {
  return screen(async () => {
    const [t, challenges] = await withTogether(serverBackend.getChallenges());
    return { together: t, today: todayKey(), challenges: need(challenges, "your challenges") };
  });
}

export async function loadChallenge(id: string): Promise<ScreenResult<ChallengeScreenData>> {
  return screen(async () => {
    const [t, challenge] = await withTogether(serverBackend.getChallenge({ id }));
    if (!challenge.data) throw new Miss({ notFound: true });
    return { together: t, today: todayKey(), challenge: challenge.data };
  });
}

export async function loadTogether(): Promise<ScreenResult<TogetherScreenData>> {
  return screen(async () => {
    const [t, usage] = await withTogether(serverBackend.storageUsage());
    // the storage card is extra: the screen still opens when it can't load
    return { together: t, usage: usage.data ?? null };
  });
}

export async function loadTogethers(): Promise<ScreenResult<TogethersScreenData>> {
  return screen(async () => {
    const [, togethers] = await withTogether(serverBackend.listMyTogethers());
    return { togethers: need(togethers, "your Togethers") };
  });
}

export async function loadProfile(): Promise<ScreenResult<ProfileScreenData>> {
  return screen(async () => ({
    together: await together(),
    // read at request time, so turning reminders on only needs the env vars, not a rebuild
    vapidPublicKey: process.env.VAPID_PUBLIC_KEY || null,
  }));
}

/** Files and its folders: every folder and document (a folder screen checks its folder is among them) */
export async function loadDocuments(): Promise<ScreenResult<DocumentsScreenData>> {
  return screen(async () => {
    const [t, documents] = await withTogether(serverBackend.getDocuments());
    return { together: t, documents: need(documents, "your files") };
  });
}

export async function loadGallery(): Promise<ScreenResult<GalleryScreenData>> {
  return screen(async () => {
    const [t, [page, months]] = await withTogether(Promise.all([serverBackend.getGallery({ before: null, limit: 60 }), serverBackend.galleryMonths()]));
    return { together: t, gallery: { ...need(page, "your photos"), months: need(months, "your photos") } };
  });
}

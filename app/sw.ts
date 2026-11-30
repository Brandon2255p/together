/// <reference lib="webworker" />
// Together's service worker, bundled by Serwist (app/serwist/[path]/route.ts) and served at /sw.js. It:
// - precaches the build's JS and CSS, so the app opens without the network;
// - keeps the app's screens (HTML) for when the network is slow or gone. Screens hold no data (that's in IndexedDB,
//   see lib/sync), so a kept screen is safe to show; sign-out clears them (lib/sync/local-data.ts);
// - shows chore reminders (Web Push) and opens the app where they point.
// Server actions (POST), /api/* and other sites (Supabase, S3, Google) are never cached.

import { ExpirationPlugin, NetworkFirst, Serwist, type PrecacheEntry, type SerwistGlobalConfig, type SerwistPlugin } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

/** the same name as PAGE_CACHES in lib/sync/local-data.ts */
const PAGES = "pages";

/** the screens kept for offline: everything in app/(app) except the forms, which load data on the server */
const SCREEN = /^\/(home|lists|calendar|places|wishlist|challenges|gallery|files|profile|together|togethers)(\/|$)/;
const FORM = /^\/places\/(new(\/|$)|[^/]+\/edit$)/;
const isScreen = (url: URL) => url.origin === self.location.origin && SCREEN.test(url.pathname) && !FORM.test(url.pathname);

/** the tab bar's screens and the ones Home links to, kept ahead of time so they open offline before being visited */
const SHELLS = ["/home", "/lists", "/calendar", "/places", "/wishlist", "/challenges", "/gallery", "/files", "/profile", "/together", "/togethers"];

/**
 * Only real screens are kept: not a redirect to /sign-in (signed out), not an error. The query string is dropped
 * from the key, since screens read it in the browser (?tab=chores is the same page as /lists).
 */
const screensOnly: SerwistPlugin = {
  cacheWillUpdate: ({ response }) => Promise.resolve(response.ok && !response.redirected ? response : null),
  cacheKeyWillBeUsed: ({ request }) => {
    const url = new URL(request.url);
    url.search = "";
    return Promise.resolve(url.href);
  },
};

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: false,
  runtimeCaching:
    process.env.NODE_ENV === "production"
      ? [
          {
            matcher: ({ request, url }) => request.mode === "navigate" && isScreen(url),
            handler: new NetworkFirst({
              cacheName: PAGES,
              // past this, show the kept screen and let the data sync in the background
              networkTimeoutSeconds: 3,
              plugins: [screensOnly, new ExpirationPlugin({ maxEntries: 64, maxAgeSeconds: 30 * 24 * 60 * 60 })],
            }),
          },
        ]
      : [],
});

/** keeps any of SHELLS this device doesn't have yet (asked for by the app on open, see app/(app)/_lib/pwa.ts) */
async function keepShells() {
  if (process.env.NODE_ENV !== "production") return;
  const cache = await caches.open(PAGES);
  for (const path of SHELLS) {
    const key = new URL(path, self.location.origin).href;
    if (await cache.match(key)) continue;
    try {
      const response = await fetch(key, { credentials: "same-origin" });
      // signed out: the proxy redirects to /sign-in, and there's nothing to keep
      if (!response.ok || response.redirected) return;
      await cache.put(key, response);
    } catch {
      return; // offline: try again next time
    }
  }
}

self.addEventListener("message", (event) => {
  if ((event.data as { type?: string } | null)?.type === "KEEP_SHELLS") event.waitUntil(keepShells());
});

// ---- Chore reminders ----------------------------------------------------------------------------------------------

self.addEventListener("push", (event) => {
  if (!event.data) return;
  let data: { title?: string; body?: string; url?: string };
  try {
    data = event.data.json() as typeof data;
  } catch {
    data = { title: "Together", body: event.data.text() };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Together", {
      body: data.body || "",
      icon: "/icon-192.png",
      badge: "/badge-96.png",
      // one reminder at a time: today's replaces yesterday's
      tag: "chores",
      // not in TypeScript's NotificationOptions yet
      ...{ renotify: true },
      data: { url: data.url || "/home" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data as { url?: string } | null)?.url || "/home";
  const url = new URL(target, self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = windows.find((w) => new URL(w.url).origin === self.location.origin);
      if (open) {
        await open.navigate(url).catch(() => undefined);
        return open.focus();
      }
      return self.clients.openWindow(url);
    })(),
  );
});

serwist.addEventListeners();

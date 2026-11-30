# Offline-first: why Together is slow, and how to make data local by default

**Status:** the "Now" plan (section 3) is implemented, except the offline save queue: saves still need the network
and roll back when it's gone. See "Local first" in `AGENTS.md`. PowerSync is still a proposal. Measured 30 Nov 2026 from Cape Town against production
(`together.openprocess.me`) and a local production build on the stub backend.

**In one line:** the app is slow because every screen and every save goes Cape Town → Frankfurt and back at least
once, and every realtime event does it again. The database work in Frankfurt takes milliseconds. The cure is to stop
asking the server before showing anything: keep each Together's data in the browser, show it right away, and sync in
the background.

---

## 1. Why it's slow today

### What was measured

| What | Result | How |
|---|---|---|
| Where things run | Vercel edge **cpt1** (Cape Town) → functions **fra1** (Frankfurt). Supabase DB is **eu-central-1** (Frankfurt): `db.hskdrgvuexlapwqfeomg.supabase.co` resolves into AWS's eu-central-1 range `2a05:d014::/35` | `x-vercel-id` headers, DNS + AWS `ip-ranges.json` |
| Network round trip, Cape Town → Frankfurt | ~**150 ms** TCP connect | `curl` to `ec2.eu-central-1.amazonaws.com` |
| Cheapest possible function, `/api/health` | **365 ms** warm, **1.65 s** cold | `curl`, 3 runs |
| `/sign-in` (dynamic, no data) | 370–400 ms warm, 1.05 s cold | `curl` |
| Signed-out `/home` → 307 from the proxy | 190 ms (proxy runs at the **cpt1** edge, not fra1) | `curl` |
| Supabase REST from the browser (anon, RLS) | ~**210 ms** warm, 700 ms first | `curl` with the publishable key |
| Cold first visit in a browser (`/home` → `/sign-in`) | redirect 860 ms, DOM interactive **2.45 s** | Navigation Timing in the browser pane |
| JS per screen | **230–270 KB gzipped**, 11–17 chunks (supabase-js alone is ~238 KB raw) | local `pnpm build` + `pnpm start` |
| Stub `/home` full render | 258 ms = **two** 120 ms stub waits back to back | local prod build (`LATENCY_MS = 120`) |
| Static JS caching | `public, max-age=31536000, immutable` (fine). HTML/RSC: `private, no-cache, no-store` | response headers |
| JWT signing | **ES256** (asymmetric) keys are published, so `getClaims()` verifies locally once the JWKS is cached | `/auth/v1/.well-known/jwks.json` |

I didn't sign in to production (that needs your email code), so the signed-in numbers below are built from these
parts, not measured end to end. Section 1.4 has a one-line way to measure them.

### 1.1 Server vs client rendering

Every screen in `app/(app)` is a dynamic Server Component (`await connection()`). It loads its data on the server
and sends HTML/RSC. Nothing is kept in the browser between visits: `staleTimes.dynamic` is 0 by default, so even
going back to a tab you were on two seconds ago asks Frankfurt again. The `loading.tsx` skeletons (added in
`49ee513`) make taps *feel* acknowledged, but the real content still waits for the round trip.

### 1.2 Data fetching waterfalls

Pages still `await requireTogether()` (or run it in the first `Promise.all`), then run their reads. That's two trips
to Postgres in a row. Since the move to fra1 (`3caed2c`) those trips are Frankfurt → Frankfurt, so it costs about
**10–30 ms**, not the ~300 ms it cost from iad1. Worth fixing (step 3 of `docs/plans/instant-navigation.md`), but it
isn't the main problem any more.

### 1.3 RSC and server-action round trips (the main problem)

A signed-in screen costs, roughly:

```
tap ─► cpt1 edge: proxy, getClaims()            ~0–20 ms (+~200 ms when the JWKS or token needs refreshing)
    ─► fra1 function                            ~150–180 ms network + function overhead (+~1.3 s cold start)
        requireTogether → reads (Postgres, FRA)  ~10–30 ms
    ◄─ streamed RSC back to Cape Town            ~150 ms
≈ 350–500 ms warm, 1.5–2.5 s cold, on every navigation
```

Saves are optimistic, which is good, but each one is a server action: another ~350 ms or more. Then:

- **Every realtime event reloads the whole screen.** `useLiveTogether` (`app/(app)/view-model.ts`) calls
  `router.refresh()` for *any* change in the schema, **including your own save echoing back**. So each tap is a
  server action round trip, then a full re-render of the page (every query on it) a moment later.
- The realtime channel subscribes to `postgres_changes` on the whole `public` schema, and Realtime checks RLS for
  each change and each subscriber.

### 1.4 Supabase region vs Vercel region

They match now (both Frankfurt), which was the right fix. What's left is **geography**: Cape Town to Frankfurt is
~150 ms each way, and nothing in the server can make that shorter. Supabase has no South African region, and running
functions in cpt1 would move the cost to *between* the function and the database, several times per page. So the
remaining speed has to come from **not waiting on the network before showing data**.

To measure signed-in screens yourself: sign in in Chrome, open DevTools → Network, filter `?_rsc=` and tap between
tabs. Each request's "Waiting for server response" is the cost above.

### 1.5 Bundle size

230–270 KB gzipped per screen is moderate. three.js is already split out (`next/dynamic` in `components/ui/orb.tsx`)
and only loads on Home, Join and Togethers. Not the bottleneck, but the first visit on a phone over mobile data does
parse ~1 MB of JS. A service worker that precaches it removes this from every visit after the first.

### 1.6 Caching headers

Static assets are cached forever (correct). Every HTML and RSC response is `no-store`, which is right for
per-person data, but means the browser can never show anything without the network. Nothing is cached in a service
worker: `public/sw.js` handles only push notifications.

### 1.7 Auth on every request

The proxy (`lib/supabase/proxy.ts`) runs `getClaims()` on every request, at the Cape Town edge. With ES256 keys
that's a local signature check, cheap once the JWKS is cached in the edge isolate. A fresh isolate fetches the JWKS
from Supabase (~200 ms from Cape Town), and an expired access token (hourly) triggers a refresh call to Frankfurt.
`getTogether()` calls `getClaims()` again in the function. Minor costs, but they land at random and make some taps
slower than others. The matcher also runs the proxy for `/api/health`.

### Quick wins that aren't offline-first

In order of value for the effort:

1. **Don't reload the screen for your own saves.** In `useLiveTogether`, skip `router.refresh()` when the change
   came from this device (track ids of rows you just wrote, or compare the change's author column where there is
   one). Halves the round trips per tap.
2. **Keep visited screens for a while:** `experimental.staleTimes.dynamic: 30` (or more) in `next.config.ts`.
   Realtime already calls `router.refresh()` when the other person changes something, so going back to a tab is
   instant and still correct. Small change, big feel.
3. **Prefetch the tab bar's screens fully** (`prefetch={true}` on the five tabs, kept by `staleTimes.static`) so a
   tab tap is usually instant.
4. **Start reads together with `requireTogether()`** and wrap `getTogether` in React `cache()` (plan step 3). ~10–30 ms.
5. **Check Fluid compute is on** for the Vercel project (fewer cold starts; the 1.3 s cold start is the worst case
   people hit after a quiet hour).
6. Exclude `/api/health` from the proxy matcher. Make `/sign-in` static if nothing in it needs the request.

These make it faster, but every first view of a screen still waits ~400 ms. Only local data removes that.

---

## 2. Offline-first options

What "offline-first" means for Together: **open the app and see your Together's lists, chores, calendar, places,
wishes and challenges immediately from the device, then sync.** Optionally, also save while offline.

Things specific to this codebase that every option has to handle:

- **RLS is the security model**, including some subtle rules: the wish's owner must not learn a wish was claimed
  (`wish_claims` "everyone but the owner reads", left out of realtime on purpose). Anything that syncs data outside
  PostgREST/Realtime has to re-create these rules.
- **"Current Together"**: RLS shows the person's current Together, and `switchTogether` changes it. A local store must
  be keyed by user *and* Together, and cleared on sign-out.
- **Writes with rules go through versioned RPCs** (`v1_set_chore_done`, `v1_create_challenge`, `v2_join_together`…).
  These should stay the write path.
- **Delta sync needs `updated_at` and soft deletes.** Today most tables have only `created_at` (exceptions:
  `place_ratings`, `challenge_progress`), and deletes are hard deletes.
- **Files are encrypted per Together** and stored in S3. Sync file *metadata* only. Caching decrypted photos on the
  device is a separate privacy decision.
- **The stub backend** must keep working (`USE_STUB_DATABASE=true`), so whatever runs in the browser needs a stub too.
- **Data size is small.** A couple's Together is hundreds to a few thousand rows (<5 MB), plus file metadata. Every
  option below copes; "partial sync" features matter much less here than in big apps.

### Option A: TanStack Query with a persisted cache (IndexedDB) + stale-while-revalidate

View-models read through `useQuery`. The cache is saved to IndexedDB (`persistQueryClient` with an `idb-keyval`
persister), restored on start, shown immediately, then refetched. Realtime events call
`queryClient.invalidateQueries` for the affected table instead of `router.refresh()`.

- **Reads:** `queryFn` can be the existing server action (no new security surface; still ~400 ms per refetch, but in
  the background), or a direct browser → Supabase query (~210 ms, RLS applies, no Vercel function). Start with the
  server actions.
- **Writes:** keep the server actions. `useMutation` with optimistic `onMutate` replaces today's hand-rolled
  optimistic state. Paused mutations can be persisted and retried when back online: a basic outbox, good for
  "tick a chore", "add milk", not for multi-step flows.
- **Conflicts:** last write wins at the server, as today. The RPCs already enforce the rules that matter.
- **Auth offline:** the cache shows without a session check. Key the cache by user id (`buster`), clear it on
  sign-out, and let the next online request discover an expired session.
- **Fit with Supabase:** excellent: nothing changes in the database, RLS, realtime or RPCs.
- **Effort:** medium, mostly mechanical. ~1–2 weeks for all screens. Pages stop awaiting data (they become thin
  shells), view-models own the queries.
- **Cost:** free.
- **Limits:** it's a cache, not a database. Each query refetches whole (fine at this size). Offline writes are
  best-effort.

### Option B: PWA / service worker caching (Serwist)

Precache the app shell (JS, CSS, fonts, icons, the screen shells) and serve navigations from the cache, so the app
opens with no network and no 2.5 s cold start. Serwist has a Turbopack integration (`@serwist/turbopack`) for
Next 16. The push handlers in `public/sw.js` move into the Serwist worker.

- **Alone, it's not enough:** today's HTML/RSC contains the data and is `no-store`. Caching it would show stale,
  per-person pages and risk showing one person's data after another signs in. It pays off **together with A**, once
  pages are data-free shells that can be cached safely.
- **Auth offline:** the proxy can't run without network, so the worker serves the cached shell. Clear caches on
  sign-out.
- **Fit:** independent of Supabase.
- **Effort:** small–medium (2–4 days), most of it testing updates and iOS home-screen behaviour.
- **Cost:** free.

### Option C: local-first sync engines

| Engine | How it works with Supabase | RLS / auth | Offline writes & conflicts | Effort | Cost (Nov 2026) | Fit |
|---|---|---|---|---|---|---|
| **PowerSync** | Reads Postgres logical replication; streams "buckets" defined in **sync rules** into SQLite (WASM, OPFS/IndexedDB) in the browser. Official Supabase integration and guide | Supabase JWT accepted directly. **RLS is not used for reads:** sync rules must re-state "members of this Together", and "not the wish owner" for claims. Writes go through your `uploadData`, which can call the existing RPCs and PostgREST, so RLS still guards writes | Real outbox (upload queue), survives restarts. Server is authoritative; default last write wins per row, custom resolution in `uploadData` / RPCs | Large: 3–5 weeks. New read layer for every view-model, sync rules, `updated_at` not needed (replication-based), soft deletes not needed | Cloud Free: 50 peak clients, 2 GB synced/month, 500 MB hosted, **deactivated after ~1–2 weeks idle**. Pro from $49/month. Self-hosted Open Edition is free but needs a server | **Best fit** for real offline writes on Supabase |
| **ElectricSQL** (Electric Sync, with TanStack DB) | Streams "shapes" (a table + `where`) over HTTP from Postgres replication. Read path only | Shapes don't apply RLS: you put an auth proxy in front that fixes the `where` per person. Writes go through your API (server actions / RPCs) | TanStack DB gives optimistic writes; a durable offline outbox is yours to build | Large: 3–4 weeks plus the auth proxy | Electric Cloud pay-as-you-go: bills under $5/month waived | Good, but more parts to own than PowerSync |
| **Zero** (Rocicorp; 1.0 in 2026) | Runs `zero-cache` (a server you host) on Postgres logical replication; queries run locally and on the server | Its own permission rules / synced queries, separate from RLS, so access is defined twice. JWT auth. Needs Supabase's direct connection | Custom mutators run on the client and again on your server (could call the RPCs). Server authoritative. Offline writes are limited by design | Large: 3–5 weeks, plus running `zero-cache` | Open source; you pay for hosting zero-cache (~$5–25/month on Fly/Railway) | Great DX, but a server to run and rules to duplicate |
| **Replicache** | Predecessor of Zero; you write push/pull endpoints | Your endpoints, so RLS can be kept | Mutators replayed on the server; you write the pull diff | Large | Free/open source now, maintenance mode | Superseded by Zero; not recommended for new work |
| **RxDB + Supabase replication plugin** | Pull/push through PostgREST, live changes through Realtime | Uses the user's Supabase client, so **RLS is kept** for reads and writes | Checkpointed pull, push with conflict handler, offline queue | Medium–large: 2–4 weeks. Every synced table needs a modified timestamp and a `_deleted` flag (soft deletes): a schema change on ~20 tables and their RPCs | Core free; some faster storages are paid premium plugins | Good security fit, but the schema changes and soft deletes ripple into every RPC and the calendar feed |
| **Triplit** | Its own database and server | Own auth/permissions, not RLS | CRDT-ish, good offline | Replace the backend | Open source; its co-founder joined Supabase (Oct 2025), so the product's future is unclear | Poor: replaces Supabase |
| **InstantDB** | Its own hosted database | Own permissions | Good offline + optimistic | Replace the backend | Free tier (~1 GB), Pro ~$30/month | Poor: replaces Supabase |
| **Dexie Cloud** | Its own sync server and auth | Own auth and access rules | Good offline, sync with conflict rules | Replace the backend | Free tier is tiny (3 production users) | Poor |

### Option D: plain Dexie/IndexedDB with delta sync via `updated_at` + Realtime

Hand-built version of RxDB's approach: per table, pull rows `where updated_at > lastSync` through PostgREST (RLS
applies), apply Realtime events as they arrive, push writes through the existing server actions / RPCs, keep an
outbox table for offline writes.

- **Pros:** RLS stays the only access rule. No new service or cost. Full control.
- **Cons:** you own every hard part: `updated_at` triggers and soft deletes on every table (hard deletes can't be
  seen by "since" queries), the outbox, retries, ordering, clock skew (use the server's `updated_at`, never the
  client's), schema migrations of the local DB, and a stub. Realtime is best-effort, so you still need the catch-up
  pull on every open.
- **Effort:** large, 3–5 weeks, and ongoing maintenance.
- **Fit:** good security fit, worst effort-to-value. Choose RxDB or PowerSync instead if you go this far.

### Conflicts in a shared Together

Two people edit the same Together, rarely the same row at the same moment. Practical rules, whichever option:

- **Toggles and counters** (chore done, shopping done, challenge progress): already go through RPCs that set the
  state (`v1_set_chore_done(p_done)`, `v1_set_challenge_goal_count(p_count)`). Replaying "set to X" is idempotent;
  last write wins is right. Prefer "set" over "increment" for anything queued offline.
- **Text edits** (place note, plan title): last write wins per row is acceptable. If it ever matters, send the
  version you edited from (`updated_at`) and have the RPC reject a stale one, then show "they changed this too".
- **Creates** (new place, new item): no conflict. Generate the id on the client (UUID) so the optimistic row and the
  saved row are the same, and retries don't make duplicates.
- **Deletes vs edits:** delete wins; a queued edit of a deleted row is dropped with a quiet notice.
- **Rules the server enforces** (2-Together limit, member limit, quota, roles) fail at upload time. Offline writes for
  membership, invites, roles and files should be **online only**.

### Auth on an offline start

- Show local data without contacting Supabase. Don't block on `getClaims()`.
- Store data per user id (and Together id). On sign-out, delete the local DB and service worker caches.
- When back online, supabase-js refreshes the token. If the refresh fails (signed out elsewhere, refresh token
  expired), drop the outbox to a "couldn't save these" notice and go to `/sign-in`.
- The proxy redirect only happens online; offline, the service worker serves the shell and the shell decides.

---

## 3. Recommendation

### Now: quick wins, then a persisted query cache + PWA shell (Options A + B)

This gets "open the app and it's already there" without touching the database or RLS, at no cost.

**Step 0: quick wins (1–2 days).** Do items 1–4 under "Quick wins" above. Measure tab-to-tab time before and after
with DevTools (`?_rsc=` requests).

**Step 1: TanStack Query with an IndexedDB persister (1–2 weeks).**

1. Add `@tanstack/react-query`, `@tanstack/react-query-persist-client`, `idb-keyval`. One `QueryClient` per browser,
   created in the `(app)` shell view-model, wrapped in `PersistQueryClientProvider` with `maxAge` 7 days, `buster` =
   app version + user id, `gcTime` ≥ `maxAge`.
2. A query-key module, `lib/sync/keys.ts`: `["together", togetherId, "chores"]` etc., plus a `table → keys` map used
   by realtime. Pure, tested.
3. **Pages stop loading data.** `page.tsx` keeps only what the URL gives (`searchParams`, `params`) and renders the
   View. On a hard load it may still prefetch and pass `initialData` (TanStack's `HydrationBoundary`) so the first
   ever visit isn't empty; client navigations never wait for it.
4. **View-models own the reads:** `useQuery({ queryKey, queryFn: getChores })`, where `queryFn` is the existing server
   action. This fits the MVVM rules as they are: view-models already do all IO, components stay props-in /
   callbacks-out, no lint change needed.
5. **Writes:** `useMutation` with optimistic `onMutate` / rollback `onError`, replacing `useServerState` and the
   hand-written optimistic code. Generate ids on the client for creates.
6. **Realtime:** `useLiveTogether` maps each change's table to query keys and invalidates only those, ignoring
   changes this device just made. `router.refresh()` goes away.
7. **Togethers:** `switchTogether` changes the key prefix, so each Together's cache is kept and switching back is
   instant. Sign-out clears the persisted cache.
8. **Stub:** nothing new, since `queryFn` still calls server actions, which use the stub.
9. **Not cached:** Google place details, signed file URLs, the files decryption keys (`v1_files_keys`) and decrypted
   file contents. Keep those network-only.

**Step 2: Serwist PWA shell (2–4 days, after step 1).**

1. `@serwist/turbopack`: precache the build's JS/CSS/fonts/icons and the data-free screen shells; navigation requests
   network-first with a ~1.5 s timeout, falling back to the cached shell.
2. Move the push and `notificationclick` handlers from `public/sw.js` into the Serwist worker. Keep `/sw.js` as the
   URL (the CI smoke test requests it).
3. Show an "update ready, reload" prompt rather than `skipWaiting()` silently swapping code under an open screen.
4. Clear caches on sign-out. Never cache `/api/*`, server action POSTs or RSC responses with data.

**Result:** opening the app shows the last-known data in well under a second, even offline. Taps between screens
are instant. Background refetches and realtime keep it current. Saves made offline are retried when the network
returns (best-effort).

**Optional, later in this track:** move reads from server actions to direct browser → Supabase queries in
`browserBackend` (RLS already protects them). That halves refetch time (~210 ms vs ~400 ms) and cuts Vercel usage,
but it duplicates the read code that's in `RealServerService` today. Do it only if refetch time still matters.

### Later, if real offline writes matter: PowerSync

Choose this when "add things on a plane / in the mountains and have it all sync" becomes a feature, not a nice-to-have.
PowerSync has the best Supabase fit of the sync engines: it takes the Supabase JWT, needs no schema changes for
change tracking, has a durable upload queue, and leaves writes going through your RPCs, where RLS and the rules stay.

Rough plan:

1. **Spike (2–3 days):** Shopping and Chores only, on PowerSync Cloud Free against a Supabase branch or a copy.
   Measure open-to-data time, upload queue behaviour offline, and a two-person conflict.
2. **Sync rules:** one bucket per Together, parameterised by the JWT's `sub` through `together_members`
   (active members, `left_at is null`). Write these as carefully as RLS, and **test them against the RLS tests**:
   `wish_claims` must not reach the wish's owner, `push_subscriptions`, `calendar_feeds` and `together_keys` must not
   sync at all. Add these cases to `supabase/tests/schema.test.mjs` or a sync-rules test.
3. **Database:** a publication for PowerSync (via `supabase/schemas` and `just create-migration`, never by hand), and
   a replication role. Production migrations go through `migrate.yml` as usual.
4. **Client:** `@powersync/web` + its React hooks inside a new `lib/backend/services/real/local.ts` behind
   `BrowserBackendService` (`watchChores()`, `queueSetChoreDone()`…), with a stub implementation backed by
   `seed.ts` so the stub mode keeps working. View-models switch from `useQuery` to the local live queries, one screen
   at a time; components don't change.
5. **Uploads:** `uploadData` maps each queued CRUD op to the existing server-side rule: inserts/updates through
   PostgREST (RLS) or the matching `v1_`/`v2_` RPC. Online-only actions (join, invites, roles, files) bypass the
   queue.
6. **Cost:** Cloud Free fits two people's usage comfortably (50 concurrent clients, 2 GB/month), but projects are
   deactivated after a week or two of no use. For a daily-use app that's fine; if it lapses, Pro is $49/month, or
   self-host the open edition (a small VM plus its bucket storage).

**Effort:** 3–5 weeks for all screens. Steps A + B aren't wasted: the Serwist shell stays, and the query-key /
realtime-invalidation work maps directly onto PowerSync's watched queries.

### Not recommended

- **Triplit, InstantDB, Dexie Cloud:** each replaces Supabase as the source of truth, auth and access rules.
- **Replicache:** superseded by Zero.
- **Zero:** good engine, but you'd run `zero-cache` and define access a second time outside RLS. Revisit if
  PowerSync's spike disappoints.
- **Hand-rolled Dexie delta sync:** the most work for the least, and it forces soft deletes onto every table.

## Sources

- PowerSync pricing: https://powersync.com/pricing · Supabase guide: https://powersync.com/blog/bringing-offline-first-to-supabase
- Zero 1.0: https://zero.rocicorp.dev/docs/release-notes/1.0 · Supabase setup: https://zero.rocicorp.dev/docs/connecting-to-postgres
- Electric Cloud pricing: https://electric-sql.com/blog/2026/04/02/electric-cloud-pricing
- RxDB Supabase replication: https://rxdb.info/replication-supabase.html
- Triplit joins Supabase: https://supabase.com/blog/triplit-joins-supabase
- Serwist with Turbopack: https://serwist.pages.dev/docs/next/turbo
- TanStack Query persistence: https://tanstack.com/query/v5/docs/framework/react/plugins/persistQueryClient
- Dexie Cloud pricing: https://dexie.org/cloud/pricing · InstantDB pricing (aggregator): https://toolradar.com/tools/instantdb/pricing
- Next 16 `staleTimes`: `node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/staleTimes.md`

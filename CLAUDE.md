# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

"Dreh am Rad": a German-language Christmas party game. Reindeer race across the screen, one per mini-game category, and the winner decides what is played (it used to be a wheel of fortune, hence `spin` and the old names), and a modal runs that challenge. A side table tracks participants and the gifts they've won. All UI text is German.

Nothing about the game content is hardcoded: sessions, categories, questions, participants and per-session settings live in Postgres and are edited in the admin dashboard (`/admin`). Only the category *types* (how a challenge runs) are code.

The README is the player-facing overview (category types, admin, local setup, Vercel hosting); keep it in step when types or setup change.

## Commands

```bash
npm run dev         # Next.js dev server on :3000
npm run build
npm run lint        # eslint . (flat config in eslint.config.mjs)
npm run typecheck   # next typegen + tsc --noEmit (typegen writes next-env.d.ts, which is gitignored)
npm run db:generate # drizzle-kit: write a migration to drizzle/ after changing lib/db/schema.ts
npm run db:migrate  # apply migrations (scripts/migrate.mjs, reads .env.local)
docker compose -f docker-compose.dev.yml up   # dev server + Postgres, runs migrations first
```

There is no test suite. `.github/workflows/ci.yml` runs `npm audit --audit-level=high`, lint, typecheck and build on every PR and push to main, then deploys with the Vercel CLI: preview for same-repo PRs, production (after `scripts/migrate.mjs`) for pushes to main. The deploy jobs skip with a notice until the `VERCEL_TOKEN` secret and `VERCEL_ORG_ID` / `VERCEL_PROJECT_ID` variables exist. `vercel.json` turns off Vercel's own Git deployments. Dependabot opens weekly npm updates.

## Environment

See `.env.example`.

- `DATABASE_URL` (pooled is fine, the client uses `prepare: false`); `DATABASE_URL_UNPOOLED` is preferred for migrations.
- `ADMIN_PASSWORD` + `AUTH_SECRET`: single admin login. `lib/auth-token.ts` signs an HMAC cookie (Web Crypto, used by `proxy.ts` and the server).
- `BLOB_STORE_ID` (OIDC, newer stores) or `BLOB_READ_WRITE_TOKEN`: admin image uploads go browser → Vercel Blob with presigned URLs (`uploadPresigned` + `handleUploadPresigned`/`issueSignedToken` in `/api/upload`). Stores are private by default: images are then saved as `/api/blob/<pathname>` and streamed to signed-in users; `BLOB_ACCESS=public` stores the public URL instead (`lib/blob.ts`).
- `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`: Maps JS + Places API (New), only in the browser (`useGoogleMapsLoaded` in `app/components/providers/google-maps-provider.tsx`). The key is website-restricted, so Google rejects it in server calls. It is inlined at build time in GitHub Actions, so it must not be a *sensitive* Vercel variable (`vercel pull` returns those empty).
- `GOOGLE_CREDENTIALS_JSON` (raw or base64 service account JSON, `lib/google.ts`) for `lib/translate.ts` and `/api/tts`; falls back to Application Default Credentials.

## Architecture

Next.js 16 App Router (Turbopack) with React 19. UI is HeroUI v2 (the renamed NextUI) on Tailwind v4. Tailwind is configured in CSS: `app/globals.css` loads the HeroUI plugin from `app/hero.ts`; there is no `tailwind.config`. `next.config.mjs` sets security headers on every route.

**Auth:** `proxy.ts` (Next 16's renamed middleware) requires the admin cookie on everything except `/login`, `/look` + `/api/look` and static assets; API routes get 401. Pages call `requireAdminPage()` and server actions `requireAdmin()` from `lib/auth.ts` again.

**Home screen:** `app/manifest.ts` makes the phone's home screen icon open every page without Safari's bars (`scope: "/"`). It must stay reachable without a login (`proxy.ts` matcher).

**Data:** Drizzle on postgres.js. Schema `lib/db/schema.ts` (`settings` key/value with `activeSessionId`, `sessions` with a `settings` jsonb, `categories` with `kind` + `config` jsonb, `questions`, `participants`, `live_states` with the running game). Migrations in `drizzle/`. Reads in `lib/data.ts` (`loadSession` returns a `GameSession`), all writes are server actions in `app/admin/actions.ts` (validated with zod, then `revalidatePath("/", "layout")`). Every write to a session's settings, categories or questions must bump `sessions.updatedAt` (`touchSession`): open screens compare it with the snapshot's `sessionUpdatedAt` and reload the session. `lib/game-types.ts` holds the shared types plus zod schemas with defaults for session settings and each kind's config; always read stored jsonb through `parseSessionSettings` / `parseCategoryConfig`. `lib/seed.ts` is the "Beispielinhalte" template copied into new sessions (never read live).

**Routes:** `/` redirects to `/play/<activeSessionId>` (or `/admin`); `/wheeloffortune` is the old URL and renders the same page (browsers may cache the former permanent `/` → `/wheeloffortune` redirect, so it must not redirect back). `/play/[id]` renders `app/components/game.tsx` (the TV) with the session in a React context (`game-context.tsx`). `/remote/[id]` renders `app/components/remote.tsx` (the phone); `/remote` redirects to the active session's remote. Admin: `/admin` (sessions), `/admin/sessions/[id]` (tabs: categories, settings, participants), `/admin/sessions/[id]/categories/[categoryId]` (category + kind config + question list, saved in one action that replaces the question list).

**Live state:** the running game belongs to the server, so the TV and the phone stay in step and either can control it. `lib/live.ts` has the state (`LiveState`, one `round` from spin to "Fertig"), the snapshot and the zod command schema; `lib/live-server.ts` runs commands (row lock per session, Google calls outside the lock, commands for an old round are ignored). `/api/live/[id]`: GET returns the snapshot, POST runs a command and returns the new snapshot. `LiveGameProvider` (`app/components/live-game.tsx`) polls every 500 ms (Vercel functions share no memory, so there is no push) and provides `useLiveGame()` with `send(command)`. Always read stored state through `parseLiveState`; give new fields a default, or a running round is dropped on deploy.

**Look:** dusk and snow on every screen. `app/hero.ts` sets the colours (use HeroUI names like `primary` and `default-500`, no hex values or Tailwind greys), `app/layout.tsx` the font, `Backdrop` the scenery behind each page. In `globals.css`: `.on-sky` is a white button on the backdrop, `.on-color` a card filled with a category's colour (inside it `primary` turns white; `BaseModal` takes `color` for this), `.on-white` switches back for fields in such a card, `.on-danger` is white on red there. White text needs `cardColor()`.

**Game flow:** `spin` picks a category on the server. `state.next` (set by `setNext` from the remote, `remote-controls.tsx`) forces or excludes categories for that one spin and is then cleared; the TV must not show it. `RaceTrack` gives every enabled category a lane, `RaceButton` in the header of the TV starts it; `lib/race.ts` plans the runners from the round id (the server's pick finishes first) and the component moves them with `requestAnimationFrame`, past React, over the full screen while the table fades out. The race ends 1.2 s before `spinMs` does, and `isSpinning` runs on each screen's own timer; the remote waits 800 ms longer so it doesn't spoil the result. The remote shows the same race (`isCompact`) in its game half. Both see it through a camera that runs along past scenery (`followRace`), with the same gaps in reindeer lengths; the phone is too narrow for that, so its camera stays with the leaders. On both screens the race ends in slow motion (`raceTime`) with a close-up of the winner and a rival (`duel` in `planRace`). Next to each other, the TV zooms its whole page (`data-stage` in `game.tsx`) and the phone the track, with `Finale` on top unzoomed; further apart, `Finale` shows a split screen whose halves grow out of the two lanes. They are highlighted before that (`SPOT_AT`) and must be in front by then. Who leads before the line must not hint at the winner (`gaps`). The phone starts 500 ms late so that it doesn't finish before the TV. After that `useRound()` returns the open round, shown by `QuestionModal` on the TV and `RoundCard` on the remote. Both use `RoundActions` for the buttons. A round has an `intro` and a `challenge` step, branching on `category.kind`:
- `instruction`, and `photo`/`question` with no entries: description only.
- `letter`: random letter from `config.letters`.
- `photo` / `question`: a question by id, without repeats until exhausted (`usedQuestionIds`).
- `translate`: `lib/translate.ts` translates `config.sentence` into one of `config.languages`. The `play` command makes only the TV read it out (`useSentenceAudio`); `/api/tts` only voices that category's `ttsCode`s and short text, so it can't be an open TTS proxy.
- `distance`: two `PlacesAutocomplete` picks on either screen. The browser looks up the coordinates and sends them with the `place` command; the server computes the haversine distance (`lib/distance.ts`). `randomPlaces` fills one slot or both from `config.places` (default `lib/world-places.ts`), without Google and without repeats (`usedQuestionIds`).
- `geo` (GeoGuessr): `round.geo` has the `spot` and the `guesses`. The server sets `geo.target` (a place from `config.places`, one typed in on the phone, or null for anywhere in the category's circle; `GeoChoice` on `challenge`/`another`, else `config.source`). The TV finds a panorama for it (`useSpotSearch`, browser only because of the restricted Maps key) and sends it with `spot`; `draw` goes up with each new place so late answers are dropped. People guess on the remote, which is passed around (`geo-remote.tsx`), or on their own phones; both use `GuessCard` (`geo-guess-card.tsx`): name, pin, `guess`. Each player has their own time (`config.timeLimit`, `geo.clocks`): `startGuess` starts it when their map opens, `moreTime` from the remote adds 30 s, `useCountdown` shows it. The server takes a guess up to 3 s after the end, so a pin that is set still counts. The solution only comes with `reveal`. Then both screens show the map with all pins (`ResultMap`, on the remote as a preview that opens large). Until `reveal` neither screen shows pins, and the TV shows no names. During the round the TV shows a QR code to `/look/[id]` (`look-around.tsx`), where guests pick their name, look around and guess without a login: `/api/look/[id]` must only give out the panorama, the participants' names, the asking player's end time and the map area, never the place's name, address or coordinates, and only accepts `startGuess` and `guess`. `geo-maps.tsx` holds the Google Maps views; `santa-remote.tsx` highlights the closest guess.
- `draw` (Montagsmaler): `round.drawing` has the word and the lines (`lib/draw.ts`, points on a sheet whose longer side is 1000 and whose shape comes from the phone). `DrawPad` fills the whole remote, keeps the drawing itself and sends what the server lacks with `ink` (idempotent, so a failed send is just repeated). `DrawContent` replays new lines on the TV, which must not show the word before `reveal`.

Every "Fertig" goes through `useCloseRound`, which asks for a second tap in the kinds where guests enter something themselves (`HANDS_ON_KINDS`), until the solution shows. The buttons keep "Weiterspielen" where "Fertig" was, against double taps.

Participants change through live commands too, and show at once before the server answers. `close` sets `round.asksForGifts` after a played round outside the present rounds (those ask for the winner themselves); the remote then shows `GiftPrompt` until `giftsDone` or the next spin.

**Present rounds (Secret Santa):** `lib/santa.ts` holds the rules as pure functions on `state.santa` (part of `LiveState`, so no table of its own; a handout and its gift count are saved in one transaction by `updateSanta`). Phases: `setup` (check-in) → `present` → `award` (set by `close` once a challenge was played) → `result` → … → `done`; Presents without a name (`isForAll`) are only a count (`setPresentCount`), without a giver; their number is the order they are handed out in, and everyone on the list can win them. They come first. Then `currentId` stands for the whole stack of one `recipientId` (`stackOf`): one challenge, then `deliver` hands out all of it under one `handout` number, so `undo` takes it back as one. `spin` is refused in `award` and `result`. Screens read it through `useSanta()`: `santa-screen.tsx` (TV), `santa-remote.tsx` and `presents-panel.tsx` (phone).

Remote layout: two equal halves along the long side of the screen, so nothing crosses the hinge of an unfolded iPhone Duo (Safari viewport about 951×543 sideways, 669×825 upright; folded 382×580). Added to the home screen, the page fills the whole display (951×669 sideways, insets about 82 top, 84 right, 34 bottom): full-screen views take the `safe-area` class and `--safe-top` (`globals.css`), not the raw top inset. Only the maps of a `geo` round and the sheet of a `draw` round take the whole screen. Fullscreen is on `<html>` (`useFullscreen`), because modals render into `<body>`.

Adding a category kind: `CATEGORY_KINDS`, labels/help and a config schema in `lib/game-types.ts`, defaults in `newCategoryDefaults` (`lib/seed.ts`), an editor block in `app/admin/components/category-editor.tsx`, a case in `drawChallenge` (`lib/live-server.ts`), and one each in `question-modal.tsx`, `remote.tsx` and the labels in `round-actions.tsx`.

Adjust state during render, not in an effect: the React Compiler lint rules in `eslint-config-next` reject `setState` inside effects. HeroUI inputs validate natively by default; use `validationBehavior="aria"` with `isInvalid`, or the browser blocks the next form submit.

The `@/` path alias maps to the repo root.

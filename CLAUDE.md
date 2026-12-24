# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

"Dreh am Rad": a German-language Christmas party game. Players spin a wheel, the wheel lands on a mini-game category, and a modal runs that challenge. A side table tracks participants and the gifts they've won. All UI text is German.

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
- `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`: Maps JS + Places in the browser (`useGoogleMapsLoaded` in `app/components/providers/google-maps-provider.tsx`) and Places Details in `/api/distance`.
- `GOOGLE_CREDENTIALS_JSON` (raw or base64 service account JSON, `lib/google.ts`) for `/api/translate` and `/api/tts`; falls back to Application Default Credentials.

## Architecture

Next.js 16 App Router (Turbopack) with React 19. UI is HeroUI v2 (the renamed NextUI) on Tailwind v4. Tailwind is configured in CSS: `app/globals.css` loads the HeroUI plugin from `app/hero.ts`; there is no `tailwind.config`. `next.config.mjs` sets security headers on every route.

**Auth:** `proxy.ts` (Next 16's renamed middleware) requires the admin cookie on everything except `/login` and static assets; API routes get 401. Pages call `requireAdminPage()` and server actions `requireAdmin()` from `lib/auth.ts` again.

**Data:** Drizzle on postgres.js. Schema `lib/db/schema.ts` (`settings` key/value with `activeSessionId`, `sessions` with a `settings` jsonb, `categories` with `kind` + `config` jsonb, `questions`, `participants`). Migrations in `drizzle/`. Reads in `lib/data.ts` (`loadSession` returns a `GameSession`), all writes are server actions in `app/admin/actions.ts` (validated with zod, then `revalidatePath("/", "layout")`). `lib/game-types.ts` holds the shared types plus zod schemas with defaults for session settings and each kind's config; always read stored jsonb through `parseSessionSettings` / `parseCategoryConfig`. `lib/seed.ts` is the "Beispielinhalte" template copied into new sessions (never read live).

**Routes:** `/` redirects to `/play/<activeSessionId>` (or `/admin`); `/wheeloffortune` is the old URL and renders the same page (browsers may cache the former permanent `/` → `/wheeloffortune` redirect, so it must not redirect back). `/play/[id]` renders `app/components/game.tsx` with the session in a React context (`game-context.tsx`). Admin: `/admin` (sessions), `/admin/sessions/[id]` (tabs: categories, settings, participants), `/admin/sessions/[id]/categories/[categoryId]` (category + kind config + question list, saved in one action that replaces the question list).

**Game flow:** `Wheel` → `useWheelSpin(slices, spinDurationMs)` picks a random slice (`buildWheelSlices`: enabled categories × `sliceRepeat`), rotates via CSS transition, and calls `endSpin(slice)`. `Game` watches `isSpinning`/`selectedSlice` in the Zustand store (`app/state/game-store.ts`, in-memory only) and opens `QuestionModal` with the category. The modal has an `intro` step and a `challenge` step, branching on `category.kind`:
- `instruction`, and `photo`/`question` with no entries: description only.
- `letter`: random letter from `config.letters`.
- `photo` / `question`: `useQuestionSelection` picks from the category's questions by id without repeats until exhausted.
- `translate`: `/api/translate?categoryId=` translates `config.sentence` into one of `config.languages`; `/api/tts` only voices that category's `ttsCode`s and short text, so it can't be an open TTS proxy.
- `distance`: two `PlacesAutocomplete` picks, `/api/distance` returns the haversine distance.

Participants: `app/components/table.tsx` keeps local state and saves each change via server actions in the background.

Adding a category kind: `CATEGORY_KINDS`, labels/help and a config schema in `lib/game-types.ts`, defaults in `newCategoryDefaults` (`lib/seed.ts`), an editor block in `app/admin/components/category-editor.tsx`, and a branch in `app/components/question-modal.tsx`.

The modal resets its state when it opens by adjusting state during render (the `wasOpen` check), not in an effect: the React Compiler lint rules in `eslint-config-next` reject `setState` inside effects. HeroUI inputs validate natively by default; use `validationBehavior="aria"` with `isInvalid`, or the browser blocks the next form submit.

The `@/` path alias maps to the repo root.

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

"Dreh am Rad": a German-language Christmas party game. Players spin a wheel, the wheel lands on a mini-game category, and a modal runs that challenge. A side table tracks participants and the gifts they've won. All UI text is German.

The README is the player-facing overview (categories, setup, Google keys, where to add Berlin photos); keep it in step when categories change.

## Commands

```bash
npm run dev     # Next.js dev server on :3000 (/ redirects to /wheeloffortune)
npm run build
npm run lint       # eslint . (flat config in eslint.config.mjs)
npm run typecheck  # next typegen + tsc --noEmit (typegen writes next-env.d.ts, which is gitignored)
docker compose -f docker-compose.dev.yml up   # dev server in Docker, repo mounted at /app
```

There is no test suite. CI (`.github/workflows/ci.yml`) runs `npm audit --audit-level=high`, lint, typecheck and build on every PR; Dependabot opens weekly npm updates.

## Environment

See `.env.example`.

- `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`: loads the Maps JS + Places script in the browser (`useGoogleMapsLoaded` in `app/components/providers/google-maps-provider.tsx`, which injects the script once on first use) and is also read server-side by `/api/distance` for the Places Details API.
- `/api/translate` and `/api/tts` use `@google-cloud/translate` and `@google-cloud/text-to-speech` with default client constructors, so they need Google Cloud Application Default Credentials (e.g. `GOOGLE_APPLICATION_CREDENTIALS`).

## Architecture

Next.js 16 App Router (Turbopack) with React 19, client-rendered page at `app/wheeloffortune/page.tsx`. UI is HeroUI v2 (the renamed NextUI) on Tailwind v4, state is a single Zustand store. Tailwind is configured in CSS: `app/globals.css` loads the HeroUI plugin from `app/hero.ts`; there is no `tailwind.config`. `next.config.mjs` sets security headers on every route.

**Game flow:** `Wheel` → `useWheelSpin` picks a random slice, rotates via CSS transition, and calls `endSpin(slice)` after `WHEEL_CONFIG.SPIN_DURATION_MS`. The page watches `isSpinning`/`selectedSlice` in the store and opens `QuestionModal` with the slice's `type`. The modal has an `intro` step (category image + description) and a `challenge` step.

**Categories** (`GameType` in `app/config/constants.ts`) are defined across three places that must stay in sync when adding or renaming one:
- `app/config/constants.ts`: `GAME_TYPES`, `COLORS`, `GAME_TYPE_LABELS`
- `app/config/wheel-config.ts`: `BASE_SLICES` (the wheel shows them twice, 12 slices)
- `app/config/question-config.ts`: image, description and question pool per type

How each category gets its challenge content (branching lives in `app/components/question-modal.tsx`):
- `song_raten`, `montagsmaler`: instruction-only (`INSTRUCTION_ONLY_CATEGORIES`), no question data.
- `stadt_land_fluss`: random letter generated in the modal.
- `berlin_foto`: static questions built from `app/data/berlin.json` (key → `public/img/berlin/<key>.png`, value = Google Maps link as the answer).
- `sprache_raten`: live. `/api/translate` translates a fixed German sentence into a random language; `/api/tts` returns base64 MP3 that the modal plays. Both read the language list from `app/config/translate-languages.ts`; `/api/tts` only accepts those voice codes and short text, so it can't be used as an open TTS proxy.
- `entfernung_raten`: live. Players pick two places with `PlacesAutocomplete`, `/api/distance` validates and resolves both place IDs and returns the haversine distance in meters. (`distances.json` / `languages.json` still feed `entfernungQuestions` / `spracheQuestions` in `app/data/questions.ts`, but the modal uses the live APIs for these two types.)

**Static question rotation:** `useQuestionSelection` identifies a question by `label-difficulty`, avoids repeats via `usedQuestionIds`, and resets the pool when exhausted.

**State:** `app/state/game-store.ts`. Only `participants` is persisted to `localStorage` (`game-storage`); spin/question state is in-memory. `useParticipantsStore` is a legacy alias of `useGameStore`.

The modal resets its state when it opens by adjusting state during render (the `wasOpen` check), not in an effect: the React Compiler lint rules in `eslint-config-next` reject `setState` inside effects.

The `@/` path alias maps to the repo root.

# Dreh am Rad 🎄

A Christmas party game in German. Spin the wheel, play the mini-game it lands on, and hand out gifts to the winners. Built with Next.js, HeroUI, Tailwind and Zustand.

Forked from a casino-style wheel of fortune and rebuilt as a party game.

## How it works

1. Add the players in the table next to the wheel.
2. Spin the wheel. It lands on one of six categories.
3. A dialog explains the category, then shows the challenge.
4. Give the winner a gift with **+** in the table. Players and gift counts are saved in the browser, so a page reload keeps the score.

The fullscreen button in the top right is handy for a TV or projector.

## Categories

| Category | What happens |
| --- | --- |
| **Song Raten** | A song plays (from your own playlist); first to name title and artist wins. |
| **Wo in Berlin?** | A photo of a Berlin spot is shown; guess where it was taken. The answer is a Google Maps link. |
| **Stadt Land Fluss** | A random letter; find a city, a country and something Christmassy starting with it. |
| **Montagsmaler** | One player draws a term, the others guess, no talking or writing. |
| **Entfernung Raten** | Pick two places in Berlin; everyone guesses the straight-line distance, then the app calculates it. |
| **Sprache Raten** | "Frohe Weihnachten und ein gutes neues Jahr!" is translated into a random language and read aloud; guess the language. |

## Running it

Requires Node.js 22 or later.

```bash
npm install
cp .env.example .env.local   # optional, see "Google services"
npm run dev
```

Then open http://localhost:3000.

Or with Docker:

```bash
docker compose -f docker-compose.dev.yml up
```

### Google services

Two categories need Google APIs:

- **Entfernung Raten** uses the Maps JavaScript API and Places API. Set `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `.env.local`. This key is sent to the browser, so restrict it to your domain and to these two APIs in the Google Cloud console.
- **Sprache Raten** uses Cloud Translation and Cloud Text-to-Speech. Provide Google Cloud credentials, for example with `GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json`.

The other categories work without any keys.

## Customizing

- **Berlin photos:** add `public/img/berlin/<name>.png` and an entry `"<name>": "<Google Maps link>"` in `app/data/berlin.json`.
- **Category texts and images:** `app/config/question-config.ts`.
- **Wheel colors, labels and spin timing:** `app/config/constants.ts` and `app/config/wheel-config.ts`.

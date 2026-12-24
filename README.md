# Dreh am Rad 🎄

A Christmas party game in German. A reindeer race picks a mini-game, you play it, and hand out gifts to the winners. Built with Next.js, HeroUI, Tailwind and Postgres (Drizzle).

Forked from a casino-style wheel of fortune and rebuilt as a party game.

## How it works

Everything is set up in the **admin dashboard** at `/admin`, behind a password:

- **Sessions:** one per party. Create one from the example content, empty, or as a copy of an earlier one. The session marked *active* opens on the start page; every session also has its own play link.
- **Categories:** who runs in the race. Name, colour, description, image, order, on/off, and the questions or photos for each.
- **Settings per session:** rules text, race length, start button image, sky colours, snow.
- **Participants:** names and gift counts, also editable in the table next to the race while playing. Everything is saved in the database.

During the game:

1. Press **Rennen starten**. Every category has a reindeer, and the first one over the line decides.
2. A dialog explains the category, then shows the challenge.
3. Give the winner a gift with **+** in the table.

The fullscreen button in the top right is handy for a TV or projector; the cog opens the session in the admin.

## Playing on a TV with a phone as remote

1. Connect the laptop to the TV, open the site, sign in and press the fullscreen button. Click once anywhere, or the browser may block sound.
2. On the phone, open `/remote` (for example `https://dreh-am-rad.eckertm.de/remote`) and sign in. It controls the active session; the **Fernbedienung** buttons in the admin open any other one.

The phone starts the race, runs the challenge and asks after each one who got a gift (**Niemand** skips that), and the TV follows within about half a second. The race runs on both screens. The laptop can still control everything too. Above the **Rennen starten** button, **Nächste Runde** makes one category come next or leaves some out, for a single round and without the TV showing it. The gear opens the settings: categories in or out of the race, race length, rules, colours and so on. Changes show on the TV right away. The layout is made for an unfolded iPhone Duo and works on any phone. While guests are still guessing or drawing, **Fertig** asks once more before it ends the round. Both screens stay awake while the page is open. To use the remote without Safari's bars, open it and choose **Share → Add to Home Screen**.

## Secret Santa: handing out presents

Optional, and run from the **Geschenke** tab on the phone. Without any presents checked in, the game works as described above.

1. **Check in:** put a numbered sticker on every present and enter who brought it and, if there is one, the name on it. New people can be added on the spot. Late arrivals can be checked in at any time.
2. **Bescherung starten:** the app says which present is next, on the TV and the phone.
   - **Without a name:** run the race and play for it, then tap who won. If nobody did, race again for the same present. Everyone can win as many presents as they brought without a name (the 🎟️ count), but never their own. People who brought none don't play.
   - **With a name:** a *Sonderlieferung*, handed over without a challenge. These are spread over the evening.
3. **Zurück** takes back the last handout, **Von vorn beginnen** takes back all of them and keeps the list of presents, for a rehearsal.

The app chooses the order so that nobody ends up with only their own present left to win. If one person brought more than half of the presents without a name, the last of those are open rounds for all other players.

## Secret Santa: handing out presents

Optional, and run from the **Geschenke** tab on the phone. Without any presents checked in, the game works as described above.

1. **Check in:** put a numbered sticker on every present and enter who brought it and, if there is one, the name on it. New people can be added on the spot. Late arrivals can be checked in at any time.
2. **Bescherung starten:** the app says which present is next, on the TV and the phone.
   - **Without a name:** spin and play for it, then tap who won. If nobody did, spin again for the same present. Everyone can win as many presents as they brought without a name (the 🎟️ count), but never their own. People who brought none don't play.
   - **With a name:** a *Sonderlieferung*, handed over without a spin. These are spread over the evening.
3. **Zurück** takes back the last handout, **Von vorn beginnen** takes back all of them and keeps the list of presents, for a rehearsal.

The app chooses the order so that nobody ends up with only their own present left to win. If one person brought more than half of the presents without a name, the last of those are open rounds for all other players.

## Category types

Each category has a type, which decides how its challenge runs. Everything else is content you edit.

| Type | What happens | Example |
| --- | --- | --- |
| **Nur Anleitung** | Shows the description only. | Song Raten |
| **Zufallsbuchstabe** | Draws a random letter from your list. | Stadt Land Fluss |
| **Foto raten** | Shows a random photo from your list; reveal text and/or a link. | Sehenswürdigkeiten |
| **Frage & Antwort** | Shows a random question from your list; reveal the answer. | Quiz |
| **Sprache raten** | Translates your sentence into one of your languages and reads it aloud. Needs Google Cloud. | Sprache Raten |
| **Entfernung raten** | Two places, typed in by the players or drawn at random (🎲) from your list; the app calculates the straight-line distance. Typing needs Google Maps, random places don't. | Entfernung Raten |
| **Ort raten** | Like GeoGuessr: the TV drops you at a Street View spot: a well-known place from your list, anywhere in an area you choose, or a place typed in on the phone. Guests scan a QR code on the TV, pick their name, look around and set their pin on their own phones, without a login; anyone without a phone uses the remote. Everyone has two minutes (adjustable) from when they see the map, and the closest pin wins. Needs Google Maps. | Wo in Berlin? |
| **Malen & raten** | Draws a word from your list and shows it only on the phone. Whoever draws does so with a finger on the phone, and the picture appears live on the TV. | Montagsmaler |

The example content ("Beispielinhalte") has six categories to start from. Your own images can be uploaded in the admin (Vercel Blob) or linked by URL.

## Running it locally

Requires Node.js 22 or later and a Postgres database.

```bash
npm install
cp .env.example .env.local   # set DATABASE_URL, ADMIN_PASSWORD, AUTH_SECRET
npm run db:migrate
npm run dev
```

Then open http://localhost:3000, sign in, and create a session.

Or with Docker, which also starts Postgres and runs the migrations:

```bash
docker compose -f docker-compose.dev.yml up
```

## Hosting on Vercel

Deploys run from GitHub Actions (`.github/workflows/ci.yml`): every PR from this repository gets a preview deployment, and every push to `main` is checked, migrates the database and goes to production. Vercel's own Git deployments are turned off in `vercel.json`, so nothing deploys twice.

One-time setup:

1. **Vercel project:** create a project (no Git connection needed) and note its project ID and your team ID (Project → Settings → General).
2. **Storage:** in the project's *Storage* tab add a **Neon** Postgres database (sets `DATABASE_URL` and `DATABASE_URL_UNPOOLED`) and a **Blob** store (sets `BLOB_STORE_ID`; private stores are fine, the app serves their images to signed-in users).
3. **Environment variables** in the project: `ADMIN_PASSWORD`, `AUTH_SECRET` (`openssl rand -base64 32`), and optionally `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` and `GOOGLE_CREDENTIALS_JSON`.
4. **GitHub** (repository → Settings → Secrets and variables → Actions):
   - secret `VERCEL_TOKEN`: create one at vercel.com/account/tokens
   - `VERCEL_ORG_ID` (team ID, `team_…`) and `VERCEL_PROJECT_ID` (`prj_…`), as variables or secrets
   - optional secret `DATABASE_URL`: the database used for migrations. If unset, the workflow uses the production database URL pulled from Vercel, which works unless the variable is marked *sensitive* there.
5. Push to `main` (or re-run the workflow). Until the secrets exist the deploy jobs are skipped with a notice and CI still passes.

Previews use the *Preview* environment variables, so point them at a separate Neon branch if you don't want previews to touch the party data. Migrations only run on production deploys.

## Google services

Both need a Google Cloud project with billing turned on.

- **Entfernung raten** and **Ort raten** need an API key in `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`. Enable **Maps JavaScript API** and **Places API (New)**; the older "Places API" isn't used. The key is sent to the browser, so restrict it to your website (`https://your-domain/*`) and to these two APIs. It then doesn't work on preview URLs or localhost unless you add those too. In Vercel, save it with *Sensitive* turned off: the site is built in GitHub Actions, where sensitive values arrive empty. It takes effect with the next deploy.
- **Sprache raten** needs a service account. Enable **Cloud Translation API** and **Cloud Text-to-Speech API**, and give the service account the role **Cloud Translation API User** (Text-to-Speech needs no role). Set `GOOGLE_CREDENTIALS_JSON` to a service account key (raw JSON or base64), or locally `GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json`.

The other category types work without any keys.

## Database changes

The schema is in `lib/db/schema.ts`. After changing it, run `npm run db:generate` to write a migration to `drizzle/`, commit it, and apply it with `npm run db:migrate` (production runs it on deploy).

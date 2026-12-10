# Mindful Game Hub

Calm games for your hands, in Ukrainian and English. The first game is Buckwheat Sort.
Plain HTML, CSS and JavaScript, and a small Node server with Postgres for accounts, friends and sync.
Works offline after the first visit.

## Run

Needs Node 20.12 or newer.

- `npm install`, once
- `npm run dev`, then open http://localhost:4173
- `npm test` runs the tests

The local server keeps its own database in `.data/`. It sends emails only if `.env` has an email key and `MAIL_FROM`.

## Deploy on Vercel

1. Import the repository in Vercel. The settings come from `vercel.json`.
2. In the project, open Storage and add Neon (Postgres). It sets `DATABASE_URL` by itself.
3. Redeploy. Every build makes the tables, so nothing has to be run by hand.
4. For emails with the recovery code: in Brevo (no own domain needed) confirm a sender address, make an API key, choose "Never store previews" and the shortest log retention, then set `BREVO_API_KEY` and `MAIL_FROM` (the sender address). With an own domain, Resend works too: `RESEND_API_KEY` and `MAIL_FROM`.

| Variable | Needed | What it is |
|---|---|---|
| `DATABASE_URL` | yes | Postgres connection string |
| `APP_SECRET` | no | Long random text; without it, one is made from `DATABASE_URL` |
| `BREVO_API_KEY` or `RESEND_API_KEY`, and `MAIL_FROM` | for emails | Without them the email field is not shown |

`npm run migrate` makes the tables by hand, if it is ever needed.

## Add a game

1. Make `public/games/<id>/` with `index.js` (`mount`), `cover.js` (`drawCover`) and `toResume` / `fromResume` for sync.
2. Add one entry to `public/js/games.js`.

## Where things are

- `public/games/buckwheat/logic.js`: the rules of the game
- `public/js/store.js`, `public/js/sync.js`: what the browser remembers, and how it is sent
- `public/js/nicknames.js`: nicknames, always in English
- `server/`: accounts, friends, pairs and sync; the same code runs online, locally and in tests
- `starting-point/`: the first simple version of the game, kept for reference

The code is under the MIT License (`LICENSE`).
Fonts: Alegreya and Geist, SIL Open Font License (`public/fonts/OFL-alegreya.txt`, `public/fonts/OFL.txt`).

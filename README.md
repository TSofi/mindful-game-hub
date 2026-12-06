# Mindful Game Hub

Calm games for your hands, in Ukrainian and English. The first game is Buckwheat Sort.
Plain HTML, CSS and JavaScript; a small Node server with Postgres for accounts, friends and sync. Works offline after the first visit.

## Run

Needs Node 20 or newer.

- `npm install`, once
- `npm run dev`, then open http://localhost:4173
- `npm test` runs the tests
- `npm run build` writes `public/sw.js`, the offline file list, for hosting

The local server keeps its own database in . It sends no emails: the last one is in .

## Deploy on Vercel

1. Import the repository in Vercel. The settings come from .
2. In the project, open Storage and add Neon (Postgres). It sets  by itself.
3. Redeploy. Every build makes the tables, so nothing has to be run by hand.
4. For emails with the recovery code: make a Resend key, confirm a domain there, and set  and .

| Variable | Needed | What it is |
|---|---|---|
|  | yes | Postgres connection string |
|  | no | Long random text; without it, one is made from  |
| ,  | for emails | Without them the email field is not shown |

## Add a game

1. Make `public/games/<id>/` with `index.js` (`mount`) and `cover.js` (`drawCover`).
2. Add one entry to `public/js/games.js`.

## Where things are

- `public/games/buckwheat/logic.js`: the rules, covered by tests
- `public/js/store.js`: what the browser remembers
- `server/`: accounts, friends, pairs and sync; the same code runs online, locally and in tests
- `public/js/nicknames.js`: nicknames, always in English
- `starting-point/`: the first simple version of the game, kept for reference

Fonts: Alegreya and Alegreya Sans, SIL Open Font License (`public/fonts/OFL.txt`).

# Mindful Game Hub

Calm games for your hands, in Ukrainian and English. The first game is Buckwheat Sort.
Plain HTML, CSS and JavaScript, no dependencies. Works offline after the first visit.

## Run

Needs Node 20 or newer.

- `npm run dev`, then open http://localhost:4173
- `npm test` runs the tests
- `npm run build` writes `public/sw.js`, the offline file list, for hosting

## Add a game

1. Make `public/games/<id>/` with `index.js` (`mount`) and `cover.js` (`drawCover`).
2. Add one entry to `public/js/games.js`.

## Where things are

- `public/games/buckwheat/logic.js`: the rules, covered by tests
- `public/js/store.js`: what the browser remembers
- `starting-point/`: the first simple version of the game, kept for reference

Fonts: Alegreya and Alegreya Sans, SIL Open Font License (`public/fonts/OFL.txt`).

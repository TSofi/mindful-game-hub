// To add a game: make a folder in /games and add one entry here.
// index.js exports mount(root, { onMenu }) and returns { unmount, playing, reload }.
// sync() gives toResume(save) -> { at, start } and fromResume(resume) -> save, so a game continues on another device.
// The game keeps its save under 'save:<id>'.
// cover.js exports drawCover(ctx, width, height).
export const GAMES = [
  {
    id: 'buckwheat',
    title: { ua: 'Гречка', en: 'Buckwheat Sort' },
    about: { ua: 'Зерно до зерна, а камінці в кошик.', en: 'Grain by grain, and the stones go out.' },
    load: () => import('../games/buckwheat/index.js'),
    sync: () => import('../games/buckwheat/logic.js'),
    cover: () => import('../games/buckwheat/cover.js'),
  },
  {
    id: 'peas',
    title: { ua: 'Горох', en: 'Shelling Peas' },
    about: { ua: 'Стручок за стручком, без поспіху.', en: 'Pod by pod, no hurry.' },
    load: () => import('../games/peas/index.js'),
    sync: () => import('../games/peas/logic.js'),
    cover: () => import('../games/peas/cover.js'),
  },
];

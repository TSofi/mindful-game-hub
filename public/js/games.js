// To add a game: make a folder in /games and add one entry here.
// index.js exports mount(root, { onMenu }) and returns { unmount }.
// cover.js exports drawCover(ctx, width, height).
export const GAMES = [
  {
    id: 'buckwheat',
    title: { ua: 'Гречка', en: 'Buckwheat Sort' },
    about: { ua: 'Зерно до зерна, а камінці в кошик.', en: 'Grain by grain, and the stones go out.' },
    load: () => import('../games/buckwheat/index.js'),
    cover: () => import('../games/buckwheat/cover.js'),
  },
];

import { makeGrain } from './logic.js';
import { grainPainter } from './grains.js';
import { drawBowl, placeInside } from './scene.js';

/** The picture in the menu: a white bowl and a few grains next to it. */
export function drawCover(ctx, w, h) {
  let n = 4242;
  const rnd = () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
  const grain = grainPainter(ctx), kinds = ['good', 'light', 'large'];
  const one = i => makeGrain(i, kinds[i % 3], rnd);
  ctx.fillStyle = '#dfe3e7';
  ctx.fillRect(0, 0, w, h);
  const rx = Math.min(w * 0.28, h * 0.4);
  const bowl = { x: w * 0.5, y: h * 0.44, rx, ry: rx * 0.46, deep: rx * 0.72 };
  drawBowl(ctx, bowl, () => {
    for (let i = 0; i < 46; i++) { const p = placeInside(bowl, i); grain(one(i), p.x, p.y, rx / 125); }
  });
  for (const [i, x, y] of [[0, 1.3, 0.72], [1, 1.52, 0.86], [2, -1.36, 0.82]]) grain(one(i), bowl.x + x * rx, bowl.y + y * rx, rx / 125);
}

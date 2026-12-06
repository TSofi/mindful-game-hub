import { makeGrain } from './logic.js';
import { grainPainter } from './grains.js';
import { drawBowl, drawHen, placeInside } from './scene.js';

/** The picture in the menu: a full bowl, spilled grains and the hen. */
export function drawCover(ctx, w, h) {
  let n = 4242;
  const rnd = () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
  const grain = grainPainter(ctx);
  ctx.fillStyle = '#ecdfc7';
  ctx.fillRect(0, 0, w, h);
  const rx = Math.min(w * 0.25, h * 0.36);
  const bowl = { x: w * 0.36, y: h * 0.5, rx, ry: rx * 0.46, deep: rx * 0.72 };
  const kinds = ['good', 'light', 'large'];
  const one = i => makeGrain(i, kinds[i % 3], rnd);
  drawBowl(ctx, bowl, () => {
    for (let i = 0; i < 70; i++) { const p = placeInside(bowl, i); grain(one(i), p.x, p.y, rx / 130); }
  });
  for (let i = 0; i < 9; i++) {
    const x = rnd() * w, y = h * (0.84 + rnd() * 0.13);
    grain(i === 4 ? makeGrain(i, 'oat', rnd) : one(i), x, y, rx / 120);
  }
  drawHen(ctx, { x: w * 0.79, y: h * 0.86, size: Math.min(h * 0.62, w * 0.36), dir: -1, peck: 0.12 });
}

import { drawBowl, placeInside } from '../buckwheat/scene.js';
import { bendAt, drawPea, drawPod } from './draw.js';
import { spot } from './logic.js';

/** The picture in the menu: a bowl of peas and an open pod in front of it. */
export function drawCover(ctx, w, h) {
  ctx.fillStyle = '#e3e3c6';
  ctx.fillRect(0, 0, w, h);
  const rx = Math.min(w * 0.25, h * 0.34);
  const bowl = { x: w * 0.5, y: h * 0.3, rx, ry: rx * 0.46, deep: rx * 0.72 };
  drawBowl(ctx, bowl, () => { for (let i = 0; i < 64; i++) { const p = placeInside(bowl, i); drawPea(ctx, 'pea', p.x, p.y, rx * 0.085); } });
  const len = Math.min(w * 0.62, h * 1.1), half = len * 0.085;
  const pod = { kind: 'pea', bend: 0.07, seam: [0, 1], open: true, peas: Array(7).fill(0) };
  ctx.save();
  ctx.translate((w - len) / 2, h * 0.82);
  ctx.rotate(-0.05);
  drawPod(ctx, pod, len, half, 1, () => {
    for (let i = 0; i < 7; i++) if (i !== 5) { const u = spot(pod, i); drawPea(ctx, 'pea', u * len, bendAt(pod, u, len), half * 0.62); }
  });
  ctx.restore();
  drawPea(ctx, 'pea', w * 0.5 + len * 0.44, h * 0.68, half * 0.62);
}

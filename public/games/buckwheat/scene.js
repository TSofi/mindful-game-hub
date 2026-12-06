// The table and everything on it that is not a grain: bowl, basket, hen. Flat shapes, few colors: the grains are the color.

const TAU = Math.PI * 2;

/** Where things stand. The wide layout starts at 800 px. */
export function layout(W, H, count) {
  const wide = W >= 800;
  let bowl, basket, area;
  if (wide) {
    const rx = Math.min(W * 0.105, H * 0.24, 170);
    const y = H * 0.5;
    bowl = { x: rx + W * 0.03, y, rx, ry: rx * 0.46, deep: rx * 0.72 };
    basket = { x: W - rx - W * 0.03, y, rx, ry: rx * 0.46, deep: rx * 0.78 };
    const side = rx * 2 + W * 0.03 + 78;
    area = { x: side, y: 40, w: W - side * 2, h: H - 84 };
  } else {
    const rx = Math.min(W * 0.2, H * 0.15, 112);
    const y = H - rx * 1.12 - 34;
    bowl = { x: W * 0.25, y, rx, ry: rx * 0.46, deep: rx * 0.72 };
    basket = { x: W * 0.75, y, rx, ry: rx * 0.46, deep: rx * 0.78 };
    area = { x: 30, y: 34, w: W - 60, h: Math.max(60, y - bowl.ry - 68 - 34) };
  }
  const crowd = Math.max(0.6, Math.min(1, Math.sqrt(36 / count)));
  const scale = Math.max(0.8, Math.min(2.3, Math.sqrt(area.w * area.h) / 285)) * crowd;
  return { W, H, wide, bowl, basket, area, scale };
}

/** Distance in pixels from a point to the rim (0 inside). */
export function rimDistance(b, x, y) {
  const dx = x - b.x, dy = y - b.y;
  const k = Math.hypot(dx / b.rx, dy / b.ry);
  if (k <= 1) return 0;
  // The front wall also counts: a grain laid on the bowl is in the bowl.
  if (dy > 0 && dy < b.deep && Math.abs(dx) < b.rx * (1 - 0.35 * dy / b.deep)) return 0;
  return Math.hypot(dx, dy) * (1 - 1 / k);
}

/** A steady place for a grain inside a bowl, made from its number. */
export function placeInside(b, id) {
  const mix = k => { const v = Math.sin((id + 1) * k) * 43758.5453; return v - Math.floor(v); };
  const a = mix(12.9898) * TAU, r = Math.sqrt(mix(78.233)) * 0.7;
  return { x: b.x + Math.cos(a) * b.rx * r, y: b.y + b.ry * 0.12 + Math.sin(a) * b.ry * r };
}

export function drawTable(ctx, { W, H }) {
  ctx.fillStyle = '#eceef0';
  ctx.fillRect(0, 0, W, H);
}

function shadow(ctx, b) {
  ctx.fillStyle = 'rgba(22,25,29,0.07)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + b.deep + b.ry * 0.24, b.rx * 0.74, b.ry * 0.36, 0, 0, TAU);
  ctx.fill();
}

function wall(ctx, b, foot) {
  ctx.beginPath();
  ctx.moveTo(b.x - b.rx, b.y);
  ctx.bezierCurveTo(b.x - b.rx * 0.98, b.y + b.deep * 0.65, b.x - b.rx * foot, b.y + b.deep, b.x - b.rx * foot * 0.9, b.y + b.deep + b.ry * 0.12);
  ctx.quadraticCurveTo(b.x, b.y + b.deep + b.ry * 0.5, b.x + b.rx * foot * 0.9, b.y + b.deep + b.ry * 0.12);
  ctx.bezierCurveTo(b.x + b.rx * foot, b.y + b.deep, b.x + b.rx * 0.98, b.y + b.deep * 0.65, b.x + b.rx, b.y);
  ctx.closePath();
}

const ring = (ctx, b, k = 1) => { ctx.beginPath(); ctx.ellipse(b.x, b.y, b.rx * k, b.ry * k, 0, 0, TAU); };

function vessel(ctx, b, foot, colors, contents) {
  shadow(ctx, b);
  wall(ctx, b, foot); ctx.fillStyle = colors.wall; ctx.fill();
  ring(ctx, b); ctx.fillStyle = colors.rim; ctx.fill();
  ring(ctx, b, 0.94); ctx.fillStyle = colors.inside; ctx.fill();
  contents();
}

/** A plain white bowl. */
export const drawBowl = (ctx, b, contents) => vessel(ctx, b, 0.5, { wall: '#d9dee3', rim: '#ffffff', inside: '#f4f6f7' }, contents);

/** A plain dark basket with a thin handle. */
export function drawBasket(ctx, b, contents) {
  ctx.strokeStyle = '#59646f';
  ctx.lineWidth = Math.max(2, b.rx * 0.03);
  ctx.beginPath();
  ctx.moveTo(b.x - b.rx * 0.97, b.y);
  ctx.bezierCurveTo(b.x - b.rx * 0.85, b.y - b.rx * 0.95, b.x + b.rx * 0.85, b.y - b.rx * 0.95, b.x + b.rx * 0.97, b.y);
  ctx.stroke();
  vessel(ctx, b, 0.72, { wall: '#59646f', rim: '#74808c', inside: '#c3cbd3' }, contents);
}

/** How far the candle shines. */
export const darkFrom = L => Math.max(120, Math.min(L.W, L.H) * 0.3);

/** Evening: everything far from the light is dark, but the shapes can still be guessed. */
export function drawDark(ctx, L, light) {
  const r = darkFrom(L);
  const g = ctx.createRadialGradient(light.x, light.y, r * 0.6, light.x, light.y, r * 1.35);
  g.addColorStop(0, 'rgba(20,24,30,0)'); g.addColorStop(1, 'rgba(20,24,30,0.88)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, L.W, L.H);
}

/** One gust: thin curls that cross the table. t goes from 0 to 1. */
export function drawWind(ctx, L, { t, dir }) {
  ctx.save();
  if (dir < 0) { ctx.translate(L.W, 0); ctx.scale(-1, 1); }
  ctx.strokeStyle = `rgba(89,100,111,${0.5 * Math.sin(t * Math.PI)})`;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  const len = L.W * 0.2;
  for (let i = 0; i < 5; i++) {
    const x = L.W * (t * 1.2 - 0.25 + (i * 0.37 % 0.5)), y = L.area.y + L.area.h * (0.1 + i * 0.2);
    ctx.beginPath();
    ctx.moveTo(x - len, y);
    ctx.bezierCurveTo(x - len * 0.6, y - 16, x - len * 0.3, y + 16, x, y);
    if (i % 2) ctx.arc(x, y - 10, 10, Math.PI / 2, -Math.PI * 0.8, true);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * The hen. x, y is the ground under her, size is her height, dir is 1 (looks right) or -1.
 * step: walking phase; peck: 0 (head up) to 1 (beak on the ground).
 */
export function drawHen(ctx, { x, y, size, dir, step = 0, peck = 0 }) {
  const u = size / 100;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(22,25,29,0.07)';
  ctx.beginPath(); ctx.ellipse(0, 0, 36 * u, 6 * u, 0, 0, TAU); ctx.fill();
  ctx.scale(dir * u, u);
  ctx.lineCap = ctx.lineJoin = 'round';

  ctx.strokeStyle = '#c98a2b';
  ctx.lineWidth = 3.2;
  for (const side of [0, Math.PI]) {
    const swing = Math.sin(step + side) * 10, lift = Math.max(0, Math.cos(step + side)) * 6 * (step ? 1 : 0);
    const fx = swing + (side ? 5 : -4), fy = -lift;
    ctx.beginPath();
    ctx.moveTo(side ? 4 : -4, -27); ctx.lineTo(fx - 2, fy - 2);
    ctx.lineTo(fx + 8, fy); ctx.moveTo(fx - 2, fy - 2); ctx.lineTo(fx + 5, fy - 4); ctx.moveTo(fx - 2, fy - 2); ctx.lineTo(fx - 7, fy);
    ctx.stroke();
  }

  ctx.translate(0, -27 + Math.abs(Math.sin(step)) * -2);
  ctx.rotate(peck * 0.42);
  // tail
  for (const [tx, ty, c] of [[-44, -34, '#1b1f24'], [-49, -24, '#3b424a'], [-46, -14, '#1b1f24']]) {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.moveTo(-18, -22); ctx.quadraticCurveTo(-34, ty - 14, tx, ty); ctx.quadraticCurveTo(-32, ty + 8, -16, -6); ctx.fill();
  }
  // body
  ctx.fillStyle = '#2b3036';
  ctx.beginPath();
  ctx.moveTo(-30, -20);
  ctx.bezierCurveTo(-28, 6, 18, 12, 28, -10);
  ctx.bezierCurveTo(32, -22, 27, -32, 20, -36);
  ctx.bezierCurveTo(8, -24, -10, -30, -30, -20);
  ctx.fill();
  // wing
  ctx.fillStyle = '#454d56';
  ctx.beginPath(); ctx.moveTo(10, -20); ctx.bezierCurveTo(8, -2, -14, 2, -27, -9); ctx.bezierCurveTo(-16, -11, -10, -26, 10, -20); ctx.fill();
  // neck and head
  ctx.translate(20, -24);
  ctx.rotate(peck * 1.25);
  ctx.fillStyle = '#2b3036';
  ctx.beginPath(); ctx.moveTo(-12, 4); ctx.bezierCurveTo(-8, -14, -4, -26, 2, -31); ctx.lineTo(14, -26); ctx.bezierCurveTo(12, -14, 12, 2, 7, 13); ctx.fill();
  ctx.fillStyle = '#d0614f';
  ctx.beginPath();
  ctx.moveTo(-2, -36); ctx.quadraticCurveTo(-5, -46, 1, -45); ctx.quadraticCurveTo(3, -52, 7, -46); ctx.quadraticCurveTo(12, -50, 13, -42); ctx.lineTo(13, -36); ctx.fill();
  ctx.beginPath(); ctx.ellipse(13, -22, 3, 5.5, 0.1, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2b3036';
  ctx.beginPath(); ctx.arc(7, -32, 9, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e0a53a';
  ctx.beginPath(); ctx.moveTo(14.5, -36); ctx.lineTo(25, -30); ctx.lineTo(14.5, -27.5); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(10, -34, 1.9, 0, TAU); ctx.fill();
  ctx.restore();
}

/** A small white-pink buckwheat petal for the "ten in a row" moment. */
export function drawFlowerPetal(ctx, p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.a);
  ctx.scale(1, 0.45 + 0.4 * Math.abs(Math.sin(p.a * 1.7)));
  ctx.globalAlpha = Math.min(1, p.life * 2);
  ctx.beginPath();
  ctx.moveTo(0, p.s);
  ctx.bezierCurveTo(p.s, p.s * 0.2, p.s * 0.7, -p.s, 0, -p.s * 0.8);
  ctx.bezierCurveTo(-p.s * 0.7, -p.s, -p.s, p.s * 0.2, 0, p.s);
  ctx.fillStyle = p.c;
  ctx.fill();
  ctx.strokeStyle = 'rgba(89,97,106,0.35)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();
}

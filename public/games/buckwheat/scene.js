// The table and everything on it that is not a grain: bowl, basket, hen. A plain cloth with one fine row of stitches.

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

function noise(seed) {
  let n = seed;
  return () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
}

/** Light cloth with a quiet weave and one fine row of cross stitches along the top. */
export function drawTable(ctx, { W, H, wide }) {
  ctx.fillStyle = '#f5edde';
  ctx.fillRect(0, 0, W, H);
  const rnd = noise(77);
  ctx.lineWidth = 1;
  for (let x = 0.5; x < W; x += 3) {
    ctx.strokeStyle = `rgba(150,118,72,${0.015 + rnd() * 0.03})`;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 0.5; y < H; y += 3) {
    ctx.strokeStyle = `rgba(255,252,242,${0.05 + rnd() * 0.15})`;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  const s = wide ? 2.5 : 2, step = s * 12, n = Math.ceil(W / step) + 1, x0 = (W - n * step) / 2;
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * step, y = 8 + s * 2;
    ctx.fillStyle = '#a5563f';
    for (const [q, r] of [[0, -2], [-1, -1], [1, -1], [-2, 0], [2, 0], [-1, 1], [1, 1], [0, 2]]) ctx.fillRect(x + q * s, y + r * s, s - 0.5, s - 0.5);
    ctx.fillStyle = '#35607d';
    ctx.fillRect(x, y, s - 0.5, s - 0.5);
    ctx.fillRect(x + 6 * s, y, s - 0.5, s - 0.5);
  }
}

function shadow(ctx, b) {
  ctx.fillStyle = 'rgba(74,46,20,0.12)';
  ctx.beginPath();
  ctx.ellipse(b.x + b.rx * 0.05, b.y + b.deep + b.ry * 0.22, b.rx * 0.82, b.ry * 0.45, 0, 0, TAU);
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

/** Glazed blue clay bowl with a white brush pattern. */
export function drawBowl(ctx, b, contents) {
  shadow(ctx, b);
  ctx.save();
  wall(ctx, b, 0.5);
  const g = ctx.createLinearGradient(b.x - b.rx, 0, b.x + b.rx, 0);
  g.addColorStop(0, '#3d617c'); g.addColorStop(0.35, '#4f7a98'); g.addColorStop(1, '#233d52');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = 'rgba(241,231,211,0.8)';
  ctx.lineWidth = Math.max(1.2, b.rx * 0.02);
  for (const d of [0.24, 0.62]) {
    ctx.beginPath(); ctx.ellipse(b.x, b.y + b.deep * d, b.rx, b.ry * 0.98, 0, 0, Math.PI); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(241,231,211,0.88)';
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.1 + i * 0.1);
    ctx.save();
    ctx.translate(b.x + Math.cos(a) * b.rx * 0.93, b.y + b.deep * 0.43 + Math.sin(a) * b.ry * 0.98);
    ctx.scale(Math.max(0.3, Math.sin(a)), 1);
    for (let p = 0; p < 5; p++) {
      ctx.beginPath();
      ctx.arc(Math.cos(p * TAU / 5 - 1.57) * b.rx * 0.045, Math.sin(p * TAU / 5 - 1.57) * b.rx * 0.045, b.rx * 0.026, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
  ring(ctx, b); ctx.fillStyle = '#6d94ae'; ctx.fill();
  ring(ctx, b, 0.93);
  const inside = ctx.createLinearGradient(0, b.y - b.ry, 0, b.y + b.ry);
  inside.addColorStop(0, '#cfc6b2'); inside.addColorStop(1, '#f4ecdb');
  ctx.fillStyle = inside;
  ctx.fill();
  contents();
}

/** Straw basket with a handle. */
export function drawBasket(ctx, b, contents) {
  shadow(ctx, b);
  ctx.lineCap = 'round';
  const handle = (width, color) => {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(b.x - b.rx * 0.95, b.y);
    ctx.bezierCurveTo(b.x - b.rx * 0.85, b.y - b.rx * 0.95, b.x + b.rx * 0.85, b.y - b.rx * 0.95, b.x + b.rx * 0.95, b.y);
    ctx.stroke();
  };
  handle(b.rx * 0.085, '#7a5226');
  handle(b.rx * 0.045, '#c1914f');
  ctx.save();
  wall(ctx, b, 0.72);
  ctx.fillStyle = '#8a5f2d';
  ctx.fill();
  ctx.clip();
  const rows = 7, cols = 15, h = b.deep / rows;
  for (let r = 0; r <= rows + 2; r++) {
    for (let c = 0; c < cols; c++) {
      const a = Math.PI * (c + 0.5 + (r % 2 ? 0.5 : 0)) / cols;
      const narrow = 1 - 0.2 * (r / rows) ** 2;
      const x = b.x - Math.cos(a) * b.rx * narrow;
      const y = b.y + Math.sin(a) * b.ry * 0.98 + r * h;
      const light = 60 + Math.sin(a + 0.5) * 8 - r * 1.6;
      ctx.fillStyle = `hsl(35 46% ${light}%)`;
      ctx.beginPath();
      ctx.ellipse(x, y, Math.max(2, Math.sin(a) * b.rx * 0.115), h * 0.44, -Math.cos(a) * 0.4, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
  ring(ctx, b); ctx.fillStyle = '#b58645'; ctx.fill();
  ctx.lineWidth = Math.max(1, b.rx * 0.018);
  ctx.strokeStyle = '#7a5226';
  for (let i = 0; i < 44; i++) {
    const a = i / 44 * TAU;
    ctx.beginPath();
    ctx.moveTo(b.x + Math.cos(a) * b.rx, b.y + Math.sin(a) * b.ry);
    ctx.lineTo(b.x + Math.cos(a + 0.1) * b.rx * 0.91, b.y + Math.sin(a + 0.1) * b.ry * 0.91);
    ctx.stroke();
  }
  ring(ctx, b, 0.9);
  const inside = ctx.createLinearGradient(0, b.y - b.ry, 0, b.y + b.ry);
  inside.addColorStop(0, '#b99c6c'); inside.addColorStop(1, '#e3cfa4');
  ctx.fillStyle = inside;
  ctx.fill();
  contents();
}

/** How far the candle shines. */
export const darkFrom = L => Math.max(120, Math.min(L.W, L.H) * 0.3);

/** Evening: everything far from the light is dark, but the shapes can still be guessed. */
export function drawDark(ctx, L, light) {
  const r = darkFrom(L);
  const g = ctx.createRadialGradient(light.x, light.y, r * 0.6, light.x, light.y, r * 1.35);
  g.addColorStop(0, 'rgba(30,20,14,0)'); g.addColorStop(1, 'rgba(30,20,14,0.88)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, L.W, L.H);
}

/** One gust: thin curls that cross the table. t goes from 0 to 1. */
export function drawWind(ctx, L, { t, dir }) {
  ctx.save();
  if (dir < 0) { ctx.translate(L.W, 0); ctx.scale(-1, 1); }
  ctx.strokeStyle = `rgba(79,122,152,${0.5 * Math.sin(t * Math.PI)})`;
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

const HENS = {
  brown: { tail: ['#4a2413', '#6b3419'], body: '#a4552a', neck: '#b9683a', wing: '#7c3c1c', lines: '#c98554', dots: '#e9c795', eye: '#1f120a', glint: '#fff6e5' },
  black: { tail: ['#1d1a1a', '#3d3a3b'], body: '#2e2a2a', neck: '#383334', wing: '#4b4648', lines: '#7b7476', dots: '#8f8788', eye: '#f7e8c8', glint: '#1d1a1a' },
};

/**
 * A hen, brown or black. x, y is the ground under her, size is her height, dir is 1 (looks right) or -1.
 * step: walking phase; peck: 0 (head up) to 1 (beak on the ground).
 */
export function drawHen(ctx, { x, y, size, dir, step = 0, peck = 0, look = 'brown' }) {
  const c = HENS[look];
  const u = size / 100;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(74,46,20,0.16)';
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
  for (const [tx, ty, n] of [[-44, -34, 0], [-49, -24, 1], [-46, -14, 0]]) {
    ctx.fillStyle = c.tail[n];
    ctx.beginPath(); ctx.moveTo(-18, -22); ctx.quadraticCurveTo(-34, ty - 14, tx, ty); ctx.quadraticCurveTo(-32, ty + 8, -16, -6); ctx.fill();
  }
  // body
  ctx.fillStyle = c.body;
  ctx.beginPath();
  ctx.moveTo(-30, -20);
  ctx.bezierCurveTo(-28, 6, 18, 12, 28, -10);
  ctx.bezierCurveTo(32, -22, 27, -32, 20, -36);
  ctx.bezierCurveTo(8, -24, -10, -30, -30, -20);
  ctx.fill();
  // speckles
  ctx.fillStyle = c.dots;
  for (const [sx, sy] of [[16, -14], [20, -22], [12, -5], [21, -8], [5, -1]]) {
    ctx.beginPath(); ctx.ellipse(sx, sy, 2.1, 1.2, 0.6, 0, TAU); ctx.fill();
  }
  // wing
  ctx.fillStyle = c.wing;
  ctx.beginPath(); ctx.moveTo(10, -20); ctx.bezierCurveTo(8, -2, -14, 2, -27, -9); ctx.bezierCurveTo(-16, -11, -10, -26, 10, -20); ctx.fill();
  ctx.strokeStyle = c.lines; ctx.lineWidth = 1.4;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(4 - i * 7, -15 + i * 2); ctx.quadraticCurveTo(0 - i * 7, -7 + i, -8 - i * 6, -6 + i * 0.5); ctx.stroke(); }
  // neck and head
  ctx.translate(20, -24);
  ctx.rotate(peck * 1.25);
  ctx.fillStyle = c.neck;
  ctx.beginPath(); ctx.moveTo(-12, 4); ctx.bezierCurveTo(-8, -14, -4, -26, 2, -31); ctx.lineTo(14, -26); ctx.bezierCurveTo(12, -14, 12, 2, 7, 13); ctx.fill();
  ctx.fillStyle = '#c23a30';
  ctx.beginPath();
  ctx.moveTo(-2, -36); ctx.quadraticCurveTo(-5, -46, 1, -45); ctx.quadraticCurveTo(3, -52, 7, -46); ctx.quadraticCurveTo(12, -50, 13, -42); ctx.lineTo(13, -36); ctx.fill();
  ctx.beginPath(); ctx.ellipse(13, -22, 3, 5.5, 0.1, 0, TAU); ctx.fill();
  ctx.fillStyle = c.neck;
  ctx.beginPath(); ctx.arc(7, -32, 9, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e0a53a';
  ctx.beginPath(); ctx.moveTo(14.5, -36); ctx.lineTo(25, -30); ctx.lineTo(14.5, -27.5); ctx.fill();
  ctx.fillStyle = c.eye;
  ctx.beginPath(); ctx.arc(10, -34, 1.9, 0, TAU); ctx.fill();
  ctx.fillStyle = c.glint;
  ctx.beginPath(); ctx.arc(10.6, -34.6, 0.6, 0, TAU); ctx.fill();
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
  ctx.strokeStyle = 'rgba(150,100,80,0.4)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();
}

// Pods, peas and beans. A pod lies along x from 0 to len; its thickness is 2 * half.
import { spot } from './logic.js';

const TAU = Math.PI * 2;

const PODS = {
  pea:    { skin: '#7d9f45', dark: '#587832', light: '#a5c168', inside: '#d3dfa0', stem: '#5f7d37' },
  bean:   { skin: '#d8bd6e', dark: '#a98a3f', light: '#eddb9f', inside: '#f4ebc9', stem: '#8d7a3a' },
  purple: { skin: '#6d4a72', dark: '#492f50', light: '#936b97', inside: '#cfdba4', stem: '#66803c' },
};
const PEAS = { pea: ['#b9d46f', '#86ab3f', '#5c7e28'], purple: ['#c9d98a', '#9ab257', '#6c8437'] };

/** Thickness at u (0 to 1): pointed at the ends, full in the middle. */
const body = u => Math.sin(Math.PI * Math.max(0, Math.min(1, u))) ** 0.55;
export const bendAt = (pod, u, len) => pod.bend * len * 4 * u * (1 - u);

function outline(ctx, pod, len, size, a = 0, b = 1) {
  const n = 36;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) { const u = a + (b - a) * i / n; ctx.lineTo(u * len, bendAt(pod, u, len) - size(u)); }
  for (let i = n; i >= 0; i--) { const u = a + (b - a) * i / n; ctx.lineTo(u * len, bendAt(pod, u, len) + size(u)); }
  ctx.closePath();
}

export function drawPea(ctx, kind, x, y, r, id = 0) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'bean') {
    ctx.rotate((id * 2.4) % 0.7 - 0.35);
    const g = ctx.createRadialGradient(-r * 0.4, -r * 0.4, 0, 0, 0, r * 1.5);
    g.addColorStop(0, '#f7e9dc'); g.addColorStop(1, '#d9b9a2');
    ctx.fillStyle = g;
    const shape = () => {
      ctx.beginPath();
      ctx.moveTo(-r * 1.25, 0);
      ctx.bezierCurveTo(-r * 1.3, -r * 1.05, r * 1.3, -r * 1.05, r * 1.25, 0);
      ctx.bezierCurveTo(r * 1.2, r * 0.95, r * 0.5, r * 0.8, 0, r * 0.6);
      ctx.bezierCurveTo(-r * 0.5, r * 0.8, -r * 1.2, r * 0.95, -r * 1.25, 0);
    };
    shape();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#8c3b44';
    for (let i = 0; i < 7; i++) {
      const a = id * 1.7 + i * 2.4, d = r * (0.2 + (i * 0.37 + id * 0.13) % 0.9);
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * d * 1.1, Math.sin(a) * d * 0.7, r * 0.2, r * 0.1, a, 0, TAU); ctx.fill();
    }
    ctx.restore();
    shape();
    ctx.strokeStyle = 'rgba(110,60,45,0.45)';
  } else {
    const [light, main, dark] = PEAS[kind];
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.05, 0, 0, r * 1.05);
    g.addColorStop(0, light); g.addColorStop(0.6, main); g.addColorStop(1, dark);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(60,85,25,0.35)';
  }
  ctx.lineWidth = Math.max(0.6, r * 0.06);
  ctx.stroke();
  ctx.restore();
}

function drawStem(ctx, c, half) {
  ctx.strokeStyle = c.stem;
  ctx.lineCap = 'round';
  ctx.lineWidth = half * 0.22;
  ctx.beginPath(); ctx.moveTo(2, 0); ctx.quadraticCurveTo(-half * 0.6, -half * 0.1, -half * 0.95, -half * 0.5); ctx.stroke();
}
function drawCap(ctx, c, half) {
  ctx.fillStyle = c.stem;
  for (const a of [-0.55, 0, 0.55]) { ctx.beginPath(); ctx.ellipse(half * 0.2, a * half * 0.35, half * 0.36, half * 0.12, a, 0, TAU); ctx.fill(); }
}

/**
 * A pod with its left end at 0, 0. wide: how far the halves are apart after it opened, 0 to 1.
 * peas: draws the peas that are still inside.
 */
export function drawPod(ctx, pod, len, half, wide, peas = () => {}) {
  const c = PODS[pod.kind], full = u => half * body(u) * (1 + wide * 0.2);
  const places = pod.peas.map((_, i) => spot(pod, i));
  ctx.save();
  ctx.save();
  ctx.translate(half * 0.08, half * 0.28);
  outline(ctx, pod, len, full);
  ctx.fillStyle = 'rgba(74,46,20,0.13)';
  ctx.fill();
  ctx.restore();
  drawStem(ctx, c, half);

  const top = Math.min(0, pod.bend * len), low = Math.max(0, pod.bend * len);
  const g = ctx.createLinearGradient(0, top - half, 0, low + half);
  g.addColorStop(0, c.light); g.addColorStop(0.45, c.skin); g.addColorStop(1, c.dark);
  outline(ctx, pod, len, full);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = c.dark;
  ctx.lineWidth = 1;
  ctx.stroke();
  drawCap(ctx, c, half);

  // Soft bumps where the peas are, while the pod is closed
  if (!pod.open) {
    for (const u of places) {
      const x = u * len, y = bendAt(pod, u, len);
      const b = ctx.createRadialGradient(x - half * 0.15, y - half * 0.25, 0, x, y, half * 0.66);
      b.addColorStop(0, 'rgba(255,255,230,0.3)'); b.addColorStop(1, 'rgba(255,255,230,0)');
      ctx.fillStyle = b;
      ctx.beginPath(); ctx.arc(x, y, half * 0.66, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = c.dark;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = Math.max(0.7, half * 0.05);
    ctx.beginPath();
    for (let i = 1; i < 36; i++) ctx.lineTo(i / 36 * len, bendAt(pod, i / 36, len));
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // The opening: narrow at its ends, wider in the middle
  if (pod.seam && pod.seam[1] > pod.seam[0]) {
    const [a, b] = pod.seam, gap = 0.5 + wide * 0.34;
    const hole = u => full(u) * gap * Math.max(0, Math.min(1, Math.min(u - a, b - u) * 9 + (pod.open ? 0.3 : 0)));
    outline(ctx, pod, len, hole, a, b);
    ctx.fillStyle = c.inside;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(70,80,20,0.12)';
    for (const u of places) { ctx.beginPath(); ctx.ellipse(u * len, bendAt(pod, u, len) + half * 0.06, half * 0.42, half * 0.36, 0, 0, TAU); ctx.fill(); }
    peas();
    ctx.restore();
    outline(ctx, pod, len, hole, a, b);
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = Math.max(0.7, half * 0.04);
    ctx.stroke();
  }
  ctx.restore();
}

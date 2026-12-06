import { calmMotion, fitCanvas } from './dom.js';

const TAU = Math.PI * 2;

/** A buckwheat field in the wind, with a ladybug on one stem. Returns stop(). */
export function growField(canvas) {
  let ctx, W, H, plants = [], bug, raf = 0, last = 0;

  function plant(x, depth) {
    const size = 0.55 + depth * 0.65;
    return {
      x, depth, size, height: H * (0.2 + depth * 0.2) * (0.8 + Math.random() * 0.4), y: H * (0.8 + depth * 0.12),
      soft: 0.8 + Math.random() * 0.5, phase: Math.random() * TAU, bend: (Math.random() - 0.5) * 0.16,
      leaves: Array.from({ length: 3 }, (_, i) => ({ at: 0.28 + i * 0.2 + Math.random() * 0.08, side: i % 2 ? 1 : -1, s: (15 - i * 3) * size })),
      heads: Array.from({ length: 3 }, (_, i) => ({
        at: 1 - i * 0.13, side: [0, 1, -1][i],
        dots: Array.from({ length: 13 }, () => {
          const a = Math.random() * TAU, r = Math.sqrt(Math.random()), c = Math.random();
          return { x: Math.cos(a) * r * 12, y: Math.sin(a) * r * 8 - 3, r: 2.3 + Math.random() * 1.5, c: c < 0.14 ? '#7a4319' : c < 0.7 ? '#fff8ef' : '#f0bfbb' };
        }),
      })),
    };
  }

  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    ctx = fitCanvas(canvas, W, H);
    const n = Math.round(Math.max(26, Math.min(80, W / 15)));
    plants = Array.from({ length: n }, (_, i) => plant((i + Math.random()) / n * (W + 60) - 30, Math.random()));
    plants.sort((a, b) => a.depth - b.depth);
    // The ladybug lives on a near plant, right of the middle; that plant is drawn last.
    const host = plants.slice(-Math.ceil(n / 4)).reduce((a, b) => (Math.abs(b.x - W * 0.66) < Math.abs(a.x - W * 0.66) ? b : a));
    plants.push(plants.splice(plants.indexOf(host), 1)[0]);
    bug = { host, at: 0.2, dir: 1, wait: 0, steps: 0 };
    draw(0);
  }

  // Gusts travel over the field from left to right and never repeat exactly.
  const wind = (x, t) => 0.1 + 0.1 * Math.sin(t * 0.7 - x * 0.004)
    + 0.09 * Math.sin(t * 1.13 - x * 0.0071 + 2) * Math.sin(t * 0.21 + 1) + 0.03 * Math.sin(t * 2.3 - x * 0.02);

  const stemPoint = (p, k) => ({ x: p.x + p.lean * p.height * k * k, y: p.y - p.height * k * (1 - 0.18 * Math.abs(p.lean) * k) });

  function drawLand() {
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.75);
    sky.addColorStop(0, '#efdcb8');
    sky.addColorStop(1, '#f8eedb');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const hill = (y, amp, shift, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W + 20; x += 20) ctx.lineTo(x, H * y + Math.sin(x / Math.max(W, 700) * 5 + shift) * H * amp);
      ctx.lineTo(W + 20, H);
      ctx.fill();
    };
    hill(0.6, 0.022, 0.6, '#dcc398');
    hill(0.655, 0.018, 2.4, '#d3a38c');
    hill(0.71, 0.012, 4.2, '#b9785f');
    hill(0.78, 0.008, 1.2, '#6d4126');
    hill(0.86, 0.006, 3.1, '#4b2a17');
    ctx.strokeStyle = 'rgba(30,14,6,0.35)';
    ctx.lineWidth = 2;
    for (let i = -14; i <= 14; i++) {
      ctx.beginPath(); ctx.moveTo(W / 2 + i * W * 0.05, H * 0.8); ctx.lineTo(W / 2 + i * W * 0.13, H); ctx.stroke();
    }
  }

  function drawPlant(p, t) {
    p.lean = p.bend + wind(p.x, t) * p.soft + Math.sin(t * 1.9 + p.phase) * 0.012;
    ctx.strokeStyle = p.depth > 0.5 ? '#a8322d' : '#a9503f';
    ctx.lineWidth = 2.6 * p.size;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    for (let i = 1; i <= 6; i++) { const q = stemPoint(p, i / 6); ctx.lineTo(q.x, q.y); }
    ctx.stroke();
    for (const l of p.leaves) {
      const q = stemPoint(p, l.at);
      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.rotate(l.side * 1.05 + p.lean * 0.8);
      ctx.scale(l.s, l.s);
      ctx.fillStyle = p.depth > 0.5 ? '#5e6b35' : '#7c8049';
      ctx.beginPath();
      ctx.moveTo(0, -0.1);
      ctx.bezierCurveTo(-0.5, 0.35, -0.95, -0.1, -0.6, -0.6);
      ctx.quadraticCurveTo(-0.3, -1.1, 0, -1.7);
      ctx.quadraticCurveTo(0.3, -1.1, 0.6, -0.6);
      ctx.bezierCurveTo(0.95, -0.1, 0.5, 0.35, 0, -0.1);
      ctx.fill();
      ctx.restore();
    }
    for (const h of p.heads) {
      const q = stemPoint(p, h.at), s = p.size;
      const x = q.x + h.side * 17 * s + p.lean * 8, y = q.y - (h.side ? 9 * s : 0);
      if (h.side) { ctx.lineWidth = 1.4 * s; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(x, y); ctx.stroke(); }
      for (const d of h.dots) { ctx.fillStyle = d.c; ctx.beginPath(); ctx.arc(x + d.x * s, y + d.y * s, d.r * s, 0, TAU); ctx.fill(); }
    }
  }

  function drawBug() {
    const q = stemPoint(bug.host, bug.at), r = stemPoint(bug.host, bug.at + 0.02);
    ctx.save();
    ctx.translate(q.x + 2, q.y);
    ctx.rotate(Math.atan2(r.y - q.y, r.x - q.x) + (bug.dir < 0 ? Math.PI : 0));
    ctx.strokeStyle = '#1d100a';
    ctx.lineWidth = 1.3;
    for (const i of [-1, 0, 1]) {
      const w = Math.sin(bug.steps + i * 2) * 2;
      ctx.beginPath(); ctx.moveTo(i * 4 + w, -9); ctx.lineTo(i * 4, 0); ctx.lineTo(i * 4 - w, 9); ctx.stroke();
    }
    ctx.fillStyle = '#1d100a';
    ctx.beginPath(); ctx.arc(7.5, 0, 4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d02b25';
    ctx.beginPath(); ctx.ellipse(0, 0, 8.5, 7, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-8.5, 0); ctx.stroke();
    ctx.fillStyle = '#1d100a';
    for (const [x, y] of [[3, 3.4], [3, -3.4], [-3.4, 3.2], [-3.4, -3.2]]) { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, TAU); ctx.fill(); }
    ctx.restore();
  }

  function draw(t) { drawLand(); for (const p of plants) drawPlant(p, t); drawBug(); }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < 30 || !ctx) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (bug.wait > 0) bug.wait -= dt;
    else {
      bug.at += bug.dir * dt * 0.035;
      bug.steps += dt * 14;
      if (bug.at > 0.82) bug.dir = -1;
      if (bug.at < 0.12) bug.dir = 1;
      if (Math.random() < dt * 0.25) bug.wait = 0.6 + Math.random() * 3;
    }
    draw(now / 1000);
  }

  const watcher = new ResizeObserver(resize);
  watcher.observe(canvas);
  if (!calmMotion()) raf = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(raf); watcher.disconnect(); };
}

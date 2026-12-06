// Grain pictures. Every grain is a little uneven in its own way, made from its number, so it always looks the same.

const LOOKS = {
  good:     { color: '#9a6424' },
  light:    { color: '#b47f36' },
  large:    { color: '#8a571d' },
  dark:     { color: '#2b211b' },
  pale:     { color: '#cdc49c', wrinkled: true },
  spotted:  { color: '#9a6424', hole: true },
  deformed: { color: '#9a6424', broken: true },
  moldy:    { color: '#737a62' },
};

const uneven = id => k => { const v = Math.sin((id + 1) * 91.7 + k * 47.3) * 24634.6345; return v - Math.floor(v); };

function lighten(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, (n >> 16) + Math.round(255 * amount));
  const g = Math.min(255, ((n >> 8) & 0xff) + Math.round(255 * amount));
  const b = Math.min(255, (n & 0xff) + Math.round(255 * amount));
  return '#' + [r,g,b].map(v => v.toString(16).padStart(2,'0')).join('');
}
function darken(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, (n >> 16) - Math.round(255 * amount));
  const g = Math.max(0, ((n >> 8) & 0xff) - Math.round(255 * amount));
  const b = Math.max(0, (n & 0xff) - Math.round(255 * amount));
  return '#' + [r,g,b].map(v => v.toString(16).padStart(2,'0')).join('');
}

export function grainPainter(ctx) {
/** A plump seed: three round corners and full sides. */
function seedShape(pts) {
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  pts.forEach((p, i) => {
    const before = pts[(i + 2) % 3], after = pts[(i + 1) % 3];
    const from = mix(p, before, 0.36), to = mix(p, after, 0.36), end = mix(after, p, 0.36), middle = mix(p, after, 0.5);
    if (i === 0) ctx.moveTo(...from);
    ctx.quadraticCurveTo(...p, ...to);
    ctx.quadraticCurveTo(middle[0] * 1.14, middle[1] * 1.14, ...end);
  });
  ctx.closePath();
}

function drawSeed(g, x, y, s, lifted) {
  const look = LOOKS[g.kind], rnd = uneven(g.id), color = look.color;
  const pts = [0, 1, 2].map(i => {
    const a = i / 3 * Math.PI * 2 - Math.PI / 2 + (rnd(i) - 0.5) * 0.18, r = s * (1.08 + rnd(i + 3) * 0.16);
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const top = [(rnd(6) - 0.5) * s * 0.22, (rnd(7) - 0.5) * s * 0.22];
  ctx.save();
  ctx.translate(x, y);

  // Shadow on the table, always to the same side
  ctx.fillStyle = lifted ? 'rgba(74,46,20,0.14)' : 'rgba(74,46,20,0.13)';
  ctx.save();
  ctx.translate(s * (lifted ? 0.3 : 0.09), s * (lifted ? 0.5 : 0.16));
  ctx.rotate(g.angle);
  if (look.broken) { ctx.beginPath(); crack(rnd, s); ctx.clip(); }
  ctx.beginPath(); seedShape(pts); ctx.fill();
  ctx.restore();

  ctx.rotate(g.angle);
  if (look.broken) { ctx.beginPath(); crack(rnd, s); ctx.clip(); }
  ctx.beginPath(); seedShape(pts);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.save();
  ctx.clip();

  // Round and soft: light comes from the upper left, whichever way the grain lies
  const lx = Math.cos(-2.2 - g.angle) * s * 0.3, ly = Math.sin(-2.2 - g.angle) * s * 0.3;
  const round = ctx.createRadialGradient(lx, ly, 0, lx * 0.4, ly * 0.4, s * 1.1);
  round.addColorStop(0, lighten(color, 0.17));
  round.addColorStop(0.55, color);
  round.addColorStop(1, darken(color, 0.15));
  ctx.fillStyle = round;
  ctx.fillRect(-s * 1.5, -s * 1.5, s * 3, s * 3);
  ctx.lineCap = 'round';
  ctx.strokeStyle = darken(color, 0.2);
  ctx.globalAlpha = 0.3;
  ctx.lineWidth = s * 0.06;
  for (const p of pts) { ctx.beginPath(); ctx.moveTo(...top); ctx.quadraticCurveTo(p[0] * 0.35 + top[1] * 0.5, p[1] * 0.35 - top[0] * 0.5, p[0] * 0.66, p[1] * 0.66); ctx.stroke(); }
  ctx.globalAlpha = 1;

  if (look.wrinkled) {
    ctx.strokeStyle = 'rgba(110,98,62,0.45)';
    ctx.lineWidth = s * 0.07;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(-s * 0.6, i * s * 0.32 + (rnd(i + 12) - 0.5) * s * 0.3);
      ctx.quadraticCurveTo(0, i * s * 0.32 + s * 0.16, s * 0.6, i * s * 0.32 + (rnd(i + 15) - 0.5) * s * 0.3);
      ctx.stroke();
    }
  }

  // Mold: soft whitish fluff with green inside
  for (const m of g.mold ?? []) {
    for (const [k, c] of [[2.3, 'rgba(206,214,192,0.55)'], [1.6, 'rgba(165,182,140,0.75)'], [0.8, 'rgba(84,108,66,0.8)']]) {
      ctx.beginPath(); ctx.arc(m.dx * s, m.dy * s, m.r * s * k, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill();
    }
  }

  // An uneven hole eaten by a bug, with a darker stain around it
  if (look.hole) {
    const hx = (g.spot?.dx ?? 0) * s * 0.4, hy = (g.spot?.dy ?? 0) * s * 0.4;
    const blob = r => {
      ctx.beginPath();
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * Math.PI * 2, k = r * s * (0.9 + rnd(20 + i) * 0.22);
        ctx.lineTo(hx + Math.cos(a) * k * 1.15, hy + Math.sin(a) * k * 0.9);
      }
      ctx.closePath();
    };
    ctx.lineJoin = 'round';
    blob(0.44); ctx.fillStyle = 'rgba(52,28,10,0.45)'; ctx.fill();
    blob(0.33); ctx.fillStyle = '#150d08'; ctx.fill();
  }

  // The floury inside along the break
  if (look.broken) {
    ctx.lineJoin = 'round';
    for (const [w, c] of [[0.66, darken(color, 0.14)], [0.54, '#e6d8ba'], [0.16, '#cbb88e']]) {
      ctx.beginPath(); crackLine(rnd, s); ctx.strokeStyle = c; ctx.lineWidth = s * w; ctx.stroke();
    }
  }
  ctx.restore();

  ctx.beginPath(); seedShape(pts);
  ctx.strokeStyle = darken(color, 0.2);
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = Math.max(0.6, s * 0.045);
  ctx.stroke();
  ctx.restore();
}

/** Where a broken grain ends: an uneven line, different for every grain. */
function crackLine(rnd, s) {
  const ys = [-1.6, -0.7, -0.38, -0.05, 0.3, 0.62, 1.6];
  ys.forEach((cy, i) => ctx.lineTo(s * (0.26 + (rnd(30 + i) - 0.5) * 0.26 + cy * (rnd(40) - 0.5) * 0.5), s * cy));
}
function crack(rnd, s) { ctx.moveTo(-2 * s, -1.6 * s); crackLine(rnd, s); ctx.lineTo(-2 * s, 1.6 * s); ctx.closePath(); }

function drawOat(x, y, size, angle, lifted) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  const w = size * 1.2, h = size * 0.72;

  if (lifted) {
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 1.22, h * 1.28, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(195,172,115,0.20)';
    ctx.fill();
  }

  ctx.beginPath();
  ctx.ellipse(0, 0, w, h, 0, 0, Math.PI * 2);
  const grd = ctx.createRadialGradient(-w * 0.15, -h * 0.2, 0, 0, 0, w);
  grd.addColorStop(0,   '#e6d8b4');
  grd.addColorStop(0.6, '#d4c49a');
  grd.addColorStop(1,   '#b8a874');
  ctx.fillStyle = grd;
  ctx.fill();
  ctx.strokeStyle = '#a09060';
  ctx.lineWidth = lifted ? 1.0 : 0.65;
  ctx.stroke();

  // Subtle texture lines across the oat
  ctx.globalAlpha = 0.20;
  ctx.strokeStyle = '#887840';
  ctx.lineWidth = 0.5;
  for (let i = -1; i <= 1; i++) {
    const yo = i * h * 0.32;
    const xw = Math.sqrt(Math.max(0, 1 - (yo / h) ** 2)) * w * 0.78;
    ctx.beginPath();
    ctx.moveTo(-xw, yo);
    ctx.lineTo(xw, yo);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  ctx.restore();
}

function drawPetal(x, y, size, angle, lifted) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  const len = size * 1.1, wid = size * 0.52;

  if (lifted) {
    ctx.save();
    ctx.scale(1.28, 1.28);
    ctx.beginPath(); petalPath(len, wid);
    ctx.fillStyle = 'rgba(220,200,55,0.18)';
    ctx.fill();
    ctx.restore();
  }

  ctx.beginPath();
  petalPath(len, wid);
  const grd = ctx.createRadialGradient(-len * 0.1, -len * 0.3, 0, 0, len * 0.2, len * 1.1);
  grd.addColorStop(0,   '#f4ee90');
  grd.addColorStop(0.5, '#e8d060');
  grd.addColorStop(1,   '#c4a830');
  ctx.fillStyle = grd;
  ctx.fill();
  ctx.strokeStyle = '#b09020';
  ctx.lineWidth = lifted ? 0.75 : 0.42;
  ctx.stroke();

  // Center vein
  ctx.globalAlpha = 0.28;
  ctx.beginPath();
  ctx.moveTo(0, len * 0.85);
  ctx.lineTo(0, -len * 0.75);
  ctx.strokeStyle = '#9a7e18';
  ctx.lineWidth = 0.4;
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.restore();
}

function petalPath(len, wid) {
  ctx.moveTo(0, len);
  ctx.bezierCurveTo( wid,  len * 0.35,  wid * 0.9, -len * 0.3, 0, -len);
  ctx.bezierCurveTo(-wid * 0.9, -len * 0.3, -wid, len * 0.35, 0, len);
  ctx.closePath();
}


/** A small stone with worn corners. */
function drawChunk(x, y, size, angle, lifted, edge) {
  const pts = edge.map((r, i) => { const a = i / edge.length * Math.PI * 2; return [Math.cos(a) * r * size * 1.08, Math.sin(a) * r * size * 0.88]; });
  const shape = () => {
    ctx.beginPath();
    pts.forEach((p, i) => {
      const a = pts.at(i - 1), b = pts[(i + 1) % pts.length];
      const from = [p[0] + (a[0] - p[0]) * 0.36, p[1] + (a[1] - p[1]) * 0.36], to = [p[0] + (b[0] - p[0]) * 0.36, p[1] + (b[1] - p[1]) * 0.36];
      ctx.lineTo(...from);
      ctx.quadraticCurveTo(...p, ...to);
    });
    ctx.closePath();
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.save();
  ctx.translate(size * (lifted ? 0.3 : 0.09), size * (lifted ? 0.5 : 0.16));
  ctx.rotate(angle);
  shape();
  ctx.fillStyle = 'rgba(74,46,20,0.14)';
  ctx.fill();
  ctx.restore();
  ctx.rotate(angle);
  shape();
  const lx = Math.cos(-2.2 - angle) * size * 0.5, ly = Math.sin(-2.2 - angle) * size * 0.5;
  const grd = ctx.createRadialGradient(lx, ly, 0, lx, ly, size * 1.7);
  grd.addColorStop(0, '#b3b5b6');
  grd.addColorStop(0.6, '#8b8e90');
  grd.addColorStop(1, '#66696c');
  ctx.fillStyle = grd;
  ctx.fill();
  ctx.clip();
  edge.forEach((r, i) => {
    const a = i * 2.4 + r * 9, d = size * (0.15 + (r - 0.65) * 1.5);
    ctx.fillStyle = i % 2 ? 'rgba(60,62,65,0.4)' : 'rgba(235,237,239,0.4)';
    ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, size * 0.06, 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();
}

/** Draw a grain at x, y (in pixels). */
return function drawGrain(g, x, y, scale, lifted = false) {
  const size = g.size * scale;
  if (g.kind === 'oat') return drawOat(x, y, size, g.angle, lifted);
  if (g.kind === 'petal') return drawPetal(x, y, size * 1.25, g.angle, lifted);
  if (g.kind === 'chunk') return drawChunk(x, y, size, g.angle, lifted, g.edge);
  drawSeed(g, x, y, size, lifted);
};
}

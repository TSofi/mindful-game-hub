// Grain pictures. The drawing code comes from the first Buckwheat Sort.

const LOOKS = {
  good:     { color: '#9a6118', hl: 'rgba(215,168,65,0.4)' },
  light:    { color: '#b07828', hl: 'rgba(230,190,80,0.4)' },
  large:    { color: '#8a5515', hl: 'rgba(205,155,55,0.4)' },
  dark:     { color: '#2a190b', hl: 'rgba(90,55,28,0.4)' },
  pale:     { color: '#c9c08e', hl: 'rgba(238,228,175,0.6)', shriveled: true },
  spotted:  { color: '#9a6118', hl: 'rgba(215,168,65,0.4)' },
  deformed: { color: '#9a6118', hl: 'rgba(215,168,65,0.4)', broken: true },
  moldy:    { color: '#5a6040', hl: 'rgba(118,128,82,0.42)' },
};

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
function buckwheatShape(pts, cr) {
  const midX = (pts[2][0] + pts[0][0]) / 2;
  const midY = (pts[2][1] + pts[0][1]) / 2;
  ctx.moveTo(midX, midY);
  for (let i = 0; i < 3; i++)
    ctx.arcTo(pts[i][0], pts[i][1], pts[(i+1)%3][0], pts[(i+1)%3][1], cr);
  ctx.closePath();
}

function drawBuckwheat(x, y, size, angle, color, hl, lifted, opts) {
  opts = opts || {};
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  const s = size;
  const pts = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
    pts.push([Math.cos(a) * s, Math.sin(a) * s]);
  }

  // Broken: only a part of the grain is left, with a jagged edge
  const jag = [[0.16, -1.5], [0.16, -0.62], [-0.02, -0.34], [0.26, -0.08], [0.02, 0.2], [0.24, 0.44], [0.14, 1.5]];
  const jagLine = () => jag.forEach(([jx, jy]) => ctx.lineTo(jx * s, jy * s));
  if (opts.broken) {
    ctx.translate(s * 0.25, 0);
    ctx.beginPath(); ctx.moveTo(-2 * s, -1.5 * s); jagLine(); ctx.lineTo(-2 * s, 1.5 * s); ctx.closePath();
    ctx.clip();
  }

  const cr = s * 0.32;

  // Lifted glow
  if (lifted) {
    const big = pts.map(([px,py]) => [px*1.38, py*1.38]);
    ctx.beginPath(); buckwheatShape(big, cr * 1.38);
    ctx.fillStyle = 'rgba(180,130,50,0.17)';
    ctx.fill();
  }

  // Main body: radial gradient for 3D look
  ctx.beginPath();
  buckwheatShape(pts, cr);
  const grd = ctx.createRadialGradient(-s*0.12, -s*0.18, 0, 0, 0, s*1.1);
  grd.addColorStop(0,    lighten(color, 0.22));
  grd.addColorStop(0.55, color);
  grd.addColorStop(1,    darken(color, 0.22));
  ctx.fillStyle = grd;
  ctx.fill();

  // Edge
  ctx.strokeStyle = darken(color, 0.32);
  ctx.lineWidth = lifted ? 1.4 : 0.9;
  ctx.stroke();

  // 3 ridge lines (buckwheat facets)
  ctx.globalAlpha = 0.28;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(pts[i][0] * 0.6, pts[i][1] * 0.6);
    ctx.strokeStyle = darken(color, 0.28);
    ctx.lineWidth = 0.75;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Wrinkle lines for shriveled grains
  if (opts.shriveled) {
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = darken(color, 0.4);
    ctx.lineWidth = 0.55;
    for (let i = -1; i <= 1; i++) {
      const yo = i * s * 0.3;
      ctx.beginPath();
      ctx.moveTo(-s*0.46, yo + Math.sin(i*1.8)*s*0.1);
      ctx.quadraticCurveTo(0, yo + s*0.15, s*0.46, yo - Math.sin(i*1.8)*s*0.1);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Mold spots: clipped to grain shape
  if (opts.moldPts) {
    ctx.save();
    ctx.beginPath(); buckwheatShape(pts, cr); ctx.clip();
    opts.moldPts.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.dx * s, p.dy * s, p.r * s, 0, Math.PI*2);
      ctx.fillStyle = 'rgba(50,105,18,0.80)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(p.dx*s - p.r*s*0.28, p.dy*s - p.r*s*0.22, p.r*s*0.38, 0, Math.PI*2);
      ctx.fillStyle = 'rgba(105,158,42,0.55)';
      ctx.fill();
    });
    ctx.restore();
  }

  // Dark hole with a light rim, always well inside the grain
  if (opts.spotPos) {
    const sp = opts.spotPos, hx = sp.dx * s * 0.45, hy = sp.dy * s * 0.45;
    ctx.beginPath();
    ctx.arc(hx, hy, s * 0.31, 0, Math.PI*2);
    ctx.fillStyle = '#e8c98c';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hx, hy, s * 0.22, 0, Math.PI*2);
    ctx.fillStyle = '#140a04';
    ctx.fill();
  }

  // The pale inside along the broken edge
  if (opts.broken) {
    ctx.beginPath(); buckwheatShape(pts, cr); ctx.clip();
    ctx.lineJoin = 'round';
    ctx.beginPath(); jagLine();
    ctx.strokeStyle = '#fbf0d4'; ctx.lineWidth = s * 0.44; ctx.stroke();
    ctx.strokeStyle = darken(color, 0.32); ctx.lineWidth = lifted ? 2.8 : 2; ctx.stroke();
  }

  // Specular highlight
  if (!opts.spotPos && !opts.broken) {
    ctx.beginPath();
    ctx.arc(-s*0.12, -s*0.2, s*0.12, 0, Math.PI*2);
    ctx.fillStyle = hl;
    ctx.fill();
  }

  ctx.restore();
}

function drawOat(x, y, size, angle, lifted) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  const w = size * 1.35, h = size * 0.72;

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


function drawChunk(x, y, size, angle, lifted, edge) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  edge.forEach((r, i) => {
    const a = i / edge.length * Math.PI * 2;
    ctx.lineTo(Math.cos(a) * r * size, Math.sin(a) * r * size * 0.85);
  });
  ctx.closePath();
  if (lifted) {
    ctx.lineWidth = size * 0.5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(140,120,90,0.22)';
    ctx.stroke();
  }
  const grd = ctx.createRadialGradient(-size * 0.3, -size * 0.3, 0, 0, 0, size * 1.1);
  grd.addColorStop(0, '#b9b0a2');
  grd.addColorStop(1, '#7d7466');
  ctx.fillStyle = grd;
  ctx.fill();
  ctx.strokeStyle = '#5f5649';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.restore();
}

/** Draw a grain at x, y (in pixels). */
return function drawGrain(g, x, y, scale, lifted = false) {
  const size = g.size * scale;
  if (g.kind === 'oat') return drawOat(x, y, size, g.angle, lifted);
  if (g.kind === 'petal') return drawPetal(x, y, size * 1.25, g.angle, lifted);
  if (g.kind === 'chunk') return drawChunk(x, y, size, g.angle, lifted, g.edge);
  const look = LOOKS[g.kind];
  drawBuckwheat(x, y, size, g.angle, look.color, look.hl, lifted, {
    shriveled: look.shriveled, broken: look.broken, moldPts: g.mold, spotPos: g.spot,
  });
};
}

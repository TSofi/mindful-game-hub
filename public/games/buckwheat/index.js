import { calmMotion, el, fitCanvas } from '../../js/dom.js';
import { read, recordProgress, setSetting, settings, write } from '../../js/store.js';
import { otherLang, setLang } from '../../js/i18n.js';
import { tone } from '../../js/sound.js';
import { grainPainter } from './grains.js';
import * as L from './logic.js';
import { darkFrom, drawBasket, drawBowl, drawDark, drawFlowerPetal, drawHen, drawTable, drawWind, layout, placeInside, rimDistance } from './scene.js';
import { t } from './text.js';

const NEAR = 38;          // about 1 cm: closer than this, a grain falls in by itself
const THROW_SPEED = 420;  // px per second
const FRICTION = 3.1;
const NOTE_TIME = 10000;
const BREATHS_TIME = 25000;
const GUST_EVERY = 6500;
const rest = L.restWatch();

const sounds = {
  pick: () => tone(480, { time: 0.08, volume: 0.08 }),
  bowl: () => { tone(660, { type: 'triangle', volume: 0.11 }); tone(880, { type: 'triangle', volume: 0.09, delay: 0.08 }); },
  basket: () => { tone(200, { time: 0.2, volume: 0.09 }); tone(140, { time: 0.16, volume: 0.06, delay: 0.1 }); },
  wrong: () => { tone(230, { type: 'triangle', time: 0.2, volume: 0.1 }); tone(172, { type: 'triangle', time: 0.28, volume: 0.1, delay: 0.12 }); },
  ten: () => [523, 659, 784].forEach((f, i) => tone(f, { time: 0.4, volume: 0.07, delay: i * 0.1 })),
  win: () => [440, 554, 659, 880].forEach((f, i) => tone(f, { type: 'triangle', time: 0.35, volume: 0.09, delay: i * 0.1 })),
  peck: () => tone(920, { type: 'triangle', time: 0.04, volume: 0.06 }),
  cluck: () => [0, 0.14, 0.34].forEach((d, i) => tone(i === 2 ? 620 : 430, { type: 'triangle', time: 0.09, volume: 0.05, delay: d })),
};

export function mount(root, { onMenu }) {
  // Page
  const canvas = el('canvas', { role: 'img' });
  const hud = {
    menu: el('button.quiet', { onclick: () => onMenu() }), level: el('span.hud-level'), clock: el('span.hud-clock'),
    score: el('strong'), scoreLabel: el('span'), left: el('strong'), leftLabel: el('span'),
    pause: el('button.quiet', { onclick: () => { if (mode === 'play') pause(); } }),
  };
  const bar = el('header.hud', {}, hud.menu,
    el('div.hud-mid', {}, el('div.hud-stat', {}, hud.score, hud.scoreLabel), el('div.hud-name', {}, hud.level, hud.clock), el('div.hud-stat', {}, hud.left, hud.leftLabel)),
    hud.pause);
  const noteBox = el('aside.note', { role: 'status', hidden: true });
  const panel = el('section.panel', { hidden: true });
  const stage = el('div.stage', {}, canvas, noteBox, panel);
  root.replaceChildren(el('div.buckwheat', {}, bar, stage));

  // State
  const load = () => { const saved = L.renewSave(read('save:buckwheat')); return L.validSave(saved) ? saved : null; };
  let s = load();
  let mode = 'panel';               // 'play' or 'panel'
  let showPanel = null;             // draws the open panel again (language change)
  let ctx, grain, base, lay;
  let body = new Map();             // grain id -> moving part { x, y, vx, vy, to, fall }
  let drag = null, hen = null, henAt = Infinity, petals = [], crumbs = [], floats = [];
  let gust = null, gustAt = 0, gustDir = 1; // wind levels
  let light = null;                 // candle levels: where the hand is
  let finishing = false, noteTimer = 0, noteLeft = 0, noteShownAt = 0;
  let raf = 0, lastFrame = 0, lastTick = performance.now();

  const px = g => ({ x: lay.area.x + g.x * lay.area.w, y: lay.area.y + g.y * lay.area.h });
  const keepPlace = (g, b) => { g.x = (b.x - lay.area.x) / lay.area.w; g.y = (b.y - lay.area.y) / lay.area.h; };

  function save() {
    if (!s) return;
    for (const g of s.grains) { const b = body.get(g.id); if (!g.bin && b) keepPlace(g, b); }
    write('save:buckwheat', s);
  }

  // Levels
  function begin(from) {
    s = L.startLevel({ ...from, timed: settings.timer, ratio: lay.area.w / lay.area.h });
    finishing = false;
    hen = null; henAt = Infinity; petals = []; crumbs = []; floats = [];
    s.changed = Date.now();
    hideNote();
    place();
    play();
    floats.push({ x: lay.W / 2, y: lay.area.y + 40, life: 2.2, text: taskText(s.level, s.task)[0], color: '#2d1e13', big: true });
    save();
  }

  /** Put every grain where the saved game says; also used after the window changes size. */
  function place() {
    if (s) lay = layout(lay.W, lay.H, s.grains.length);
    light = { x: lay.area.x + lay.area.w / 2, y: lay.area.y + lay.area.h / 2 };
    gust = null;
    gustAt = (s?.elapsed ?? 0) + ({ wind: 3000, pour: 1500 }[s?.task?.type] ?? 6000);
    body = new Map();
    if (s) for (const g of s.grains) {
      if (g.bin || g.away) continue;
      g.x = Math.max(0, Math.min(1, g.x));
      g.y = Math.max(0, Math.min(1, g.y));
      body.set(g.id, { ...px(g), vx: 0, vy: 0 });
    }
    drawBase();
  }

  function play() {
    closePanel();
    mode = 'play';
    lastTick = performance.now();
    if (!started()) s.timed = settings.timer;
    if (L.edible(s).length >= 4) callHen();
    if (noteLeft > 0) runNote();
    updateHud();
    wake();
    if (L.left(s) === 0) finish();
  }

  const started = () => s.elapsed > 1500 || s.grains.some(g => g.bin);

  function pause() {
    tick();
    if (mode !== 'play') return; // the time ran out this very moment
    drop();
    mode = 'panel';
    if (!noteBox.hidden && noteTimer) {
      noteLeft -= performance.now() - noteShownAt;
      clearTimeout(noteTimer);
      noteTimer = 0;
    }
    save();
    pausePanel();
  }

  function finish() {
    if (finishing && (hen || henAt < Infinity)) return;
    finishing = true;
    // The hen may already be on her way, or four mistakes are waiting for her: let her eat first.
    if (hen) return;
    if (L.henCanCome(s) && (henAt < Infinity || L.edible(s).length >= 4)) { henAt = s.elapsed; return; }
    tick();
    petals = []; crumbs = []; floats = [];
    L.finishLevel(s);
    mode = 'panel';
    hideNote();
    sounds.win();
    s.changed = Date.now();
    save();
    recordProgress('buckwheat', { score: s.score, level: s.level, row: s.bestRow, finished: true });
    updateHud();
    resultPanel();
  }

  function timeUp() {
    drop();
    s.status = 'late';
    mode = 'panel';
    hideNote();
    save();
    recordProgress('buckwheat', { score: s.score, row: s.bestRow });
    latePanel();
  }

  // Clock: counts only while playing
  function tick() {
    const now = performance.now();
    if (mode === 'play' && s.status === 'play') {
      if (!finishing) s.elapsed += now - lastTick;
      if (s.timed) {
        hud.clock.textContent = clockText();
        if (!finishing && L.secondsLeft(s) <= 0) { lastTick = now; return timeUp(); }
      }
      if (s.elapsed >= henAt && !hen) henSetsOff();
      if (s.elapsed >= gustAt && !finishing && (s.task?.type === 'wind' || s.grains.some(g => g.away))) blow();
    }
    lastTick = now;
  }
  const ticker = setInterval(tick, 200);
  const clockText = () => { const n = L.secondsLeft(s); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };

  /** The wind brings new grains and stones. In wind levels it also slides the resting ones, never into the bowls. */
  function blow() {
    if (s.task?.type === 'pour') return pour();
    gustAt = s.elapsed + GUST_EVERY + Math.random() * 2500;
    gustDir = -gustDir;
    const a = lay.area, far = a.w * (calmMotion() ? 0.1 : 0.24);
    const inside = (v, from, size) => (v < from ? from + Math.random() * size * 0.15 : v > from + size ? from + size - Math.random() * size * 0.15 : v);
    if (s.task?.type === 'wind') for (const [id, b] of body) {
      if (b.fall || b.vx || b.vy || drag?.id === id) continue;
      b.to = { x: inside(b.x + gustDir * far * (0.5 + Math.random()), a.x, a.w), y: inside(b.y + (Math.random() - 0.5) * a.h * 0.2, a.y, a.h), slow: true };
    }
    for (const g of s.grains.filter(g => g.away).slice(0, 4)) {
      delete g.away;
      const end = px(g), far = 30 + Math.random() * lay.W * 0.25;
      body.set(g.id, { x: gustDir > 0 ? -far : lay.W + far, y: end.y + (Math.random() - 0.5) * 120, vx: 0, vy: 0, to: { ...end, slow: true } });
    }
    updateHud();
    if (!calmMotion()) gust = { t: 0, dir: gustDir };
    wake();
  }

  /** A few grains fall from the torn sack above the table. */
  function pour() {
    gustAt = s.elapsed + 3200 + Math.random() * 1500;
    const x = lay.area.x + lay.area.w * (0.3 + Math.random() * 0.4);
    for (const g of s.grains.filter(g => g.away).slice(0, 4)) {
      delete g.away;
      body.set(g.id, { x: x + (Math.random() - 0.5) * 60, y: -20 - Math.random() * 90, vx: 0, vy: 0, to: { ...px(g), slow: true } });
    }
    updateHud();
    wake();
  }

  // Sorting
  function land(g, bin) {
    body.delete(g.id);
    const r = L.sortGrain(s, g.id, bin);
    if (!r) return;
    s.changed = Date.now();
    const b = lay[bin];
    floats.push({ x: b.x, y: b.y - b.rx * 0.84, life: 1, text: r.right ? '+10' : r.points ? `−${-r.points}` : '·', color: r.right ? '#5b3a1c' : '#8c7863' });
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * Math.random();
      crumbs.push({ x: b.x, y: b.y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 110, life: 1 });
    }
    if (r.right) sounds[bin](); else sounds.wrong();
    if (r.ten) celebrate(r.ten);
    if (r.note) mistakeNote(r.note);
    if (!r.right && !hen && henAt === Infinity && L.henDecides(s)) callHen();
    drawBase();
    updateHud();
    save();
    if (L.left(s) === 0) finish();
    else if (L.onTable(s) === 0) gustAt = Math.min(gustAt, s.elapsed + 300); // an empty table does not wait long
  }

  function celebrate(n) {
    sounds.ten();
    floats.push({ x: lay.area.x + lay.area.w / 2, y: lay.area.y + lay.area.h * 0.45, life: 1.7, text: t('row', n), color: '#2d1e13', big: true });
    if (calmMotion()) return;
    for (let i = 0; i < 46; i++) {
      petals.push({
        x: Math.random() * lay.W, y: -20 - Math.random() * lay.H * 0.5, s: 5 + Math.random() * 6, a: Math.random() * 6,
        v: 110 + Math.random() * 90, w: Math.random() * 6, life: 1, c: Math.random() < 0.6 ? '#fffaf4' : '#f3d9cf',
      });
    }
  }

  // Hen
  function callHen() { if (L.henCanCome(s) && !hen) henAt = Math.min(henAt, s.elapsed + 1200 + Math.random() * 5000); }

  function henSetsOff() {
    henAt = Infinity;
    if (!L.henCanCome(s)) { if (finishing) finish(); return; }
    s.visits++;
    // The brown hen looks after the bowl, the black one after the basket. Sometimes both come.
    const bins = new Set(L.edible(s).slice(0, L.HEN_EATS).map(m => L.binOf(s, m.id)));
    hen = { eaten: 0, list: [...bins].map(bin => {
      const b = lay[bin], side = bin === 'bowl' ? -1 : 1, size = Math.max(84, b.rx * 1.15);
      return {
        bin, side, size, look: bin === 'bowl' ? 'brown' : 'black', dir: -side, x: side < 0 ? -size : lay.W + size, y: b.y + b.deep * 0.75,
        stop: b.x - side * (b.rx + size * 0.34), state: 'in', step: 0, peck: 0, time: 0, pecks: 0, bite: null,
      };
    }) };
    sounds.cluck();
    wake();
  }

  /** The grain flies from its place in the bowl to the beak. */
  function henEats(h) {
    const m = L.eatOne(s, h.bin);
    h.bite = { g: s.grains.find(g => g.id === m.id), from: placeInside(lay[h.bin], m.id), to: { x: h.x + h.side * h.size * 0.6, y: h.y - h.size * 0.22 }, t: 0 };
    hen.eaten++;
    h.pecks++;
    drawBase(); updateHud(); save();
  }

  function moveHen(h, dt) {
    h.time += dt;
    if (h.bite && (h.bite.t += dt / 0.19) >= 1) { h.bite = null; sounds.peck(); }
    if (h.state === 'peck') {
      h.dir = h.side;
      const phase = h.time / 0.55;
      h.peck = Math.max(0, Math.sin((phase % 1) * Math.PI));
      if (phase < h.pecks + 0.15) return;
      if (hen.eaten < L.HEN_EATS && L.edible(s).some(m => L.binOf(s, m.id) === h.bin)) henEats(h);
      else if (phase >= h.pecks + 0.3) { h.state = 'out'; h.time = 0; h.peck = 0; sounds.cluck(); }
      else h.peck = 0;
      return;
    }
    h.step += dt * 11;
    h.x += h.dir * dt * h.size * 1.9;
    if (h.state === 'in' && (h.stop - h.x) * h.dir <= 0) { h.x = h.stop; h.state = 'peck'; h.step = 0; h.time = 0; }
    if (h.state === 'out' && (h.x < -h.size || h.x > lay.W + h.size)) h.gone = true;
  }

  function moveHens(dt) {
    for (const h of hen.list) moveHen(h, dt);
    hen.list = hen.list.filter(h => !h.gone);
    if (!hen.list.length) { hen = null; if (finishing) finish(); }
  }

  // Notes
  let noteKind = null;
  function showNote(content, ms, kind) {
    clearTimeout(noteTimer);
    noteKind = kind;
    noteBox.replaceChildren(...content, el('button.note-close', { onclick: hideNote, 'aria-label': t('close') }, '×'));
    noteBox.hidden = false;
    noteLeft = ms;
    runNote();
    slideFromNote();
  }
  function runNote() { noteShownAt = performance.now(); clearTimeout(noteTimer); noteTimer = setTimeout(hideNote, noteLeft); }
  function hideNote() { clearTimeout(noteTimer); noteTimer = 0; noteLeft = 0; noteBox.hidden = true; noteKind = null; }

  function mistakeNote(note) {
    if (noteKind === 'rest') return;
    const jokes = t('jokes');
    showNote([el('p', {}, note.type === 'joke' ? jokes[Math.floor(Math.random() * jokes.length)] : t('hints')[note.kind])], NOTE_TIME, 'mistake');
  }
  function restNote() {
    showNote([el('p', {}, t('rest')), el('div.breath', { 'aria-hidden': 'true' }, el('i'), el('span.in', {}, t('breathIn')), el('span.out', {}, t('breathOut')))], BREATHS_TIME, 'rest');
  }

  /** Grains slide out from under the note. */
  function slideFromNote() {
    if (noteBox.hidden) return;
    const pad = 12 * lay.scale + 8;
    const n = { x: noteBox.offsetLeft - pad, y: noteBox.offsetTop - pad, r: noteBox.offsetLeft + noteBox.offsetWidth + pad, b: noteBox.offsetTop + noteBox.offsetHeight + pad };
    const a = lay.area;
    for (const [id, b] of body) {
      if (b.fall || drag?.id === id || b.vx || b.vy || b.x < n.x || b.x > n.r || b.y < n.y || b.y > n.b) continue;
      const ways = [
        { x: n.x - Math.random() * 14, y: b.y }, { x: n.r + Math.random() * 14, y: b.y },
        { x: b.x, y: n.b + Math.random() * 14 }, { x: b.x, y: n.y - Math.random() * 14 },
      ].filter(p => p.x >= a.x && p.x <= a.x + a.w && p.y >= a.y && p.y <= a.y + a.h);
      ways.sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y));
      if (ways[0]) b.to = ways[0];
    }
    wake();
  }

  // Moving and drawing. The table is drawn only when something moves.
  function wake() { if (!raf && lay) { lastFrame = performance.now(); raf = requestAnimationFrame(frame); } }

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.04, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;
    const moving = mode === 'play' && step(dt);
    draw();
    if (moving && !raf) raf = requestAnimationFrame(frame);
  }

  function nearBin(x, y) {
    const a = rimDistance(lay.bowl, x, y), b = rimDistance(lay.basket, x, y);
    return Math.min(a, b) > NEAR ? null : a < b ? 'bowl' : 'basket';
  }

  function fallInto(g, b, bin) {
    b.vx = b.vy = 0;
    b.to = null;
    b.fall = { bin, x: b.x, y: b.y, t: 0, end: placeInside(lay[bin], g.id) };
    wake();
  }

  function step(dt) {
    let moving = false;
    const landed = [];
    for (const g of s.grains) {
      const b = body.get(g.id);
      if (!b || drag?.id === g.id) continue;
      if (b.fall) {
        const f = b.fall;
        f.t = Math.min(1, f.t + dt / 0.26);
        b.x = f.x + (f.end.x - f.x) * f.t;
        b.y = f.y + (f.end.y - f.y) * f.t - Math.sin(f.t * Math.PI) * 26;
        moving = true;
        if (f.t === 1) landed.push([g, f.bin]);
      } else if (b.vx || b.vy) {
        moving = true;
        const r = g.size * lay.scale, n = Math.ceil(Math.hypot(b.vx, b.vy) * dt / 12) || 1;
        for (let i = 0; i < n; i++) {
          b.x += b.vx * dt / n;
          b.y += b.vy * dt / n;
          const bin = nearBin(b.x, b.y);
          if (bin) { fallInto(g, b, bin); break; }
          if (b.x < r || b.x > lay.W - r) { b.x = Math.max(r, Math.min(lay.W - r, b.x)); b.vx *= -0.4; }
          if (b.y < r || b.y > lay.H - r) { b.y = Math.max(r, Math.min(lay.H - r, b.y)); b.vy *= -0.4; }
        }
        g.angle += b.vx * dt * 0.012;
        const k = Math.exp(-FRICTION * dt);
        b.vx *= k; b.vy *= k;
        if (!b.fall && Math.hypot(b.vx, b.vy) < 14) { b.vx = b.vy = 0; settle(b); }
      } else if (b.to) {
        moving = true;
        const k = 1 - Math.exp((b.to.slow ? -2.4 : -7) * dt);
        if (b.to.slow) g.angle += (b.to.x - b.x) * k * 0.012;
        b.x += (b.to.x - b.x) * k;
        b.y += (b.to.y - b.y) * k;
        if (Math.hypot(b.to.x - b.x, b.to.y - b.y) < 0.6) { const blown = b.to.slow; b.to = null; if (blown) slideFromNote(); }
      }
    }
    for (const [g, bin] of landed) land(g, bin);
    if (hen) { moveHens(dt); moving = true; }
    if (gust) { gust.t += dt / 1.8; moving = true; if (gust.t >= 1) gust = null; }
    petals = petals.filter(p => {
      p.w += dt * 2; p.y += p.v * dt; p.x += Math.sin(p.w) * 50 * dt; p.a += dt * 1.6;
      if (p.y > lay.H * 0.8) p.life -= dt * 1.5;
      return p.life > 0;
    });
    crumbs = crumbs.filter(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 380 * dt; return (p.life -= dt * 2.4) > 0; });
    floats = floats.filter(p => { p.y -= dt * 26; return (p.life -= dt * 1.1) > 0; });
    return moving || petals.length > 0 || crumbs.length > 0 || floats.length > 0;
  }

  /** A resting grain stays where it can be seen and picked up again. */
  function settle(b) {
    const a = lay.area, x = Math.max(a.x, Math.min(a.x + a.w, b.x)), y = Math.max(a.y, Math.min(a.y + a.h, b.y));
    if (Math.hypot(x - b.x, y - b.y) > 1) b.to = { x, y };
    else slideFromNote();
    save();
  }

  function drawBase() {
    if (!base) return;
    const c = fitCanvas(base, lay.W, lay.H), paint = grainPainter(c);
    drawTable(c, lay);
    const eaten = new Set(s ? s.mistakes.filter(m => m.eaten).map(m => m.id) : []);
    for (const bin of ['bowl', 'basket']) {
      const b = lay[bin], inside = s ? s.grains.filter(g => g.bin === bin && !eaten.has(g.id)) : [];
      const small = Math.min(lay.scale * 0.8, b.rx / 78);
      (bin === 'bowl' ? drawBowl : drawBasket)(c, b, () => {
        for (const g of inside) { const p = placeInside(b, g.id); paint(g, p.x, p.y, small); }
      });
      c.font = `${lay.wide ? 17 : 15}px Geist, sans-serif`;
      c.textAlign = 'center';
      c.fillStyle = '#5c4431';
      c.fillText(`${t(bin)}  ${inside.length}`, b.x, b.y + b.deep + b.ry * 0.5 + (lay.wide ? 34 : 22));
    }
    wake();
  }

  function draw() {
    ctx.clearRect(0, 0, lay.W, lay.H);
    ctx.drawImage(base, 0, 0, lay.W, lay.H);
    if (!s) return;
    let held = null;
    for (const g of s.grains) {
      const b = body.get(g.id);
      if (!b) continue;
      if (drag?.id === g.id) { held = g; continue; }
      grain(g, b.x, b.y, b.fall ? lay.scale * (1 - b.fall.t * 0.2) : lay.scale);
    }
    for (const h of hen?.list ?? []) {
      if (h.bite) { const { g, from, to, t: k } = h.bite; grain(g, from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k, Math.min(lay.scale * 0.8, lay.bowl.rx / 78) * (1 - k * 0.3)); }
      drawHen(ctx, h);
    }
    if (held) {
      const b = body.get(held.id);
      grain(held, b.x, b.y, lay.scale * 1.12, true);
    }
    if (gust) drawWind(ctx, lay, gust);
    if (s.task?.type === 'candle' && mode === 'play' && !finishing) drawDark(ctx, lay, light);
    for (const p of crumbs) { ctx.globalAlpha = p.life; ctx.fillStyle = '#b48a52'; ctx.fillRect(p.x, p.y, 2.5, 2.5); }
    for (const p of petals) drawFlowerPetal(ctx, p);
    ctx.textAlign = 'center';
    for (const p of floats) {
      ctx.globalAlpha = Math.min(1, p.life * 1.6);
      ctx.font = p.big ? `500 ${Math.min(46, lay.W / 10)}px Alegreya, serif` : '600 18px Geist, sans-serif';
      ctx.fillStyle = s.task?.type === 'candle' && !finishing && Math.hypot(p.x - light.x, p.y - light.y) > darkFrom(lay) ? '#ffffff' : p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }

  // Hands
  const point = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: e.timeStamp }; };

  const moveLight = e => { if (mode === 'play' && s?.task?.type === 'candle') { light = point(e); wake(); } };

  canvas.addEventListener('pointerdown', e => {
    moveLight(e);
    if (mode !== 'play' || drag || finishing || e.button > 0) return;
    if (rest.touch(Date.now())) restNote();
    const p = point(e);
    const reach = e.pointerType === 'touch' ? 24 : 12;
    let best = null, dist = Infinity;
    for (const g of s.grains) {
      const b = body.get(g.id);
      if (!b || b.fall) continue;
      const d = Math.hypot(p.x - b.x, p.y - b.y);
      if (d < Math.max(reach, g.size * lay.scale * 1.15) && d <= dist) { best = g; dist = d; }
    }
    if (!best) return;
    const b = body.get(best.id);
    b.vx = b.vy = 0;
    b.to = null;
    drag = { id: best.id, pointer: e.pointerId, dx: p.x - b.x, dy: p.y - b.y, from: p, far: false, trail: [p] };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    sounds.pick();
    wake();
  });

  canvas.addEventListener('pointermove', e => {
    if (!drag || e.pointerId === drag.pointer) moveLight(e);
    if (!drag || e.pointerId !== drag.pointer) return;
    const p = point(e), b = body.get(drag.id);
    if (!drag.far && Math.hypot(p.x - drag.from.x, p.y - drag.from.y) < 6) return;
    drag.far = true;
    b.x = Math.max(0, Math.min(lay.W, p.x - drag.dx));
    b.y = Math.max(0, Math.min(lay.H, p.y - drag.dy));
    drag.trail.push(p);
    while (drag.trail.length > 2 && p.t - drag.trail[0].t > 90) drag.trail.shift();
    wake();
  });

  canvas.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.pointer) return;
    const d = drag, g = s.grains.find(x => x.id === d.id), b = body.get(d.id), first = d.trail[0], last = d.trail.at(-1);
    drag = null;
    wake();
    if (!d.far) return slideFromNote(); // a click is not a drop
    const bin = nearBin(b.x, b.y);
    if (bin) return fallInto(g, b, bin);
    const time = Math.max(0.016, (last.t - first.t) / 1000);
    const vx = (last.x - first.x) / time, vy = (last.y - first.y) / time, speed = Math.hypot(vx, vy);
    if (e.timeStamp - last.t < 70 && speed > THROW_SPEED) {
      const k = Math.min(1, 3200 / speed);
      b.vx = vx * k;
      b.vy = vy * k;
    } else settle(b);
  });
  canvas.addEventListener('pointercancel', e => { if (drag?.pointer === e.pointerId) drop(); });

  /** Let go without throwing. */
  function drop() {
    if (!drag) return;
    const b = body.get(drag.id);
    drag = null;
    if (b) settle(b);
    wake();
  }

  // Panels
  function openPanel(draw) {
    showPanel = draw;
    panel.replaceChildren(el('div.sheet', {}, ...draw()));
    panel.hidden = false;
    hud.pause.disabled = true;
    panel.querySelector('button.main')?.focus({ preventScroll: true });
  }
  function closePanel() { panel.hidden = true; showPanel = null; hud.pause.disabled = false; }
  const main = (text, onclick) => el('button.main', { onclick }, text);
  const link = (text, onclick) => el('button.link', { onclick }, text);

  function samples(kinds, label) {
    const c = el('canvas', { 'aria-hidden': 'true' });
    const w = kinds.length * 44;
    c.style.width = `${w}px`; c.style.height = '46px';
    const paint = grainPainter(fitCanvas(c, w, 46));
    kinds.forEach((k, i) => paint({ ...L.makeGrain(i, k, () => 0.6), angle: 0.4 + i }, 22 + i * 44, 23, 1.15));
    return el('figure', {}, c, el('figcaption', {}, label));
  }

  /** The name of a level's task and one sentence about it. */
  function taskText(level, task) {
    if (!task) return [t('level', level), ''];
    if (task.kinds) return [t('kinds')[task.kinds[0]], task.type === 'many' ? t('many') : task.kinds.map(k => t('hints')[k]).join(' ')];
    return t('tasks')[task.type];
  }

  /** What a level is about: its place in the sack, its name, the rule and a picture. */
  function taskCard(level, task, next) {
    const { sack, step } = L.placeInSack(level), [name, rule] = taskText(level, task);
    const show = task?.kinds ? [samples(task.kinds, t('badSample'))] : [];
    return el('div.task', {},
      el('p.task-place', {}, `${next ? `${t('nextUp')}: ` : ''}${t('sack', sack, step)}`,
        el('span.steps', { 'aria-hidden': 'true' }, ...Array.from({ length: L.SACK }, (_, i) => el(i < step - 1 ? 'i.past' : i === step - 1 ? 'i.now' : 'i')))),
      el('h3', {}, name), rule && el('p', {}, rule), show.length > 0 && el('div.samples', {}, ...show));
  }

  const startPanel = () => openPanel(() => [
    el('h2', {}, t('startTitle')), el('p', {}, t('startBody')),
    el('div.samples', {}, samples(['light', 'large', 'good'], t('goodSample')), samples(['chunk', 'petal'], t('badSample'))),
    main(t('play'), () => begin({})),
  ]);

  function pausePanel() {
    openPanel(() => {
      const hint = el('p.small', { hidden: s.timed === settings.timer });
      hint.textContent = t('timerNext');
      const toggle = (key, after) => {
        const b = el('button.toggle', { type: 'button' });
        const show = () => { b.replaceChildren(el('span', {}, t(key)), el('em', {}, settings[key] ? t('on') : t('off'))); b.setAttribute('aria-pressed', settings[key]); };
        b.onclick = () => { setSetting(key, !settings[key]); after?.(); show(); };
        show();
        return b;
      };
      let asked = false;
      const fresh = link(t('fresh'), () => { if (asked) begin({}); else { asked = true; fresh.textContent = t('sure'); } });
      return [
        el('h2', {}, t('paused')), s.task ? taskCard(s.level, s.task) : el('p', {}, t('pausedBody')), main(t('resume'), play),
        el('div.toggles', {}, toggle('sound'), toggle('timer', () => {
          if (!started()) { s.timed = settings.timer; s.elapsed = 0; updateHud(); }
          hint.hidden = s.timed === settings.timer;
        })), hint,
        el('div.links', {}, link(t('again'), () => begin(s.start)), s.level > 1 && fresh,
          link(otherLang(), () => { setLang(); refresh(); })),
      ];
    });
  }

  const resultPanel = () => openPanel(() => {
    const r = s.result, line = (name, n, always) => (n || always) ? el('div.line', {}, el('dt', {}, name), el('dd', {}, n < 0 ? `−${-n}` : `+${n}`)) : null;
    return [
      el('h2', {}, t('done', s.level)), s.task?.type === 'heap' && el('p.praise', {}, t('sackDone', L.placeInSack(s.level).sack)),
      r.mistakes + r.eaten === 0 && el('p.praise', {}, t('perfect')),
      el('dl.receipt', {}, r.before ? el('div.line', {}, el('dt', {}, t('before')), el('dd', {}, String(r.before))) : null,
        line(t('right', r.right), r.rightPoints, true), line(t('lost'), -r.lost), line(t('returned'), r.returned), line(t('tens'), r.tens),
        line(t('bonus', r.mistakes), r.level, true), line(t('time'), r.time),
        el('div.line.total', {}, el('dt', {}, t('total')), el('dd', {}, String(r.total)))),
      taskCard(s.level + 1, L.taskOf(s.level + 1), true),
      main(t('next'), () => begin({ level: s.level + 1, score: s.score, row: s.row, bestRow: s.bestRow })),
    ];
  });

  const latePanel = () => openPanel(() => [
    el('h2', {}, t('late')), el('p', {}, t('lateBody')), main(t('retry'), () => begin(s.start)),
    link(t('noTimer'), () => { setSetting('timer', false); begin(s.start); }),
  ]);

  // Top line
  function updateHud() {
    hud.menu.textContent = t('menu');
    hud.pause.textContent = t('pause');
    hud.level.textContent = t('level', s ? s.level : 1);
    hud.clock.hidden = !s?.timed;
    if (s?.timed) hud.clock.textContent = clockText();
    hud.score.textContent = s ? s.score : 0;
    hud.scoreLabel.textContent = t('score');
    hud.left.textContent = s ? L.onTable(s) : 0;
    hud.leftLabel.textContent = t('left');
    canvas.setAttribute('aria-label', t('table'));
  }

  function refresh() { updateHud(); drawBase(); if (showPanel) openPanel(showPanel); }

  // Size, tabs, start
  function resize() {
    const W = stage.clientWidth, H = stage.clientHeight;
    if (!W || !H || (lay && lay.W === W && lay.H === H)) return;
    if (lay) { drop(); save(); }
    if (hen) { if (hen.eaten === 0) s.visits--; hen = null; henAt = s.elapsed; }
    lay = layout(W, H, s ? s.grains.length : 11);
    ctx = fitCanvas(canvas, W, H);
    grain = grainPainter(ctx);
    base ??= document.createElement('canvas');
    place();
    draw();
  }
  const watcher = new ResizeObserver(resize);
  const away = () => { if (document.hidden && mode === 'play') pause(); };
  const leaving = () => { tick(); save(); };
  document.addEventListener('visibilitychange', away);
  window.addEventListener('pagehide', leaving);

  resize();
  watcher.observe(stage);
  document.fonts?.ready.then(() => lay && drawBase());
  updateHud();
  const firstPanel = () => {
    if (!s) startPanel();
    else if (s.status === 'done') resultPanel();
    else if (s.status === 'late') latePanel();
    else pausePanel();
  };
  firstPanel();

  return {
    playing: () => mode === 'play',
    /** The saved game was replaced by a later one from another device. */
    reload() {
      s = load();
      drag = null; hen = null; henAt = Infinity; petals = []; crumbs = []; floats = []; finishing = false;
      hideNote();
      if (lay) place();
      updateHud();
      firstPanel();
    },
    unmount() {
      if (mode === 'play') { tick(); drop(); }
      save();
      mode = 'gone';
      clearInterval(ticker);
      clearTimeout(noteTimer);
      cancelAnimationFrame(raf);
      watcher.disconnect();
      document.removeEventListener('visibilitychange', away);
      window.removeEventListener('pagehide', leaving);
      root.replaceChildren();
    },
  };
}

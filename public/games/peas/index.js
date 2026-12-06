import { calmMotion, el, fitCanvas } from '../../js/dom.js';
import { otherLang, setLang } from '../../js/i18n.js';
import { tone } from '../../js/sound.js';
import { read, recordProgress, setSetting, settings, write } from '../../js/store.js';
import { drawBasket, drawBowl, drawTable, layout, placeInside, rimDistance } from '../buckwheat/scene.js';
import { bendAt, drawPea, drawPod } from './draw.js';
import * as L from './logic.js';
import { t } from './text.js';

const NOTES = [392, 440, 523, 587, 659, 784, 880, 1047];
const sounds = {
  zip: u => tone(240 + u * 260, { type: 'triangle', time: 0.05, volume: 0.045 }),
  open: () => { tone(330, { type: 'triangle', time: 0.09, volume: 0.1 }); tone(495, { time: 0.16, volume: 0.07, delay: 0.05 }); },
  out: i => tone(NOTES[i % NOTES.length], { time: 0.22, volume: 0.07 }),
  land: () => tone(300 + Math.random() * 70, { type: 'triangle', time: 0.06, volume: 0.05 }),
  basket: () => { tone(200, { time: 0.2, volume: 0.09 }); tone(140, { time: 0.16, volume: 0.06, delay: 0.1 }); },
  win: () => [392, 494, 587, 784].forEach((f, i) => tone(f, { type: 'triangle', time: 0.35, volume: 0.08, delay: i * 0.11 })),
};
const inside = (v, min, max) => Math.max(min, Math.min(max, v));

export function mount(root, { onMenu }) {
  const canvas = el('canvas', { role: 'img' });
  const hud = {
    menu: el('button.quiet', { onclick: () => onMenu() }), level: el('span.hud-level'),
    score: el('strong'), scoreLabel: el('span'), left: el('strong'), leftLabel: el('span'),
    pause: el('button.quiet', { onclick: () => { if (mode === 'play') pause(); } }),
  };
  const panel = el('section.panel', { hidden: true });
  const stage = el('div.stage', {}, canvas, panel);
  root.replaceChildren(el('div.buckwheat', {}, el('header.hud', {}, hud.menu,
    el('div.hud-mid', {}, el('div.hud-stat', {}, hud.score, hud.scoreLabel), el('div.hud-name', {}, hud.level), el('div.hud-stat', {}, hud.left, hud.leftLabel)),
    hud.pause), stage));

  function load() {
    const saved = read('save:peas');
    if (!L.validSave(saved)) return null;
    // A pea that was in the air when the app closed has landed.
    for (const p of saved.pods.flatMap(x => x.peas)) if (p.place === 'air') L.intoBowl(saved, p);
    return saved;
  }
  let s = load(), mode = 'panel', showPanel = null;
  let ctx, base, lay, raf = 0, lastFrame = 0;
  let pod = null;    // where the pod is now: its middle x, y, its home, how wide it is open, its fall into the basket
  let flying = [];   // peas in the air and rolling ones
  let hand = null;   // what the finger does: 'pod' (a stroke), 'drag' (the empty pod), 'pea' or 'none'
  const save = () => { if (s) write('save:peas', s); };

  // Sizes and places
  const len = () => Math.min(lay.area.w * 0.94, 560);
  const half = () => len() * 0.085;
  const peaSize = (p, kind) => half() * (kind === 'bean' ? 0.5 : 0.62) * p.size;
  const sizeInBowl = (p, kind) => Math.min(peaSize(p, kind), lay.bowl.rx * (kind === 'bean' ? 0.085 : 0.1) * p.size);
  const home = () => ({ x: lay.area.x + lay.area.w / 2, y: lay.area.y + lay.area.h * 0.46 });
  const tablePlace = p => ({ x: lay.area.x + p.x * lay.area.w, y: lay.area.y + p.y * lay.area.h });
  const along = p => (p.x - pod.x) / len() + 0.5;
  const kindOfPea = p => s.pods.find(x => x.peas.includes(p)).kind;

  // Levels
  function begin(from) {
    s = L.startLevel(from);
    s.changed = Date.now();
    flying = [];
    hand = null;
    nextPod(true);
    drawBase();
    play();
    save();
  }
  function nextPod(slide) {
    const data = L.podNow(s), h = home();
    pod = data && { x: h.x, y: slide && !calmMotion() ? -60 : h.y, home: h, wide: data.open ? 1 : 0, fall: null };
  }
  function play() {
    closePanel();
    mode = 'play';
    updateHud();
    wake();
    check();
  }
  function pause() {
    letGo();
    mode = 'panel';
    save();
    pausePanel();
  }
  function changed() {
    s.changed = Date.now();
    save();
    updateHud();
    wake();
  }
  /** Is everything in its place? */
  function check() {
    if (!L.finishLevel(s)) return;
    mode = 'panel';
    changed();
    recordProgress('peas', { score: s.score, level: s.level, finished: true });
    sounds.win();
    resultPanel();
  }

  // Hands
  const point = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: e.timeStamp }; };
  function overPod(p, extra) {
    const u = along(p);
    return u > -0.1 && u < 1.1 && Math.abs(p.y - pod.y - bendAt(L.podNow(s), inside(u, 0, 1), len())) < half() + extra;
  }

  canvas.addEventListener('pointerdown', e => {
    if (mode !== 'play' || hand || e.button > 0) return;
    const p = point(e), data = L.podNow(s);
    let near = null, dist = Math.max(half() * 0.9, e.pointerType === 'touch' ? 28 : 16);
    for (const pea of L.looseOnes(s)) {
      const at = tablePlace(pea), d = Math.hypot(at.x - p.x, at.y - p.y);
      if (d < dist && !flying.some(f => f.pea === pea)) { near = { what: 'pea', pea, ...at }; dist = d; }
    }
    if (near) hand = near;
    else if (data && !pod.fall && overPod(p, 26)) hand = L.isEmpty(data) ? { what: 'drag', dx: p.x - pod.x, dy: p.y - pod.y } : { what: 'pod' };
    else hand = { what: 'none' }; // a stroke may begin next to the pod
    Object.assign(hand, { id: e.pointerId, last: p, trail: [p] });
    try { canvas.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    if (hand.what === 'pod' && data.open) pushOut(data, along(p), along(p));
    wake();
  });

  canvas.addEventListener('pointermove', e => {
    if (!hand || hand.id !== e.pointerId || mode !== 'play') return;
    const p = point(e), data = L.podNow(s);
    if (hand.what === 'none' && data && !pod.fall && !L.isEmpty(data) && overPod(p, 14)) { hand.what = 'pod'; hand.last = p; }
    if (hand.what === 'pod' && data && overPod(p, 60)) {
      const from = along(hand.last), to = along(p);
      if (data.open) pushOut(data, from, to);
      else {
        const size = () => (data.seam ? data.seam[1] - data.seam[0] : 0), before = size();
        if (L.unzip(data, from, to)) { sounds.open(); changed(); }
        else if (Math.floor(size() * 16) > Math.floor(before * 16)) sounds.zip(size());
      }
    }
    if (hand.what === 'drag') { pod.x = p.x - hand.dx; pod.y = p.y - hand.dy; }
    if (hand.what === 'pea') { hand.x = inside(p.x, 0, lay.W); hand.y = inside(p.y, 0, lay.H); }
    hand.last = p;
    hand.trail.push(p);
    while (hand.trail.length > 2 && p.t - hand.trail[0].t > 90) hand.trail.shift();
    wake();
  });

  const stop = e => { if (hand?.id === e.pointerId) letGo(e.type === 'pointerup' ? e.timeStamp : null); };
  canvas.addEventListener('pointerup', stop);
  canvas.addEventListener('pointercancel', stop);

  /** Let go close to a bowl, or thrown towards it. */
  function reaches(b, at, h, time) {
    if (rimDistance(b, at.x, at.y) < 60) return true;
    const a = h.trail[0], z = h.trail.at(-1), dt = Math.max(16, z.t - a.t) / 1000;
    const vx = (z.x - a.x) / dt, vy = (z.y - a.y) / dt, v = Math.hypot(vx, vy), dx = b.x - at.x, dy = b.y - at.y;
    return time !== null && time - z.t < 70 && v > 420 && (vx * dx + vy * dy) / (v * Math.hypot(dx, dy)) > 0.75;
  }

  function letGo(time = null) {
    const h = hand;
    hand = null;
    if (!h) return;
    if (h.what === 'pea') {
      if (reaches(lay.bowl, h, h, time)) fly(h.pea, h);
      else {
        h.pea.x = inside((h.x - lay.area.x) / lay.area.w, 0, 1);
        h.pea.y = inside((h.y - lay.area.y) / lay.area.h, 0, 1);
      }
    }
    if (h.what === 'drag' && reaches(lay.basket, pod, h, time)) pod.fall = { x: pod.x, y: pod.y, t: 0 };
    save();
    wake();
  }

  function pushOut(data, from, to) {
    const out = L.letOut(data, from, to);
    if (!out.length) return;
    for (const pea of out) {
      const i = data.peas.indexOf(pea), u = L.spot(data, i), at = { x: pod.x + (u - 0.5) * len(), y: pod.y + bendAt(data, u, len()) };
      sounds.out(i);
      if (pea.place === 'table') flying.push({ pea, kind: data.kind, from: at, to: tablePlace(pea), t: 0, time: 0.9, high: 18 });
      else fly(pea, at);
    }
    changed();
  }
  function fly(pea, { x, y }) {
    pea.place = 'air';
    flying.push({ pea, kind: kindOfPea(pea), from: { x, y }, to: placeInside(lay.bowl, pea.id), t: 0, time: 0.55 + Math.random() * 0.15, high: 60 + Math.random() * 50 });
    wake();
  }

  // Moving and drawing, only while something moves
  function wake() { if (!raf && lay) { lastFrame = performance.now(); raf = requestAnimationFrame(frame); } }
  function frame(now) {
    raf = 0;
    const dt = inside((now - lastFrame) / 1000, 0.001, 0.04);
    lastFrame = now;
    const moving = mode === 'play' && step(dt);
    draw();
    if (moving && !raf) raf = requestAnimationFrame(frame);
  }

  function step(dt) {
    let moving = flying.length > 0, landed = false;
    for (const f of flying) {
      f.t = Math.min(1, f.t + dt / f.time);
      if (f.t === 1 && f.pea.place === 'air') { L.intoBowl(s, f.pea); sounds.land(); landed = true; }
    }
    flying = flying.filter(f => f.t < 1);
    const data = L.podNow(s);
    if (data) {
      if (data.open && pod.wide < 1) { pod.wide = Math.min(1, pod.wide + dt * 5); moving = true; }
      if (pod.fall) {
        moving = true;
        pod.fall.t = Math.min(1, pod.fall.t + dt / 0.35);
        if (pod.fall.t === 1) { L.intoBasket(data); sounds.basket(); nextPod(true); landed = true; }
      } else if (hand?.what !== 'drag' && Math.hypot(pod.home.x - pod.x, pod.home.y - pod.y) > 0.5) {
        const k = 1 - Math.exp(-8 * dt);
        pod.x += (pod.home.x - pod.x) * k;
        pod.y += (pod.home.y - pod.y) * k;
        moving = true;
      }
    }
    if (landed) { changed(); drawBase(); check(); }
    return moving;
  }

  function drawBase() {
    if (!base || !lay) return;
    const c = fitCanvas(base, lay.W, lay.H);
    drawTable(c, lay);
    const peas = s ? s.pods.flatMap(x => x.peas.filter(p => p.place === 'bowl').map(p => ({ p, kind: x.kind }))) : [];
    const empty = s ? s.pods.filter(x => x.gone) : [];
    drawBowl(c, lay.bowl, () => {
      for (const { p, kind } of peas) { const q = placeInside(lay.bowl, p.id); drawPea(c, kind, q.x, q.y, sizeInBowl(p, kind), p.id); }
    });
    drawBasket(c, lay.basket, () => {
      for (const x of empty) {
        const q = placeInside(lay.basket, x.id * 7 + 3), size = lay.basket.rx * 0.8;
        c.save();
        c.translate(q.x * 0.6 + lay.basket.x * 0.4, q.y);
        c.rotate(Math.sin(x.id * 5.1) * 0.35);
        c.translate(-size / 2, 0);
        drawPod(c, x, size, size * 0.1, 1);
        c.restore();
      }
    });
    c.font = `${lay.wide ? 17 : 15}px Geist, sans-serif`;
    c.textAlign = 'center';
    c.fillStyle = '#5c4431';
    for (const [b, text] of [[lay.bowl, `${t('bowl')}  ${peas.length}`], [lay.basket, `${t('basket')}  ${empty.length}`]]) {
      c.fillText(text, b.x, b.y + b.deep + b.ry * 0.5 + (lay.wide ? 34 : 22));
    }
    wake();
  }

  function draw() {
    ctx.clearRect(0, 0, lay.W, lay.H);
    ctx.drawImage(base, 0, 0, lay.W, lay.H);
    if (!s) return;
    drawWaiting();
    for (const p of L.looseOnes(s)) {
      if (hand?.pea === p || flying.some(f => f.pea === p)) continue;
      const q = tablePlace(p), kind = kindOfPea(p), r = peaSize(p, kind);
      ctx.fillStyle = 'rgba(74,46,20,0.14)';
      ctx.beginPath(); ctx.ellipse(q.x + r * 0.15, q.y + r * 0.7, r * 0.9, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
      drawPea(ctx, kind, q.x, q.y, r, p.id);
    }
    const data = L.podNow(s);
    if (data) drawBigPod(data);
    for (const f of flying) {
      const rolls = f.pea.place === 'table', k = rolls ? 1 - (1 - f.t) ** 2 : f.t, r = peaSize(f.pea, f.kind), end = rolls ? r : sizeInBowl(f.pea, f.kind);
      drawPea(ctx, f.kind, f.from.x + (f.to.x - f.from.x) * k, f.from.y + (f.to.y - f.from.y) * k - Math.sin(f.t * Math.PI) * f.high, r + (end - r) * f.t, f.pea.id);
    }
    if (hand?.what === 'pea') { const kind = kindOfPea(hand.pea); drawPea(ctx, kind, hand.x, hand.y, peaSize(hand.pea, kind) * 1.12, hand.pea.id); }
    drawHint(data);
  }

  /** The pods that wait, small, at the top of the table. */
  function drawWaiting() {
    const waiting = s.pods.filter(x => !x.gone).slice(1), perRow = 6, gap = Math.min(94, lay.area.w / perRow);
    waiting.forEach((x, i) => {
      const row = Math.floor(i / perRow), n = Math.min(perRow, waiting.length - row * perRow);
      ctx.save();
      ctx.translate(lay.area.x + lay.area.w / 2 + (i % perRow - (n - 1) / 2) * gap, lay.area.y + 16 + row * 26);
      ctx.rotate(Math.sin(x.id * 3.7) * 0.22);
      ctx.translate(-gap * 0.42, 0);
      drawPod(ctx, x, gap * 0.84, gap * 0.09, 0);
      ctx.restore();
    });
  }

  function drawBigPod(data) {
    let { x, y } = pod, k = 1;
    const f = pod.fall;
    if (f) {
      x = f.x + (lay.basket.x - f.x) * f.t;
      y = f.y + (lay.basket.y - f.y) * f.t - Math.sin(f.t * Math.PI) * 40;
      k = 1 - f.t * (1 - lay.basket.rx * 0.8 / len());
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    ctx.translate(-len() / 2, 0);
    drawPod(ctx, data, len(), half(), pod.wide, () => data.peas.forEach((p, i) => {
      if (p.place !== 'pod') return;
      const u = L.spot(data, i);
      drawPea(ctx, data.kind, u * len(), bendAt(data, u, len()), peaSize(p, data.kind), p.id);
    }));
    ctx.restore();
  }

  /** One quiet line above the pod: in the first level, and later only when runaway peas are all that is left. */
  function drawHint(data) {
    if (mode !== 'play' || pod?.fall) return;
    const loose = !data && L.looseOnes(s).length > 0 && !flying.length;
    if (!loose && (s.level > 1 || !data)) return;
    const h = home();
    ctx.font = `${lay.wide ? 19 : 17}px Geist, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6b5645';
    ctx.fillText(t('hints')[loose ? 'loose' : !data.open ? 'open' : L.isEmpty(data) ? 'basket' : 'out'], h.x, h.y - half() - Math.max(30, len() * 0.1));
  }

  // Panels
  function openPanel(content) {
    showPanel = content;
    panel.replaceChildren(el('div.sheet', {}, ...content().filter(Boolean)));
    panel.hidden = false;
    hud.pause.disabled = true;
    panel.querySelector('button.main')?.focus({ preventScroll: true });
    wake();
  }
  function closePanel() { panel.hidden = true; showPanel = null; hud.pause.disabled = false; }
  const main = (text, onclick) => el('button.main', { onclick }, text);
  const link = (text, onclick) => el('button.link', { onclick }, text);

  const startPanel = () => openPanel(() => [el('h2', {}, t('title')), ...t('how').map(line => el('p', {}, line)), main(t('play'), () => begin({}))]);
  const pausePanel = () => openPanel(() => {
    const sound = el('button.toggle', { type: 'button' });
    const show = () => { sound.replaceChildren(el('span', {}, t('sound')), el('em', {}, settings.sound ? t('on') : t('off'))); sound.setAttribute('aria-pressed', settings.sound); };
    sound.onclick = () => { setSetting('sound', !settings.sound); show(); };
    show();
    let asked = false;
    const fresh = link(t('fresh'), () => { if (asked) begin({}); else { asked = true; fresh.textContent = t('sure'); } });
    return [el('h2', {}, t('paused')), el('p', {}, t('pausedBody')), main(t('resume'), play), el('div.toggles', {}, sound),
      el('div.links', {}, link(t('again'), () => begin(s.start)), s.level > 1 && fresh, link(otherLang(), () => { setLang(); refresh(); }))];
  });
  const resultPanel = () => openPanel(() => [
    el('h2', {}, t('done', s.level)), el('p', {}, t('got', s.score - s.start.score)), s.start.score > 0 && el('p', {}, t('all', s.score)),
    el('div.task', {}, el('p.task-place', {}, t('nextUp')), el('h3', {}, t('kinds')[L.kindOf(s.level + 1)])),
    main(t('next'), () => begin({ level: s.level + 1, score: s.score })),
  ]);
  function firstPanel() { if (!s) startPanel(); else if (s.status === 'done') resultPanel(); else pausePanel(); }

  function updateHud() {
    hud.menu.textContent = t('menu');
    hud.pause.textContent = t('pause');
    hud.level.textContent = t('level', s ? s.level : 1);
    hud.score.textContent = s ? s.score : 0;
    hud.scoreLabel.textContent = t('score');
    hud.left.textContent = s ? L.podsLeft(s) : 0;
    hud.leftLabel.textContent = t('left');
    canvas.setAttribute('aria-label', t('table'));
  }
  function refresh() { updateHud(); drawBase(); if (showPanel) openPanel(showPanel); }

  // Size, tabs, start
  /** Everything that moves arrives at once. */
  function settle() {
    letGo();
    for (const f of flying) if (f.pea.place === 'air') L.intoBowl(s, f.pea);
    flying = [];
    if (pod?.fall) L.intoBasket(L.podNow(s));
  }
  function resize() {
    const W = stage.clientWidth, H = stage.clientHeight;
    if (!W || !H || (lay && lay.W === W && lay.H === H)) return;
    if (lay) settle();
    lay = layout(W, H, 11);
    ctx = fitCanvas(canvas, W, H);
    base ??= document.createElement('canvas');
    if (s) nextPod(false);
    drawBase();
    draw();
    if (mode === 'play') { updateHud(); save(); check(); }
  }
  const watcher = new ResizeObserver(resize);
  const away = () => { if (document.hidden && mode === 'play') pause(); };
  document.addEventListener('visibilitychange', away);
  window.addEventListener('pagehide', save);
  resize();
  watcher.observe(stage);
  document.fonts?.ready.then(() => drawBase());
  updateHud();
  firstPanel();

  return {
    playing: () => mode === 'play',
    /** The saved game was replaced by a later one from another device. */
    reload() {
      s = load();
      flying = [];
      hand = pod = null;
      if (lay && s) nextPod(false);
      drawBase();
      updateHud();
      firstPanel();
    },
    unmount() {
      settle();
      save();
      mode = 'gone';
      cancelAnimationFrame(raf);
      watcher.disconnect();
      document.removeEventListener('visibilitychange', away);
      window.removeEventListener('pagehide', save);
      root.replaceChildren();
    },
  };
}

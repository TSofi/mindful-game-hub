// Rules of Buckwheat Sort. No screen, no sound, no clock: everything here can be tested.

export const RIGHT = 10;
export const WRONG = 5;
export const TEN_BONUS = 10;
export const LEVEL_BONUS = 30;
export const MISTAKE_COST = 8;
export const SECOND_BONUS = 2;
export const HEN_EATS = 4;
export const REST_AFTER = 17 * 60 * 1000;
export const BREAK_LENGTH = 60 * 1000;

export const GOOD_KINDS = ['good', 'light', 'large'];
const BAD_KINDS = ['dark', 'pale', 'spotted', 'deformed', 'unripe'];
const DEBRIS = ['chunk', 'oat', 'petal'];
export const ALL_KINDS = [...GOOD_KINDS, ...BAD_KINDS, ...DEBRIS];

export const isGood = kind => GOOD_KINDS.includes(kind);

// Levels come in sacks of five, and every level in a sack is a different task:
//   new    a kind of grain that was not there before
//   many   one kind of bad grain comes more often than the others
//   wind   gusts move the grains and bring new ones
//   order  only one thing goes into the bowl today, and it is not buckwheat
//   candle it is dark, the light follows the hand
//   heap   everything lies in one pile, the end of the sack
export const SACK = 5;
const FIRST_SIZES = [11, 14, 17, 20, 28];
const MORE = { new: 0, many: 0, wind: -4, order: 0, candle: -8, heap: 12 };
const NEW = { 1: ['chunk', 'petal'], 2: ['dark'], 3: ['deformed'], 4: ['spotted'], 6: ['pale', 'oat'], 9: ['unripe'] };
const ORDERS = ['petal', 'oat', 'chunk'];

export const placeInSack = level => ({ sack: Math.ceil(level / SACK), step: (level - 1) % SACK + 1 });

export function taskOf(level) {
  const { sack, step } = placeInSack(level);
  if (NEW[level]) return { type: 'new', kinds: NEW[level] };
  const type = ['many', 'wind', 'order', 'candle', 'heap'][step - 1];
  if (type === 'many') return { type, kinds: [BAD_KINDS[(sack - 3) % BAD_KINDS.length]] };
  if (type === 'order') return { type, want: ORDERS[(sack - 2) % ORDERS.length] };
  return { type };
}
export function levelSize(level) {
  const { sack, step } = placeInSack(level);
  return sack === 1 ? FIRST_SIZES[step - 1] : Math.min(48, 18 + sack * 4) + MORE[taskOf(level).type];
}
/** How many grains are not on the table yet: the wind brings them later. */
const broughtByWind = (level, type, size) => (type === 'wind' ? Math.round(size * 0.45) : level > 1 && (type === 'new' || type === 'many') ? 4 : 0);
/** 39 seconds for the 11 grains of level 1, 78 for the 26 of level 6. By candle everything is slower. */
export const timeLimit = s => Math.round((39 + (s.grains.length - 11) * 2.6) * (s.task?.type === 'candle' ? 1.4 : 1));
/** Does this kind go into the bowl in this level? */
export const forBowl = (s, kind) => (s.task?.want ? kind === s.task.want : isGood(kind));
/** One visit in a small level, one more for every 15 grains. */
export const henVisits = grains => 1 + Math.floor(grains / 15);
/** Chance that the hen sets off, by the number of mistakes she could eat. */
export const henChance = mistakes => (mistakes >= 4 ? 1 : [0, 0.25, 0.4, 0.6][mistakes]);

const pick = (list, rng) => list[Math.floor(rng() * list.length)];

/** Of every level, 65% goes into the bowl and 35% into the basket. */
export const BOWL_SHARE = 0.65;

function pickForBasket(level, task, rng) {
  // With an order, only things that cannot be mixed up with the wanted one.
  if (task.want) return pick([...GOOD_KINDS, 'dark', ...(task.want === 'chunk' ? ['petal', 'oat'] : ['chunk'])], rng);
  if (task.kinds && rng() < 0.5) return pick(task.kinds, rng);
  return pick(Object.keys(NEW).filter(l => l <= level).flatMap(l => NEW[l]), rng);
}

/** The kinds of a whole level in a random order. Every kind the level is about comes at least once. */
function pickKinds(level, task, rng) {
  const size = levelSize(level), bowl = Math.round(size * BOWL_SHARE), sure = task.kinds ?? [];
  const kinds = Array.from({ length: size }, (_, i) => (i < bowl ? task.want ?? pick(GOOD_KINDS, rng) : sure[i - bowl] ?? pickForBasket(level, task, rng)));
  for (let i = size - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  return kinds;
}

const SIZES = {
  good: [10, 13.5], light: [10, 13.5], large: [13, 16], dark: [9.5, 13.5], pale: [7.5, 9.5],
  spotted: [10.5, 13.5], deformed: [10.5, 13.5], unripe: [9.5, 13.5], chunk: [8, 11], oat: [9, 11], petal: [8, 10],
};

export function makeGrain(id, kind, rng = Math.random) {
  const [min, max] = SIZES[kind];
  const g = { id, kind, size: min + rng() * (max - min), angle: rng() * Math.PI * 2, x: 0.5, y: 0.5, bin: null };
  if (kind === 'spotted') g.spot = { dx: (rng() - 0.5) * 0.7, dy: (rng() - 0.5) * 0.7, r: 0.14 + rng() * 0.07 };
  if (kind === 'chunk') g.edge = Array.from({ length: 7 }, () => 0.65 + rng() * 0.4);
  return g;
}

/** Spread grains over the table: of several random places, take the emptiest. x and y go from 0 to 1. */
function scatter(grains, ratio, rng) {
  grains.forEach((g, i) => {
    let best = -1;
    for (let n = 0; n < 12; n++) {
      const x = rng(), y = rng();
      let near = Infinity;
      for (let j = 0; j < i; j++) near = Math.min(near, Math.hypot((x - grains[j].x) * ratio, y - grains[j].y));
      if (near > best) { best = near; g.x = x; g.y = y; }
    }
  });
}

/** One pile in the middle of the table, thicker in its center. */
function pile(grains, ratio, rng) {
  const size = Math.sqrt(grains.length * 0.0026 / Math.PI), wide = Math.sqrt(ratio);
  const inside = v => Math.max(0, Math.min(1, v));
  for (const g of grains) {
    const a = rng() * Math.PI * 2, r = size * rng() ** 0.65;
    g.x = inside(0.5 + Math.cos(a) * r / wide);
    g.y = inside(0.5 + Math.sin(a) * r * wide);
  }
}

export function startLevel({ level = 1, score = 0, row = 0, bestRow = 0, timed = false, ratio = 1 } = {}, rng = Math.random) {
  const task = taskOf(level);
  const kinds = pickKinds(level, task, rng);
  const grains = kinds.map((kind, id) => makeGrain(id, kind, rng));
  if (task.type === 'heap') {
    pile(grains, ratio, rng);
    grains.sort(() => rng() - 0.5);
  } else scatter(grains, ratio, rng);
  const later = broughtByWind(level, task.type, grains.length);
  if (later) for (const g of grains.slice(-later)) g.away = true;
  return {
    v: 1, status: 'play', level, task, score, row, bestRow, timed, elapsed: 0, grains,
    start: { level, score, row, bestRow },
    sums: { right: 0, rightPoints: 0, lost: 0, returned: 0, tens: 0 },
    mistakes: [], visits: 0, result: null,
  };
}

export const left = s => s.grains.reduce((n, g) => n + (g.bin ? 0 : 1), 0);
export const onTable = s => s.grains.reduce((n, g) => n + (g.bin || g.away ? 0 : 1), 0);
export const secondsLeft = s => Math.max(0, Math.ceil(timeLimit(s) - s.elapsed / 1000));
export const edible = s => s.mistakes.filter(m => !m.eaten);

/** Put a grain into the 'bowl' or the 'basket'. Returns what happened, or null if it was already sorted. */
export function sortGrain(s, id, bin) {
  const g = s.grains.find(x => x.id === id);
  if (!g || g.bin || s.status !== 'play') return null;
  g.bin = bin;
  if (forBowl(s, g.kind) === (bin === 'bowl')) {
    s.score += RIGHT;
    s.sums.right++;
    s.sums.rightPoints += RIGHT;
    s.row++;
    s.bestRow = Math.max(s.bestRow, s.row);
    const ten = s.row % 10 === 0;
    if (ten) { s.score += TEN_BONUS; s.sums.tens += TEN_BONUS; }
    return { right: true, points: RIGHT, ten: ten ? s.row : 0, note: null };
  }
  const cost = Math.min(WRONG, s.score);
  s.score -= cost;
  s.sums.lost += cost;
  s.row = 0;
  s.mistakes.push({ id, kind: isGood(g.kind) ? 'good' : g.kind, cost, at: s.elapsed, eaten: false });
  return { right: false, points: -cost, ten: 0, note: s.mistakes.length % 4 === 0 ? mistakeNote(s.mistakes, s.task?.want) : null };
}

/** Four mistakes in less than 6 seconds: a joke. Slower: a hint about the most frequent one, or about the order. */
export function mistakeNote(mistakes, want) {
  const last = mistakes.slice(-4);
  if (last[3].at - last[0].at < 6000) return { type: 'joke' };
  if (want) return { type: 'order', want };
  const counts = {};
  for (const m of mistakes) counts[m.kind] = (counts[m.kind] || 0) + 1;
  let kind = last[3].kind;
  for (const k in counts) if (counts[k] > counts[kind]) kind = k;
  return { type: 'hint', kind };
}

export const henCanCome = s => s.visits < henVisits(s.grains.length) && edible(s).length > 0;
export const henDecides = (s, rng = Math.random) => henCanCome(s) && rng() < henChance(edible(s).length);

export const binOf = (s, id) => s.grains.find(g => g.id === id)?.bin;

/** The hen eats one mistake, only from the bin she stands at: its points come back and it no longer counts. */
export function eatOne(s, bin) {
  const m = edible(s).find(x => !bin || binOf(s, x.id) === bin);
  if (!m) return null;
  m.eaten = true;
  s.score += m.cost;
  s.sums.returned += m.cost;
  return m;
}

export function finishLevel(s) {
  if (s.status !== 'play' || left(s) > 0) return null;
  const mistakes = edible(s).length;
  const level = Math.max(0, LEVEL_BONUS - mistakes * MISTAKE_COST);
  const time = s.timed ? secondsLeft(s) * SECOND_BONUS : 0;
  s.score += level + time;
  s.status = 'done';
  s.result = { before: s.start.score, ...s.sums, mistakes, eaten: s.mistakes.length - mistakes, level, time, total: s.score };
  return s.result;
}

/** A break is a minute without touching the game. After 17 minutes without one, touch() returns true once. */
export function restWatch() {
  let start = null, last = null;
  return {
    touch(now) {
      if (last === null || now - last >= BREAK_LENGTH) start = now;
      last = now;
      if (now - start < REST_AFTER) return false;
      start = now;
      return true;
    },
  };
}

/** What another device needs to continue: the beginning of the level, not every grain. */
export function toResume(s) {
  const next = s.status === 'done' ? { level: s.level + 1, score: s.score, row: s.row, bestRow: s.bestRow } : s.start;
  return { at: s.changed || 0, start: next };
}
export const fromResume = r => ({ ...startLevel(r.start), changed: r.at });

/** Older saves have moldy grains; they are unripe ones now. */
export function renewSave(s) {
  const renew = x => { if (x?.kind === 'moldy') { x.kind = 'unripe'; delete x.mold; } };
  if (Array.isArray(s?.grains)) s.grains.forEach(renew);
  if (Array.isArray(s?.mistakes)) s.mistakes.forEach(renew);
  if (Array.isArray(s?.task?.kinds)) s.task.kinds = s.task.kinds.map(k => (k === 'moldy' ? 'unripe' : k));
  return s;
}

/** A saved game from the browser: use it only if it looks whole. */
export function validSave(s) {
  return !!s && s.v === 1 && ['play', 'done', 'late'].includes(s.status) && Array.isArray(s.grains) && s.grains.length > 0
    && (!s.task || s.task.type in MORE) && s.grains.every(g => ALL_KINDS.includes(g.kind)) && Array.isArray(s.mistakes) && !!s.start && !!s.sums
    && (s.status !== 'done' || !!s.result);
}

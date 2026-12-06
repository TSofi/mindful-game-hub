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
const BAD_KINDS = ['dark', 'pale', 'spotted', 'deformed', 'moldy'];
const DEBRIS = ['chunk', 'oat', 'petal'];
export const ALL_KINDS = [...GOOD_KINDS, ...BAD_KINDS, ...DEBRIS];

export const isGood = kind => GOOD_KINDS.includes(kind);
export const levelSize = level => Math.min(80, 8 + level * 3);
/** Level 1 gives 39 seconds, level 6 gives 78. */
export const timeLimit = level => Math.round(39 + (level - 1) * 7.8);
/** One visit in a small level, one more for every 15 grains. */
export const henVisits = grains => 1 + Math.floor(grains / 15);
/** Chance that the hen sets off, by the number of mistakes she could eat. */
export const henChance = mistakes => (mistakes >= 4 ? 1 : [0, 0.25, 0.4, 0.6][mistakes]);

const pick = (list, rng) => list[Math.floor(rng() * list.length)];

function pickKind(level, rng) {
  if (rng() < Math.min(0.3, 0.12 + level * 0.015)) {
    const r = rng();
    return r < 0.45 ? 'chunk' : r < 0.72 ? 'oat' : 'petal';
  }
  const bad = 0.35 + Math.min(level - 1, 7) * 0.03;
  return pick(rng() < bad ? BAD_KINDS : GOOD_KINDS, rng);
}

const SIZES = {
  good: [10, 13.5], light: [10, 13.5], large: [13, 16], dark: [9.5, 13.5], pale: [7.5, 9.5],
  spotted: [10.5, 13.5], deformed: [10.5, 13.5], moldy: [9.5, 13.5], chunk: [8, 11], oat: [9, 11], petal: [8, 10],
};

export function makeGrain(id, kind, rng = Math.random) {
  const [min, max] = SIZES[kind];
  const g = { id, kind, size: min + rng() * (max - min), angle: rng() * Math.PI * 2, x: 0.5, y: 0.5, bin: null };
  if (kind === 'moldy') g.mold = Array.from({ length: 3 }, () => ({ dx: rng() - 0.5, dy: rng() - 0.5, r: 0.15 + rng() * 0.12 }));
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

export function startLevel({ level = 1, score = 0, row = 0, bestRow = 0, timed = false, ratio = 1 } = {}, rng = Math.random) {
  const kinds = Array.from({ length: levelSize(level) }, () => pickKind(level, rng));
  if (!kinds.some(isGood)) kinds[0] = 'good';
  if (kinds.every(isGood)) kinds[0] = 'dark';
  const grains = kinds.map((kind, id) => makeGrain(id, kind, rng));
  scatter(grains, ratio, rng);
  return {
    v: 1, status: 'play', level, score, row, bestRow, timed, elapsed: 0, grains,
    start: { level, score, row, bestRow },
    sums: { right: 0, rightPoints: 0, lost: 0, returned: 0, tens: 0 },
    mistakes: [], visits: 0, result: null,
  };
}

export const left = s => s.grains.reduce((n, g) => n + (g.bin ? 0 : 1), 0);
export const secondsLeft = s => Math.max(0, Math.ceil(timeLimit(s.level) - s.elapsed / 1000));
export const edible = s => s.mistakes.filter(m => !m.eaten);

/** Put a grain into the 'bowl' or the 'basket'. Returns what happened, or null if it was already sorted. */
export function sortGrain(s, id, bin) {
  const g = s.grains.find(x => x.id === id);
  if (!g || g.bin || s.status !== 'play') return null;
  g.bin = bin;
  if (isGood(g.kind) === (bin === 'bowl')) {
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
  return { right: false, points: -cost, ten: 0, note: s.mistakes.length % 4 === 0 ? mistakeNote(s.mistakes) : null };
}

/** Four mistakes in less than 6 seconds: a joke. Slower: a hint about the most frequent one. */
export function mistakeNote(mistakes) {
  const last = mistakes.slice(-4);
  if (last[3].at - last[0].at < 6000) return { type: 'joke' };
  const counts = {};
  for (const m of mistakes) counts[m.kind] = (counts[m.kind] || 0) + 1;
  let kind = last[3].kind;
  for (const k in counts) if (counts[k] > counts[kind]) kind = k;
  return { type: 'hint', kind };
}

export const henCanCome = s => s.visits < henVisits(s.grains.length) && edible(s).length > 0;
export const henDecides = (s, rng = Math.random) => henCanCome(s) && rng() < henChance(edible(s).length);

/** The hen eats one mistake: its points come back and it no longer counts. */
export function eatOne(s) {
  const m = edible(s)[0];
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

/** A saved game from the browser: use it only if it looks whole. */
export function validSave(s) {
  return !!s && s.v === 1 && ['play', 'done', 'late'].includes(s.status) && Array.isArray(s.grains) && s.grains.length > 0
    && s.grains.every(g => ALL_KINDS.includes(g.kind)) && Array.isArray(s.mistakes) && !!s.start && !!s.sums
    && (s.status !== 'done' || !!s.result);
}

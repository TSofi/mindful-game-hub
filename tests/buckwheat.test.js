import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../public/games/buckwheat/logic.js';

/** A level with exactly these grains. */
function level(kinds, opts = {}) {
  const s = L.startLevel(opts);
  delete s.task;
  s.grains = kinds.map((k, i) => L.makeGrain(i, k));
  return s;
}
const total = r => r.before + r.rightPoints - r.lost + r.returned + r.tens + r.level + r.time;

test('right is +10, wrong is -5, never below 0', () => {
  const s = level(['good', 'dark', 'good', 'good']);
  L.sortGrain(s, 0, 'basket');
  assert.equal(s.score, 0);
  L.sortGrain(s, 1, 'basket');
  assert.equal(s.score, 10);
  L.sortGrain(s, 2, 'basket');
  assert.equal(s.score, 5);
  assert.equal(L.sortGrain(s, 2, 'bowl'), null, 'a grain is sorted only once');
});

test('end of level: +30, -8 per mistake, never below 0', () => {
  for (const [mistakes, bonus] of [[0, 30], [1, 22], [3, 6], [4, 0], [6, 0]]) {
    const s = level(Array(7).fill('good'));
    s.grains.forEach((g, i) => L.sortGrain(s, g.id, i < mistakes ? 'basket' : 'bowl'));
    assert.equal(L.finishLevel(s).level, bonus);
  }
});

test('the lines of the result always add up to the score', () => {
  for (let n = 0; n < 300; n++) {
    const s = L.startLevel({ level: 1 + n % 15, score: n % 4 * 7, row: n % 12, timed: n % 2 === 0 });
    for (const g of s.grains) {
      s.elapsed += 900;
      L.sortGrain(s, g.id, Math.random() < 0.5 ? 'bowl' : 'basket');
      if (Math.random() < 0.2) L.eatOne(s);
    }
    const r = L.finishLevel(s);
    assert.equal(total(r), r.total);
    assert.equal(r.total, s.score);
  }
});

test('ten in a row gives +10 at 10 and 20, goes on in the next level, one mistake resets', () => {
  const s = level(Array(12).fill('good'), { row: 8, score: 100 });
  assert.equal(L.sortGrain(s, 0, 'bowl').ten, 0);
  assert.equal(L.sortGrain(s, 1, 'bowl').ten, 10);
  assert.equal(s.score, 130);
  for (let i = 2; i < 11; i++) assert.equal(L.sortGrain(s, i, 'bowl').ten, 0);
  assert.equal(L.sortGrain(s, 11, 'bowl').ten, 20);
  const next = level(['good'], { row: s.row });
  L.sortGrain(next, 0, 'basket');
  assert.equal(next.row, 0);
});

test('timer: 39 seconds in level 1, 78 in level 6, 2 points per second left, only when on', () => {
  assert.equal(L.timeLimit(L.startLevel()), 39);
  assert.equal(L.timeLimit(L.startLevel({ level: 6 })), 78);
  for (const timed of [true, false]) {
    const s = level(Array(11).fill('good'), { timed });
    s.elapsed = 9000;
    for (const g of s.grains) L.sortGrain(s, g.id, 'bowl');
    assert.equal(L.finishLevel(s).time, timed ? 60 : 0);
  }
  assert.equal(L.startLevel().timed, false);
});

test('a note after every 4 mistakes: joke when fast, hint about the most frequent kind when slow', () => {
  const run = gap => {
    const s = level(['oat', 'dark', 'oat', 'good', 'good', 'good', 'good', 'good']);
    return s.grains.map(g => {
      s.elapsed += gap;
      return L.sortGrain(s, g.id, L.isGood(g.kind) ? 'basket' : 'bowl').note;
    });
  };
  assert.deepEqual(run(1000).filter(Boolean), [{ type: 'joke' }, { type: 'joke' }]);
  const slow = run(2000);
  assert.deepEqual(slow[3], { type: 'hint', kind: 'oat' });
  assert.deepEqual(slow[7], { type: 'hint', kind: 'good' });
  assert.equal(slow.filter(Boolean).length, 2);
});

test('hen: maybe after 1 mistake, surely after 4, limited visits, mistakes stop counting', () => {
  assert.deepEqual([11, 14, 15, 30].map(L.henVisits), [1, 1, 2, 3]);
  const s = level(Array(6).fill('good'), { score: 100 });
  assert.equal(L.henDecides(s, () => 0), false);
  L.sortGrain(s, 0, 'basket');
  assert.equal(L.henDecides(s, () => 0), true);
  assert.equal(L.henDecides(s, () => 0.99), false);
  for (let i = 1; i < 4; i++) L.sortGrain(s, i, 'basket');
  assert.equal(L.henDecides(s, () => 0.999), true);
  for (let i = 0; i < 4; i++) L.eatOne(s);
  assert.equal(L.eatOne(s), null);
  assert.equal(s.score, 100);
  s.visits = 1;
  L.sortGrain(s, 4, 'basket');
  assert.equal(L.henDecides(s, () => 0), false);
  L.sortGrain(s, 5, 'bowl');
  const r = L.finishLevel(s);
  assert.equal(r.eaten, 4);
  assert.equal(r.mistakes, 1);
});

test('rest note after 17 minutes without a break', () => {
  const min = 60000;
  const w = L.restWatch();
  let shown = [];
  for (let t = 0; t <= 35 * min; t += min / 2) if (w.touch(t)) shown.push(t / min);
  assert.deepEqual(shown, [17, 34]);
  const b = L.restWatch();
  shown = [];
  for (let t = 0; t <= 25 * min; t += min / 2) if (t < 10 * min || t > 12 * min) if (b.touch(t)) shown.push(t / min);
  assert.deepEqual(shown, []);
});

test('every level has good and bad grains inside the table, and a save survives JSON', () => {
  for (let l = 1; l < 60; l++) {
    const s = L.startLevel({ level: l });
    assert.equal(s.grains.length, L.levelSize(l));
    assert.ok(s.grains.some(g => L.forBowl(s, g.kind)) && s.grains.some(g => !L.forBowl(s, g.kind)));
    assert.equal(new Set(s.grains.map(g => g.id)).size, s.grains.length);
    assert.ok(s.grains.every(g => g.x >= 0 && g.x <= 1 && g.y >= 0 && g.y <= 1));
    assert.ok(L.validSave(JSON.parse(JSON.stringify(s))));
  }
  for (const bad of [null, {}, { v: 1 }, { v: 1, status: 'play', grains: [] }]) assert.equal(L.validSave(bad), false);
});

test('levels come in sacks of five with a different task each', () => {
  const types = from => Array.from({ length: 5 }, (_, i) => L.taskOf(from + i).type);
  assert.deepEqual(types(1), ['new', 'new', 'new', 'new', 'heap']);
  assert.deepEqual(types(6), ['new', 'wind', 'order', 'new', 'heap']);
  for (const first of [11, 16, 61]) assert.deepEqual(types(first), ['many', 'wind', 'order', 'candle', 'heap']);
  assert.deepEqual([8, 13, 18, 23].map(l => L.taskOf(l).want), ['petal', 'oat', 'chunk', 'petal']);
  assert.deepEqual([1, 5, 6, 10, 15, 100].map(L.levelSize), [11, 28, 26, 38, 42, 60]);
});

test('a new kind never comes before its level', () => {
  const first = { chunk: 1, petal: 1, dark: 2, deformed: 3, spotted: 4, pale: 6, oat: 6, unripe: 9 };
  for (let l = 1; l <= 10; l++) for (let n = 0; n < 30; n++) {
    const s = L.startLevel({ level: l });
    for (const g of s.grains) assert.ok((first[g.kind] ?? 1) <= l, `${g.kind} in level ${l}`);
    for (const k of s.task.kinds ?? []) assert.ok(s.grains.some(g => g.kind === k));
  }
});

test('an order: only the wanted thing goes into the bowl, the hint says so', () => {
  const s = L.startLevel({ level: 8 });
  s.grains = ['petal', 'good', 'good', 'good', 'good', 'petal'].map((k, i) => L.makeGrain(i, k));
  assert.equal(L.sortGrain(s, 0, 'bowl').right, true);
  let last;
  for (let i = 1; i < 5; i++) { s.elapsed += 3000; last = L.sortGrain(s, i, 'bowl'); assert.equal(last.right, false); }
  assert.deepEqual(last.note, { type: 'order', want: 'petal' });
  assert.equal(L.sortGrain(s, 5, 'basket').right, false);
});

test('the wind brings some grains later, but never in level 1 or in a heap', () => {
  const away = level => L.startLevel({ level }).grains.filter(g => g.away).length;
  assert.deepEqual([1, 2, 5, 7, 8, 11, 14, 15].map(away), [0, 4, 0, 10, 0, 4, 0, 0]);
  const s = L.startLevel({ level: 7 });
  assert.equal(L.onTable(s), 12);
  assert.equal(L.left(s), 22);
});

test('65% of every level goes into the bowl, 35% into the basket', () => {
  for (let l = 1; l < 60; l++) {
    const s = L.startLevel({ level: l });
    assert.equal(s.grains.filter(g => L.forBowl(s, g.kind)).length, Math.round(s.grains.length * 0.65));
  }
});

test('an old save with moldy grains still opens', () => {
  const s = L.startLevel({ level: 9 });
  s.grains[0].kind = 'moldy';
  s.task.kinds = ['moldy'];
  s.mistakes = [{ id: 0, kind: 'moldy', cost: 5, at: 0, eaten: false }];
  assert.ok(L.validSave(L.renewSave(s)));
  assert.deepEqual([s.grains[0].kind, s.task.kinds[0], s.mistakes[0].kind], ['unripe', 'unripe', 'unripe']);
  assert.equal(L.renewSave(null), null);
});

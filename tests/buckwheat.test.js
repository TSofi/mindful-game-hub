import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../public/games/buckwheat/logic.js';

/** A level with exactly these grains. */
function level(kinds, opts = {}) {
  const s = L.startLevel(opts);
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
    const s = L.startLevel({ level: 1 + n % 9, score: n % 4 * 7, row: n % 12, timed: n % 2 === 0 });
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
  assert.equal(L.timeLimit(1), 39);
  assert.equal(L.timeLimit(6), 78);
  for (const timed of [true, false]) {
    const s = level(['good'], { timed });
    s.elapsed = 9000;
    L.sortGrain(s, 0, 'bowl');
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
  for (let l = 1; l < 40; l++) {
    const s = L.startLevel({ level: l });
    assert.equal(s.grains.length, L.levelSize(l));
    assert.ok(s.grains.some(g => L.isGood(g.kind)) && s.grains.some(g => !L.isGood(g.kind)));
    assert.ok(s.grains.every(g => g.x >= 0 && g.x <= 1 && g.y >= 0 && g.y <= 1));
    assert.ok(L.validSave(JSON.parse(JSON.stringify(s))));
  }
  for (const bad of [null, {}, { v: 1 }, { v: 1, status: 'play', grains: [] }]) assert.equal(L.validSave(bad), false);
});

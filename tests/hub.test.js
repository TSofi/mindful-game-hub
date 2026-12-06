import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { changeOwner, daysInRow, progressOf, read, recordProgress, thisWeek } from '../public/js/store.js';
import { plural } from '../public/js/i18n.js';
import { fromResume, startLevel, toResume } from '../public/games/buckwheat/logic.js';
import { GAMES } from '../public/js/games.js';
import { buildServiceWorker } from '../scripts/sw.mjs';

test('the week goes from Monday to Sunday and today is marked', () => {
  const w = thisWeek(['2026-12-01'], new Date(2026, 11, 6)); // a Sunday
  assert.equal(w[0].key, '2026-11-30');
  assert.equal(w[1].played, true);
  assert.equal(w[6].today, true);
});

test('days in a row: today may be empty, a missed day starts again', () => {
  const now = new Date(2026, 2, 2);
  assert.equal(daysInRow(['2026-02-27', '2026-02-28', '2026-03-01'], now), 3);
  assert.equal(daysInRow(['2026-03-01', '2026-03-02'], now), 2);
  assert.equal(daysInRow(['2026-02-28'], now), 0);
});

test('a day counts only when a level is finished, best results never go down', () => {
  recordProgress('x', { score: 50, row: 7 });
  assert.deepEqual(read('days', []), []);
  recordProgress('x', { score: 20, level: 2, row: 3, finished: true });
  recordProgress('x', { score: 20, level: 1, finished: true });
  assert.equal(read('days').length, 1);
  assert.deepEqual(progressOf('x'), { bestScore: 50, bestLevel: 2, bestRow: 7 });
  assert.equal(read('finishes').length, 2);
});

test('guest and account progress stay apart, or go along when asked', () => {
  const n = read('finishes').length;
  changeOwner('a', 'keep');
  assert.deepEqual(read('finishes', []), []);
  recordProgress('x', { score: 999, level: 9, finished: true });
  changeOwner(null, 'drop');
  assert.equal(read('finishes').length, n);
  assert.equal(progressOf('x').bestScore, 50);
  changeOwner('b', 'bring');
  assert.equal(read('finishes').length, n);
  changeOwner(null, 'drop');
  assert.deepEqual(read('finishes', []), []);
});

test('a game continues on another device from the beginning of its level', () => {
  const s = startLevel({ level: 3, score: 200, row: 4, bestRow: 6 });
  s.changed = 5;
  s.score = 290;
  assert.deepEqual(toResume(s), { at: 5, start: { level: 3, score: 200, row: 4, bestRow: 6 } });
  const other = fromResume(toResume(s));
  assert.deepEqual([other.level, other.score, other.changed, other.status], [3, 200, 5, 'play']);
  assert.equal(toResume({ ...s, status: 'done' }).start.level, 4);
});

test('Ukrainian plurals', () => {
  const got = [1, 2, 5, 11, 12, 21, 22, 111].map(n => plural(n, 'день', 'дні', 'днів'));
  assert.deepEqual(got, ['день', 'дні', 'днів', 'днів', 'днів', 'день', 'дні', 'днів']);
});

test('every game has its files, both languages, and is kept offline', () => {
  const sw = buildServiceWorker();
  for (const g of GAMES) {
    for (const f of ['index.js', 'cover.js']) {
      assert.ok(existsSync(new URL(`../public/games/${g.id}/${f}`, import.meta.url)));
      assert.ok(sw.includes(`/games/${g.id}/${f}`));
    }
    for (const l of ['ua', 'en']) assert.ok(g.title[l] && g.about[l]);
  }
});

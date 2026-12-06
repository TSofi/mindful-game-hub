import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { daysInRow, progressOf, read, recordProgress, thisWeek } from '../public/js/store.js';
import { plural } from '../public/js/i18n.js';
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
  assert.deepEqual(progressOf('x'), { bestScore: 50, bestLevel: 2, bestRow: 7, finished: 2 });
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

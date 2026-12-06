import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../public/games/peas/logic.js';

test('peas: a pod opens along the seam, then lets the peas out, then goes into the basket', () => {
  const s = L.startLevel(), pod = L.podNow(s);
  assert.deepEqual(L.letOut(pod, 0, 1), [], 'a closed pod keeps its peas');
  assert.equal(L.intoBasket(pod), false, 'a full pod is not for the basket');
  assert.equal(L.unzip(pod, 0.5, 0.2), false);
  assert.deepEqual(pod.seam, [0.2, 0.5]);
  assert.equal(L.unzip(pod, 0.4, 1.2), false);
  assert.equal(L.unzip(pod, 0.3, 0.05), true, 'two strokes are fine, in any direction');
  assert.equal(L.letOut(pod, 0.1, 0.14).length, 1);
  assert.equal(L.intoBasket(pod), false);
  L.letOut(pod, 0, 1);
  assert.equal(L.intoBasket(pod), true);
  assert.notEqual(L.podNow(s), pod);
});

test('peas: a level ends only when every pea is in the bowl, one point for each', () => {
  for (let level = 1; level < 20; level++) {
    const s = L.startLevel({ level, score: 7 });
    assert.ok(L.validSave(JSON.parse(JSON.stringify(s))));
    let pod;
    while ((pod = L.podNow(s))) { L.unzip(pod, 0, 1); L.letOut(pod, 0, 1); L.intoBasket(pod); }
    assert.equal(L.finishLevel(s), false);
    const peas = s.pods.flatMap(p => p.peas);
    for (const p of peas) { L.intoBowl(s, p); L.intoBowl(s, p); }
    assert.equal(L.finishLevel(s), true);
    assert.equal(s.score, 7 + peas.length);
    assert.deepEqual(L.toResume({ ...s, changed: 5 }), { at: 5, start: { level: level + 1, score: s.score } });
    assert.equal(L.fromResume(L.toResume(s)).level, level + 1);
  }
  assert.deepEqual([1, 2, 3, 4, 5].map(L.kindOf), ['pea', 'bean', 'purple', 'mix', 'pea']);
  assert.deepEqual([1, 9, 50].map(L.podCount), [4, 12, 12]);
  for (const bad of [null, {}, { v: 1, status: 'play', start: {}, pods: [] }]) assert.equal(L.validSave(bad), false);
});

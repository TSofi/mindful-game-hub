// Rules of Peas: open a pod, let the peas out into the bowl, put the empty pod into the basket. Nothing can go wrong.

export const KINDS = ['pea', 'bean', 'purple'];
const COUNT = { pea: [5, 8], bean: [4, 6], purple: [5, 7] };
const OPEN = 0.86; // this much of the seam is enough, the rest pops by itself

/** Every fourth level is a mix of everything. */
export const kindOf = level => [...KINDS, 'mix'][(level - 1) % 4];
export const podCount = level => Math.min(12, 3 + level);

export function startLevel({ level = 1, score = 0 } = {}, rng = Math.random) {
  const kind = kindOf(level);
  let id = 0;
  const pods = Array.from({ length: podCount(level) }, (_, n) => {
    const k = kind === 'mix' ? KINDS[(n + level) % 3] : kind, [min, max] = COUNT[k];
    const peas = Array.from({ length: min + Math.floor(rng() * (max - min + 1)) }, () => ({
      id: id++, size: 0.9 + rng() * 0.16, place: 'pod',
      shy: rng() < 0.14, // rolls away onto the table instead of jumping into the bowl
      x: 0.08 + rng() * 0.84, y: 0.72 + rng() * 0.26,
    }));
    return { id: n, kind: k, bend: (rng() - 0.5) * 0.16, seam: null, open: false, gone: false, peas };
  });
  return { v: 1, status: 'play', level, score, pods, start: { level, score } };
}

/** The pod on the table now, or null when all are in the basket. */
export const podNow = s => s.pods.find(p => !p.gone) ?? null;
export const podsLeft = s => s.pods.filter(p => !p.gone).length;
export const isEmpty = pod => pod.open && pod.peas.every(p => p.place !== 'pod');
export const looseOnes = s => s.pods.flatMap(p => p.peas).filter(p => p.place === 'table');
/** Where a pea lies in its pod, from 0 to 1. */
export const spot = (pod, i) => 0.13 + 0.74 * (pod.peas.length === 1 ? 0.5 : i / (pod.peas.length - 1));

/** The finger moved along the seam, from one place to another (0 to 1). True at the moment the whole pod opens. */
export function unzip(pod, from, to) {
  if (pod.open) return false;
  const places = [from, to, ...(pod.seam ?? [])].map(u => Math.max(0, Math.min(1, u)));
  pod.seam = [Math.min(...places), Math.max(...places)];
  if (pod.seam[1] - pod.seam[0] < OPEN) return false;
  pod.seam = [0, 1];
  pod.open = true;
  return true;
}

/** The peas that the finger has just passed. They leave the pod. */
export function letOut(pod, from, to, reach = 0.05) {
  if (!pod.open) return [];
  const a = Math.min(from, to) - reach, b = Math.max(from, to) + reach;
  const out = pod.peas.filter((p, i) => p.place === 'pod' && spot(pod, i) >= a && spot(pod, i) <= b);
  for (const p of out) p.place = p.shy ? 'table' : 'air';
  return out;
}

export function intoBowl(s, pea) {
  if (pea.place === 'bowl') return;
  pea.place = 'bowl';
  s.score++;
}

/** Only an empty pod goes into the basket. */
export function intoBasket(pod) {
  if (!isEmpty(pod)) return false;
  pod.gone = true;
  return true;
}

export function finishLevel(s) {
  if (s.status !== 'play' || podNow(s) || s.pods.some(p => p.peas.some(q => q.place !== 'bowl'))) return false;
  s.status = 'done';
  return true;
}

export function toResume(s) {
  return { at: s.changed || 0, start: s.status === 'done' ? { level: s.level + 1, score: s.score } : s.start };
}
export const fromResume = r => ({ ...startLevel(r.start), changed: r.at });

export function validSave(s) {
  return !!s && s.v === 1 && ['play', 'done'].includes(s.status) && !!s.start && Array.isArray(s.pods) && s.pods.length > 0
    && s.pods.every(p => KINDS.includes(p.kind) && Array.isArray(p.peas) && p.peas.length > 0);
}

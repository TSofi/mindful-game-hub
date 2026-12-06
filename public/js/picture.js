// Small drawn pictures for people and pairs. All original, 24 x 24.
import { COLORS, SIGNS } from './prefs.js';

const NS = 'http://www.w3.org/2000/svg';
const PATHS = {
  seed: 'M12 3 21 19Q12 23 3 19ZM12 8v10',
  sun: 'M12 7a5 5 0 1 0 .01 0M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2',
  moon: 'M15 3A9.5 9.5 0 1 0 21 16 8 8 0 0 1 15 3Z',
  star: 'M12 2l3 7 7 .6-5.300 4.700 1.600 7.200L12 17.600 5.700 21.500l1.600-7.200L2 9.600 9 9Z',
  heart: 'M12 21C3 14 2 10 3.500 7 5.500 3.500 10 4 12 8c2-4 6.500-4.500 8.500-1C22 10 21 14 12 21Z',
  drop: 'M12 2c5 7 7 10 7 13a7 7 0 0 1-14 0c0-3 2-6 7-13Z',
  wave: 'M1 9q3-5 6 0t6 0 6 0 4-2M1 16q3-5 6 0t6 0 6 0 4-2',
  cup: 'M4 7h13v8a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5ZM17 9h2a2.500 2.500 0 0 1 0 6h-2M8 1v3M12 1v3',
  key: 'M7 7a5 5 0 1 0 .01 0M11 11 21 3M17 6l3 4M14 8.500l2 2.500',
  mountain: 'M1 21 9 5l5 9 3-4 6 11Z',
  bowl: 'M2 10h20c0 6-4 10-7 10H9c-3 0-7-4-7-10ZM7 7l1.500-3L10 7ZM13 7l1.500-4L17 7Z',
  flower: 'M12 9.500a2.500 2.500 0 1 0 .01 0M12 9.500C8 3 16 3 12 9.500M14.500 11.500c5-5 8 2 0 1.500M13.500 14.300c6 3 1 9-1.500 .2M10.500 14.300c-6 3-1 9 1.500 .2M9.500 11.500c-5-5-8 2 0 1.500',
  ladybug: 'M12 7a7 7 0 1 0 .01 0M12 7v14M8.500 8a3.500 3.500 0 0 1 7 0M9 12v.1M15 12v.1M9 17v.1M15 17v.1',
  hen: 'M3 8c2 4 6 4 9 1l2-5q3-2 5 1l3 2-3 1c1 7-3 11-8 11C5 19 3 14 3 8ZM10 19v4M14 19v4M17 6v.1',
};

function icon(name, ink = '#ffffff') {
  const svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: ink, 'stroke-width': 1.9, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
  path.setAttribute('d', PATHS[name]);
  svg.append(path);
  return svg;
}

/** The picture of a person: a small drawing, a letter or only a color. */
export function face(picture) {
  const box = document.createElement('span');
  box.className = 'face';
  box.style.background = COLORS[picture.color];
  if (picture.type === 'picture') box.append(icon(picture.value));
  if (picture.type === 'letter') box.append(picture.value.toUpperCase());
  return box;
}

/** The sign of a pair. */
export function pairMark({ color, sign }, label = '') {
  const box = document.createElement('span');
  box.className = 'pair-mark';
  box.style.color = COLORS[color];
  box.append(icon(SIGNS[sign], 'currentColor'));
  if (label) { box.setAttribute('role', 'img'); box.setAttribute('aria-label', label); box.title = label; }
  return box;
}

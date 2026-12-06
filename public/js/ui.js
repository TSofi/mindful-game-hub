// Building blocks for the hub pages.
import { el } from './dom.js';
import { COLORS, SIGNS } from './prefs.js';
import { pairMark } from './picture.js';
import { isOnline } from './sync.js';
import { errorText, t } from './text.js';

export const root = document.getElementById('app');

/** A page with a title and a way back. */
export function page(title, [backText, backHash], ...content) {
  root.replaceChildren(el('div.page', {}, el('header.top', {}, el('h1', {}, title), el('nav', {}, link(backText, backHash))), el('main', {}, ...content)));
  showConnection();
}
export const link = (text, hash) => el('a.quiet', { href: hash }, text);

let fieldNumber = 0;
export function field(label, props = {}, help = '') {
  const id = `f${++fieldNumber}`;
  const input = el('input', { id, required: true, ...props });
  const box = el('div.field', {}, el('label', { htmlFor: id }, label), input, help && el('p.small', {}, help));
  if (props.type === 'password') {
    const eye = el('input', { type: 'checkbox', id: `${id}s`, onchange: () => { input.type = eye.checked ? 'text' : 'password'; } });
    box.append(el('label.check.small', {}, eye, t('showPassword')));
  }
  return { box, input };
}

/** A button that needs the server: grey while there is no connection. Shows errors below itself. */
export function netButton(spec, text, act) {
  const b = el(spec, { type: 'button', 'data-net': '' }, text);
  b.onclick = () => run(b, act);
  return b;
}
export async function run(button, act) {
  if (button.busy) return;
  button.busy = true;
  button.disabled = true;
  const old = button.parentNode?.querySelector(':scope > .error');
  old?.remove();
  try { await act(); } catch (e) {
    if (!e.code) console.error(e);
    button.after(el('p.error', { role: 'alert' }, errorText(e)));
  } finally {
    button.busy = false;
    showConnection();
  }
}

export function netForm(buttonText, act, ...content) {
  const button = el('button.main', { type: 'submit', 'data-net': '' }, buttonText);
  return el('form.form', { noValidate: true, onsubmit: e => { e.preventDefault(); run(button, act); } }, ...content, button);
}

export function showConnection() {
  for (const b of document.querySelectorAll('[data-net]')) b.disabled = !isOnline() || !!b.busy;
  for (const n of document.querySelectorAll('[data-offline]')) n.hidden = isOnline();
}

/** A button that asks once more before it acts. */
export function sureButton(text, sure, act) {
  let asked = false;
  const b = netButton('button.link', text, async () => { if (asked) return act(); asked = true; b.textContent = sure; });
  return b;
}

export function options(label, value, list, set) {
  return el('div.options', { role: 'group', 'aria-label': label }, ...list.map(([v, text]) =>
    el('button', { type: 'button', 'aria-pressed': String(v === value), onclick: () => set(v) }, text)));
}
export const colorPicker = (value, set) => el('div.swatches', { role: 'group' }, ...COLORS.map((c, i) => {
  const b = el('button', { type: 'button', 'aria-pressed': String(i === value), 'aria-label': t('color', i + 1), onclick: () => set(i) });
  b.style.background = c;
  return b;
}));
export const signPicker = (value, color, set) => el('div.signs', { role: 'group' }, ...SIGNS.map((_, i) =>
  el('button', { type: 'button', 'aria-pressed': String(i === value), 'aria-label': t('signs')[i], onclick: () => set(i) }, pairMark({ color, sign: i }))));

export function toast(text) {
  document.querySelector('.toast')?.remove();
  const box = el('p.toast', { role: 'status' }, text);
  document.body.append(box);
  setTimeout(() => box.remove(), 5000);
}
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

/** Small element helper: el('button.main', { onclick }, 'Text', child) */
export function el(spec, props = {}, ...children) {
  const [tag, ...classes] = spec.split('.');
  const node = document.createElement(tag || 'div');
  if (classes.length) node.className = classes.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (k in node) node[k] = v; else node.setAttribute(k, v);
  }
  node.append(...children.filter(c => c !== null && c !== undefined && c !== false));
  return node;
}

export const calmMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Make a canvas sharp on this screen; returns its 2D context in CSS pixels. */
export function fitCanvas(canvas, w, h) {
  const r = Math.min(3, devicePixelRatio || 1);
  canvas.width = Math.round(w * r);
  canvas.height = Math.round(h * r);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(r, 0, 0, r, 0, 0);
  return ctx;
}

// The pause menu. It only draws controls and reports changes; main.js decides when it opens and what each control does.
const KEYS = [['W A S D', 'Walk'], ['Mouse', 'Look Around'], ['Click or E', 'Use Things'], ['Shift', 'Walk Faster'], ['Space', 'Jump or Stand Up'], ['R', 'Go to a Room'], ['T', 'Morning or Evening'], ['L', 'Lights in This Room'], ['M', 'Sound'], ['Esc', 'Menu']];
const FINGERS = [['Drag on the Left', 'Walk'], ['Drag on the Right', 'Look Around'], ['Tap', 'Use Things'], ['Jump Button', 'Jump or Stand Up']];
const el = (tag, props = {}, ...kids) => { const { data, ...p } = props, e = Object.assign(document.createElement(tag), p); Object.assign(e.dataset, data); e.append(...kids); return e; };
// rows: { id, label, options: [[value, text], ...] } or { id, label, min, max, step, text }, each with get(), set(v) and off?()
export function createMenu({ root, rows, rooms, touch, resume, go, here }) {
  const update = [], back = el('button', { id: 'resume', type: 'button', textContent: 'Resume', onclick: resume }), choices = el('section', { id: 'settings' }), nav = el('nav', { id: 'rooms' }), list = el('dl'); nav.setAttribute('aria-label', 'Go to a Room');
  for (const r of rows) {
    const name = el('span', { id: 'l-' + r.id, className: 'label', textContent: r.label }), field = el('div', { className: 'field' });
    if (r.options) { field.setAttribute('role', 'radiogroup'); field.setAttribute('aria-labelledby', name.id); for (const [v, text] of r.options) { const i = el('input', { type: 'radio', name: r.id, value: v, onchange: () => { r.set(v); refresh(); } }); field.append(el('label', {}, i, el('span', { textContent: text }))); update.push(() => { i.checked = r.get() === v; }); } }
    else { const i = el('input', { type: 'range', id: 'i-' + r.id, min: r.min, max: r.max, step: r.step, oninput: () => { r.set(+i.value); refresh(); } }); i.setAttribute('aria-labelledby', name.id); field.append(i); update.push(() => { i.value = r.get(); i.disabled = !!r.off?.(); i.setAttribute('aria-valuetext', r.text(r.get())); }); }
    choices.append(el('div', { className: 'row' }, name, field)); }
  const doors = []; rooms.forEach(([title, l]) => { const s = el('section', {}, el('h3', { textContent: title })), u = el('ul'); for (const [z, name] of l) { const b = el('button', { type: 'button', textContent: name, data: { z }, onclick: () => go(z, name) }); doors.push(b); u.append(el('li', {}, b)); } s.append(u); nav.append(s); });
  update.push(() => { for (const b of doors) +b.dataset.z === here() ? b.setAttribute('aria-current', 'location') : b.removeAttribute('aria-current'); });
  for (const [k, v] of touch ? FINGERS : KEYS) list.append(el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v })));
  root.append(el('header', {}, el('h2', { id: 'menuTitle', textContent: 'Paused' }), back), el('div', { id: 'panes' }, choices, el('section', { id: 'places' }, el('h2', { textContent: 'Go to a Room' }), nav), el('section', { id: 'controls' }, el('h2', { textContent: 'Controls' }), list)));
  const refresh = () => update.forEach(f => f()), last = doors[doors.length - 1]; root.inert = true;
  root.addEventListener('keydown', e => { if (e.key !== 'Tab') return; const a = document.activeElement; if (e.shiftKey ? a === back || a === root : a === last) { e.preventDefault(); (e.shiftKey ? last : back).focus(); } });
  root.addEventListener('focusout', e => { if (!root.inert && !e.relatedTarget) setTimeout(() => { if (!root.inert && document.hasFocus() && !root.contains(document.activeElement)) root.focus({ preventScroll: true }); }); });
  return { refresh, open(at) { root.inert = false; refresh(); root.querySelector('#panes').scrollTop = 0; root.scrollTop = 0; const t = at === 'rooms' ? doors.find(b => b.hasAttribute('aria-current')) || doors[0] : back; t.focus({ preventScroll: at !== 'rooms' }); }, close() { root.inert = true; } };
}

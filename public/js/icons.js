// One drawn icon set: 24px grid, 1.75 stroke, round caps. Constant strings only (never user data).
const P = {
  confirmed: '<path d="M2.8 12.8l4.1 4.1L15.4 8.3"/><path d="M10.6 16.2l.8.8 9.8-9.8"/>',
  unclear: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.4v5.4"/><path d="M12 16.4v.2"/>',
  missing: '<circle cx="12" cy="12" r="8.6" stroke-dasharray="2.6 2.9"/>',
  check: '<path d="M2.6 12s3.4-6.4 9.4-6.4S21.4 12 21.4 12 18 18.4 12 18.4 2.6 12 2.6 12z"/><circle cx="12" cy="12" r="2.6"/>',
  bidder: '<circle cx="12" cy="8.2" r="3.6"/><path d="M5 20c.8-3.7 3.6-5.8 7-5.8s6.2 2.1 7 5.8"/>',
  copy: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/>',
  download: '<path d="M12 4v10.5"/><path d="M7.6 10.4L12 14.8l4.4-4.4"/><path d="M5 19.2h14"/>',
  edit: '<path d="M4.5 19.5h3.8L18.6 9.2a2.2 2.2 0 0 0-3.1-3.1L5.2 16.4l-.7 3.1z"/><path d="M13.8 7.8l2.9 2.9"/>',
  close: '<path d="M6.5 6.5l11 11"/><path d="M17.5 6.5l-11 11"/>',
  plus: '<path d="M12 5.5v13"/><path d="M5.5 12h13"/>',
  back: '<path d="M19 12H5.5"/><path d="M11 6l-6 6 6 6"/>',
  shield: '<path d="M12 3.2l7.4 2.9v5.4c0 4.4-3.1 8.1-7.4 9.4-4.3-1.3-7.4-5-7.4-9.4V6.1L12 3.2z"/><path d="M8.8 12l2.2 2.2 4.2-4.4"/>',
  send: '<path d="M20.6 3.4L10.4 13.6"/><path d="M20.6 3.4l-6.4 17.2-3.8-7-7-3.8 17.2-6.4z"/>',
  mail: '<rect x="3.2" y="5.2" width="17.6" height="13.6" rx="2"/><path d="M3.8 6.6L12 12.8l8.2-6.2"/>',
  reset: '<path d="M4.6 12.4a7.6 7.6 0 1 0 2.3-5.6"/><path d="M4.4 4.2v4.6H9"/>',
  locate: '<path d="M4 6.5h16"/><path d="M4 11.5h9"/><path d="M4 16.5h6"/><circle cx="17.2" cy="15.6" r="2.8"/><path d="M19.3 17.7l1.9 1.9"/>',
  spark: '<path d="M12 3.5v4"/><path d="M12 16.5v4"/><path d="M3.5 12h4"/><path d="M16.5 12h4"/><path d="M6 6l2.6 2.6"/><path d="M15.4 15.4L18 18"/><path d="M18 6l-2.6 2.6"/><path d="M8.6 15.4L6 18"/>',
  doc: '<path d="M6.5 3.5h7l4.5 4.5v12.5h-11.5z"/><path d="M13.5 3.5V8h4.5"/><path d="M9 12.5h6"/><path d="M9 16h6"/>',
  info: '<circle cx="12" cy="12" r="8.6"/><path d="M12 11v5.4"/><path d="M12 7.6v.2"/>',
  up: '<path d="M12 19V5.5"/><path d="M6 11.5l6-6 6 6"/>',
};

const cache = new Map();
/** @returns {SVGElement} */
export function icon(name, cls = '') {
  if (!cache.has(name)) {
    const t = document.createElement('template');
    t.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${P[name] || ''}</svg>`;
    cache.set(name, t.content.firstElementChild);
  }
  const el = cache.get(name).cloneNode(true);
  el.setAttribute('class', `icon ${cls}`.trim());
  return el;
}

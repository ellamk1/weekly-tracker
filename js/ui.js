// Shared UI helpers: formatting, modal, toast, SVG charts.
import { dstr, parseD, DAY, r1 } from './calc.js';

export const WD = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
export const pad = n => String(n).padStart(2, '0');
export const todayStr = () => dstr(new Date());
export const asD = d => typeof d === 'string' ? (d.length <= 10 ? parseD(d) : new Date(d)) : d;
export const fmtD = d => { d = asD(d); return d.getDate() + '.' + (d.getMonth() + 1) + '.' + String(d.getFullYear()).slice(2); };
export const fmtDW = d => { d = asD(d); return 'יום ' + WD[d.getDay()] + ' ' + fmtD(d); };
export const fmtT = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
export const toLocalInput = d => dstr(d) + 'T' + fmtT(d);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const plDays = n => n === 1 ? 'יום אחד' : n === 2 ? 'יומיים' : n + ' ימים';
export function countdownTxt(ms) {
  const d = Math.floor(ms / DAY), h = Math.floor(ms % DAY / 36e5), m = Math.floor(ms % 36e5 / 6e4);
  if (d >= 1) return 'בעוד ' + plDays(d) + (h ? ' ו־' + h + ' שעות' : '');
  if (h >= 1) return 'בעוד ' + h + ' שעות' + (m ? ' ו־' + m + ' דק׳' : '');
  return 'בעוד ' + Math.max(m, 1) + ' דקות';
}

export const ui = { tab: 'home', sub: null, logDate: todayStr(), weekN: null, chart: 'weight', range: '90', modal: null, draft: null };
export const $ = s => document.querySelector(s);
/** Set by app.js so views can ask for a re-render without importing it (avoids cycles). */
export const app = { render() { } };

export function flash(msg) {
  const el = $('#saved'); el.textContent = msg || 'נשמר';
  el.classList.add('show'); clearTimeout(flash.t); flash.t = setTimeout(() => el.classList.remove('show'), 1300);
}
export function openModal(html) {
  const m = $('#modal');
  m.innerHTML = `<div class="backdrop" data-act="closeModal"></div><div class="sheet"><div class="grab"></div>${html}</div>`;
  m.hidden = false;
}
export function closeModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; ui.modal = null; ui.draft = null; }

/** Small building blocks */
export const field = (label, inner, hint = '') => `<div class="field"><label class="f">${label}</label>${inner}${hint ? `<p class="tiny">${hint}</p>` : ''}</div>`;
export const numInput = (attr, val, unit = '', step = 'any', ph = '') =>
  `<div class="unit-wrap"><input type="number" inputmode="decimal" step="${step}" ${attr} value="${val ?? ''}" placeholder="${ph}">${unit ? `<span class="unit">${unit}</span>` : ''}</div>`;
export function scale(field, val, lo = '', hi = '', labels = null) {
  return `<div class="scale">${[1, 2, 3, 4, 5].map(n => `<button class="${val === n ? 'on' : ''}" data-act="scale" data-f="${field}" data-v="${n}">${labels ? labels[n - 1] : n}</button>`).join('')}</div>${lo || hi ? `<div class="scale-lbl"><span>${lo}</span><span>${hi}</span></div>` : ''}`;
}

/** Line chart: sers=[{pts:[{x:Date|ms,y}],color,area}], o={goal,markers:[{x,label}],h,yMin,yMax,empty} */
export function lineChart(sers, o = {}) {
  const W = 340, H = o.h || 190, pl = 34, pr = 12, pt = 16, pb = 24;
  const all = sers.flatMap(s => s.pts);
  if (!all.length) return `<div class="empty-chart">${o.empty || 'אין עדיין נתונים להצגה'}</div>`;
  const xs = all.map(p => +p.x), ys = all.map(p => p.y); if (o.goal != null) ys.push(o.goal);
  let x0 = Math.min(...xs), x1 = Math.max(...xs); if (x1 - x0 < 2 * DAY) { x0 -= 3 * DAY; x1 += 3 * DAY; }
  let y0 = Math.min(...ys), y1 = Math.max(...ys); const py = Math.max((y1 - y0) * .15, o.minPad ?? .5); y0 -= py; y1 += py;
  if (o.yMin != null) y0 = o.yMin; if (o.yMax != null) y1 = o.yMax;
  const X = x => pl + (x - x0) / (x1 - x0) * (W - pl - pr), Y = y => pt + (y1 - y) / (y1 - y0) * (H - pt - pb);
  let g = '';
  for (let i = 0; i <= 3; i++) { const v = y0 + (y1 - y0) * i / 3, yy = Y(v); g += `<line class="grid" x1="${pl}" x2="${W - pr}" y1="${yy}" y2="${yy}"/><text x="${pl - 5}" y="${yy + 3}" text-anchor="end">${o.int ? Math.round(v) : r1(v)}</text>`; }
  [x0, (x0 + x1) / 2, x1].forEach((t, i) => { g += `<text x="${X(t)}" y="${H - 6}" text-anchor="${['start', 'middle', 'end'][i]}">${fmtD(new Date(t))}</text>`; });
  (o.markers || []).forEach(m => { const mx = X(+m.x); if (mx < pl - 1 || mx > W - pr + 1) return; g += `<line x1="${mx}" x2="${mx}" y1="${pt}" y2="${H - pb}" stroke="var(--accent)" stroke-dasharray="3 3" stroke-width="1.2"/><text x="${mx + 3}" y="${pt - 4}" style="fill:var(--accent);font-weight:700">${esc(m.label)}</text>`; });
  if (o.goal != null) { const gy = Y(o.goal); g += `<line x1="${pl}" x2="${W - pr}" y1="${gy}" y2="${gy}" stroke="var(--sun)" stroke-dasharray="6 4" stroke-width="1.5"/><text x="${W - pr}" y="${gy - 4}" text-anchor="end" style="fill:var(--sun);font-weight:700">יעד ${o.goal}</text>`; }
  sers.forEach(s => {
    if (!s.pts.length) return; const pts = s.pts.slice().sort((a, b) => a.x - b.x);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + X(+p.x).toFixed(1) + ',' + Y(p.y).toFixed(1)).join(' ');
    if (s.area && pts.length > 1) g += `<path d="${d} L${X(+pts[pts.length - 1].x)},${H - pb} L${X(+pts[0].x)},${H - pb} Z" fill="${s.color}" opacity=".12"/>`;
    g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (pts.length <= 45) pts.forEach(p => g += `<circle cx="${X(+p.x)}" cy="${Y(p.y)}" r="3" fill="var(--surface)" stroke="${s.color}" stroke-width="2"/>`);
  });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${g}</svg>`;
}
export function barChart(items, o = {}) {
  const W = 340, H = o.h || 150, pl = 30, pr = 8, pt = 12, pb = 22;
  if (!items.some(i => i.y)) return `<div class="empty-chart">${o.empty || 'אין עדיין נתונים'}</div>`;
  const max = Math.max(...items.map(i => i.y || 0), o.goal || 0) * 1.1 || 1;
  const bw = (W - pl - pr) / items.length, Y = v => pt + (1 - v / max) * (H - pt - pb);
  let g = '';
  for (let i = 0; i <= 2; i++) { const v = max * i / 2, yy = Y(v); g += `<line class="grid" x1="${pl}" x2="${W - pr}" y1="${yy}" y2="${yy}"/><text x="${pl - 4}" y="${yy + 3}" text-anchor="end">${r1(v)}</text>`; }
  items.forEach((it, i) => {
    const x = pl + i * bw + bw * .18, w = bw * .64;
    if (it.y) { const y = Y(it.y); g += `<rect x="${x}" y="${y}" width="${w}" height="${H - pb - y}" rx="${Math.min(4, w / 2)}" fill="${o.color || 'var(--primary)'}"/>`; }
    if (i % Math.ceil(items.length / 7) === 0 || i === items.length - 1) g += `<text x="${x + w / 2}" y="${H - 7}" text-anchor="middle">${esc(it.label)}</text>`;
  });
  if (o.goal) { const gy = Y(o.goal); g += `<line x1="${pl}" x2="${W - pr}" y1="${gy}" y2="${gy}" stroke="var(--sun)" stroke-dasharray="6 4" stroke-width="1.5"/>`; }
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${g}</svg>`;
}

/** Belly sketch for choosing an injection site (only abdominal sites that have a side). */
export function bellySVG(sites, { selected = null, suggested = null, last = null, interactive = false, small = false } = {}) {
  const P = { r: { x: 204, y: 120 }, l: { x: 76, y: 120 } };
  let dots = '';
  sites.filter(s => s.group === 'abdomen' && s.enabled && s.side).forEach(s => {
    const p = P[s.side]; if (!p) return; const sel = s.id === selected, sug = s.id === suggested, isLast = s.id === last;
    dots += `<g class="site ${sel ? 'sel' : ''} ${interactive ? 'clickable' : ''}" ${interactive ? `data-act="pickSite" data-id="${s.id}"` : ''}>
      <circle cx="${p.x}" cy="${p.y}" r="30" fill="transparent"/>${sug ? `<circle cx="${p.x}" cy="${p.y}" r="22" class="sug-ring"/>` : ''}
      <circle cx="${p.x}" cy="${p.y}" r="13" class="dot"/><text x="${p.x}" y="${p.y - 30}" class="lbl" text-anchor="middle">${s.side === 'r' ? 'ימין' : 'שמאל'}</text>
      ${isLast ? `<text x="${p.x}" y="${p.y + 38}" class="lbl2" text-anchor="middle">אחרון</text>` : ''}
      ${sug && !isLast ? `<text x="${p.x}" y="${p.y + 38}" class="lbl2" text-anchor="middle" style="fill:var(--accent);font-weight:700">מומלץ</text>` : ''}</g>`;
  });
  return `<svg viewBox="0 0 280 200" class="belly ${small ? 'small' : ''}" role="img" aria-label="שרטוט אזור הבטן בקו הפופיק"><path class="torso" d="M54,4 C52,50 32,85 36,130 C39,165 62,190 84,200 L196,200 C218,190 241,165 244,130 C248,85 228,50 226,4 Z"/><line x1="38" y1="120" x2="242" y2="120" class="navline"/><ellipse cx="140" cy="120" rx="5" ry="7" class="navel"/><text x="140" y="148" text-anchor="middle" class="lbl2">פופיק</text>${dots}</svg>`;
}

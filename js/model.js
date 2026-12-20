// Mutations on the state. Views call these; they save after every change.
import { get, save, uid } from './store.js';
import { injSorted, injDate, dstr, num } from './calc.js';

export const dayEntry = d => get().daily[d] || (get().daily[d] = {});
function cleanDay(d) { const e = get().daily[d]; if (e && !Object.keys(e).length) delete get().daily[d]; }

export function setDay(d, field, v) {
  const e = dayEntry(d);
  if (v === null || v === '' || v === undefined || (typeof v === 'number' && !isFinite(v))) delete e[field]; else e[field] = v;
  cleanDay(d); save();
}
/** Toggle an id inside a per-day map (symptoms, habits). `val` is stored (true, or a severity). */
export function toggleIn(d, field, id, val = true) {
  const e = dayEntry(d); const m = e[field] || (e[field] = {});
  if (m[id]) delete m[id]; else m[id] = val;
  if (!Object.keys(m).length) delete e[field];
  cleanDay(d); save();
}
export function setIn(d, field, id, val) {
  const e = dayEntry(d); const m = e[field] || (e[field] = {});
  m[id] = val; save();
}

/** Find the plan step with these clicks, or add one right after the step of the latest injection. */
export function ensureStep(clicks) {
  const s = get();
  let st = s.plan.find(p => p.clicks === clicks);
  if (st) return st;
  st = { id: uid(), label: clicks + ' קליקים', clicks, count: null };
  const last = injSorted(s.injections).pop();
  const at = last ? s.plan.findIndex(p => p.id === last.stepId) : -1;
  if (at >= 0) s.plan.splice(at + 1, 0, st); else s.plan.push(st);
  return st;
}

export function penByNumber(n, create = true) {
  const s = get(); if (n == null) return null;
  let p = s.pens.find(x => x.number === n);
  if (!p && create) { p = { id: uid(), number: n, typeId: s.penTypes[0]?.id || null, openedDate: null, expiry: null, closed: false }; s.pens.push(p); }
  return p || null;
}
export const nextPenNumber = () => get().pens.reduce((m, p) => Math.max(m, p.number || 0), 0) + 1;

/** Create or replace an injection record. rec: {id?,ts(ISO),clicks,penId,siteId,note}. */
export function upsertInjection(rec) {
  const s = get();
  const step = rec.clicks != null ? ensureStep(rec.clicks) : null;
  const full = { id: rec.id || uid(), ts: rec.ts, clicks: rec.clicks, penId: rec.penId || null, siteId: rec.siteId || null, stepId: step?.id || null, note: (rec.note || '').trim() };
  const i = s.injections.findIndex(x => x.id === full.id);
  if (i >= 0) s.injections[i] = full; else s.injections.push(full);
  save(); return full;
}
export function deleteInjection(id) { const s = get(); s.injections = s.injections.filter(i => i.id !== id); save(); }
export function injectionOnDate(date) { return get().injections.find(i => injDate(i) === date) || null; }

export function suggestSite() {
  const s = get(); const sites = s.settings.sites.filter(x => x.enabled); if (!sites.length) return null;
  const lastUse = {}; injSorted(s.injections).forEach(i => { if (i.siteId) lastUse[i.siteId] = new Date(i.ts).getTime(); });
  return sites.slice().sort((a, b) => (lastUse[a.id] || 0) - (lastUse[b.id] || 0))[0];
}
export const siteLabel = id => get().settings.sites.find(s => s.id === id)?.label || '—';
export const penById = id => get().pens.find(p => p.id === id) || null;
export const penTypeById = id => get().penTypes.find(t => t.id === id) || null;
export const stepById = id => get().plan.find(p => p.id === id) || null;

export { num, dstr };

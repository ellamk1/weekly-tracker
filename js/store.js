// State, persistence and backup. Everything stays in this device's localStorage.
export const KEY = 'glp1-tracker-v1';
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

export const DEFAULT_SYMPTOMS = [
  ['heartburn', 'צרבת'], ['lessAppetite', 'פחות תיאבון'], ['nausea', 'בחילה'], ['vomiting', 'הקאה'],
  ['diarrhea', 'שלשול'], ['bloating', 'נפיחות'], ['headache', 'כאב ראש'], ['indigestion', 'קשיי עיכול'],
  ['dizziness', 'סחרחורת'], ['stomachPain', 'כאב בטן'], ['sitePain', 'כאב במקום ההזרקה'], ['fatigue', 'עייפות']
].map(([id, label]) => ({ id, label }));
export const DEFAULT_HABITS = ['חלבון', 'מים', 'הליכה', 'שינה'].map(name => ({ id: uid(), name }));
export const DEFAULT_SITES = [
  { id: 'abd-r', label: 'בטן ימין', group: 'abdomen', side: 'r', enabled: true },
  { id: 'abd-l', label: 'בטן שמאל', group: 'abdomen', side: 'l', enabled: true },
  { id: 'thigh-r', label: 'ירך ימין', group: 'thigh', enabled: false },
  { id: 'thigh-l', label: 'ירך שמאל', group: 'thigh', enabled: false },
  { id: 'arm-r', label: 'זרוע ימין', group: 'arm', enabled: false },
  { id: 'arm-l', label: 'זרוע שמאל', group: 'arm', enabled: false }
];

export function defaultState() {
  return {
    v: 1,
    settings: {
      onboarded: false, startDate: null, startWeight: null, goalWeight: null, heightCm: null,
      intervalDays: 7, reminderTime: '09:00', primingClicks: 2, penLifeDays: null,
      habits: DEFAULT_HABITS.map(h => ({ ...h })), symptoms: DEFAULT_SYMPTOMS.map(s => ({ ...s })),
      sites: DEFAULT_SITES.map(s => ({ ...s })), lastBackup: null
    },
    penTypes: [],   // {id,name,totalClicks|null,mgPerClick|null}
    plan: [],       // {id,label,clicks,count|null}
    pens: [],       // {id,number,typeId,openedDate,expiry,closed}
    injections: [], // {id,ts,clicks,penId,siteId,stepId,note}
    daily: {},      // 'YYYY-MM-DD' -> {weight,waist,hips,thighs,symptoms:{id:1-5},habits:{id:true},...}
    weekNotes: {}
  };
}

export function migrate(d) {
  const def = defaultState();
  if (!d || typeof d !== 'object') return def;
  d.settings = Object.assign(def.settings, d.settings || {});
  for (const k of ['penTypes', 'plan', 'pens', 'injections']) d[k] = Array.isArray(d[k]) ? d[k] : [];
  d.daily = d.daily && typeof d.daily === 'object' ? d.daily : {};
  d.weekNotes = d.weekNotes && typeof d.weekNotes === 'object' ? d.weekNotes : {};
  d.v = 1;
  return d;
}

let S = null;
let listeners = [];
export function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) S = migrate(JSON.parse(raw)); } catch (e) { /* fall through */ }
  if (!S) S = defaultState();
  return S;
}
export const get = () => S || load();
export function onSaveError(fn) { listeners.push(fn); }
let failed = false;
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); failed = false; return true; }
  catch (e) { if (!failed) listeners.forEach(f => f(e)); failed = true; return false; }
}
export function replace(newState) { S = migrate(newState); return save(); }
export function wipe() { S = defaultState(); try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }

/** Ask the browser not to evict our data. Safe to call repeatedly; returns true/false/null. */
export async function requestPersistence() {
  try { if (navigator.storage?.persist) return await navigator.storage.persist(); } catch (e) { /* ignore */ }
  return null;
}

export function exportJson() {
  S.settings.lastBackup = new Date().toISOString();
  save();
  return JSON.stringify({ app: 'glp1-tracker', exportedAt: S.settings.lastBackup, data: S }, null, 1);
}
export function parseBackup(text) {
  const j = JSON.parse(text);
  const data = j && j.app === 'glp1-tracker' && j.data ? j.data : null;
  if (!data || typeof data !== 'object' || !data.settings) throw new Error('הקובץ אינו גיבוי של האפליקציה');
  return data;
}
export function backupAgeDays(now = Date.now()) {
  const t = S?.settings.lastBackup; if (!t) return null;
  return Math.floor((now - new Date(t).getTime()) / 864e5);
}

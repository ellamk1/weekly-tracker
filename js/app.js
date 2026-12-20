import * as store from './store.js';
import { ui, app, $, flash, closeModal, fmtDW } from './ui.js';
import * as home from './views/home.js';
import * as week from './views/week.js';
import * as log from './views/log.js';
import * as pens from './views/pens.js';
import * as charts from './views/charts.js';
import * as more from './views/more.js';
import * as injection from './views/injection.js';

const VIEWS = { home: home.view, week: week.view, log: log.view, pens: pens.view, charts: charts.view, more: more.view };
const TITLES = { home: 'מעקב GLP-1', week: 'דף שבועי', log: 'יומן יומי', pens: 'עטים', charts: 'גרפים', more: 'עוד' };
const SUB_TITLES = { profile: 'פרופיל', history: 'השלמת היסטוריה', plan: 'תוכנית מינונים', pentypes: 'סוגי עטים', habits: 'הרגלים ותסמינים', sites: 'מקומות הזרקה' };

const ACTIONS = {
  tab: el => { ui.addSymp = false; ui.tab = el.dataset.tab; ui.sub = null; ui.draft = null; app.render(); window.scrollTo(0, 0); },
  goWeek: () => { ui.tab = 'week'; app.render(); window.scrollTo(0, 0); },
  goLog: () => { ui.tab = 'log'; app.render(); },
  closeModal,
  ...injection.actions, ...pens.actions, ...week.actions, ...log.actions, ...charts.actions, ...more.actions
};

app.render = function render() {
  const S = store.get();
  const needOnboarding = !S.settings.onboarded && !S.injections.length && !Object.keys(S.daily).length;
  $('#tabs').hidden = needOnboarding;
  const y = window.scrollY, same = render.lastKey === ui.tab + '|' + ui.sub;
  $('#view').innerHTML = needOnboarding ? more.onboarding() : (VIEWS[ui.tab] || VIEWS.home)();
  $('#title').textContent = needOnboarding ? 'התחלה' : (ui.tab === 'more' && ui.sub ? SUB_TITLES[ui.sub] : TITLES[ui.tab]);
  $('#topDate').textContent = ui.tab === 'home' && !needOnboarding ? fmtDW(new Date()) : '';
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tab));
  render.lastKey = ui.tab + '|' + ui.sub;
  if (same) window.scrollTo(0, y);
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const fn = ACTIONS[el.dataset.act]; if (fn) { e.preventDefault(); fn(el, e); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'newSymp') { e.preventDefault(); ACTIONS.sympAddSave(); } });
document.addEventListener('input', e => {
  const el = e.target; if (!(el instanceof HTMLElement)) return;
  if (el.dataset.d !== undefined && ui.draft && el.closest('#modal')) { ui.draft[el.dataset.d] = el.value; return; }
  if (el.id === 'logDate') return;
  for (const h of [week.onInput, log.onInput, more.onInput]) if (h(el)) return;
});
document.addEventListener('change', e => {
  const el = e.target; if (!(el instanceof HTMLElement)) return;
  if (el.id === 'importFile') { if (el.files[0]) more.importFile(el.files[0]); el.value = ''; return; }
  if (el.dataset.d !== undefined && ui.draft && el.closest('#modal')) { ui.draft[el.dataset.d] = el.value; if (el.dataset.rr) injection.draftChanged(el.dataset.d); return; }
  if (el.id === 'logDate') { log.onInput(el); return; }
  if (el.dataset.site || el.type === 'checkbox') more.onInput(el);
});

store.onSaveError(() => alert('לא ניתן לשמור נתונים במכשיר. כדאי לייצא גיבוי עכשיו.'));
store.load();
store.requestPersistence();
app.render();
setInterval(() => { if (ui.tab === 'home' && !ui.modal && document.visibilityState === 'visible') app.render(); }, 60000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !ui.modal) app.render(); });

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => { });
}
export { flash };

import { get, save, uid } from '../store.js';
import { ui, app, esc, fmtD, fmtDW, todayStr, plDays, scale, numInput, flash } from '../ui.js';
import { num, dayDiff, injSorted, injDate, addDays, weekNumber } from '../calc.js';
import { setDay, toggleIn, setIn, dayEntry } from '../model.js';

const MOOD = ['😣', '😕', '😐', '🙂', '😄'], ENERGY = ['🪫', '😴', '😐', '🙂', '⚡'];

export function view() {
  const S = get(), st = S.settings; const d = ui.logDate, e = S.daily[d] || {}; const isToday = d === todayStr();
  const prevInj = injSorted(S.injections).filter(i => injDate(i) <= d).pop(); const since = prevInj ? dayDiff(injDate(prevInj), d) : null;
  const wk = st.startDate ? weekNumber(st.startDate, d) : null;
  let h = `<div class="date-nav"><button class="btn sm ghost" data-act="logday" data-v="-1" aria-label="יום קודם">→</button><input type="date" id="logDate" value="${d}"><button class="btn sm ghost" data-act="logday" data-v="1" aria-label="יום הבא">←</button></div>`;
  h += `<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:12px"><span class="pill">${isToday ? 'היום' : fmtDW(d)}</span>${wk ? `<span class="pill lav">שבוע ${wk}</span>` : ''}${since != null && since <= 13 ? `<span class="pill good">${since === 0 ? 'יום ההזרקה' : plDays(since) + ' אחרי ההזרקה'}</span>` : ''}</div>`;
  h += `<section class="card"><h3>משקל והיקפים</h3><div class="field"><label class="f">משקל (מומלץ בבוקר, באותה שעה)</label>${numInput('data-f="weight"', e.weight, 'ק״ג', '0.1', '0.0')}</div>
  <div class="grid3"><div><label class="f">מותניים</label>${numInput('data-f="waist"', e.waist, 'ס״מ', '0.5')}</div><div><label class="f">ירכיים</label>${numInput('data-f="hips"', e.hips, 'ס״מ', '0.5')}</div><div><label class="f">ירך עליונה</label>${numInput('data-f="thighs"', e.thighs, 'ס״מ', '0.5')}</div></div></section>`;
  const sy = e.symptoms || {};
  h += `<section class="card"><h3>תסמינים</h3><div class="chips">${st.symptoms.map(s => `<button class="chip peach ${sy[s.id] ? 'on' : ''}" data-act="symp" data-id="${s.id}">${esc(s.label)}</button>`).join('')}</div>
  ${ui.addSymp ? `<div class="row" style="margin-top:10px"><input type="text" id="newSymp" placeholder="שם התסמין" maxlength="40" autocomplete="off"><button class="btn sm primary" data-act="sympAddSave">הוספה</button><button class="btn sm ghost" data-act="sympAddCancel">ביטול</button></div>` : `<div class="chips" style="margin-top:8px"><button class="chip" data-act="sympAddOpen">＋ תסמין חדש</button></div>`}
  ${st.symptoms.filter(s => sy[s.id]).map(s => `<div class="field" style="margin-top:12px"><div class="row-between"><b>${esc(s.label)}</b><span class="tiny">חומרה</span></div>${scale('sev:' + s.id, sy[s.id] === true ? null : sy[s.id], 'קל', 'חמור')}</div>`).join('')}
  ${!Object.keys(sy).length ? '<p class="tiny" style="margin-top:10px">אין תסמינים? אפשר להשאיר ריק.</p>' : ''}</section>`;
  const hb = e.habits || {};
  h += `<section class="card"><h3>הרגלים</h3>${st.habits.length ? `<div class="chips">${st.habits.map(x => `<button class="chip ${hb[x.id] ? 'on' : ''}" data-act="habitLog" data-id="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : '<p class="muted">אפשר להגדיר הרגלים ב"עוד ← הרגלים ותסמינים".</p>'}</section>`;
  h += `<section class="card"><h3>תיאבון</h3><label class="f">רמת רעב</label>${scale('hunger', e.hunger, 'אין רעב', 'רעב חזק')}<div style="height:12px"></div><label class="f">תחושת שובע</label>${scale('satiety', e.satiety, 'שובע מועט', 'שובע מלא')}</section>`;
  const cups = e.water || 0;
  h += `<section class="card"><h3>שתייה וחלבון</h3><label class="f">מים (כוסות של 250 מ״ל)</label><div class="stepper"><button data-act="water" data-v="-1">−</button><div class="big-val">${cups}</div><button data-act="water" data-v="1">+</button></div>
  <div class="field" style="margin-top:12px"><label class="f">חלבון</label><div class="stepper"><button data-act="protein" data-v="-10">−</button>${numInput('data-f="protein"', e.protein, 'ג׳', 1, '0')}<button data-act="protein" data-v="10">+</button></div></div></section>`;
  h += `<section class="card"><h3>מצב רוח ואנרגיה</h3><label class="f">מצב רוח</label>${scale('mood', e.mood, '', '', MOOD)}<div style="height:8px"></div><label class="f">אנרגיה</label>${scale('energy', e.energy, '', '', ENERGY)}</section>`;
  h += `<section class="card"><h3>הערה ליום</h3><textarea data-f="note" placeholder="משהו שכדאי לזכור…">${esc(e.note || '')}</textarea></section>`;
  return h;
}
export const actions = {
  logday: el => { ui.logDate = addDays(ui.logDate, +el.dataset.v); app.render(); },
  sympAddOpen: () => { ui.addSymp = true; app.render(); document.getElementById('newSymp')?.focus(); },
  sympAddCancel: () => { ui.addSymp = false; app.render(); },
  sympAddSave: () => {
    const name = (document.getElementById('newSymp')?.value || '').trim(); if (!name) { document.getElementById('newSymp')?.focus(); return; }
    const S = get(); let sym = S.settings.symptoms.find(x => x.label === name);
    if (!sym) { sym = { id: uid(), label: name }; S.settings.symptoms.push(sym); }
    if (!(S.daily[ui.logDate]?.symptoms || {})[sym.id]) toggleIn(ui.logDate, 'symptoms', sym.id, 1);
    save(); ui.addSymp = false; app.render(); flash('התסמין נוסף ונרשם להיום');
  },
  symp: el => { toggleIn(ui.logDate, 'symptoms', el.dataset.id, 1); app.render(); },
  habitLog: el => { toggleIn(ui.logDate, 'habits', el.dataset.id, true); app.render(); },
  water: el => { const e = dayEntry(ui.logDate); setDay(ui.logDate, 'water', Math.max(0, (e.water || 0) + (+el.dataset.v)) || null); app.render(); },
  protein: el => { const e = dayEntry(ui.logDate); setDay(ui.logDate, 'protein', Math.max(0, (e.protein || 0) + (+el.dataset.v)) || null); app.render(); },
  scale: el => {
    const f = el.dataset.f, v = +el.dataset.v;
    if (f.startsWith('sev:')) { setIn(ui.logDate, 'symptoms', f.slice(4), v); }
    else { const cur = (get().daily[ui.logDate] || {})[f]; setDay(ui.logDate, f, cur === v ? null : v); }
    app.render();
  }
};
export function onInput(el) {
  if (el.id === 'logDate') { if (el.value) { ui.logDate = el.value; app.render(); } return true; }
  if (el.dataset.f) { const f = el.dataset.f; setDay(ui.logDate, f, f === 'note' ? (el.value.trim() || null) : num(el.value)); return true; }
  return false;
}
export { fmtD };

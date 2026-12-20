// Weekly page in the spirit of the printed tracker: header numbers, measurements, habits grid, symptoms, notes.
import { get, save } from '../store.js';
import { ui, app, esc, fmtD, todayStr, WD, field, flash } from '../ui.js';
import { weekNumber, weekRange, startWeightOf, weightOnOrBefore, injSorted, injDate, r1, symptomDays, num, parseD, dstr } from '../calc.js';
import { toggleIn, setDay, siteLabel } from '../model.js';

const curWeek = S => Math.max(1, weekNumber(S.settings.startDate, todayStr()) || 1);

export function view() {
  const S = get(), st = S.settings;
  if (!st.startDate) return `<section class="card"><h3>חסר תאריך התחלה</h3><p class="muted">כדי שהאפליקציה תספור שבועות, צריך תאריך התחלת טיפול.</p><button class="btn primary" data-act="goProfile">להגדרות הפרופיל</button></section>`;
  const n = ui.weekN || curWeek(S); const wr = weekRange(st.startDate, n); const today = todayStr();
  const injs = injSorted(S.injections).filter(i => injDate(i) >= wr.from && injDate(i) <= wr.to);
  const inj = injs[0] || null; const pen = inj && S.pens.find(p => p.id === inj.penId);
  const endRef = wr.to < today ? wr.to : today;
  const sw = startWeightOf(S), cw = weightOnOrBefore(S.daily, endRef);
  const measDate = [...wr.days].reverse().find(d => d <= today && (S.daily[d]?.waist != null || S.daily[d]?.hips != null || S.daily[d]?.thighs != null)) || (wr.from <= today ? (wr.to < today ? wr.to : today) : wr.from);
  const meas = f => { const d = [...wr.days].reverse().find(x => S.daily[x]?.[f] != null); return d ? S.daily[d][f] : ''; };
  const cell = (k, v) => `<div class="fcell"><div class="k">${k}</div><div class="v">${v}</div></div>`;
  const inp = (f, k) => `<div class="fcell"><div class="k">${k} (ס״מ)</div><input type="number" inputmode="decimal" step="0.5" data-wm="${f}" data-wd="${measDate}" value="${meas(f)}" placeholder="—"></div>`;
  let h = `<div class="wk-nav"><button class="btn sm ghost" data-act="weekGo" data-v="-1" ${n <= 1 ? 'disabled style="opacity:.4"' : ''}>→</button><div class="t">שבוע ${n}<div class="tiny" style="text-align:center">${fmtD(wr.from)} – ${fmtD(wr.to)}</div></div><button class="btn sm ghost" data-act="weekGo" data-v="1">←</button></div>`;
  h += `<div class="fgrid">${cell('משקל התחלה', sw != null ? r1(sw) : '—')}${cell('משקל נוכחי', cw != null ? r1(cw) : '—')}${cell('סה״כ ירידה', sw != null && cw != null ? r1(sw - cw) : '—')}
  ${cell('יום עט', inj ? 'יום ' + WD[new Date(inj.ts).getDay()] : '—')}${cell('מינון', inj?.clicks != null ? inj.clicks + ' קל׳' : '—')}${cell('מקום', inj ? esc(siteLabel(inj.siteId)) : '—')}
  ${inp('waist', 'מותניים')}${inp('hips', 'ירכיים')}${inp('thighs', 'ירך עליונה')}</div>`;
  if (pen) h += `<p class="tiny" style="margin:-4px 2px 10px">עט ${pen.number}</p>`;

  h += `<section class="card"><h3>מעקב הרגלים</h3><div class="hab"><span></span>${wr.days.map(d => `<span class="dh">${WD[parseD(d).getDay()]}</span>`).join('')}</div>`;
  if (!st.habits.length) h += `<p class="muted">עוד לא הוגדרו הרגלים. אפשר להוסיף ב"עוד ← הרגלים ותסמינים".</p>`;
  st.habits.forEach(hb => { h += `<div class="hab"><span class="nm">${esc(hb.name)}</span>${wr.days.map(d => `<button class="dotbtn ${S.daily[d]?.habits?.[hb.id] ? 'on' : ''} ${d > today ? 'fut' : ''} ${d === today ? 'today' : ''}" data-act="habit" data-d="${d}" data-id="${hb.id}" aria-label="${esc(hb.name)} ${fmtD(d)}"></button>`).join('')}</div>`; });
  h += `</section>`;

  const sd = symptomDays(S.daily, wr.days);
  h += `<section class="card"><h3>תסמינים השבוע</h3><div class="chips">${st.symptoms.map(s => `<span class="chip peach ${sd[s.id] ? 'on' : ''}">${esc(s.label)}${sd[s.id] ? ' · ' + sd[s.id] : ''}</span>`).join('')}</div><p class="tiny">המספר הוא ימים בשבוע. מסמנים ביומן היומי, ושם גם אפשר להוסיף תסמין חדש.</p></section>`;
  h += `<section class="card"><h3>הערות לשבוע</h3><textarea data-wn="${n}" placeholder="מה היה השבוע, מה כדאי לזכור…">${esc(S.weekNotes[n] || '')}</textarea></section>`;
  return h;
}
export const actions = {
  weekGo: el => { const S = get(); const cur = ui.weekN || curWeek(S); ui.weekN = Math.max(1, cur + (+el.dataset.v)); app.render(); },
  habit: el => { toggleIn(el.dataset.d, 'habits', el.dataset.id, true); app.render(); },
  goProfile: () => { ui.tab = 'more'; ui.sub = 'profile'; app.render(); }
};
export function onInput(el) {
  if (el.dataset.wm) { setDay(el.dataset.wd, el.dataset.wm, num(el.value)); return true; }
  if (el.dataset.wn) { const S = get(); const v = el.value.trim(); if (v) S.weekNotes[el.dataset.wn] = v; else delete S.weekNotes[el.dataset.wn]; save(); return true; }
  return false;
}
export { field, flash, dstr };

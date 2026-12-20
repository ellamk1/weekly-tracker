// Log-an-injection sheet.
import { get } from '../store.js';
import { ui, openModal, closeModal, flash, esc, field, bellySVG, toLocalInput, fmtD } from '../ui.js';
import { penClicksLeft, dosesLeft, mgOf, projectSchedule, currentStep, injSorted, activePen, num } from '../calc.js';
import { upsertInjection, deleteInjection, suggestSite, penById, penTypeById } from '../model.js';
import { app } from '../ui.js';

export function openInjection(id = null) {
  const S = get(); const inj = id ? S.injections.find(i => i.id === id) : null;
  const next = projectSchedule(S, 1)[0];
  const step = currentStep(S);
  const defClicks = inj ? inj.clicks : (next?.clicks ?? step?.clicks ?? null);
  const ap = activePen(S);
  ui.modal = 'inj';
  ui.draft = { id: inj?.id || null, ts: toLocalInput(inj ? new Date(inj.ts) : new Date()), clicks: defClicks, siteId: inj ? inj.siteId : (suggestSite()?.id || null), penId: inj ? inj.penId : (ap?.id || null), note: inj?.note || '' };
  renderInj();
}
function leftAfter(d) {
  const S = get(); const pen = penById(d.penId); if (!pen) return null;
  const t = penTypeById(pen.typeId); if (t?.totalClicks == null) return null;
  const pr = S.settings.primingClicks || 0;
  const others = S.injections.filter(i => i.id !== d.id);
  const left = penClicksLeft(pen, t, others, pr);
  const after = Math.max(0, left - (num(d.clicks) || 0) - pr);
  return { after, doses: dosesLeft(after, num(d.clicks), pr) };
}
export function renderInj() {
  const S = get(), d = ui.draft, sug = suggestSite(), last = injSorted(S.injections).pop();
  const others = S.settings.sites.filter(s => s.enabled && !(s.group === 'abdomen' && s.side));
  const hasBelly = S.settings.sites.some(s => s.group === 'abdomen' && s.enabled && s.side);
  const pens = S.pens.filter(p => !p.closed || p.id === d.penId).sort((a, b) => a.number - b.number);
  const pen = penById(d.penId), type = pen && penTypeById(pen.typeId);
  const mg = mgOf(num(d.clicks), type?.mgPerClick);
  const la = leftAfter(d); const pr = S.settings.primingClicks || 0;
  openModal(`<h2>${d.id ? 'עריכת הזרקה' : 'רישום הזרקה'}</h2>
  ${field('תאריך ושעה', `<input type="datetime-local" data-d="ts" value="${d.ts}">`)}
  ${field('מינון להזרקה (קליקים)', `<div class="stepper"><button data-act="clk" data-v="-1">−</button><input type="number" inputmode="numeric" data-d="clicks" data-rr="1" value="${d.clicks ?? ''}" placeholder="0"><button data-act="clk" data-v="1">+</button></div>`,
    (mg != null ? `≈ ${mg} מ״ג · ` : '') + (pr ? `לא כולל ${pr} קליקי הכנה שלפני ההזרקה` : ''))}
  ${field('עט', `<select data-d="penId" data-rr="1"><option value="">ללא</option>${pens.map(p => `<option value="${p.id}" ${p.id === d.penId ? 'selected' : ''}>עט ${p.number}${penTypeById(p.typeId) ? ' · ' + esc(penTypeById(p.typeId).name) : ''}</option>`).join('')}</select>`)}
  ${la ? `<div class="note">אחרי ההזרקה יישארו בעט כ־${la.after} קליקים${la.doses != null ? ` (${la.doses} מנות)` : ''}. זו הערכה לפי מה שהוזן, ומונה המנות של העט הוא הקובע.</div>` : ''}
  <div class="field" style="margin-top:12px"><label class="f">מקום ההזרקה ${sug ? `<span class="pill lav">מומלץ: ${esc(sug.label)}</span>` : ''}</label>
  ${hasBelly ? bellySVG(S.settings.sites, { selected: d.siteId, suggested: sug?.id, last: d.id ? null : last?.siteId, interactive: true }) + '<p class="tiny" style="text-align:center">כפי שרואים את הבטן מלמעלה · לפחות 5 ס״מ מהפופיק</p>' : ''}
  ${others.length ? `<div class="chips" style="margin-top:8px">${others.map(s => `<button class="chip ${d.siteId === s.id ? 'on' : ''}" data-act="pickSite" data-id="${s.id}">${esc(s.label)}</button>`).join('')}</div>` : ''}</div>
  ${field('הערה', `<input type="text" data-d="note" value="${esc(d.note)}" placeholder="לא חובה">`)}
  <button class="btn primary big" data-act="saveInj">שמירה</button>
  ${d.id ? '<button class="btn ghost danger" style="width:100%" data-act="delInj">מחיקת ההזרקה</button>' : ''}`);
}

export const actions = {
  newInj: () => openInjection(),
  editInj: el => openInjection(el.dataset.id),
  clk: el => { const d = ui.draft; d.clicks = Math.max(0, (num(d.clicks) || 0) + (+el.dataset.v)); renderInj(); },
  pickSite: el => { ui.draft.siteId = el.dataset.id; renderInj(); },
  saveInj: () => {
    const d = ui.draft; const ts = new Date(d.ts);
    if (isNaN(ts)) { alert('יש לבחור תאריך ושעה'); return; }
    if (num(d.clicks) == null && !confirm('לא הוזן מספר קליקים. לשמור בכל זאת?')) return;
    if (!d.siteId && !confirm('לא נבחר מקום הזרקה. לשמור בכל זאת?')) return;
    upsertInjection({ id: d.id, ts: ts.toISOString(), clicks: num(d.clicks), penId: d.penId, siteId: d.siteId, note: d.note });
    closeModal(); app.render(); flash('ההזרקה נשמרה');
  },
  delInj: () => { if (!confirm('למחוק את ההזרקה?')) return; deleteInjection(ui.draft.id); closeModal(); app.render(); flash('נמחק'); }
};
export const draftChanged = k => { if (ui.modal === 'inj' && (k === 'clicks' || k === 'penId')) { const keep = document.activeElement?.dataset?.d; renderInj(); if (keep) document.querySelector(`[data-d="${keep}"]`)?.focus(); } };
export { fmtD };

// Pens tab: the circles view (one row per pen), active pen status and the new/edit pen sheet.
import { get, save, uid } from '../store.js';
import { ui, app, esc, fmtD, openModal, closeModal, flash, field, todayStr } from '../ui.js';
import { penRows, activePen, penClicksLeft, dosesLeft, dayDiff, injDate, num } from '../calc.js';
import { penTypeById, nextPenNumber } from '../model.js';

export function view() {
  const S = get(), st = S.settings, pr = st.primingClicks || 0; const rows = penRows(S); const ap = activePen(S);
  let h = '';
  if (ap) {
    const row = rows.find(r => r.pen.id === ap.id); const out = ap.openedDate ? dayDiff(ap.openedDate, todayStr()) : null; const lim = st.penLifeDays;
    h += `<section class="card"><div class="row-between"><h3 style="margin:0">עט פעיל · ${ap.number}${row.type ? ' · ' + esc(row.type.name) : ''}</h3>${row.clicksLeft != null ? `<span class="pill">כ־${row.clicksLeft} קליקים</span>` : ''}</div>
    ${row.clicksLeft != null && row.type?.totalClicks ? `<div class="bar"><i style="width:${Math.min(100, row.clicksLeft / row.type.totalClicks * 100)}%"></i></div>` : '<p class="tiny">כדי לראות כמה קליקים נשארו, יש להזין "סה״כ קליקים בעט מלא" בסוג העט.</p>'}
    ${row.dosesLeft != null ? `<div class="kv"><span>מנות שנותרו${row.clicksPerDose ? ' ב־' + row.clicksPerDose + ' קליקים' + (pr ? ' (+' + pr + ' הכנה)' : '') : ''}</span><b>${row.dosesLeft}</b></div>` : ''}
    ${out != null ? `<div class="kv"><span>בשימוש מאז ${fmtD(ap.openedDate)}</span><b class="${lim && out > lim - 4 ? 'warn' : ''}">${out}${lim ? ' / ' + lim : ''} ימים</b></div>` : ''}
    ${ap.expiry ? `<div class="kv"><span>תוקף</span><b>${fmtD(ap.expiry)}</b></div>` : ''}
    <div class="note">ההערכה מבוססת על המספרים שהזנת. מונה המנות שעל העט הוא הקובע.</div>
    <div class="btn-row"><button class="btn sm ghost" data-act="editPen" data-id="${ap.id}">עריכה</button><button class="btn sm ghost" data-act="closePen" data-id="${ap.id}">סגירת העט</button></div></section>`;
  } else h += `<section class="card"><h3>אין עט פעיל</h3><p class="muted">רישום עט מאפשר לראות קליקים שנותרו ולסכם ירידה לפי עט.</p></section>`;
  h += `<button class="btn primary big" data-act="newPen">פתיחת עט חדש</button>`;
  if (rows.length) {
    h += `<div class="section-title">העטים שלי</div>`;
    rows.slice().reverse().forEach(r => {
      const slots = Array.from({ length: r.slots }, (_, i) => r.injections[i] || null);
      h += `<section class="card pen-row"><div class="row-between"><b>עט ${r.pen.number}${r.type ? ' · ' + esc(r.type.name) : ''}</b>${r.pen.closed ? '<span class="pill peach">נסגר</span>' : r.pen.id === ap?.id ? '<span class="pill">פעיל</span>' : ''}<button class="icon-btn" data-act="editPen" data-id="${r.pen.id}" aria-label="עריכת עט">✎</button></div>
      <div class="circ"><div class="cir dose">${r.clicksPerDose ?? '—'}</div>${slots.map(i => i ? `<div class="cir done">${fmtD(injDate(i)).replace(/\.\d+$/, '')}</div>` : `<div class="cir plan"></div>`).join('')}<div class="cir tot ${r.loss != null && r.loss < 0 ? 'neg' : ''}">${r.loss != null ? r.loss : '—'}</div></div>
      ${!r.capacityKnown ? '<p class="tiny">מספר העיגולים מוצג לפי 4 כברירת מחדל, עד שיוזן סה״כ קליקים לסוג העט.</p>' : ''}</section>`;
    });
    h += `<p class="tiny">בכל שורה: העיגול הראשון הוא הקליקים להזרקה, אחריו עיגול לכל הזרקה (מלא = בוצעה, מקווקו = מקום פנוי), והאחרון הוא השינוי במשקל בזמן העט (ק״ג).</p>`;
  }
  h += `<div class="btn-row"><button class="btn ghost" data-act="goSub" data-sub="pentypes">סוגי עטים</button><button class="btn ghost" data-act="goSub" data-sub="plan">תוכנית מינונים</button></div>`;
  return h;
}

export function openPen(id = null) {
  const S = get(); const p = id ? S.pens.find(x => x.id === id) : null; ui.modal = 'pen';
  ui.draft = { id: p?.id || null, number: p?.number ?? nextPenNumber(), typeId: p?.typeId ?? S.penTypes[0]?.id ?? '', openedDate: p?.openedDate ?? todayStr(), expiry: p?.expiry ?? '', closed: !!p?.closed };
  const d = ui.draft;
  openModal(`<h2>${d.id ? 'עריכת עט' : 'פתיחת עט חדש'}</h2>
  <div class="grid2">${field('מספר עט (מתחילת הטיפול)', `<input type="number" inputmode="numeric" data-d="number" value="${d.number}">`)}
  ${field('סוג עט', `<select data-d="typeId"><option value="">ללא</option>${S.penTypes.map(t => `<option value="${t.id}" ${t.id === d.typeId ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>`)}</div>
  ${!S.penTypes.length ? '<p class="tiny" style="margin-top:-6px">עוד לא הוגדר סוג עט. אפשר להוסיף ב"סוגי עטים" כדי לעקוב אחרי קליקים.</p>' : ''}
  ${field('תאריך תחילת שימוש', `<input type="date" data-d="openedDate" value="${d.openedDate || ''}">`)}
  ${field('תאריך תפוגה (לא חובה)', `<input type="date" data-d="expiry" value="${d.expiry || ''}">`)}
  <button class="btn primary big" data-act="savePen">שמירה</button>
  ${d.id ? '<button class="btn ghost danger" style="width:100%" data-act="delPen">מחיקת העט</button>' : ''}`);
}
export const actions = {
  newPen: () => openPen(), editPen: el => openPen(el.dataset.id),
  closePen: el => { const p = get().pens.find(x => x.id === el.dataset.id); if (p && confirm('לסגור את עט ' + p.number + '?')) { p.closed = true; save(); app.render(); } },
  savePen: () => {
    const S = get(), d = ui.draft; const n = num(d.number);
    if (n == null) { alert('יש להזין מספר עט'); return; }
    if (S.pens.some(p => p.number === n && p.id !== d.id)) { alert('כבר קיים עט עם המספר הזה'); return; }
    const rec = { id: d.id || uid(), number: n, typeId: d.typeId || null, openedDate: d.openedDate || null, expiry: d.expiry || null, closed: d.closed };
    if (d.id) { const i = S.pens.findIndex(p => p.id === d.id); S.pens[i] = rec; } else S.pens.push(rec);
    save(); closeModal(); app.render(); flash('העט נשמר');
  },
  delPen: () => { const S = get(); if (!confirm('למחוק את העט? ההזרקות שלו יישארו ללא עט.')) return; const id = ui.draft.id; S.pens = S.pens.filter(p => p.id !== id); S.injections.forEach(i => { if (i.penId === id) i.penId = null; }); save(); closeModal(); app.render(); }
};
export { penTypeById, penClicksLeft, dosesLeft };

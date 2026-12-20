// "More" tab: menu, profile, history backfill, plan, pen types, habits/symptoms, backup, report, reminder.
import * as store from '../store.js';
import { get, save, uid } from '../store.js';
import { ui, app, esc, fmtD, fmtDW, flash, field, numInput, todayStr, WD } from '../ui.js';
import { num, addDays, weekNumber, weekRange, injSorted, injDate, dayDiff, nextInjection, weightsOf, symptomDays, r1, startWeightOf, currentWeightOf, DAY } from '../calc.js';
import { upsertInjection, setDay, penByNumber, ensureStep, penById, penTypeById, siteLabel } from '../model.js';

const back = `<button class="btn sm ghost" data-act="goSub" data-sub="" style="margin-bottom:12px">→ חזרה</button>`;
const item = (sub, label, extra = '') => `<button class="menu-item" data-act="goSub" data-sub="${sub}"><span>${label}${extra}</span><span class="arrow">‹</span></button>`;

export function view() {
  const S = get(); const sub = ui.sub;
  if (sub === 'profile') return back + profile();
  if (sub === 'history') return back + history();
  if (sub === 'plan') return back + plan();
  if (sub === 'pentypes') return back + penTypes();
  if (sub === 'habits') return back + habitsAndSymptoms();
  if (sub === 'sites') return back + sites();
  const age = store.backupAgeDays();
  let h = item('history', 'השלמת היסטוריה', '') + item('plan', 'תוכנית מינונים') + item('pentypes', 'סוגי עטים וקליקים') + item('habits', 'הרגלים ותסמינים') + item('sites', 'מקומות הזרקה') + item('profile', 'פרופיל ויעדים');
  h += `<div class="section-title">כלים</div>
  <section class="card"><h3>סיכום לביקור אצל הרופא/ה</h3><div class="grid2"><div><label class="f">מתאריך</label><input type="date" id="repFrom" value="${S.settings.startDate || todayStr()}"></div><div><label class="f">עד תאריך</label><input type="date" id="repTo" value="${todayStr()}"></div></div><div class="btn-row"><button class="btn primary" data-act="report">הפקת סיכום להדפסה</button></div><p class="tiny">בחלון ההדפסה באייפון: שיתוף ← שמירה בקבצים.</p></section>
  <section class="card"><h3>תזכורת להזרקה</h3><p class="muted" style="margin-top:0">יוצרת אירוע שבועי חוזר ביומן של האייפון, לפי ההזרקה האחרונה.</p>${field('שעת התזכורת', `<input type="time" data-s="reminderTime" value="${S.settings.reminderTime || '09:00'}">`)}<button class="btn primary" data-act="ics">הוספה ליומן</button></section>
  <section class="card"><h3>גיבוי</h3><p class="muted" style="margin-top:0">הנתונים נשמרים רק בטלפון הזה. ${age == null ? 'עוד לא בוצע גיבוי.' : 'גיבוי אחרון: לפני ' + (age === 0 ? 'פחות מיום' : age + ' ימים') + '.'}</p>${age == null || age > 30 ? '<div class="note peach">כדאי לייצא גיבוי ולשמור אותו בקבצים.</div>' : ''}<div class="btn-row"><button class="btn primary" data-act="exportJson">ייצוא גיבוי</button><button class="btn ghost" data-act="importJson">שחזור מגיבוי</button><button class="btn ghost danger" data-act="wipe">מחיקת הכול</button></div></section>
  <p class="tiny" style="text-align:center;margin:18px 0">כלי מעקב אישי, לא תחליף לייעוץ רפואי.</p>`;
  return h;
}

/* ---------- onboarding ---------- */
export function onboarding() {
  const st = get().settings;
  return `<section class="card"><h2>ברוכה הבאה</h2><p class="muted" style="margin-top:0">כמה פרטים כדי להתחיל. הכול נשמר רק בטלפון הזה, ואפשר לשנות בכל רגע.</p>
  ${field('תאריך ההזרקה הראשונה', `<input type="date" data-s="startDate" value="${st.startDate || ''}">`, 'ממנו נספרים השבועות.')}
  <div class="grid2">${field('משקל התחלה', numInput('data-s="startWeight"', st.startWeight, 'ק״ג', '0.1'))}${field('גובה', numInput('data-s="heightCm"', st.heightCm, 'ס״מ'))}</div>
  ${field('משקל יעד (לא חובה)', numInput('data-s="goalWeight"', st.goalWeight, 'ק״ג', '0.1'))}
  ${field('קליקי הכנה לפני כל הזרקה', numInput('data-s="primingClicks"', st.primingClicks, 'קליקים', 1), 'לא נספרים במינון ההזרקה, אבל כן נספרים בקליקים שנגמרים בעט. אפשר לשנות לכל ערך, כולל 0.')}
  ${field('סוג העט (לא חובה)', `<input type="text" id="obPenName" placeholder="לדוגמה: ויגובי 0.5">`, 'את מספר הקליקים בעט מלא אפשר להזין אחר כך ב"סוגי עטים".')}
  <button class="btn primary big" data-act="obDone" data-go="history">המשך להשלמת השבועות שעברו</button>
  <button class="btn ghost" style="width:100%" data-act="obDone" data-go="home">דילוג, אמלא אחר כך</button></section>`;
}

/* ---------- profile ---------- */
function profile() {
  const st = get().settings;
  return `<h2>פרופיל ויעדים</h2><section class="card">${field('תאריך תחילת טיפול', `<input type="date" data-s="startDate" value="${st.startDate || ''}">`)}
  <div class="grid2">${field('משקל התחלה', numInput('data-s="startWeight"', st.startWeight, 'ק״ג', '0.1'))}${field('משקל יעד', numInput('data-s="goalWeight"', st.goalWeight, 'ק״ג', '0.1'))}${field('גובה', numInput('data-s="heightCm"', st.heightCm, 'ס״מ'))}${field('מרווח בין הזרקות', numInput('data-s="intervalDays"', st.intervalDays, 'ימים', 1))}</div>
  ${field('קליקי הכנה לפני כל הזרקה', numInput('data-s="primingClicks"', st.primingClicks, 'קליקים', 1), 'לא נספרים במינון, כן נספרים בעט.')}
  ${field('מקסימום ימי שימוש בעט (לא חובה)', numInput('data-s="penLifeDays"', st.penLifeDays, 'ימים', 1), 'לפי העלון של העט שלך.')}</section>`;
}

/* ---------- history backfill ---------- */
function histRows() {
  const S = get(), st = S.settings; const injs = injSorted(S.injections);
  const last = st.startDate ? Math.max(weekNumber(st.startDate, todayStr()) || 1, 1) : 1;
  const rows = [];
  for (let n = 1; n <= last; n++) {
    const wr = weekRange(st.startDate, n); const inj = injs.find(i => injDate(i) >= wr.from && injDate(i) <= wr.to);
    const date = inj ? injDate(inj) : addDays(st.startDate, (n - 1) * 7); const day = S.daily[date] || {};
    rows.push({ id: inj?.id || null, time: inj ? inj.ts.slice(11, 16) : null, date, clicks: inj?.clicks ?? '', pen: inj ? (penById(inj.penId)?.number ?? '') : '', weight: day.weight ?? '', waist: day.waist ?? '', had: !!inj });
  }
  return rows;
}
function history() {
  const st = get().settings;
  if (!st.startDate) return `<h2>השלמת היסטוריה</h2><section class="card"><p class="muted">קודם צריך תאריך תחילת טיפול.</p><button class="btn primary" data-act="goSub" data-sub="profile">לפרופיל</button></section>`;
  if (!ui.draft || !ui.draft.hist) ui.draft = { hist: histRows() };
  const rows = ui.draft.hist;
  return `<h2>השלמת היסטוריה</h2><p class="muted" style="margin-top:0">שורה לכל שבוע שעבר. אפשר למלא רק מה שיודעים. מספר עט הוא המספר הסידורי של העט מתחילת הטיפול. המינון הוא הקליקים להזרקה, בלי קליקי ההכנה.</p>
  ${rows.map((r, i) => `<div class="hrow"><div class="hd"><span>שבוע ${i + 1}</span><input type="date" data-hr="${i}" data-hk="date" value="${r.date}" style="width:auto"></div>
  <div class="g4"><div><label>קליקים</label><input type="number" inputmode="numeric" data-hr="${i}" data-hk="clicks" value="${r.clicks}"></div><div><label>עט מס׳</label><input type="number" inputmode="numeric" data-hr="${i}" data-hk="pen" value="${r.pen}"></div><div><label>משקל</label><input type="number" inputmode="decimal" step="0.1" data-hr="${i}" data-hk="weight" value="${r.weight}"></div><div><label>מותניים</label><input type="number" inputmode="decimal" step="0.5" data-hr="${i}" data-hk="waist" value="${r.waist}"></div></div></div>`).join('')}
  <div class="note">היקף ירכיים ותסמינים של העבר אפשר להשלים ביומן, לפי תאריך.</div>
  <button class="btn primary big" style="margin-top:12px" data-act="saveHist">שמירה</button>`;
}
function saveHist() {
  const S = get(); const rows = (ui.draft?.hist || []).slice().sort((a, b) => a.date < b.date ? -1 : 1); let n = 0;
  for (const r of rows) {
    if (!r.date) continue; const clicks = num(r.clicks);
    if (clicks != null || r.had) {
      let pen = null; const pn = num(r.pen);
      if (pn != null) { pen = penByNumber(pn, true); if (pen && !pen.openedDate) pen.openedDate = r.date; }
      const time = r.time || (S.settings.reminderTime || '09:00');
      upsertInjection({ id: r.id, ts: new Date(r.date + 'T' + time + ':00').toISOString(), clicks, penId: pen?.id || null, siteId: r.id ? S.injections.find(i => i.id === r.id)?.siteId : null, note: r.id ? S.injections.find(i => i.id === r.id)?.note : '' }); n++;
    }
    setDay(r.date, 'weight', num(r.weight)); setDay(r.date, 'waist', num(r.waist));
  }
  save(); ui.draft = null; ui.sub = null; app.render(); flash('נשמרו ' + n + ' הזרקות');
}

/* ---------- plan ---------- */
function plan() {
  const S = get();
  return `<h2>תוכנית מינונים</h2><p class="muted" style="margin-top:0">רשימת שלבי המינון לפי הסדר. "הזרקות" הוא כמה הזרקות בשלב. בלי מספר, השלב נמשך עד שמוסיפים שלב אחריו. שלבים עתידיים משפיעים על הקליקים שמוצגים להזרקה הבאה.</p>
  <section class="card"><div class="stage-row th"><span>שם</span><span>קליקים</span><span>הזרקות</span><span></span></div>
  ${S.plan.map(s => `<div class="stage-row"><input type="text" data-pl="${s.id}" data-pk="label" value="${esc(s.label)}"><input type="number" inputmode="numeric" data-pl="${s.id}" data-pk="clicks" value="${s.clicks ?? ''}"><input type="number" inputmode="numeric" data-pl="${s.id}" data-pk="count" value="${s.count ?? ''}" placeholder="∞"><button class="icon-btn" data-act="planDel" data-id="${s.id}" aria-label="מחיקה">✕</button></div>`).join('') || '<p class="muted">עוד אין שלבים. הם נוצרים אוטומטית מההזרקות, ואפשר להוסיף שלבים עתידיים כאן.</p>'}
  <button class="btn sm ghost" data-act="planAdd">＋ הוספת שלב</button></section>`;
}

/* ---------- pen types ---------- */
function penTypes() {
  const S = get();
  return `<h2>סוגי עטים וקליקים</h2><div class="note">ליצרן אין טבלת קליקים רשמית, והמספרים שמופיעים באתרים סותרים זה את זה. את הערכים מזינים לפי מה שהרופא/ה או הרוקח/ת אמרו, או לפי ספירה שלך. מונה המנות שעל העט הוא הקובע.</div>
  ${S.penTypes.map(t => `<section class="card" style="margin-top:12px">${field('שם', `<input type="text" data-pt="${t.id}" data-pk="name" value="${esc(t.name)}">`)}
  <div class="grid2">${field('סה״כ קליקים בעט מלא', `<input type="number" inputmode="numeric" data-pt="${t.id}" data-pk="totalClicks" value="${t.totalClicks ?? ''}" placeholder="לא ידוע">`, 'מהם יורדים גם קליקי ההכנה שמוגדרים בפרופיל.')}${field('מ״ג לקליק (לא חובה)', `<input type="number" inputmode="decimal" step="any" data-pt="${t.id}" data-pk="mgPerClick" value="${t.mgPerClick ?? ''}" placeholder="ריק">`)}</div>
  <button class="btn sm ghost danger" data-act="ptDel" data-id="${t.id}">מחיקת הסוג</button></section>`).join('')}
  <button class="btn ghost" style="margin-top:12px" data-act="ptAdd">＋ סוג עט חדש</button>`;
}

/* ---------- habits & symptoms, sites ---------- */
function habitsAndSymptoms() {
  const st = get().settings;
  return `<h2>הרגלים ותסמינים</h2><section class="card"><h3>הרגלים לשבוע</h3>${st.habits.map(x => `<div class="row" style="margin-bottom:8px"><input type="text" data-lst="habits" data-id="${x.id}" data-lk="name" value="${esc(x.name)}"><button class="icon-btn" data-act="lstDel" data-lst="habits" data-id="${x.id}" aria-label="מחיקה">✕</button></div>`).join('')}<button class="btn sm ghost" data-act="lstAdd" data-lst="habits">＋ הרגל</button></section>
  <section class="card"><h3>תסמינים</h3>${st.symptoms.map(x => `<div class="row" style="margin-bottom:8px"><input type="text" data-lst="symptoms" data-id="${x.id}" data-lk="label" value="${esc(x.label)}"><button class="icon-btn" data-act="lstDel" data-lst="symptoms" data-id="${x.id}" aria-label="מחיקה">✕</button></div>`).join('')}<button class="btn sm ghost" data-act="lstAdd" data-lst="symptoms">＋ תסמין</button></section>`;
}
function sites() {
  const st = get().settings;
  return `<h2>מקומות הזרקה</h2><section class="card">${st.sites.map(s => `<label class="site-row"><input type="checkbox" data-site="${s.id}" ${s.enabled ? 'checked' : ''}><span>${esc(s.label)}</span></label>`).join('')}<p class="tiny">המקומות המסומנים משתתפים בהצעה למקום הבא, לפי מי שנוצל הכי מזמן.</p></section>`;
}

/* ---------- report / ics / backup ---------- */
function reportHtml(from, to) {
  const S = get(), st = S.settings; const inR = d => d >= from && d <= to;
  const inj = injSorted(S.injections).filter(i => inR(injDate(i))); const w = weightsOf(S.daily).filter(p => inR(p.d)); const days = Object.keys(S.daily).filter(inR).sort();
  const sd = symptomDays(S.daily, days); const sw = startWeightOf(S), cw = currentWeightOf(S);
  return `<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><title>סיכום מעקב</title><style>body{font-family:-apple-system,Arial,sans-serif;padding:20px;color:#222}table{border-collapse:collapse;width:100%;margin-bottom:16px}td,th{border:1px solid #ccc;padding:5px 8px;font-size:13px;text-align:right}h1{font-size:20px}h2{font-size:16px;margin:16px 0 6px}</style>
  <h1>סיכום מעקב GLP-1</h1><div>תקופה: ${fmtD(from)} – ${fmtD(to)} · הופק ב־${fmtD(new Date())}</div>
  <h2>משקל</h2><div>התחלה: ${sw ?? '—'} · נוכחי: ${cw ?? '—'} · ירידה: ${sw != null && cw != null ? r1(sw - cw) : '—'} ק״ג</div>
  <h2>הזרקות</h2><table><tr><th>תאריך</th><th>קליקים</th><th>מקום</th><th>עט</th><th>הערה</th></tr>${inj.map(i => `<tr><td>${fmtDW(i.ts)}</td><td>${i.clicks ?? ''}</td><td>${esc(siteLabel(i.siteId))}</td><td>${penById(i.penId)?.number ?? ''}</td><td>${esc(i.note)}</td></tr>`).join('')}</table>
  <h2>משקל והיקפים</h2><table><tr><th>תאריך</th><th>משקל</th><th>מותניים</th><th>ירכיים</th><th>ירך עליונה</th></tr>${days.filter(d => ['weight', 'waist', 'hips', 'thighs'].some(f => S.daily[d][f] != null)).map(d => { const e = S.daily[d]; return `<tr><td>${fmtD(d)}</td><td>${e.weight ?? ''}</td><td>${e.waist ?? ''}</td><td>${e.hips ?? ''}</td><td>${e.thighs ?? ''}</td></tr>`; }).join('')}</table>
  <h2>תסמינים (ימים בתקופה)</h2><table><tr><th>תסמין</th><th>ימים</th></tr>${st.symptoms.filter(s => sd[s.id]).map(s => `<tr><td>${esc(s.label)}</td><td>${sd[s.id]}</td></tr>`).join('') || '<tr><td colspan="2">לא נרשמו</td></tr>'}</table>
  <p style="color:#777;font-size:12px">כלי מעקב אישי, לא תחליף לייעוץ רפואי.</p></html>`;
}
function download(name, text, type) {
  const blob = new Blob([text], { type }); const file = new File([blob], name, { type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(() => { }); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export const actions = {
  goSub: el => { ui.sub = el.dataset.sub || null; ui.draft = null; ui.tab = el.dataset.sub === 'plan' || el.dataset.sub === 'pentypes' ? 'more' : ui.tab; app.render(); window.scrollTo(0, 0); },
  obDone: el => {
    const S = get(); const nm = document.getElementById('obPenName')?.value.trim();
    if (nm && !S.penTypes.length) S.penTypes.push({ id: uid(), name: nm, totalClicks: null, mgPerClick: null });
    S.settings.onboarded = true; save(); ui.tab = el.dataset.go === 'history' ? 'more' : 'home'; ui.sub = el.dataset.go === 'history' ? 'history' : null; ui.draft = null; app.render();
  },
  saveHist,
  planAdd: () => { get().plan.push({ id: uid(), label: 'שלב חדש', clicks: null, count: null }); save(); app.render(); },
  planDel: el => { const S = get(); if (!confirm('למחוק את השלב?')) return; S.plan = S.plan.filter(s => s.id !== el.dataset.id); S.injections.forEach(i => { if (i.stepId === el.dataset.id) i.stepId = null; }); save(); app.render(); },
  ptAdd: () => { get().penTypes.push({ id: uid(), name: 'עט חדש', totalClicks: null, mgPerClick: null }); save(); app.render(); },
  ptDel: el => { const S = get(); if (!confirm('למחוק את הסוג?')) return; S.penTypes = S.penTypes.filter(t => t.id !== el.dataset.id); S.pens.forEach(p => { if (p.typeId === el.dataset.id) p.typeId = null; }); save(); app.render(); },
  lstAdd: el => { const S = get(), k = el.dataset.lst; S.settings[k].push(k === 'habits' ? { id: uid(), name: 'הרגל חדש' } : { id: uid(), label: 'תסמין חדש' }); save(); app.render(); },
  lstDel: el => { const S = get(), k = el.dataset.lst; if (!confirm('למחוק? הסימונים הקודמים יישמרו ביומן אך לא יוצגו.')) return; S.settings[k] = S.settings[k].filter(x => x.id !== el.dataset.id); save(); app.render(); },
  report: () => {
    const from = document.getElementById('repFrom').value, to = document.getElementById('repTo').value; if (!from || !to) return;
    const w = window.open('', '_blank'); if (!w) { alert('הדפדפן חסם את חלון הסיכום'); return; } w.document.write(reportHtml(from, to)); w.document.close(); setTimeout(() => w.print(), 400);
  },
  ics: () => {
    const S = get(); const ni = nextInjection(S); const [hh, mm] = (S.settings.reminderTime || '09:00').split(':').map(Number);
    let d = ni ? new Date(ni.next) : new Date(); d.setHours(hh, mm, 0, 0); if (d < new Date()) d = new Date(d.getTime() + Math.ceil((Date.now() - d) / (7 * DAY)) * 7 * DAY);
    const f = x => x.getFullYear() + String(x.getMonth() + 1).padStart(2, '0') + String(x.getDate()).padStart(2, '0') + 'T' + String(x.getHours()).padStart(2, '0') + String(x.getMinutes()).padStart(2, '0') + '00';
    const e = new Date(d.getTime() + 15 * 60000);
    download('injection-reminder.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//glp1-tracker//HE', 'BEGIN:VEVENT', 'UID:' + uid() + '@glp1-tracker', 'DTSTAMP:' + f(new Date()), 'DTSTART:' + f(d), 'DTEND:' + f(e), 'RRULE:FREQ=WEEKLY;INTERVAL=' + Math.max(1, Math.round((S.settings.intervalDays || 7) / 7)), 'SUMMARY:הזרקה שבועית', 'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:הזרקה שבועית', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'), 'text/calendar');
  },
  exportJson: () => { download('glp1-backup-' + todayStr() + '.json', store.exportJson(), 'application/json'); setTimeout(() => app.render(), 500); },
  importJson: () => document.getElementById('importFile').click(),
  wipe: () => { if (confirm('למחוק את כל הנתונים מהטלפון? לא ניתן לבטל. כדאי לייצא גיבוי קודם.') && confirm('בטוחה? כל הנתונים יימחקו.')) { store.wipe(); ui.tab = 'home'; ui.sub = null; app.render(); } }
};
export function onInput(el) {
  const S = get();
  if (el.dataset.s) { const k = el.dataset.s; S.settings[k] = el.type === 'number' ? num(el.value) : (el.value || null); save(); return true; }
  if (el.dataset.hr != null && el.dataset.hr !== '') { ui.draft.hist[+el.dataset.hr][el.dataset.hk] = el.value; return true; }
  if (el.dataset.pl) { const s = S.plan.find(x => x.id === el.dataset.pl); if (s) { const k = el.dataset.pk; s[k] = k === 'label' ? el.value : num(el.value); save(); } return true; }
  if (el.dataset.pt) { const t = S.penTypes.find(x => x.id === el.dataset.pt); if (t) { const k = el.dataset.pk; t[k] = k === 'name' ? el.value : num(el.value); save(); } return true; }
  if (el.dataset.lst) { const x = S.settings[el.dataset.lst].find(y => y.id === el.dataset.id); if (x) { x[el.dataset.lk] = el.value; save(); } return true; }
  if (el.dataset.site) { const s = S.settings.sites.find(x => x.id === el.dataset.site); if (s) { s.enabled = el.checked; save(); } return true; }
  return false;
}
export async function importFile(file) {
  try { const data = store.parseBackup(await file.text()); if (!confirm('לשחזר מהגיבוי? הנתונים הנוכחיים יוחלפו.')) return; store.replace(data); ui.tab = 'home'; ui.sub = null; app.render(); flash('שוחזר מהגיבוי'); }
  catch (e) { alert('לא ניתן לשחזר: ' + e.message); }
}
export { WD, dayDiff, penTypeById, ensureStep };

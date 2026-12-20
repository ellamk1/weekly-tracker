import { get } from '../store.js';
import { esc, fmtD, fmtDW, fmtT, countdownTxt, bellySVG, todayStr, plDays } from '../ui.js';
import { nextInjection, projectSchedule, currentStep, activePen, penClicksLeft, dosesLeft, startWeightOf, currentWeightOf, bmiOf, r1, injSorted, DAY, weekNumber } from '../calc.js';
import { suggestSite, siteLabel, penTypeById } from '../model.js';

function ring(frac, msLeft) {
  const r = 38, c = 2 * Math.PI * r, f = Math.min(1, Math.max(0, frac)); const days = Math.max(0, Math.floor(msLeft / DAY));
  return `<svg class="ring" viewBox="0 0 92 92"><circle cx="46" cy="46" r="${r}" class="track" fill="none" stroke-width="9"/><circle cx="46" cy="46" r="${r}" class="val" fill="none" stroke-width="9" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - f)}" transform="rotate(-90 46 46)"/><text x="46" y="50" text-anchor="middle" font-size="22">${days}</text><text x="46" y="66" text-anchor="middle" font-size="10" style="font-weight:600;fill:var(--muted)">ימים</text></svg>`;
}

export function view() {
  const S = get(), st = S.settings; const injs = injSorted(S.injections); const last = injs[injs.length - 1];
  const ni = nextInjection(S); const proj = projectSchedule(S, 1)[0]; const step = currentStep(S);
  const clicks = proj?.clicks ?? step?.clicks ?? null; const pr = st.primingClicks || 0;
  let h = '';
  const clicksChips = clicks != null ? `<div class="row" style="margin-top:6px;flex-wrap:wrap"><span class="pill">${clicks} קליקים</span>${pr ? `<span class="pill lav">+${pr} הכנה</span>` : ''}</div>` : '';
  if (!ni) {
    h += `<section class="card hero"><div><div class="eyebrow">ברוכה הבאה</div><h2>עוד לא נרשמה הזרקה</h2><p class="muted" style="margin:0">אפשר לרשום הזרקה, או להשלים את השבועות שכבר עברו דרך "עוד ← השלמת היסטוריה".</p></div></section>`;
  } else if (!ni.late) {
    h += `<section class="card hero">${ring(ni.frac, ni.msLeft)}<div><div class="eyebrow">ההזרקה הבאה</div><h2>${countdownTxt(ni.msLeft)}</h2><div class="muted">${fmtDW(ni.next)} · ${fmtT(ni.next)}</div>${clicksChips}</div></section>`;
  } else {
    h += `<section class="card hero late"><div><div class="eyebrow">ההזרקה מתעכבת</div><h2>הייתה מתוכננת ל${fmtDW(ni.next)}</h2><p class="muted" style="margin:0">כדאי לבדוק בעלון או מול הרופא/ה מה לעשות כשמאחרים.</p>${clicksChips}</div></section>`;
  }
  h += `<button class="btn primary big" data-act="newInj">רישום הזרקה</button>`;

  const sug = suggestSite();
  if (sug && S.settings.sites.some(s => s.group === 'abdomen' && s.enabled && s.side)) {
    h += `<section class="card"><div class="row-between"><h3 style="margin:0">מקום ההזרקה הבא</h3><span class="pill lav">${esc(sug.label)}</span></div>${bellySVG(S.settings.sites, { suggested: sug.group === 'abdomen' ? sug.id : null, last: last?.siteId, small: true })}${last ? `<p class="tiny" style="text-align:center">בפעם הקודמת: ${esc(siteLabel(last.siteId))}</p>` : ''}</section>`;
  }
  const sw = startWeightOf(S), cw = currentWeightOf(S);
  if (cw != null) {
    const loss = sw != null ? sw - cw : null, b = bmiOf(cw, st.heightCm);
    h += `<div class="tiles"><div class="tile"><div class="k">משקל נוכחי</div><div class="v">${r1(cw)} <small>ק״ג</small></div></div>
    <div class="tile good"><div class="k">ירידה מצטברת</div><div class="v">${loss != null ? r1(loss) : '—'} <small>ק״ג</small></div></div>
    <div class="tile good"><div class="k">אחוז ממשקל ההתחלה</div><div class="v">${loss != null && sw ? r1(loss / sw * 100) + '%' : '—'}</div></div>
    <div class="tile"><div class="k">BMI</div><div class="v">${b ? r1(b) : '—'}</div></div></div>`;
  }
  const wk = st.startDate ? weekNumber(st.startDate, todayStr()) : null;
  if (wk) h += `<section class="card"><div class="row-between"><div><h3 style="margin:0">שבוע ${wk}</h3><p class="tiny">הדף השבועי: משקל, היקפים, הרגלים ותסמינים</p></div><button class="btn sm primary" data-act="goWeek">לשבוע</button></div></section>`;

  const ap = activePen(S);
  if (ap) {
    const t = penTypeById(ap.typeId), left = penClicksLeft(ap, t, S.injections, pr), dl = dosesLeft(left, clicks ?? last?.clicks, pr);
    h += `<section class="card"><div class="row-between"><div><h3 style="margin:0">עט ${ap.number}${t ? ' · ' + esc(t.name) : ''}</h3><p class="tiny">${left != null ? `נותרו כ־${left} קליקים${dl != null ? ` · כ־${dl} מנות` : ''} (הערכה)` : 'סה״כ הקליקים של העט לא הוזן'}</p></div><button class="btn sm ghost" data-act="tab" data-tab="pens">פרטים</button></div></section>`;
  } else if (injs.length) {
    h += `<section class="card"><div class="row-between"><div><h3 style="margin:0">אין עט פעיל</h3><p class="tiny">כדאי לרשום עט כדי לעקוב אחרי הקליקים</p></div><button class="btn sm primary" data-act="newPen">עט חדש</button></div></section>`;
  }
  if (injs.length) h += `<div class="section-title">הזרקות אחרונות</div><section class="card">${injList(injs.slice().reverse().slice(0, 4))}</section>`;
  return h;
}
export function injList(arr) {
  const S = get();
  return `<ul class="list">${arr.map(i => {
    const d = new Date(i.ts); const pen = S.pens.find(p => p.id === i.penId);
    return `<li><span class="badge">${i.clicks ?? '—'}</span><div class="main"><div><b>${fmtDW(d)}</b> · ${fmtT(d)}</div><div class="sub">${i.clicks != null ? i.clicks + ' קליקים · ' : ''}${esc(siteLabel(i.siteId))}${pen ? ' · עט ' + pen.number : ''}${i.note ? ' · ' + esc(i.note) : ''}</div></div><button class="icon-btn" data-act="editInj" data-id="${i.id}" aria-label="עריכה">✎</button></li>`;
  }).join('')}</ul>`;
}
export const actions = {};

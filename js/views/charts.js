import { get } from '../store.js';
import { ui, app, esc, fmtD, lineChart, barChart } from '../ui.js';
import { weightsOf, startWeightOf, currentWeightOf, bmiOf, r1, doseChanges, weeklyLoss, parseD, DAY, injSorted, injDate, dayDiff, weekNumber, weekRange, dstr } from '../calc.js';

const series = (daily, f) => Object.entries(daily).filter(([, v]) => v[f] != null).map(([d, v]) => ({ x: parseD(d), y: v[f] })).sort((a, b) => a.x - b.x);

export function view() {
  const S = get(), st = S.settings; const tabs = [['weight', 'משקל'], ['meas', 'היקפים'], ['symp', 'תסמינים'], ['habits', 'הרגלים']];
  let h = `<div class="seg">${tabs.map(([k, l]) => `<button class="${ui.chart === k ? 'on' : ''}" data-act="chart" data-v="${k}">${l}</button>`).join('')}</div>`;
  const rangeSeg = `<div class="seg small">${[['30', '30 יום'], ['90', '3 חודשים'], ['all', 'הכול']].map(([k, l]) => `<button class="${ui.range === k ? 'on' : ''}" data-act="range" data-v="${k}">${l}</button>`).join('')}</div>`;
  const inRange = pts => ui.range === 'all' ? pts : pts.filter(p => +p.x >= Date.now() - (+ui.range) * DAY);
  if (ui.chart === 'weight') {
    const w = weightsOf(S.daily).map(p => ({ x: parseD(p.d), y: p.y })), sw = startWeightOf(S), cw = currentWeightOf(S), g = st.goalWeight;
    if (cw != null) {
      const loss = sw != null ? sw - cw : null, b = bmiOf(cw, st.heightCm);
      h += `<div class="tiles"><div class="tile"><div class="k">התחלה ← עכשיו</div><div class="v">${sw != null ? r1(sw) : '—'} ← ${r1(cw)}</div></div><div class="tile good"><div class="k">ירידה מצטברת</div><div class="v">${loss != null ? r1(loss) : '—'} <small>ק״ג${loss != null && sw ? ' · ' + r1(loss / sw * 100) + '%' : ''}</small></div></div><div class="tile"><div class="k">BMI</div><div class="v">${b ? r1(b) : '—'}</div></div><div class="tile"><div class="k">${g ? 'נותר ליעד' : 'שקילות'}</div><div class="v">${g ? r1(Math.max(0, cw - g)) + ' <small>ק״ג</small>' : w.length}</div></div></div>`;
    }
    h += rangeSeg;
    const markers = doseChanges(S).map(m => ({ x: parseD(m.date), label: m.clicks != null ? m.clicks + ' קל׳' : '' })).filter(m => m.label);
    h += `<section class="card"><h3>מגמת משקל</h3>${lineChart([{ pts: inRange(w), color: 'var(--primary)', area: true }], { goal: g || null, markers, empty: 'כדאי להתחיל לרשום משקל ביומן או בהשלמת היסטוריה' })}<div class="legend"><span><i style="background:var(--primary)"></i>משקל</span><span><i style="background:var(--accent)"></i>שינוי מינון</span>${g ? '<span><i style="background:var(--sun)"></i>יעד</span>' : ''}</div></section>`;
    const wl = weeklyLoss(S);
    if (wl.length) h += `<section class="card"><h3>ירידה שבועית (ק״ג)</h3>${barChart(wl.slice(-12).map(x => ({ label: 'ש׳' + x.week, y: Math.max(0, x.loss) })), { color: 'var(--accent)' })}<p class="tiny">לפי המדידה האחרונה בכל שבוע</p></section>`;
  }
  if (ui.chart === 'meas') {
    h += rangeSeg;
    const lines = [['waist', 'מותניים', 'var(--primary)'], ['hips', 'ירכיים', 'var(--accent)'], ['thighs', 'ירך עליונה', 'var(--lav)']];
    h += `<section class="card"><h3>היקפים (ס״מ)</h3>${lineChart(lines.map(([f, , c]) => ({ pts: inRange(series(S.daily, f)), color: c })), { empty: 'כדאי למדוד היקפים פעם בשבוע' })}<div class="legend">${lines.map(([, l, c]) => `<span><i style="background:${c}"></i>${l}</span>`).join('')}</div></section>`;
  }
  if (ui.chart === 'symp') h += sympHeat(S);
  if (ui.chart === 'habits') {
    if (!st.startDate || !st.habits.length) h += `<section class="card"><div class="empty-chart">צריך תאריך התחלה והרגלים מוגדרים</div></section>`;
    else {
      const cur = weekNumber(st.startDate, dstr(new Date())) || 1; const from = Math.max(1, cur - 7);
      st.habits.forEach((hb, k) => {
        const items = []; for (let n = from; n <= cur; n++) { const days = weekRange(st.startDate, n).days; items.push({ label: 'ש׳' + n, y: days.filter(d => S.daily[d]?.habits?.[hb.id]).length }); }
        h += `<section class="card"><h3>${esc(hb.name)} · ימים בשבוע</h3>${barChart(items, { color: ['var(--primary)', 'var(--accent)', 'var(--lav)', 'var(--sun)'][k % 4], goal: 7 })}</section>`;
      });
    }
  }
  return h;
}
function sympHeat(S) {
  const inj = injSorted(S.injections); const syms = S.settings.symptoms;
  if (!inj.length) return `<section class="card"><div class="empty-chart">מפת התסמינים לפי יום מההזרקה תופיע אחרי שיירשמו הזרקות וימים ביומן.</div></section>`;
  const days = Object.keys(S.daily).sort(); const sum = {}, cnt = {};
  syms.forEach(s => { sum[s.id] = Array(7).fill(0); });
  const dayCnt = Array(7).fill(0);
  days.forEach(d => { const prev = inj.filter(i => injDate(i) <= d).pop(); if (!prev) return; const k = dayDiff(injDate(prev), d); if (k < 0 || k > 6) return; dayCnt[k]++; const sy = S.daily[d].symptoms || {}; syms.forEach(s => { if (sy[s.id]) sum[s.id][k] += sy[s.id] === true ? 1 : sy[s.id]; }); });
  if (!dayCnt.some(Boolean)) return `<section class="card"><div class="empty-chart">אין עדיין ימים ביומן להצגה.</div></section>`;
  const rows = syms.filter(s => sum[s.id].some(Boolean)).map(s => `<tr><th style="text-align:right;white-space:nowrap">${esc(s.label)}</th>${sum[s.id].map((v, k) => { const a = dayCnt[k] ? v / dayCnt[k] : 0; return `<td style="background:rgba(217,105,92,${Math.min(.85, a / 5 + (a ? .1 : 0))})">${a ? r1(a) : ''}</td>`; }).join('')}</tr>`).join('');
  if (!rows) return `<section class="card"><div class="empty-chart">לא נרשמו תסמינים עדיין.</div></section>`;
  return `<section class="card"><h3>חומרה ממוצעת לפי יום מההזרקה</h3><div style="overflow-x:auto"><table class="heat"><thead><tr><th></th>${[0, 1, 2, 3, 4, 5, 6].map(k => `<th>${k}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div><p class="tiny">יום 0 הוא יום ההזרקה. ימים בלי התסמין נספרים כ־0.</p></section>`;
}
export const actions = { chart: el => { ui.chart = el.dataset.v; app.render(); }, range: el => { ui.range = el.dataset.v; app.render(); } };
export { fmtD };

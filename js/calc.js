// Pure helpers: no DOM, no storage. Dates are 'YYYY-MM-DD' strings, timestamps are ISO strings.
export const DAY = 864e5;
const pad = n => String(n).padStart(2, '0');
export const dstr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const dayDiff = (a, b) => Math.round((parseD(b) - parseD(a)) / DAY);
export const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return dstr(d); };
export const r1 = n => Math.round(n * 10) / 10;
export const r2 = n => Math.round(n * 100) / 100;
export const num = v => { if (v === '' || v == null) return null; const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; };

/** Week number (1-based) counted from the treatment start date. Dates before start give null. */
export function weekNumber(startDate, date) {
  if (!startDate || !date) return null;
  const d = dayDiff(startDate, date);
  return d < 0 ? null : Math.floor(d / 7) + 1;
}
export function weekRange(startDate, n) {
  const from = addDays(startDate, (n - 1) * 7);
  return { from, to: addDays(from, 6), days: Array.from({ length: 7 }, (_, i) => addDays(from, i)) };
}

export const injSorted = injs => [...injs].sort((a, b) => new Date(a.ts) - new Date(b.ts));
export const injDate = i => dstr(new Date(i.ts));

/** Clicks consumed from a pen: dose clicks plus optional per-injection priming clicks. */
export function penClicksUsed(pen, injections, priming = 0) {
  const mine = injections.filter(i => i.penId === pen.id);
  return mine.reduce((s, i) => s + (i.clicks || 0) + (priming || 0), 0);
}
/** null when the total is not known (the app never guesses a total). */
export function penClicksLeft(pen, penType, injections, priming = 0) {
  const total = penType?.totalClicks;
  if (total == null) return null;
  return Math.max(0, total - penClicksUsed(pen, injections, priming));
}
/** Whole doses still available at a given clicks-per-dose (including priming). */
export function dosesLeft(clicksLeft, clicksPerDose, priming = 0) {
  if (clicksLeft == null || !clicksPerDose) return null;
  return Math.floor(clicksLeft / (clicksPerDose + (priming || 0)));
}
/** Capacity in doses of a full pen at a given clicks-per-dose; null if unknown. */
export function penCapacity(penType, clicksPerDose, priming = 0) {
  if (penType?.totalClicks == null || !clicksPerDose) return null;
  return Math.floor(penType.totalClicks / (clicksPerDose + (priming || 0)));
}
export const mgOf = (clicks, mgPerClick) => (mgPerClick && clicks != null) ? r2(clicks * mgPerClick) : null;

/** Plan step for the n-th injection overall (0-based). Each step has `count` injections (null = open ended). */
export function stepForIndex(plan, idx) {
  let acc = 0;
  for (let k = 0; k < plan.length; k++) {
    const c = plan[k].count;
    if (c == null || idx < acc + c) return plan[k];
    acc += c;
  }
  return plan[plan.length - 1] || null;
}
/** Next `n` planned injections after the logged ones. Steps advance when their planned `count` is used up. */
export function projectSchedule(state, n) {
  const injs = injSorted(state.injections);
  const plan = state.plan || [];
  if (!injs.length || !plan.length) return [];
  const interval = state.settings.intervalDays || 7;
  const lastDate = injDate(injs[injs.length - 1]);
  const lastStepId = injs[injs.length - 1].stepId;
  let k = Math.max(0, plan.findIndex(s => s.id === lastStepId));
  let used = injs.filter(i => i.stepId === plan[k].id).length;
  const out = [];
  for (let j = 0; j < n; j++) {
    while (plan[k].count != null && used >= plan[k].count && k < plan.length - 1) { k++; used = 0; }
    out.push({ index: injs.length + j, date: addDays(lastDate, interval * (j + 1)), step: plan[k], clicks: plan[k].clicks ?? null });
    used++;
  }
  return out;
}
/** Step in effect for the most recent logged injection, falling back to the first plan step. */
export function currentStep(state) {
  const injs = injSorted(state.injections);
  const plan = state.plan || [];
  const last = injs[injs.length - 1];
  return plan.find(s => s.id === last?.stepId) || stepForIndex(plan, injs.length) || plan[0] || null;
}
export function nextInjection(state, nowMs = Date.now()) {
  const injs = injSorted(state.injections);
  if (!injs.length) return null;
  const I = (state.settings.intervalDays || 7) * DAY;
  const last = new Date(injs[injs.length - 1].ts);
  const next = new Date(last.getTime() + I);
  const late = nowMs >= next.getTime();
  return { last, next, late, msLeft: next.getTime() - nowMs, frac: Math.min(1, Math.max(0, (nowMs - last.getTime()) / I)) };
}

/** Weights sorted by date from the daily log. */
export function weightsOf(daily) {
  return Object.entries(daily).filter(([, v]) => v.weight != null).map(([d, v]) => ({ d, y: v.weight })).sort((a, b) => a.d < b.d ? -1 : 1);
}
export const startWeightOf = s => s.settings.startWeight ?? weightsOf(s.daily)[0]?.y ?? null;
export const currentWeightOf = s => { const w = weightsOf(s.daily); return w.length ? w[w.length - 1].y : null; };
export const bmiOf = (w, h) => (w && h) ? w / ((h / 100) ** 2) : null;
/** Last weight on or before a date. */
export function weightOnOrBefore(daily, date) {
  const w = weightsOf(daily).filter(p => p.d <= date);
  return w.length ? w[w.length - 1].y : null;
}
/** Weight change during a pen: weight at its first injection (or before) minus last weight up to its end. */
export function penLoss(state, pen) {
  const mine = injSorted(state.injections.filter(i => i.penId === pen.id));
  if (!mine.length) return null;
  const first = injDate(mine[0]);
  const lastInj = mine[mine.length - 1];
  const nextPen = injSorted(state.injections).find(i => i.penId !== pen.id && new Date(i.ts) > new Date(lastInj.ts));
  const endDate = nextPen ? addDays(injDate(nextPen), -1) : dstr(new Date());
  const a = weightOnOrBefore(state.daily, first) ?? null;
  const b = weightOnOrBefore(state.daily, endDate);
  if (a == null || b == null) return null;
  return r1(a - b);
}

/** Per pen rows for the circles screen. */
export function penRows(state) {
  const priming = state.settings.primingClicks || 0;
  const injs = injSorted(state.injections);
  return [...state.pens].sort((a, b) => a.number - b.number).map(pen => {
    const type = state.penTypes.find(t => t.id === pen.typeId) || null;
    const mine = injs.filter(i => i.penId === pen.id);
    const cpd = mine.length ? mine[mine.length - 1].clicks : null;
    const cap = penCapacity(type, cpd, priming);
    const left = penClicksLeft(pen, type, injs, priming);
    return {
      pen, type, injections: mine, clicksPerDose: cpd,
      slots: Math.max(mine.length, cap ?? 4),
      capacityKnown: cap != null,
      clicksLeft: left, dosesLeft: dosesLeft(left, cpd, priming),
      loss: penLoss(state, pen)
    };
  });
}
/** The pen of the latest injection if it is still open; otherwise the lowest-numbered open pen with clicks left. */
export function activePen(state) {
  const priming = state.settings.primingClicks || 0;
  const usable = p => { const t = state.penTypes.find(x => x.id === p.typeId); const left = penClicksLeft(p, t, state.injections, priming); return !p.closed && (left == null || left > 0); };
  const last = injSorted(state.injections).pop();
  const lastPen = last && state.pens.find(p => p.id === last.penId);
  if (lastPen && usable(lastPen)) return lastPen;
  return [...state.pens].sort((a, b) => a.number - b.number).find(usable) || null;
}

/** For each symptom id: number of days it was marked within a list of dates. */
export function symptomDays(daily, days) {
  const out = {};
  days.forEach(d => { const s = daily[d]?.symptoms || {}; Object.keys(s).forEach(k => { if (s[k]) out[k] = (out[k] || 0) + 1; }); });
  return out;
}
/** Weekly loss series: weight at week end vs previous week end. */
export function weeklyLoss(state) {
  const w = weightsOf(state.daily);
  const start = state.settings.startDate;
  if (!start || w.length < 2) return [];
  const byWeek = {};
  w.forEach(p => { const n = weekNumber(start, p.d); if (n) byWeek[n] = p.y; });
  const ks = Object.keys(byWeek).map(Number).sort((a, b) => a - b);
  return ks.slice(1).map((k, i) => ({ week: k, loss: r1(byWeek[ks[i]] - byWeek[k]) }));
}
/** Markers where the clicks per dose changed. */
export function doseChanges(state) {
  const a = injSorted(state.injections); const out = [];
  a.forEach((inj, i) => { if (i === 0 || inj.clicks !== a[i - 1].clicks) out.push({ date: injDate(inj), clicks: inj.clicks }); });
  return out;
}

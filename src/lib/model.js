// منطق البيانات: المهام المتكررة والتصنيف والعادات والمراحل
import * as S from './store.js';
import { today, addDays, dow, parse, diffDays, hmToMin, monthKey, addMonths, weekDays } from './dates.js';
import { prayerTimes } from './prayer.js';

export const F = {
  tasks: 'tasks.json', projects: 'projects.json', followups: 'followups.json', habits: 'habits.json',
  metrics: 'metrics.json', goals: 'goals.json', inbox: 'inbox.json', notes: 'notes.json',
  learning: 'learning.json', reviews: 'reviews.json', settings: 'settings.json', weights: 'weights.json',
  habitLog: (ym) => `habit-logs/${ym}.json`,
  metricLog: (y) => `metric-logs/${y}.json`,
};
export const CORE = [F.tasks, F.projects, F.followups, F.habits, F.metrics, F.goals, F.inbox, F.notes, F.settings];
export const recentHabitLogPaths = (n = 4) => { const m = monthKey(today()); return Array.from({ length: n }, (_, i) => F.habitLog(addMonths(m, -i))); };
export const metricLogPaths = () => { const y = +today().slice(0, 4); return [F.metricLog(y), F.metricLog(y - 1)]; };

export const settings = () => S.items(F.settings).find((x) => x.id === 'main') || {};
export const projects = (all = false) => S.items(F.projects).filter((p) => all || !p.archived);
export const projectById = (id) => S.items(F.projects).find((p) => p.id === id);

const norm = (s) => (s || '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase();
export function classify(text, list = projects()) {
  const t = norm(text);
  let best = null, bestLen = 0;
  for (const p of list) {
    if (p.archived) continue;
    for (const k of [p.name, ...(p.keywords || [])]) {
      const nk = norm(k).trim();
      if (nk.length > 1 && t.includes(nk) && nk.length > bestLen) { best = p.id; bestLen = nk.length; }
    }
  }
  return best;
}

// ===== المهام =====
export const tasks = () => S.items(F.tasks);
export const isRecurring = (t) => t.repeat && t.repeat.type && t.repeat.type !== 'none';

export function occursOn(t, iso) {
  if (!isRecurring(t)) return t.date === iso;
  if (!t.date || iso < t.date) return false;
  if (t.repeat.until && iso > t.repeat.until) return false;
  switch (t.repeat.type) {
    case 'daily': return true;
    case 'weekly': return (t.repeat.days || [dow(t.date)]).includes(dow(iso));
    case 'monthly': return parse(iso).getUTCDate() === parse(t.date).getUTCDate();
    default: return false;
  }
}
// وقت المهمة في يوم: وقت مؤجل لذاك اليوم، أو وقت صلاة (prayer: 'fajr')، أو وقتها العادي
export const timeOn = (t, iso) => (t.times && t.times[iso]) || (t.prayer && prayerTimes(iso)[t.prayer]) || t.time;
// حالة المهمة في يوم: 'done' صح، 'missed' خطأ (ما سواها وراح وقتها)، null مفتوحة
export function taskState(t, iso) {
  if (!isRecurring(t)) return t.status === 'done' || t.status === 'missed' ? t.status : null;
  if ((t.completions || []).includes(iso) || (t.skips || []).includes(iso)) return 'done';
  if ((t.missed || []).includes(iso)) return 'missed';
  if ((t.moved || []).includes(iso)) return 'moved'; // تأجلت ليوم ثاني
  // المربوطة بعادة: إذا العادة مسجلة لحالها (من المحادثة مثلا) تنحسب هنا
  const L = taskHabit(t);
  const l = L && occursOn(t, iso) ? logEntry(L.h.id, addDays(iso, L.shift)) : null;
  if (!l) return null;
  if (l.value === null || l.value === undefined) return l.missed ? 'missed' : null;
  return isSuccess(L.h, l.value, l.date) ? 'done' : 'missed';
}
export const isDoneOn = (t, iso) => taskState(t, iso) === 'done';
// نسخة المهمة ليوم معين مع حالتها
export const onDay = (t, iso) => { const st = taskState(t, iso); return { ...t, time: timeOn(t, iso), _date: iso, _done: st === 'done', _missed: st === 'missed' }; };

// مهام يوم معين (المتكررة تظهر كنسخة)
export function tasksOn(iso, { includeDone = true } = {}) {
  return tasks()
    .filter((t) => t.status !== 'postponed' && occursOn(t, iso) && !(t.moved || []).includes(iso))
    .map((t) => onDay(t, iso))
    .filter((t) => includeDone || !(t._done || t._missed))
    .sort(byTime);
}
export const byTime = (a, b) => (a.time || '99') < (b.time || '99') ? -1 : (a.time || '99') > (b.time || '99') ? 1 : prioRank(a) - prioRank(b);
export const prioRank = (t) => ({ urgent: 0, important: 1, normal: 2 }[t.priority] ?? 2);

export function overdue() {
  const t0 = today();
  const out = [];
  for (const t of tasks()) {
    if (t.status === 'postponed') continue;
    if (!isRecurring(t)) {
      if (t.status === 'open' && t.date && t.date < t0) out.push({ ...t, _date: t.date, _done: false });
    } else if (t.repeat.type !== 'daily') {
      // آخر نسخة فاتت وما انعملت (خلال 7 أيام)
      for (let i = 1; i <= 31; i++) {
        const d = addDays(t0, -i);
        if (d < t.date) break;
        if (occursOn(t, d)) { if (!taskState(t, d) && i <= 7) out.push(onDay(t, d)); break; }
      }
    }
  }
  return out.sort((a, b) => (a._date < b._date ? -1 : 1));
}

// يحط الحالة: 'done' أو 'missed' أو null (يرجعها مفتوحة). والعادة المربوطة تتسجل معها
export function setTaskState(t, iso, state) {
  if (isRecurring(t)) markDay(t, iso, state);
  else {
    const now = new Date().toISOString();
    S.patch(F.tasks, t.id, { status: state || 'open', completedAt: state === 'done' ? now : null, missedAt: state === 'missed' ? now : null });
  }
  const L = taskHabit(t);
  if (L && iso) {
    const d = addDays(iso, L.shift);
    const cur = logEntry(L.h.id, d);
    const v = cur ? cur.value : undefined;
    if (state === 'done') { if (!isSuccess(L.h, v, d)) writeLog(L.h.id, d, goodValue(L, d)); }
    else if (state === 'missed') {
      if (L.h.kind === 'bool') writeLog(L.h.id, d, false);
      else if (v === undefined || v === null || isSuccess(L.h, v, d)) writeLog(L.h.id, d, null, { missed: true });
    } else if (cur) S.remove(F.habitLog(monthKey(d)), cur.id);
  }
}
const freshTask = (t) => tasks().find((x) => x.id === t.id) || t;
function markDay(t, iso, state) {
  const cur = freshTask(t);
  const put = (list, on) => { const c = new Set(list || []); on ? c.add(iso) : c.delete(iso); return [...c].sort().slice(-400); };
  S.patch(F.tasks, t.id, { completions: put(cur.completions, state === 'done'), missed: put(cur.missed, state === 'missed'), ...(cur.moved?.includes(iso) ? { moved: put(cur.moved, false) } : {}) });
}
// الأوقات القديمة للمهمة المنقولة: مزامنة التقويم تشيل منبهاتها
export const addMoves = (t, ...m) => [...(t.moves || []), ...m.filter((x) => x.date && x.time)].slice(-12);
// يأجل المهمة لتاريخ ووقت. المتكررة يتأجل يومها هذا بس. يرجع { undo, exists }
export function postpone(t, date, time) {
  const cur = freshTask(t);
  const iso = t._date || cur.date;
  const to = { date, time };
  if (!isRecurring(cur)) {
    const { status, completedAt = null, missedAt = null } = cur;
    const from = { date: cur.date, time: cur.time };
    S.patch(F.tasks, cur.id, { ...to, status: 'open', completedAt: null, missedAt: null, moves: addMoves(cur, from) });
    return { undo: () => S.patch(F.tasks, cur.id, { ...from, status, completedAt, missedAt, moves: addMoves(freshTask(cur), to) }) };
  }
  const old = { times: cur.times || {}, moved: cur.moved || [] };
  const from = { date: iso, time: timeOn(cur, iso) };
  const exists = date !== iso && occursOn(cur, date);
  const f = { moves: addMoves(cur, from) };
  if (date !== iso) f.moved = [...new Set([...old.moved, iso])].sort().slice(-100);
  if (date === iso || (exists && time && time !== timeOn(cur, date))) {
    const keep = Object.entries(old.times).filter(([d]) => d >= addDays(today(), -14));
    f.times = { ...Object.fromEntries(keep), [date]: time };
    if (exists) f.moves = addMoves(cur, from, { date, time: timeOn(cur, date) });
  }
  S.patch(F.tasks, cur.id, f);
  let copy = null;
  if (date !== iso && !exists) {
    const L = taskHabit(cur);
    const { title, area, projectId, priority, mine, person, note, alarm } = cur;
    copy = newTask({ title, area, projectId, priority, mine, person, note, alarm, ...to, fromId: cur.id, ...(L ? { habit: { id: L.h.id } } : {}) });
    S.upsert(F.tasks, copy);
  }
  return {
    exists,
    undo: () => { if (copy) S.remove(F.tasks, copy.id); S.patch(F.tasks, cur.id, { ...old, moves: addMoves(freshTask(cur), to) }); },
  };
}
export function toggleTask(t, iso = t._date || t.date) {
  const cur = freshTask(t);
  setTaskState(cur, iso, taskState(cur, iso) === 'done' ? null : 'done');
}
export function toggleMissed(t, iso = t._date || t.date) {
  const cur = freshTask(t);
  setTaskState(cur, iso, taskState(cur, iso) === 'missed' ? null : 'missed');
}
export function newTask(fields = {}) {
  return {
    id: S.uid('t'), title: '', date: today(), time: null, area: 'personal', projectId: null, priority: 'normal',
    mine: true, person: '', status: 'open', repeat: { type: 'none' }, subtasks: [], note: '', alarm: false,
    inCalendar: false, completedAt: null, completions: [], source: 'site', ...fields,
  };
}
export const saveTask = (t) => { 
  const { _date, _done, _missed, ...clean } = t;
  const old = tasks().find((x) => x.id === t.id);
  if (old && old.time !== clean.time) clean.prayer = null;
  if (old && !isRecurring(old) && (old.date !== clean.date || old.time !== clean.time)) clean.moves = addMoves(old, { date: old.date, time: old.time });
  return S.upsert(F.tasks, clean);
};

// ===== العادات =====
export const habits = () => S.items(F.habits).filter((h) => !h.archived).sort((a, b) => (a.order || 99) - (b.order || 99));
export const habitLogs = () => recentHabitLogPaths(6).flatMap((p) => S.items(p));
export const logId = (hid, iso) => `${hid}_${iso}`;
const logEntry = (hid, iso) => S.items(F.habitLog(monthKey(iso))).find((x) => x.id === logId(hid, iso));
export function logValue(hid, iso) {
  const l = logEntry(hid, iso);
  if (l) return l.value;
  // ما فيه تسجيل، بس المهمة المربوطة عليها صح أو خطأ: ناخذ منها
  const L = linkedTask(hid, iso);
  if (!L) return undefined;
  if ((L.t.completions || []).includes(L.day)) return goodValue(L, iso);
  if ((L.t.missed || []).includes(L.day)) return L.h.kind === 'bool' ? false : null;
  return undefined;
}
function writeLog(hid, iso, value, extra = {}) {
  const old = logEntry(hid, iso) || {};
  const reset = {};
  for (const k of ['missed', 'skipped']) if (old[k]) reset[k] = false;
  S.upsert(F.habitLog(monthKey(iso)), { id: logId(hid, iso), habitId: hid, date: iso, value, ...reset, ...extra });
}
export function setLog(hid, iso, value) {
  if (typeof value === 'string' && /^\d\d:\d\d:/.test(value)) value = value.slice(0, 5);
  const empty = value === undefined || value === null || value === '';
  if (empty) S.remove(F.habitLog(monthKey(iso)), logId(hid, iso));
  else writeLog(hid, iso, value);
  // المهمة المربوطة تنعلم معها: صح إذا نجح، خطأ إذا لا
  const L = linkedTask(hid, iso);
  if (L) markDay(L.t, L.day, empty ? null : isSuccess(L.h, value, iso) ? 'done' : 'missed');
}
// "ما أدري" أو ما يبي يسجل: يقفل السؤال بدون ما يحسب نجاح
export const skipLog = (hid, iso) => writeLog(hid, iso, null, { skipped: true });
export const hasLog = (hid, iso) => logValue(hid, iso) !== undefined;
const nameKey = (s) => (s || '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
// مهمة متكررة مربوطة بعادة: صحها وخطأها يسجلون العادة، والعكس.
// إما بالاسم (النادي = عادة النادي) أو بحقل habit: { id, value?, shift? } (نوم بدري = وقت النوم). بدون value ينكتب هدف العادة
let linkMemo = { ts: null, hs: null, byTask: new Map(), byHabit: new Map() };
function links() {
  const ts = S.items(F.tasks), hs = S.items(F.habits);
  if (linkMemo.ts === ts && linkMemo.hs === hs) return linkMemo;
  const byTask = new Map(), byHabit = new Map(), all = habits();
  for (const t of ts) {
    if (!isRecurring(t) && !t.habit?.id) continue;
    const h = t.habit && t.habit.id ? all.find((x) => x.id === t.habit.id) : all.find((x) => x.kind === 'bool' && nameKey(x.name) === nameKey(t.title));
    if (!h) continue;
    const L = { t, h, shift: t.habit?.shift || 0 };
    byTask.set(t.id, L);
    if (isRecurring(t)) byHabit.set(h.id, [...(byHabit.get(h.id) || []), L]);
  }
  return (linkMemo = { ts, hs, byTask, byHabit });
}
// القيمة اللي تنكتب لما تحط صح
const goodValue = (L, iso) => L.t.habit?.value ?? (L.h.kind === 'bool' ? true : L.h.mode === 'fajr' ? prayerTimes(iso).fajr : L.h.target);
const taskHabit = (t) => links().byTask.get(t.id) || null;
function linkedTask(hid, iso) {
  for (const L of links().byHabit.get(hid) || []) {
    const day = addDays(iso, -L.shift);
    if (occursOn(L.t, day)) return { ...L, day };
  }
  return null;
}
// العادة لها مهمة هذا اليوم؟ نعرض لها صح وخطأ. يرجع الحالة أو undefined
export function habitMark(hid, iso) {
  const L = linkedTask(hid, iso);
  return L ? taskState(L.t, L.day) : undefined;
}
export function setHabitMark(hid, iso, state) {
  const L = linkedTask(hid, iso);
  if (L) setTaskState(L.t, L.day, state);
}
// العادات اللي لها مهمة تنصح في خطة اليوم: ما تنسأل لحالها
export const taskLinkedHabitIds = () => new Set(links().byHabit.keys());
// العادة تنسأل في الناقص؟ (المربوطة بمهمة لا، واللي ask: false لا)
export const askable = (h) => h.ask !== false && !taskLinkedHabitIds().has(h.id);
export const isScheduled = (h, iso) => (h.days || [0, 1, 2, 3, 4, 5, 6]).includes(dow(iso));

// وقت النوم بعد منتصف الليل يعتبر متأخر (01:00 = 25:00)
const sleepMin = (hm) => { const m = hmToMin(hm); return m < 12 * 60 ? m + 1440 : m; };
export function isSuccess(h, v, iso = today()) {
  if (v === undefined || v === null || v === '') return false;
  switch (h.kind) {
    case 'bool': return v === true;
    case 'number': return h.direction === 'down' ? +v <= +h.target : +v >= +h.target;
    case 'time':
      // الصحيان مع الفجر: من ساعة قبل الفجر إلى الشروق
      if (h.mode === 'fajr') { const p = prayerTimes(iso), m = hmToMin(v); return m >= hmToMin(p.fajr) - 60 && m <= hmToMin(p.sunrise); }
      if (h.mode === 'early') return sleepMin(v) <= sleepMin(h.target);
      return Math.abs(hmToMin(v) - hmToMin(h.target)) <= (h.tolerance ?? 30);
    case 'choice': return (h.good || []).includes(v);
    default: return !!v;
  }
}
export const successOn = (h, iso) => isSuccess(h, logValue(h.id, iso), iso);

export function streak(h) {
  let d = today();
  if (!successOn(h, d)) d = addDays(d, -1);
  let n = 0;
  for (let i = 0; i < 400; i++) {
    if (!isScheduled(h, d)) { d = addDays(d, -1); continue; }
    if (!successOn(h, d)) break;
    n++; d = addDays(d, -1);
  }
  return n;
}
export function bestStreak(h, days = 180) {
  let best = 0, cur = 0;
  for (let i = days; i >= 0; i--) {
    const d = addDays(today(), -i);
    if (!isScheduled(h, d)) continue;
    if (successOn(h, d)) { cur++; best = Math.max(best, cur); } else if (i > 0) cur = 0;
  }
  return best;
}
// المراحل: 0..3. تحتاج 3 ثم 7 ثم 14 يوم متواصل للانتقال. الانقطاع يرجع مرحلة وحدة بس
export const STAGE_NEED = [3, 7, 14];
export function stage(h) {
  const start = (h.createdAt || '').slice(0, 10) || addDays(today(), -120);
  let from = addDays(today(), -170);
  if (start > from) from = start;
  let s = 0, run = 0;
  const t0 = today();
  for (let d = from; d <= t0; d = addDays(d, 1)) {
    if (!isScheduled(h, d)) continue;
    if (successOn(h, d)) {
      run++;
      if (s < 3 && run >= STAGE_NEED[s]) { s++; run = 0; }
    } else if (d < t0) {
      if (s > 0) s--;
      run = 0;
    }
  }
  return { stage: s, run, need: s < 3 ? STAGE_NEED[s] : null };
}
export function rate(h, fromIso, toIso) {
  let ok = 0, n = 0;
  for (let d = fromIso; d <= toIso; d = addDays(d, 1)) {
    if (!isScheduled(h, d) || d > today()) continue;
    n++; if (successOn(h, d)) ok++;
  }
  return n ? ok / n : null;
}

// ===== المؤشرات =====
export const metrics = () => S.items(F.metrics).filter((m) => !m.archived);
export const metricLogs = (mid) => metricLogPaths().flatMap((p) => S.items(p)).filter((x) => x.metricId === mid).sort((a, b) => (a.date < b.date ? -1 : 1));
export function addMetricLog(mid, iso, value) {
  S.upsert(F.metricLog(iso.slice(0, 4)), { id: `${mid}_${iso}`, metricId: mid, date: iso, value: +value });
}

// ===== الأوزان (weights.json) =====
export const weightLogs = () => S.items(F.weights).filter((x) => x.kind === 'log').sort((a, b) => (a.date < b.date ? -1 : 1));
export const weightGoals = () => S.items(F.weights).filter((x) => x.kind === 'goal').sort((a, b) => (a.date < b.date ? -1 : 1));
export function addWeight(iso, value, note = '') {
  const id = 'w-' + iso;
  const old = S.items(F.weights).find((x) => x.id === id);
  S.upsert(F.weights, { ...(old || {}), id, kind: 'log', date: iso, value: value === '' || value == null ? null : +value, note });
  const t = weighTask(iso);
  if (t) markDay(t, iso, value === null || value === '' ? 'missed' : 'done');
}
const weighTask = (iso) => tasks().find((t) => isRecurring(t) && (t.id === 't-weigh' || /وزن/.test(t.title)) && occursOn(t, iso));
export const weighDay = (iso) => !!weighTask(iso);
export function setWeightGoal(iso, value, note = '') {
  S.upsert(F.weights, { id: 'wg-' + iso, kind: 'goal', date: iso, value: +value, note });
}

// ===== الأهداف =====
export function goalProgress(g) {
  const parts = [];
  const ts = (g.taskIds || []).map((id) => tasks().find((t) => t.id === id)).filter(Boolean);
  if (ts.length) parts.push(ts.filter((t) => t.status === 'done').length / ts.length);
  const hs = (g.habitIds || []).map((id) => habits().find((h) => h.id === id)).filter(Boolean);
  for (const h of hs) { const r = rate(h, addDays(today(), -29), today()); if (r !== null) parts.push(r); }
  if (!parts.length) return g.manualProgress || 0;
  return parts.reduce((a, b) => a + b, 0) / parts.length;
}

// ===== المتابعات =====
export const followups = () => S.items(F.followups);
export const staleFollowups = (days = settings().followupDays || 3) =>
  followups().filter((f) => f.status !== 'done' && diffDays(today(), f.lastMentioned || f.since) >= days);

// ===== إحصاءات الأسبوع =====
export function weekStats(iso = today()) {
  const days = weekDays(iso);
  let done = 0, total = 0;
  for (const d of days) for (const t of tasksOn(d)) { if (d > today()) continue; total++; if (t._done) done++; }
  const hr = habits().map((h) => rate(h, days[0], days[6])).filter((x) => x !== null);
  return { done, total, habitRate: hr.length ? hr.reduce((a, b) => a + b, 0) / hr.length : null, overdue: overdue().length };
}

// ===== الناقص: اللي ما انسجل من الأيام اللي فاتت =====
// يبدأ من أول يوم فيه تسجيل عادة (قبله ما كان يستخدم المنصة)
export const MISSING_DAYS = 3;
export function missingDays(includeToday = true) {
  const t0 = today();
  const first = habitLogs().map((l) => l.date).sort()[0];
  if (!first) return [];
  const out = [];
  for (let i = includeToday ? 0 : 1; i < MISSING_DAYS; i++) {
    const d = addDays(t0, -i);
    if (d < first) break;
    const hs = habits().filter((h) => askable(h) && isScheduled(h, d) && (h.createdAt || '').slice(0, 10) <= d && !hasLog(h.id, d));
    const weigh = S.has(F.weights) && weighDay(d) && !S.items(F.weights).some((x) => x.id === 'w-' + d) && !['missed', 'moved'].includes(taskState(weighTask(d), d));
    if (hs.length || weigh) out.push({ date: d, habits: hs, weigh });
  }
  return out;
}
// العدد اللي يطلع في القائمة: الأيام اللي فاتت (مو اليوم) + المهام المتأخرة
// الوزن ينسأل كوزن فما يتكرر كمهمة. النادي ينسأل كمهمة (صحها يسجل العادة)
// ومهام العادات اليومية (النوم والصحيان) تنسأل عن أمس بس
export function missingTasks() {
  const y = addDays(today(), -1);
  const daily = tasks().filter((t) => t.status !== 'postponed' && t.repeat?.type === 'daily' && taskHabit(t) && occursOn(t, y) && !taskState(t, y)).map((t) => onDay(t, y));
  return [...daily, ...overdue().filter((t) => !(isRecurring(t) && weighTask(t._date)?.id === t.id))];
}
export const missingCount = () => missingDays(false).reduce((n, d) => n + d.habits.length + (d.weigh ? 1 : 0), 0) + missingTasks().length;

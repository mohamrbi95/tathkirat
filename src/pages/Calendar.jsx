// مواعيد تقويم قوقل: جلب، عرض، إضافة، حذف. صفحة الأسبوع تعرضها مع المهام.
import { useState, useEffect } from 'preact/hooks';
import * as M from '../lib/model.js';
import * as G from '../lib/google.js';
import * as S from '../lib/store.js';
import { today, DAY_NAMES, dow, gregLabel, hm12, addDays, nowHM, hmToMin, minToHm } from '../lib/dates.js';
import { openSheet, closeSheet, SheetHead, Field, Seg, Switch, toast } from '../components/ui.jsx';
import Icon from '../components/Icon.jsx';

export const ACC = { work: 'الشغل', personal: 'الشخصي' };
export const ACC_COLOR = { work: '#3d5afe', personal: 'var(--accent)' };
const emailOf = (acc) => { const s = M.settings(); return acc === 'work' ? s.workEmail : s.personalEmail; };

function EventEditor({ init }) {
  const s = M.settings();
  const [e, setE] = useState({ title: '', date: today(), start: '10:00', end: '11:00', allDay: false, acc: G.ready('personal') ? 'personal' : 'work', ...init });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setE((x) => ({ ...x, [k]: v }));
  const save = async () => {
    if (!e.title.trim()) return;
    setBusy(true);
    try {
      if (!G.ready(e.acc)) await G.connect(e.acc, emailOf(e.acc), s.googleClientId);
      await G.addEvent(e.acc, e);
      closeSheet(); toast(`انضاف في تقويم ${ACC[e.acc]}`);
      window.dispatchEvent(new Event('tk-cal'));
    } catch (err) { toast(err.message); } finally { setBusy(false); }
  };
  return (
    <div>
      <SheetHead title="موعد جديد" />
      <div class="form-grid">
        <Field label="العنوان" full><input class="input big" value={e.title} onInput={(x) => set('title', x.currentTarget.value)} /></Field>
        <Field label="التقويم" full><Seg value={e.acc} onChange={(v) => set('acc', v)} options={[['work', 'الشغل'], ['personal', 'الشخصي']]} /></Field>
        <Field label="التاريخ" full><input class="input num" type="date" value={e.date} onInput={(x) => set('date', x.currentTarget.value)} /></Field>
        <div class="full"><Switch label="طول اليوم" checked={e.allDay} onChange={(v) => set('allDay', v)} /></div>
        {!e.allDay && <><Field label="من"><input class="input num" type="time" value={e.start} onInput={(x) => set('start', x.currentTarget.value)} /></Field>
          <Field label="إلى"><input class="input num" type="time" value={e.end} onInput={(x) => set('end', x.currentTarget.value)} /></Field></>}
        <button class="btn dark full" onClick={save} disabled={busy}>{busy ? 'يحفظ...' : 'أضف للتقويم'}</button>
      </div>
    </div>
  );
}
export const openEventEditor = (init = {}) => openSheet(<EventEditor init={init} />);

// رابط قوقل يفتح بنفس الحساب (مو الحساب الافتراضي في المتصفح)
const gLink = (e) => {
  const em = emailOf(e.acc);
  return e.link + (em ? (e.link.includes('?') ? '&' : '?') + 'authuser=' + encodeURIComponent(em) : '');
};

function EventSheet({ e }) {
  const [busy, setBusy] = useState(false);
  const del = async () => {
    if (!confirm(`تحذف "${e.title}" من تقويم ${ACC[e.acc]}؟`)) return;
    setBusy(true);
    try { await G.deleteEvent(e.acc, e.id); closeSheet(); toast('انحذف من التقويم'); window.dispatchEvent(new Event('tk-cal')); }
    catch (x) { toast(x.message); } finally { setBusy(false); }
  };
  return (
    <div>
      <SheetHead title={e.title} />
      <div class="stack" style={{ gap: 10 }}>
        <div class="row small"><span class="dot" style={{ background: ACC_COLOR[e.acc] }} />تقويم {ACC[e.acc]}</div>
        <div class="row small num"><Icon name="calendar" size={16} />{DAY_NAMES[dow(e.date)]} {gregLabel(e.date)} · {e.allDay ? 'طول اليوم' : `${hm12(e.start)}${e.end && e.end !== e.start ? ' - ' + hm12(e.end) : ''}`}</div>
        {e.location && <div class="small muted">{e.location}</div>}
        {e.alarmFor && <div class="card small" style={{ background: 'var(--surface-2)' }}>هذا منبّه للمهمة "{e.alarmFor}". لو حذفته تبقى المهمة.</div>}
        <a class="btn" href={gLink(e)} target="_blank" rel="noopener">افتح في تقويم قوقل</a>
        <button class="btn danger" onClick={del} disabled={busy}>{busy ? 'يحذف...' : 'احذف من التقويم'}</button>
      </div>
    </div>
  );
}
export const openEvent = (e) => openSheet(<EventSheet e={e} />);

const norm = (s) => (s || '').replace(/[⏰🔔‏‎]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

// يدمج منبهات المهام: موعد بنفس عنوان مهمة في نفس اليوم ما ينعرض مرتين
export function mergeDay(tasks, events) {
  const byTitle = new Map(tasks.map((t) => [norm(t.title), t]));
  const alarms = new Map();
  const rest = [];
  for (const e of events) {
    const t = byTitle.get(norm(e.title));
    if (t) alarms.set(t.id, { ...e, alarmFor: t.title });
    else rest.push(e);
  }
  return { events: rest, alarms };
}

export function useCalEvents(days) {
  const [events, setEvents] = useState([]);
  const [state, setState] = useState({});
  const load = async () => {
    const out = [], st = {};
    for (const acc of ['work', 'personal']) {
      if (!G.ready(acc)) { st[acc] = G.wasLinked(acc) ? 'expired' : 'off'; continue; }
      try { out.push(...(await G.listEvents(acc, days[0], days[6])).filter((e) => !isMissingReminder(e))); st[acc] = 'on'; }
      catch (x) { st[acc] = x.expired ? 'expired' : 'error'; }
    }
    setEvents(out); setState(st);
    syncAlarms();
  };
  useEffect(() => {
    load();
    const on = () => load();
    window.addEventListener('tk-cal', on);
    document.addEventListener('visibilitychange', on);
    return () => { window.removeEventListener('tk-cal', on); document.removeEventListener('visibilitychange', on); };
  }, [days[0]]);
  return { events, state };
}

// شريط صغير: يطلع بس لما حساب يحتاج تجديد
export function CalBar({ state }) {
  const s = M.settings();
  const need = ['work', 'personal'].filter((a) => state[a] === 'expired' || state[a] === 'error');
  if (!need.length) return null;
  const renew = async (acc) => {
    try { await G.connect(acc, emailOf(acc), s.googleClientId); window.dispatchEvent(new Event('tk-cal')); }
    catch (x) { toast(x.message); }
  };
  return (
    <div class="row" style={{ gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
      <span class="small muted">مواعيد قوقل تحتاج تجديد:</span>
      {need.map((a) => <button class="btn sm" onClick={() => renew(a)}><span class="dot" style={{ background: ACC_COLOR[a] }} />{ACC[a]}</button>)}
    </div>
  );
}

// ===== منبهات المهام في التقويم =====
// كل مهمة لها منبه ووقت خلال أسبوعين لازم يكون لها موعد بتنبيه في تقويم حسابها (الشغل أو الشخصي).
// ومنبهات المهام الشخصية اللي انحطت في تقويم الشغل (Claude يكتب في تقويم الشغل) تنتقل للشخصي.
let syncing = false, again = false;
window.addEventListener('tk-alarms', () => { if (syncing) again = true; else syncAlarms(true); });
export async function syncAlarms(force = false) {
  const last = +localStorage.getItem('tk.alarmSync') || 0;
  if (syncing || (!force && Date.now() - last < 5 * 60000)) return;
  if (!G.ready('personal') && !G.ready('work')) return;
  syncing = true;
  try {
    localStorage.setItem('tk.alarmSync', String(Date.now()));
    const from = today(), to = addDays(from, 13), now = nowHM();
    const want = [];
    for (let i = 0; i < 14; i++) {
      const d = addDays(from, i);
      for (const t of M.tasksOn(d)) {
        if (!t.alarm || !t.time || t._done || t._missed) continue;
        if (d === from && t.time < now) continue;
        want.push({ acc: t.area === 'work' ? 'work' : 'personal', date: d, time: t.time, title: t.title, exact: !!t.moves?.length });
      }
    }
    const ev = {};
    for (const acc of ['work', 'personal']) {
      if (!G.ready(acc)) continue;
      try { ev[acc] = await G.listEvents(acc, from, to); } catch { /* يتجاهل */ }
    }
    // مهمة تأجلت أو تغير اسمها: نشيل منبهها القديم اللي حطته المنصة (⏰) عشان ما يرن في وقته الأول
    let changed = false;
    const olds = M.tasks().filter((t) => t.moves?.length || t.oldTitles?.length);
    for (const acc of Object.keys(ev)) {
      for (const e of [...ev[acc]]) {
        if (!/^\s*⏰/.test(e.title) || !e.start || (e.date === from && e.start < now)) continue;
        const n = norm(e.title);
        if (want.some((w) => norm(w.title) === n && w.date === e.date && w.time === e.start)) continue;
        const stale = olds.some((t) => (t.oldTitles || []).some((x) => norm(x) === n) || (norm(t.title) === n && (t.moves || []).some((m) => m.date === e.date && m.time === e.start)));
        if (!stale) continue;
        try { await G.deleteEvent(acc, e.id); ev[acc] = ev[acc].filter((x) => x !== e); changed = true; } catch { /* يتجاهل */ }
      }
    }
    const has = (acc, w) => (ev[acc] || []).some((e) => e.date === w.date && norm(e.title) === norm(w.title) && (!w.exact || e.start === w.time));
    for (const w of want) {
      if (!ev[w.acc] || has(w.acc, w)) continue;
      try {
        await G.addEvent(w.acc, { title: '⏰ ' + w.title, date: w.date, start: w.time, end: minToHm(hmToMin(w.time) + 15), alarm: true });
        ev[w.acc].push({ date: w.date, title: w.title, start: w.time });
        changed = true;
      } catch { /* يتجاهل */ }
    }
    if (ev.work && ev.personal) {
      const done = new Set();
      for (const e of ev.work) {
        if (!/^\s*⏰/.test(e.title)) continue;
        const w = want.find((x) => x.acc === 'personal' && x.date === e.date && norm(x.title) === norm(e.title));
        if (!w || !has('personal', w)) continue;
        const id = e.recurringEventId || e.id;
        if (done.has(id)) continue;
        done.add(id);
        try { await G.deleteEvent('work', id); changed = true; } catch { /* يتجاهل */ }
      }
    }
    if (await ensureMissingReminder(ev)) changed = true;
    if (changed) window.dispatchEvent(new Event('tk-cal'));
  } finally { syncing = false; if (again) { again = false; syncAlarms(true); } }
}

// ===== تذكير الناقص: موعد يومي متكرر يطلع إشعار في الجوال ويفتح صفحة الناقص =====
const MISSING_TITLE = '⏰ عبّ الناقص في تذكيراتي';
const MISSING_LINK = 'https://mohamrbi95.github.io/tathkirat/#/missing';
const isMissingReminder = (e) => norm(e.title) === norm(MISSING_TITLE);
export const missingReminder = () => ({ on: true, time: '21:30', ...(M.settings().missingReminder || {}) });

async function ensureMissingReminder(ev) {
  if (!S.has(M.F.settings) || !M.settings().id) return false;
  const r = missingReminder();
  const cur = M.settings().missingEvent || null;
  const save = (v) => S.patch(M.F.settings, 'main', { missingEvent: v });
  const drop = async (c) => { if (c && G.ready(c.acc)) { try { await G.deleteEvent(c.acc, c.id); } catch { /* انحذف من قبل */ } } };
  if (!r.on) { if (cur) { await drop(cur); save(null); return true; } return false; }
  const acc = G.ready('personal') ? 'personal' : G.ready('work') ? 'work' : null;
  if (!acc || !ev[acc]) return false;
  const found = ev[acc].find(isMissingReminder);
  if (cur && cur.acc === acc && cur.time === r.time && found) return false;
  // موجود بنفس الوقت (من جهاز ثاني): نعتمده بدل ما نكرره
  if (found && found.start === r.time) { save({ acc, id: found.recurringEventId || found.id, time: r.time }); return false; }
  await drop(cur);
  if (found) await drop({ acc, id: found.recurringEventId || found.id });
  const d = today();
  const e = await G.addEvent(acc, {
    title: MISSING_TITLE, date: d, start: r.time, end: minToHm(hmToMin(r.time) + 10), alarm: true,
    description: 'سجّل اللي ما سجلته اليوم في تذكيراتي:\n' + MISSING_LINK, recurrence: ['RRULE:FREQ=DAILY'],
  });
  save({ acc, id: e.id, time: r.time });
  return true;
}

// بطاقة واضحة في صفحة اليوم: تطلع لما حساب قوقل يحتاج تجديد
export function RenewBanner() {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((x) => x + 1), 30000);
    const on = () => tick((x) => x + 1);
    window.addEventListener('tk-cal', on);
    document.addEventListener('visibilitychange', on);
    syncAlarms();
    return () => { clearInterval(id); window.removeEventListener('tk-cal', on); document.removeEventListener('visibilitychange', on); };
  }, []);
  const s = M.settings();
  if (!s.googleClientId) return null;
  const need = ['work', 'personal'].filter((a) => G.wasLinked(a) && !G.ready(a));
  if (!need.length) return null;
  const renew = async (acc) => {
    try { await G.connect(acc, emailOf(acc), s.googleClientId); toast('انربط ' + ACC[acc] + ' ✓'); window.dispatchEvent(new Event('tk-cal')); syncAlarms(true); }
    catch (x) { toast(x.message); }
  };
  return (
    <div class="renew card">
      <div class="renew-txt"><Icon name="calendar" size={20} /><div><b>التقويم يحتاج تجديد</b><div class="tiny muted">قوقل يطلب التجديد كل ساعة. ضغطة وحدة لكل حساب</div></div></div>
      <div class="renew-btns">{need.map((a) => <button class="btn dark sm" onClick={() => renew(a)}><span class="dot" style={{ background: ACC_COLOR[a] }} />جدّد {ACC[a]}</button>)}</div>
    </div>
  );
}

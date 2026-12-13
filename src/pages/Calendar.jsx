import { useState, useEffect } from 'preact/hooks';
import * as M from '../lib/model.js';
import * as G from '../lib/google.js';
import { today, weekDays, addDays, DAY_NAMES, dow, gregLabel, hm12, hijriLabel, isoWeekLabel } from '../lib/dates.js';
import { prayerList } from '../lib/prayer.js';
import { useStore, openSheet, closeSheet, SheetHead, Field, Seg, Switch, toast } from '../components/ui.jsx';
import { openTask } from '../components/tasks.jsx';
import Icon from '../components/Icon.jsx';

const ACC = { work: 'الشغل', personal: 'الشخصي' };

function EventEditor({ init }) {
  const s = M.settings();
  const [e, setE] = useState({ title: '', date: today(), start: '10:00', end: '11:00', allDay: false, acc: G.getToken('personal') ? 'personal' : 'work', ...init });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setE((x) => ({ ...x, [k]: v }));
  const save = async () => {
    if (!e.title.trim()) return;
    setBusy(true);
    try {
      if (!G.getToken(e.acc)) await G.connect(e.acc, e.acc === 'work' ? s.workEmail : s.personalEmail, s.googleClientId);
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

export default function Calendar() {
  useStore();
  const s = M.settings();
  const [ws, setWs] = useState(today());
  const days = weekDays(ws);
  const [events, setEvents] = useState({ work: [], personal: [] });
  const [err, setErr] = useState({});
  const [showPrayer, setShowPrayer] = useState(true);
  const [, bump] = useState(0);

  const load = async () => {
    const out = { work: [], personal: [] }, e = {};
    for (const acc of ['work', 'personal']) {
      if (!G.getToken(acc)) { if (G.wasLinked(acc)) e[acc] = 'expired'; continue; }
      try { out[acc] = await G.listEvents(acc, days[0], days[6]); } catch (x) { e[acc] = x.expired ? 'expired' : x.message; }
    }
    setEvents(out); setErr(e);
  };
  useEffect(() => { load(); const on = () => load(); window.addEventListener('tk-cal', on); return () => window.removeEventListener('tk-cal', on); }, [days[0]]);

  const link = async (acc) => {
    try { await G.connect(acc, acc === 'work' ? s.workEmail : s.personalEmail, s.googleClientId); bump((x) => x + 1); load(); }
    catch (x) { setErr((o) => ({ ...o, [acc]: x.message })); if (acc === 'work' && /تمنع/.test(x.message)) toast('حساب الشغل ممنوع. التقويم يشتغل بالجيميل بس، ومواعيد الشغل يضيفها Claude في المحادثة'); }
  };

  return (
    <div>
      <div class="eyebrow"><span class="pill-date num">{isoWeekLabel(ws)}</span><span class="hijri num">{hijriLabel(days[0])}</span></div>
      <div class="row">
        <h1 style={{ flex: 1, margin: 0 }}>التقويم</h1>
        <button class="icon-btn" onClick={() => setWs(addDays(ws, -7))}><Icon name="chevR" /></button>
        <button class="btn sm" onClick={() => setWs(today())}>اليوم</button>
        <button class="icon-btn" onClick={() => setWs(addDays(ws, 7))}><Icon name="chevL" /></button>
      </div>
      <div class="grid two" style={{ margin: '16px 0' }}>
        {['work', 'personal'].map((acc) => {
          const on = !!G.getToken(acc);
          return (
            <div class="card row" style={{ padding: 12 }}>
              <span class="dot" style={{ width: 12, height: 12, background: acc === 'work' ? '#3d5afe' : 'var(--accent)' }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <b class="small">{ACC[acc]}</b>
                <div class="tiny muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{err[acc] && err[acc] !== 'expired' ? err[acc] : acc === 'work' ? s.workEmail : s.personalEmail}</div>
              </div>
              {on ? <span class="tag" style={{ color: 'var(--green)' }}>مربوط</span> : <button class="btn sm" onClick={() => link(acc)}>{G.wasLinked(acc) ? 'تجديد' : 'ربط'}</button>}
            </div>
          );
        })}
      </div>
      {!s.googleClientId && <div class="card small" style={{ marginBottom: 14, background: 'var(--highlight)', color: '#222' }}>عشان تربط قوقل، حط Client ID في <a href="#/settings" style={{ textDecoration: 'underline' }}>الإعدادات</a>.</div>}
      <div class="row" style={{ marginBottom: 10 }}>
        <Switch label="أوقات الصلاة" checked={showPrayer} onChange={setShowPrayer} />
        <span class="spacer" />
        <button class="btn dark sm" onClick={() => openEventEditor({ date: ws })}><Icon name="plus" size={16} />موعد</button>
      </div>
      {days.map((d) => {
        const ev = [...events.work, ...events.personal].filter((e) => e.date === d);
        const ts = M.tasksOn(d).filter((t) => t.time);
        const rows = [
          ...ev.map((e) => ({ k: e.acc + e.id, t: e.allDay ? '00:00' : e.start, e })),
          ...ts.map((t) => ({ k: 't' + t.id, t: t.time, task: t })),
          ...(showPrayer ? prayerList(d).filter((p) => p.key !== 'sunrise').map((p) => ({ k: p.key, t: p.time, p })) : []),
        ].sort((a, b) => (a.t < b.t ? -1 : 1));
        return (
          <div class="cal-day">
            <div class="row" style={{ marginBottom: 8 }}><h3 style={{ color: d === today() ? 'var(--accent)' : undefined }}>{DAY_NAMES[dow(d)]}</h3><span class="small muted num">{gregLabel(d)}</span></div>
            {rows.map((r) => r.p ? (
              <div class="event prayer" key={r.k}><b>{r.p.name}</b><span class="num">{hm12(r.p.time)}</span></div>
            ) : r.e ? (
              <a class={'event ' + r.e.acc} href={r.e.link} target="_blank" rel="noopener" key={r.k}>
                <span class="num small" style={{ minWidth: 62 }}>{r.e.allDay ? 'طول اليوم' : hm12(r.e.start)}</span><span style={{ flex: 1 }}>{r.e.title}</span>
              </a>
            ) : (
              <div class="event" key={r.k} onClick={() => openTask(r.task)} style={{ cursor: 'pointer', opacity: r.task._done ? 0.5 : 1 }}>
                <span class="num small" style={{ minWidth: 62 }}>{hm12(r.task.time)}</span><span style={{ flex: 1 }}>{r.task.title}</span><span class="tag">مهمة</span>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

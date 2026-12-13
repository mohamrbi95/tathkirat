import { useState } from 'preact/hooks';
import * as M from '../lib/model.js';
import * as S from '../lib/store.js';
import { today, weekStart, addDays, isoWeekLabel, gregLabel } from '../lib/dates.js';
import { useStore, Section, toast, Field } from '../components/ui.jsx';
import { TaskList } from '../components/tasks.jsx';
import Icon from '../components/Icon.jsx';

export default function Review() {
  useStore();
  const [ws, setWs] = useState(weekStart(today()));
  const id = 'w' + ws;
  const existing = S.items(M.F.reviews).find((r) => r.id === id);
  const [wentWell, setWell] = useState(existing?.wentWell || '');
  const [change, setChange] = useState(existing?.change || '');
  const we = addDays(ws, 6);
  const stats = M.weekStats(ws);
  const doneList = M.tasks().filter((t) => t.status === 'done' && t.completedAt && t.completedAt.slice(0, 10) >= ws && t.completedAt.slice(0, 10) <= we).map((t) => ({ ...t, _date: t.date }));
  const late = M.overdue();
  const habitRates = M.habits().map((h) => ({ h, r: M.rate(h, ws, we) }));
  const metricChanges = M.metrics().map((m) => {
    const logs = M.metricLogs(m.id);
    const inWeek = logs.filter((l) => l.date <= we);
    const before = logs.filter((l) => l.date < ws);
    const a = before[before.length - 1], b = inWeek[inWeek.length - 1];
    return { m, from: a?.value, to: b?.value };
  });
  const save = () => {
    S.upsert(M.F.reviews, {
      id, week: ws, wentWell, change,
      stats: { done: doneList.length, overdue: late.length, habitRate: stats.habitRate, habits: Object.fromEntries(habitRates.map((x) => [x.h.id, x.r])), metrics: Object.fromEntries(metricChanges.map((x) => [x.m.id, { from: x.from ?? null, to: x.to ?? null }])) },
    });
    toast('انحفظت المراجعة');
  };
  const past = S.items(M.F.reviews).filter((r) => r.id !== id).sort((a, b) => (a.week < b.week ? 1 : -1)).slice(0, 8);
  return (
    <div>
      <div class="row">
        <h1 style={{ flex: 1 }}>المراجعة الأسبوعية</h1>
        <button class="icon-btn" onClick={() => setWs(addDays(ws, -7))}><Icon name="chevR" /></button>
        <button class="icon-btn" onClick={() => setWs(addDays(ws, 7))} disabled={ws >= weekStart(today())}><Icon name="chevL" /></button>
      </div>
      <div class="eyebrow"><span class="pill-date num">{isoWeekLabel(ws)}</span>{existing && <span class="tag hl">محفوظة</span>}</div>
      <div class="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', marginTop: 12 }}>
        <div class="stat"><div class="v num">{doneList.length}</div><div class="k">انجزت</div></div>
        <div class="stat"><div class="v num" style={{ color: late.length ? 'var(--red)' : undefined }}>{late.length}</div><div class="k">متأخر الحين</div></div>
        <div class="stat"><div class="v num">{stats.habitRate === null ? '-' : Math.round(stats.habitRate * 100) + '%'}</div><div class="k">نسبة العادات</div></div>
        {metricChanges.map(({ m, from, to }) => (
          <div class="stat"><div class="v num">{to ?? '-'}</div><div class="k">{m.name}{from != null && to != null ? ` (${to - from > 0 ? '+' : ''}${Math.round((to - from) * 10) / 10})` : ''}</div></div>
        ))}
      </div>
      <Section title="العادات هالأسبوع">
        <div class="stack">{habitRates.map(({ h, r }) => (
          <div class="row"><span style={{ width: 110 }} class="small">{h.name}</span><div class="progress" style={{ flex: 1 }}><i style={{ width: `${Math.round((r || 0) * 100)}%`, background: r >= 0.7 ? 'var(--green)' : r >= 0.4 ? 'var(--accent)' : 'var(--red)' }} /></div><span class="small num" style={{ width: 40 }}>{r === null ? '-' : Math.round(r * 100) + '%'}</span></div>
        ))}</div>
      </Section>
      <Section title="سؤالين">
        <div class="stack" style={{ gap: 14 }}>
          <Field label="وش مشى زين؟"><textarea class="input" value={wentWell} onInput={(e) => setWell(e.currentTarget.value)} /></Field>
          <Field label="وش أغير الأسبوع الجاي؟"><textarea class="input" value={change} onInput={(e) => setChange(e.currentTarget.value)} /></Field>
          <button class="btn dark" onClick={save}>احفظ المراجعة</button>
        </div>
      </Section>
      {late.length > 0 && <Section title="المتأخر" count={late.length}><TaskList list={late} overdue /></Section>}
      <Section title="المنجز" count={doneList.length}><TaskList list={doneList} showDate empty="ما فيه منجز مسجل هالأسبوع" /></Section>
      {past.length > 0 && (
        <Section title="مراجعات سابقة">
          <div class="stack">{past.map((r) => (
            <div class="card"><div class="small muted num">{isoWeekLabel(r.week)} · انجزت {r.stats?.done ?? '-'}</div>
              {r.wentWell && <p style={{ margin: '8px 0 0' }}><b>زين:</b> {r.wentWell}</p>}{r.change && <p style={{ margin: '4px 0 0' }}><b>أغير:</b> {r.change}</p>}</div>
          ))}</div>
        </Section>
      )}
    </div>
  );
}

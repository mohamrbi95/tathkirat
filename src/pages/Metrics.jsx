import { useState } from 'preact/hooks';
import * as M from '../lib/model.js';
import * as S from '../lib/store.js';
import { today, addDays, hmToMin, minToHm, hm12, gregLabel } from '../lib/dates.js';
import { useStore, Section, openSheet, closeSheet, SheetHead, Field, Seg, toast, Chips } from '../components/ui.jsx';
import LineChart from '../components/Chart.jsx';
import Icon from '../components/Icon.jsx';

function MetricEditor({ m: init, isNew }) {
  const [m, setM] = useState(init);
  const set = (k, v) => setM((x) => ({ ...x, [k]: v }));
  return (
    <div>
      <SheetHead title={isNew ? 'مؤشر جديد' : 'تعديل المؤشر'}>
        {!isNew && !m.fixed && <button class="icon-btn" onClick={() => { if (confirm('تحذف المؤشر؟')) { S.remove(M.F.metrics, m.id); closeSheet(); } }}><Icon name="trash" /></button>}
      </SheetHead>
      <div class="form-grid">
        <Field label="الاسم" full><input class="input big" value={m.name} onInput={(e) => set('name', e.currentTarget.value)} /></Field>
        <Field label="الوحدة"><input class="input" value={m.unit} onInput={(e) => set('unit', e.currentTarget.value)} /></Field>
        <Field label="الهدف"><input class="input num" type="number" step="any" value={m.target ?? ''} onInput={(e) => set('target', e.currentTarget.value === '' ? null : +e.currentTarget.value)} /></Field>
        <Field label="كل كم يتسجل" full><Seg value={m.frequency} onChange={(v) => set('frequency', v)} options={[['daily', 'يومي'], ['weekly', 'أسبوعي']]} /></Field>
        <Field label="المطلوب" full><Seg value={m.direction} onChange={(v) => set('direction', v)} options={[['down', 'ينزل'], ['up', 'يطلع']]} /></Field>
        <button class="btn dark full" onClick={() => { if (!m.name.trim()) return; S.upsert(M.F.metrics, m); closeSheet(); toast('انحفظ'); }}>حفظ</button>
      </div>
    </div>
  );
}

function MetricCard({ m }) {
  const logs = M.metricLogs(m.id);
  const [val, setVal] = useState('');
  const [date, setDate] = useState(today());
  const last = logs[logs.length - 1], prev = logs[logs.length - 2];
  const delta = last && prev ? last.value - prev.value : null;
  const good = delta === null ? null : m.direction === 'down' ? delta <= 0 : delta >= 0;
  const due = !last || (m.frequency === 'weekly' ? last.date <= addDays(today(), -7) : last.date < today());
  return (
    <div class="card">
      <div class="row"><h3 style={{ flex: 1 }}>{m.name}</h3><button class="icon-btn" onClick={() => openSheet(<MetricEditor m={m} />)}><Icon name="edit" size={18} /></button></div>
      <div class="row" style={{ alignItems: 'baseline', gap: 8, margin: '4px 0 10px' }}>
        <span class="num" style={{ fontSize: 40, fontWeight: 700, letterSpacing: '-0.03em' }}>{last ? last.value : '—'}</span><span class="muted">{m.unit}</span>
        {delta !== null && <span class="tag" style={{ color: good ? 'var(--green)' : 'var(--red)' }}><span class="num">{delta > 0 ? '+' : ''}{Math.round(delta * 10) / 10}</span></span>}
        <span class="spacer" />
        {m.target != null && <span class="tag hl">الهدف <span class="num">{m.target}</span></span>}
      </div>
      <LineChart points={logs.slice(-30).map((l) => ({ date: l.date, v: l.value }))} target={m.target} />
      <div class="row" style={{ marginTop: 12 }}>
        <input class="input num" type="number" step="any" inputMode="decimal" placeholder={due ? 'سجّل الحين' : 'القراءة'} value={val} onInput={(e) => setVal(e.currentTarget.value)} style={{ flex: 1 }} />
        <input class="input num" type="date" value={date} onInput={(e) => setDate(e.currentTarget.value)} style={{ width: 150 }} />
        <button class="btn dark" disabled={val === ''} onClick={() => { M.addMetricLog(m.id, date, val); setVal(''); toast('انسجل'); }}>سجّل</button>
      </div>
      {due && <div class="tiny" style={{ color: 'var(--accent)', marginTop: 6 }}>{m.frequency === 'weekly' ? 'وقت قراءة الأسبوع' : 'ما سجلت اليوم'}</div>}
    </div>
  );
}

// رسم العادات الرقمية والوقتية
function HabitChart({ h, days }) {
  const pts = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = addDays(today(), -i);
    const v = M.logValue(h.id, d);
    if (v === undefined) continue;
    let n = h.kind === 'time' ? hmToMin(v) : +v;
    if (h.kind === 'time' && h.mode === 'early' && n < 720) n += 1440;
    pts.push({ date: d, v: n });
  }
  let target = h.target;
  if (h.kind === 'time') { target = hmToMin(h.target); if (h.mode === 'early' && target < 720) target += 1440; }
  const avg = pts.length ? pts.reduce((a, b) => a + b.v, 0) / pts.length : null;
  return (
    <div class="card">
      <div class="row"><h3 style={{ flex: 1 }}>{h.name}</h3><span class="small muted">المتوسط: <b class="num">{avg === null ? '-' : h.kind === 'time' ? hm12(minToHm(Math.round(avg))) : Math.round(avg * 10) / 10 + ' ' + (h.unit || '')}</b></span></div>
      <LineChart points={pts} target={h.kind === 'time' ? null : target} />
      {h.kind === 'time' && <div class="tiny muted">الهدف: {h.mode === 'early' ? 'قبل' : 'حول'} {hm12(h.target)}</div>}
    </div>
  );
}

export default function Metrics() {
  useStore();
  const [days, setDays] = useState(30);
  const ms = M.metrics().filter((m) => m.id !== 'm-weight');
  const hs = M.habits().filter((h) => h.kind === 'number' || h.kind === 'time');
  return (
    <div>
      <div class="row"><h1 style={{ flex: 1 }}>المؤشرات</h1><button class="btn dark sm" onClick={() => openSheet(<MetricEditor isNew m={{ id: S.uid('m-'), name: '', unit: '', frequency: 'weekly', direction: 'down', target: null }} />)}><Icon name="plus" size={16} />مؤشر</button></div>
      <a class="card row" href="#/weights" style={{ marginBottom: 12, gap: 10 }}><Icon name="scale" /><b style={{ flex: 1 }}>الوزن صار له صفحة خاصة</b><span class="muted small">افتح الأوزان ←</span></a>
      <div class="grid two">{ms.map((m) => <MetricCard key={m.id} m={m} />)}</div>
      <Section title="من العادات" action={<Chips value={days} onChange={setDays} options={[[7, 'أسبوع'], [30, 'شهر'], [90, '3 شهور']]} />}>
        <div class="grid two">{hs.map((h) => <HabitChart key={h.id} h={h} days={days} />)}</div>
      </Section>
    </div>
  );
}

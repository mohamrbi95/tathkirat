import { useState } from 'preact/hooks';
import * as M from '../lib/model.js';
import * as S from '../lib/store.js';
import { today, monthKey, monthDays, addMonths, parse, MONTHS, DAY_SHORT, dow, gregLabel, addDays } from '../lib/dates.js';
import { useStore, Section, openSheet, closeSheet, SheetHead, Field, Seg, Switch, toast, Ring } from '../components/ui.jsx';
import { HabitRow, HabitControl, habitTargetLabel, valueLabel } from '../components/habits.jsx';
import Stage, { STAGE_NAMES, STYLE_NAMES } from '../components/Stage.jsx';
import Icon from '../components/Icon.jsx';

export function HabitEditor({ h: init, isNew }) {
  const [h, setH] = useState({ ...init, optionsText: (init.options || []).join('، '), goodText: (init.good || []).join('، ') });
  const set = (k, v) => setH((x) => ({ ...x, [k]: v }));
  const save = () => {
    if (!h.name.trim()) return;
    const { optionsText, goodText, ...rest } = h;
    const split = (s) => s.split(/[,،]/).map((x) => x.trim()).filter(Boolean);
    S.upsert(M.F.habits, { ...rest, options: h.kind === 'choice' ? split(optionsText) : undefined, good: h.kind === 'choice' ? split(goodText) : undefined, target: h.kind === 'number' ? +h.target : h.target });
    closeSheet(); toast('انحفظت العادة');
  };
  const toggleDay = (i) => { const d = new Set(h.days); d.has(i) ? d.delete(i) : d.add(i); set('days', [...d].sort()); };
  return (
    <div>
      <SheetHead title={isNew ? 'عادة جديدة' : 'تعديل العادة'}>
        {!isNew && !h.fixed && <button class="icon-btn" onClick={() => { if (confirm('تحذف العادة؟ (التسجيلات القديمة تبقى)')) { S.remove(M.F.habits, h.id); closeSheet(); } }}><Icon name="trash" /></button>}
      </SheetHead>
      <div class="form-grid">
        <Field label="الاسم" full><input class="input big" value={h.name} onInput={(e) => set('name', e.currentTarget.value)} /></Field>
        <Field label="نوع القياس" full><Seg value={h.kind} onChange={(v) => set('kind', v)} options={[['bool', 'نعم/لا'], ['number', 'رقم'], ['time', 'وقت'], ['choice', 'اختيار']]} /></Field>
        {h.kind === 'number' && <>
          <Field label="الهدف"><input class="input num" type="number" step="any" value={h.target} onInput={(e) => set('target', e.currentTarget.value)} /></Field>
          <Field label="الوحدة"><input class="input" value={h.unit || ''} onInput={(e) => set('unit', e.currentTarget.value)} /></Field>
          <Field label="المطلوب" full><Seg value={h.direction} onChange={(v) => set('direction', v)} options={[['up', 'يطلع (على الأقل)'], ['down', 'ينزل (أقل من)']]} /></Field>
        </>}
        {h.kind === 'time' && <>
          <Field label="المطلوب" full><Seg value={h.mode || 'early'} onChange={(v) => set('mode', v)} options={[['early', 'بدري (قبل وقت)'], ['steady', 'ثابت (حول وقت)'], ['fajr', 'مع الفجر']]} /></Field>
          {h.mode !== 'fajr' && <Field label={h.mode === 'steady' ? 'الوقت' : 'الحد'}><input class="input num" type="time" value={h.target} onInput={(e) => set('target', e.currentTarget.value)} /></Field>}
          {h.mode === 'steady' && <Field label="سماحية (دقيقة)"><input class="input num" type="number" value={h.tolerance ?? 30} onInput={(e) => set('tolerance', +e.currentTarget.value)} /></Field>}
        </>}
        {h.kind === 'choice' && <>
          <Field label="الاختيارات" full><input class="input" value={h.optionsText} onInput={(e) => set('optionsText', e.currentTarget.value)} /></Field>
          <Field label="الاختيار الزين" full><input class="input" value={h.goodText} onInput={(e) => set('goodText', e.currentTarget.value)} /></Field>
        </>}
        <Field label="الأيام" full>
          <div class="chips">{DAY_SHORT.map((d, i) => <button class={'chip' + (h.days.includes(i) ? ' on' : '')} onClick={() => toggleDay(i)}>{d}</button>)}</div>
        </Field>
        <Field label="شكل التحفيز" full>
          <div class="row">
            {Object.entries(STYLE_NAMES).map(([k, n]) => (
              <button class={'chip' + (h.style === k ? ' on' : '')} style={{ height: 80, flexDirection: 'column', flex: 1 }} onClick={() => set('style', k)}>
                <Stage style={k} stage={2} size={40} />{n}
              </button>
            ))}
          </div>
        </Field>
        <button class="btn dark full" onClick={save}>حفظ</button>
      </div>
    </div>
  );
}
export const newHabit = () => ({ id: S.uid('h-'), name: '', kind: 'bool', target: true, direction: 'up', unit: '', mode: 'early', days: [0, 1, 2, 3, 4, 5, 6], style: 'plant', fixed: false, order: 50 });

function LogDay({ h, date }) {
  useStore();
  return (
    <div>
      <SheetHead title={`${h.name} · ${gregLabel(date)}`} />
      <div class="row" style={{ justifyContent: 'center', padding: '16px 0' }}><HabitControl key={String(M.logValue(h.id, date))} h={h} date={date} /></div>
      <button class="btn dark" style={{ width: '100%' }} onClick={closeSheet}>تم</button>
    </div>
  );
}

function MonthHeat({ h, ym }) {
  const days = monthDays(ym);
  const lead = dow(days[0]);
  const t0 = today();
  return (
    <div>
      <div class="heat" style={{ marginBottom: 4 }}>{DAY_SHORT.map((d) => <span style={{ background: 'none', aspectRatio: 'auto', fontSize: 10 }}>{d[0]}</span>)}</div>
      <div class="heat">
        {Array.from({ length: lead }).map(() => <span style={{ background: 'none' }} />)}
        {days.map((d) => {
          const sch = M.isScheduled(h, d);
          const v = M.logValue(h.id, d);
          const ok = M.isSuccess(h, v, d);
          const cls = !sch ? 'off' : ok ? 'l2' : v !== undefined ? 'l1' : d < t0 && d >= (h.createdAt || '').slice(0, 10) ? 'miss' : '';
          return <span class={cls + ' num' + (d === t0 ? ' today' : '')} title={valueLabel(h, v)} onClick={() => d <= t0 && openSheet(<LogDay h={h} date={d} />)} style={{ cursor: d <= t0 ? 'pointer' : 'default' }}>{parse(d).getUTCDate()}</span>;
        })}
      </div>
    </div>
  );
}

function HabitCard({ h, ym }) {
  const st = M.stage(h);
  const s = M.streak(h);
  const best = M.bestStreak(h);
  const r30 = M.rate(h, addDays(today(), -29), today());
  return (
    <div class="card">
      <div class="row" style={{ alignItems: 'flex-start' }}>
        <Stage style={h.style} stage={st.stage} size={72} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div class="row"><h3 style={{ flex: 1 }}>{h.name}</h3><button class="icon-btn" onClick={() => openSheet(<HabitEditor h={h} />)}><Icon name="edit" size={18} /></button></div>
          <div class="tiny muted">{habitTargetLabel(h)}</div>
          <div class="row tiny" style={{ marginTop: 6, flexWrap: 'wrap' }}>
            <span class="tag hl">{STAGE_NAMES[h.style][st.stage]}</span>
            {st.need && <span class="muted">باقي <b class="num">{st.need - st.run}</b> يوم للمرحلة الجاية</span>}
          </div>
        </div>
      </div>
      <div class="grid" style={{ gridTemplateColumns: 'repeat(3,1fr)', margin: '14px 0', gap: 8 }}>
        <div><div class="num" style={{ fontSize: 24, fontWeight: 700, color: s ? 'var(--accent)' : undefined }}>{s}</div><div class="tiny muted">متواصل</div></div>
        <div><div class="num" style={{ fontSize: 24, fontWeight: 700 }}>{best}</div><div class="tiny muted">أفضل سلسلة</div></div>
        <div><div class="num" style={{ fontSize: 24, fontWeight: 700 }}>{r30 === null ? '-' : Math.round(r30 * 100) + '%'}</div><div class="tiny muted">آخر 30 يوم</div></div>
      </div>
      <MonthHeat h={h} ym={ym} />
    </div>
  );
}

export default function Habits() {
  useStore();
  const [ym, setYm] = useState(monthKey(today()));
  const hs = M.habits();
  const d = today();
  const sched = hs.filter((h) => M.isScheduled(h, d));
  const done = sched.filter((h) => M.successOn(h, d)).length;
  const [y, m] = ym.split('-').map(Number);
  S.ensure([M.F.habitLog(ym)]);
  return (
    <div>
      <div class="row"><h1 style={{ flex: 1 }}>العادات</h1><button class="btn dark sm" onClick={() => openSheet(<HabitEditor h={newHabit()} isNew />)}><Icon name="plus" size={16} />عادة</button></div>
      <div class="card row" style={{ gap: 16 }}>
        <Ring value={sched.length ? done / sched.length : 0} size={64} label={`${done}/${sched.length}`} color="var(--accent)" />
        <div><h3>اليوم</h3><div class="small muted">{done === sched.length && sched.length ? 'كملت كل عاداتك اليوم 🔥' : 'سجّل عاداتك أول بأول'}</div></div>
      </div>
      <Section title="سجّل اليوم">
        <div class="grid two">{sched.map((h) => <HabitRow key={h.id} h={h} date={d} />)}</div>
      </Section>
      <Section title="الاستمرار" action={
        <div class="row" style={{ gap: 2 }}>
          <button class="icon-btn" onClick={() => setYm(addMonths(ym, -1))}><Icon name="chevR" /></button>
          <span class="small num" style={{ minWidth: 96, textAlign: 'center' }}>{MONTHS[m - 1]} {y}</span>
          <button class="icon-btn" onClick={() => setYm(addMonths(ym, 1))} disabled={ym >= monthKey(today())}><Icon name="chevL" /></button>
        </div>
      }>
        <div class="grid two">{hs.map((h) => <HabitCard key={h.id} h={h} ym={ym} />)}</div>
      </Section>
    </div>
  );
}

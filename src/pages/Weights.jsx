// صفحة الأوزان: تسجيل أسبوعي ورسم وتقارير
import { useState } from 'preact/hooks';
import * as M from '../lib/model.js';
import * as S from '../lib/store.js';
import { today, addDays, diffDays, dow, parse, gregLabel, DAY_NAMES } from '../lib/dates.js';
import { useStore, useEnsure, Section, openSheet, closeSheet, SheetHead, Field, Chips, toast } from '../components/ui.jsx';
import Icon from '../components/Icon.jsx';

const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const sign = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(r2(n));
const fullDate = (iso) => `${gregLabel(iso)} ${iso.slice(0, 4)}`;

// آخر قراءة في أو قبل التاريخ
const at = (vals, iso) => { let p = null; for (const v of vals) { if (v.date <= iso) p = v; else break; } return p; };
// معدل التغيّر الأسبوعي بين قراءتين
const rate = (a, b) => (a && b && a.date !== b.date ? (b.value - a.value) / (diffDays(b.date, a.date) / 7) : null);

function Delta({ n, up }) {
  if (n == null) return <span class="muted">—</span>;
  const good = up ? n > 0 : n < 0;
  return <span class="num" style={{ color: Math.abs(n) < 0.05 ? 'var(--muted)' : good ? 'var(--green)' : 'var(--red)' }}>{sign(n)}</span>;
}

function WeightChart({ vals, goal, events }) {
  const [hover, setHover] = useState(null);
  if (vals.length < 2) return <div class="empty">يحتاج قراءتين على الأقل</div>;
  const W = 640, H = 230, PL = 14, PR = 40, PT = 18, PB = 26;
  const t0 = parse(vals[0].date).getTime(), t1 = parse(vals[vals.length - 1].date).getTime();
  const ys = vals.map((v) => v.value);
  let lo = Math.min(...ys), hi = Math.max(...ys);
  const showGoal = goal && goal.value <= hi + 6 && goal.value >= lo - 6;
  if (showGoal) { lo = Math.min(lo, goal.value); hi = Math.max(hi, goal.value); }
  const pad = Math.max(0.5, (hi - lo) * 0.12); lo -= pad; hi += pad;
  // الأحدث يسار (نفس اتجاه باقي الرسوم في المنصة)
  const x = (iso) => W - PR - ((parse(iso).getTime() - t0) / Math.max(1, t1 - t0)) * (W - PL - PR);
  const y = (v) => PT + ((hi - v) / (hi - lo)) * (H - PT - PB);
  const d = vals.map((v, i) => `${i ? 'L' : 'M'}${x(v.date).toFixed(1)},${y(v.value).toFixed(1)}`).join(' ');
  const area = `${d} L${x(vals[vals.length - 1].date).toFixed(1)},${H - PB} L${x(vals[0].date).toFixed(1)},${H - PB} Z`;
  const step = hi - lo > 12 ? 5 : hi - lo > 5 ? 2 : hi - lo > 2.5 ? 1 : 0.5;
  const ticks = []; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(r1(v));
  const y0 = +vals[0].date.slice(0, 4), y1 = +vals[vals.length - 1].date.slice(0, 4);
  const years = []; for (let yy = y0 + 1; yy <= y1; yy++) years.push(yy);
  const max = vals.reduce((a, b) => (b.value > a.value ? b : a)), min = vals.reduce((a, b) => (b.value < a.value ? b : a));
  const anc = (iso) => (x(iso) > W - PR - 30 ? 'end' : x(iso) < PL + 30 ? 'start' : 'middle');
  const pick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    let best = null, bd = 1e9;
    for (const v of vals) { const dd = Math.abs(x(v.date) - px); if (dd < bd) { bd = dd; best = v; } }
    setHover(best);
  };
  const h = hover;
  return (
    <div class="chart wchart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setHover(null)}>
        <defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--ink)" stop-opacity="0.13" /><stop offset="1" stop-color="var(--ink)" stop-opacity="0" /></linearGradient></defs>
        {ticks.map((t) => (
          <g><line x1={PL} x2={W - PR} y1={y(t)} y2={y(t)} stroke="var(--line)" stroke-width="1" /><text x={W - PR + 6} y={y(t) + 3.5} class="lbl" text-anchor="start">{t}</text></g>
        ))}
        {years.map((yy) => { const xx = x(`${yy}-01-01`); return <g><line x1={xx} x2={xx} y1={PT - 6} y2={H - PB} stroke="var(--line)" stroke-dasharray="3 4" /><text x={xx} y={H - 8} class="lbl" text-anchor="middle">{yy}</text></g>; })}
        {events.filter((e) => e.date >= vals[0].date).map((e) => <circle cx={x(e.date)} cy={H - PB} r="2.5" fill="var(--accent)" opacity="0.7"><title>{e.text}</title></circle>)}
        {showGoal && <g><line x1={PL} x2={W - PR} y1={y(goal.value)} y2={y(goal.value)} stroke="var(--accent)" stroke-dasharray="6 5" stroke-width="1.5" /><text x={PL + 2} y={y(goal.value) - 6} class="lbl" style={{ fill: 'var(--accent)' }}>الهدف {goal.value}</text></g>}
        <path d={area} fill="url(#wg)" />
        <path d={d} fill="none" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
        {vals.length <= 40 && vals.map((v) => <circle cx={x(v.date)} cy={y(v.value)} r="2.6" fill="var(--ink)" />)}
        <circle cx={x(max.date)} cy={y(max.value)} r="4" fill="var(--green)" />
        <text x={x(max.date)} y={y(max.value) - 9} class="lbl" text-anchor={anc(max.date)} style={{ fill: 'var(--green)' }}>{max.value}</text>
        <circle cx={x(min.date)} cy={y(min.value)} r="4" fill="var(--red)" />
        <text x={x(min.date)} y={y(min.value) + 16} class="lbl" text-anchor={anc(min.date)} style={{ fill: 'var(--red)' }}>{min.value}</text>
        <circle cx={x(vals[vals.length - 1].date)} cy={y(vals[vals.length - 1].value)} r="5" fill="var(--accent)" />
        {years.length === 0 && <text x={W - PR} y={H - 8} class="lbl" text-anchor="end">{gregLabel(vals[0].date)}</text>}
        {years.length === 0 && <text x={PL} y={H - 8} class="lbl" text-anchor="start">{gregLabel(vals[vals.length - 1].date)}</text>}
        {h && <g pointer-events="none">
          <line x1={x(h.date)} x2={x(h.date)} y1={PT - 6} y2={H - PB} stroke="var(--ink)" stroke-width="1" opacity="0.4" />
          <circle cx={x(h.date)} cy={y(h.value)} r="5" fill="var(--ink)" stroke="var(--bg)" stroke-width="2" />
        </g>}
      </svg>
      <div class="whover small">{h ? <><b class="num">{h.value}</b> كجم · {fullDate(h.date)}{h.note ? ` · ${h.note}` : ''}</> : <span class="muted">مرّر أو المس الرسم عشان تشوف القراءة</span>}</div>
    </div>
  );
}

function EntryEditor({ e }) {
  const [v, setV] = useState(e.value ?? '');
  const [note, setNote] = useState(e.note || '');
  return (
    <div>
      <SheetHead title={fullDate(e.date)}>
        <button class="icon-btn" onClick={() => { if (confirm('تحذف هذي القراءة؟')) { S.remove(M.F.weights, e.id); closeSheet(); toast('انحذفت'); } }}><Icon name="trash" /></button>
      </SheetHead>
      <div class="form-grid">
        <Field label="الوزن (فاضي = ما وزنت)"><input class="input num big" type="number" step="0.05" inputMode="decimal" value={v} onInput={(x) => setV(x.currentTarget.value)} /></Field>
        <Field label="ملاحظة" full><input class="input" value={note} onInput={(x) => setNote(x.currentTarget.value)} /></Field>
        {e.event && <div class="small muted" style={{ gridColumn: '1 / -1' }}>حدث: {e.event}</div>}
        <button class="btn dark full" onClick={() => { S.upsert(M.F.weights, { ...e, value: v === '' ? null : +v, note }); closeSheet(); toast('انحفظ'); }}>حفظ</button>
      </div>
    </div>
  );
}

function GoalEditor({ last }) {
  const [v, setV] = useState('');
  const [note, setNote] = useState('');
  return (
    <div>
      <SheetHead title="هدف جديد" />
      <div class="form-grid">
        <Field label="الوزن المستهدف"><input class="input num big" type="number" step="0.5" inputMode="decimal" value={v} placeholder={last ? String(Math.round(last.value + 5)) : ''} onInput={(x) => setV(x.currentTarget.value)} /></Field>
        <Field label="ملاحظة (مثل: قبل نهاية الاشتراك)" full><input class="input" value={note} onInput={(x) => setNote(x.currentTarget.value)} /></Field>
        <button class="btn dark full" disabled={v === ''} onClick={() => { M.setWeightGoal(today(), v, note); closeSheet(); toast('انحفظ الهدف'); }}>حفظ</button>
      </div>
    </div>
  );
}

function AddEntry({ last }) {
  const [v, setV] = useState('');
  const [date, setDate] = useState(today());
  const [note, setNote] = useState('');
  const isMon = dow(today()) === 1;
  const thisWeek = last && diffDays(today(), last.date) < 7 && last.date >= addDays(today(), -dow(today()));
  return (
    <div class="card wadd">
      <div class="row" style={{ marginBottom: 10 }}>
        <h3 style={{ flex: 1 }}>سجّل وزنك</h3>
        {isMon && !thisWeek && <span class="tag hl">اليوم يوم الوزن</span>}
        {thisWeek && <span class="tag">سجلت هالأسبوع</span>}
      </div>
      <div class="row wrap" style={{ gap: 8 }}>
        <input class="input num" type="number" step="0.05" inputMode="decimal" placeholder={last ? String(last.value) : 'الوزن'} value={v} onInput={(e) => setV(e.currentTarget.value)} style={{ flex: '1 1 110px', fontSize: 18 }} />
        <input class="input num" type="date" value={date} onInput={(e) => setDate(e.currentTarget.value)} style={{ flex: '0 1 160px' }} />
        <input class="input" placeholder="ملاحظة (اختياري)" value={note} onInput={(e) => setNote(e.currentTarget.value)} style={{ flex: '2 1 200px' }} />
        <button class="btn dark" disabled={v === ''} onClick={() => { M.addWeight(date, v, note); setV(''); setNote(''); toast('انسجل الوزن'); }}>سجّل</button>
      </div>
      <div class="tiny muted" style={{ marginTop: 8 }}>كل اثنين الصبح قبل الأكل. تقدر بعد تقول لـ Claude «وزني اليوم 66.3».</div>
    </div>
  );
}

export default function Weights() {
  useStore();
  useEnsure([M.F.weights]);
  const [range, setRange] = useState(365);
  const all = M.weightLogs();
  const vals = all.filter((x) => x.value != null);
  const goals = M.weightGoals();
  const goal = goals[goals.length - 1];
  const last = vals[vals.length - 1], prev = vals[vals.length - 2], first = vals[0];
  const up = goal && last ? goal.value >= last.value : true;

  if (!S.has(M.F.weights) && !all.length) return <div><h1>الأوزان</h1><div class="empty">قاعد يحمّل…</div></div>;

  const ago = (days) => (last ? at(vals, addDays(last.date, -days)) : null);
  const r4 = rate(ago(28), last), r12 = rate(ago(84), last);
  const eta = goal && last && r12 && Math.sign(goal.value - last.value) === Math.sign(r12) ? Math.ceil((goal.value - last.value) / r12) : null;
  const max = vals.reduce((a, b) => (!a || b.value > a.value ? b : a), null);

  const shown = range === 'all' || !last ? vals : vals.filter((v) => v.date >= addDays(last.date, -range));
  const events = all.filter((x) => x.event).map((x) => ({ date: x.date, text: x.event }));

  // تقرير السنوات
  const years = [...new Set(vals.map((v) => v.date.slice(0, 4)))].map((yy) => {
    const vs = vals.filter((v) => v.date.startsWith(yy));
    const a = vs[0], b = vs[vs.length - 1];
    const missed = all.filter((x) => x.date.startsWith(yy) && x.value == null).length;
    return { yy, a, b, n: vs.length, missed, ch: b.value - a.value, wk: rate(a, b), hi: Math.max(...vs.map((v) => v.value)), lo: Math.min(...vs.map((v) => v.value)) };
  }).reverse();

  // أكبر زيادة وأكبر نزول أسبوعي
  let bestUp = null, worst = null;
  for (let i = 1; i < vals.length; i++) {
    const gap = diffDays(vals[i].date, vals[i - 1].date);
    if (gap > 10) continue;
    const ch = vals[i].value - vals[i - 1].value;
    if (!bestUp || ch > bestUp.ch) bestUp = { ch, e: vals[i] };
    if (!worst || ch < worst.ch) worst = { ch, e: vals[i] };
  }

  const byYear = {};
  for (const e of [...all].reverse()) (byYear[e.date.slice(0, 4)] ||= []).push(e);
  const prevOf = (e) => { let p = null; for (const v of vals) { if (v.date < e.date) p = v; else break; } return p; };

  return (
    <div class="weights">
      <div class="row"><h1 style={{ flex: 1 }}>الأوزان</h1><button class="btn sm" onClick={() => openSheet(<GoalEditor last={last} />)}><Icon name="goals" size={16} />هدف جديد</button></div>

      <div class="whero card">
        <div>
          <div class="k muted small">وزنك الحين</div>
          <div class="row" style={{ alignItems: 'baseline', gap: 8 }}>
            <span class="num wbig">{last ? last.value : '—'}</span><span class="muted">كجم</span>
            {prev && <span class="tag"><Delta n={last.value - prev.value} up={up} /></span>}
          </div>
          <div class="small muted">{last ? `آخر قراءة ${fullDate(last.date)} (${DAY_NAMES[dow(last.date)]})` : 'ما فيه قراءات'}</div>
        </div>
        {goal && last && (
          <div class="wgoal">
            <div class="k muted small">الهدف</div>
            <div class="num" style={{ fontSize: 28, fontWeight: 700 }}>{goal.value}</div>
            <div class="small">باقي <b class="num">{r2(Math.abs(goal.value - last.value))}</b> كجم</div>
            <div class="tiny muted">{eta ? `بالمعدل الحالي توصله بعد حوالي ${eta} أسبوع` : 'المعدل الحالي ما يوصلك للهدف'}</div>
          </div>
        )}
      </div>

      <div class="grid four" style={{ marginTop: 12 }}>
        <div class="stat"><div class="k">آخر 4 أسابيع</div><div class="v"><Delta n={last && ago(28) ? last.value - ago(28).value : null} up={up} /></div><div class="tiny muted">المعدل <span class="num">{r4 == null ? '—' : sign(r4)}</span> بالأسبوع</div></div>
        <div class="stat"><div class="k">آخر 12 أسبوع</div><div class="v"><Delta n={last && ago(84) ? last.value - ago(84).value : null} up={up} /></div><div class="tiny muted">المعدل <span class="num">{r12 == null ? '—' : sign(r12)}</span> بالأسبوع</div></div>
        <div class="stat"><div class="k">من البداية</div><div class="v"><Delta n={last && first ? last.value - first.value : null} up /></div><div class="tiny muted">من <span class="num">{first?.value}</span> في {first ? fullDate(first.date) : ''}</div></div>
        <div class="stat"><div class="k">أعلى وزن</div><div class="v num">{max?.value ?? '—'}</div><div class="tiny muted">{max ? fullDate(max.date) : ''}{max && last ? ` · تحته بـ ${r2(max.value - last.value)}` : ''}</div></div>
      </div>

      <div style={{ marginTop: 12 }}><AddEntry last={last} /></div>

      <Section title="الرسم" action={<Chips value={range} onChange={setRange} options={[[90, '3 شهور'], [365, 'سنة'], ['all', 'الكل']]} />}>
        <div class="card"><WeightChart vals={shown} goal={goal} events={events} /></div>
      </Section>

      <Section title="كل سنة">
        <div class="card" style={{ padding: 0, overflowX: 'auto' }}>
          <table class="wtable">
            <thead><tr><th>السنة</th><th>من</th><th>إلى</th><th>التغيّر</th><th>بالأسبوع</th><th>أعلى</th><th>أقل</th><th>قراءات</th></tr></thead>
            <tbody>{years.map((y) => (
              <tr><td><b class="num">{y.yy}</b></td><td class="num">{y.a.value}</td><td class="num">{y.b.value}</td><td><Delta n={y.ch} up /></td><td class="num">{y.wk == null ? '—' : sign(y.wk)}</td><td class="num">{y.hi}</td><td class="num">{y.lo}</td><td class="num">{y.n}{y.missed ? <span class="muted"> ({y.missed} فاتت)</span> : ''}</td></tr>
            ))}</tbody>
          </table>
        </div>
        <div class="grid two" style={{ marginTop: 12 }}>
          {bestUp && <div class="stat"><div class="k">أكبر زيادة بأسبوع</div><div class="v num" style={{ color: 'var(--green)' }}>{sign(bestUp.ch)}</div><div class="tiny muted">{fullDate(bestUp.e.date)}{bestUp.e.note ? ` · ${bestUp.e.note}` : ''}</div></div>}
          {worst && <div class="stat"><div class="k">أكبر نزول بأسبوع</div><div class="v num" style={{ color: 'var(--red)' }}>{sign(worst.ch)}</div><div class="tiny muted">{fullDate(worst.e.date)}{worst.e.note ? ` · ${worst.e.note}` : ''}</div></div>}
        </div>
        {goals.length > 0 && <div class="small muted" style={{ marginTop: 10 }}>أهدافك: {goals.map((g) => `${g.value} (${g.date.slice(0, 4)})`).join(' ← ')}</div>}
      </Section>

      <Section title="السجل" count={vals.length}>
        {Object.keys(byYear).sort().reverse().map((yy, i) => (
          <details class="wyear" open={i === 0}>
            <summary><b class="num">{yy}</b><span class="muted small">{byYear[yy].filter((e) => e.value != null).length} قراءة</span></summary>
            <div class="wlist">
              {byYear[yy].map((e) => { const p = prevOf(e); return (
                <button class="wrow" onClick={() => openSheet(<EntryEditor e={e} />)}>
                  <span class="wd small">{gregLabel(e.date)}</span>
                  <span class="wv num">{e.value ?? <span class="muted">—</span>}</span>
                  <span class="wc small">{e.value != null && p ? <Delta n={e.value - p.value} up={up} /> : ''}</span>
                  <span class="wn small">{e.event && <span class="tag hl" style={{ marginInlineEnd: 6 }}>{e.event}</span>}{e.note}{e.estimated && <span class="muted"> (التاريخ تقريبي)</span>}</span>
                </button>
              ); })}
            </div>
          </details>
        ))}
      </Section>
    </div>
  );
}

// الناقص: كل اللي ما انسجل من آخر 3 أيام في مكان واحد، تعبيه بسرعة
import { useState } from 'preact/hooks';
import * as M from '../lib/model.js';
import { today, DAY_NAMES, dow, gregLabel, relLabel } from '../lib/dates.js';
import { useStore, useEnsure, Section, toast } from '../components/ui.jsx';
import { TaskList } from '../components/tasks.jsx';
import { HabitControl, habitTargetLabel } from '../components/habits.jsx';
import Icon from '../components/Icon.jsx';

// نعم/لا يحتاج "لا" بعد، عشان ما يرجع يسأل عن يوم ما رحت فيه
function BoolChoice({ h, date }) {
  return (
    <div class="chips">
      <button class="chip" onClick={() => M.setLog(h.id, date, true)}>إيه</button>
      <button class="chip" onClick={() => M.setLog(h.id, date, false)}>لا</button>
    </div>
  );
}

function HabitAsk({ h, date }) {
  return (
    <div class="miss-row">
      <div class="miss-name">
        <b>{h.name}</b>
        <span class="tiny muted">{h.id === 'h-sleep' ? 'متى نمت الليلة اللي قبله' : habitTargetLabel(h)}</span>
      </div>
      <div class="miss-ctl">
        {h.kind === 'bool' ? <BoolChoice h={h} date={date} /> : <HabitControl h={h} date={date} noNow={date !== today()} />}
        <button class="btn sm ghost" title="ما أدري، لا تسألني عنه" onClick={() => { M.skipLog(h.id, date); toast('تخطيته'); }}>تخطي</button>
      </div>
    </div>
  );
}

function WeighAsk({ date }) {
  const [v, setV] = useState('');
  const save = () => { if (v === '') return; M.addWeight(date, v); toast(`انسجل الوزن ${v}`); };
  return (
    <div class="miss-row">
      <div class="miss-name"><b>الوزن</b><span class="tiny muted">يوم الاثنين الصبح قبل الأكل</span></div>
      <div class="miss-ctl">
        <input class="input num" style={{ width: 84, padding: '10px 8px' }} type="number" inputMode="decimal" step="0.05" placeholder="كجم" value={v}
          onInput={(e) => setV(e.currentTarget.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
        <button class="btn sm dark" onClick={save}>سجّل</button>
        <button class="btn sm ghost" title="ما وزنت" onClick={() => { M.addWeight(date, null, 'ما وزن'); toast('انسجل: ما وزنت'); }}>ما وزنت</button>
      </div>
    </div>
  );
}

export default function Missing() {
  useStore();
  useEnsure([M.F.weights]);
  const days = M.missingDays(true);
  const late = M.missingTasks();
  const t0 = today();
  const total = days.reduce((n, d) => n + d.habits.length + (d.weigh ? 1 : 0), 0) + late.length;

  return (
    <div>
      <h1>الناقص</h1>
      <p class="muted small" style={{ marginTop: -6 }}>اللي ما سجلته آخر 3 أيام. الأقدم يروح لحاله. كل ما عبيت شي يختفي من هنا.</p>

      {total === 0 && (
        <div class="card miss-done"><Icon name="check" size={22} /><div><b>ما فيه شي ناقص</b><div class="tiny muted">كل أيامك مسجلة. عافية عليك 👏</div></div></div>
      )}

      {late.length > 0 && (
        <Section title="مهام فاتت وما قفلتها" count={late.length}>
          <div class="tiny muted" style={{ marginBottom: 8 }}>علّم اللي خلصته. واللي ما خلصته افتحه وغيّر تاريخه</div>
          <TaskList list={late} overdue />
        </Section>
      )}

      {days.map((d) => (
        <Section key={d.date} title={d.date === t0 ? 'اليوم' : `${DAY_NAMES[dow(d.date)]} ${gregLabel(d.date)}`} count={d.habits.length + (d.weigh ? 1 : 0)}>
          {d.date === t0 && <div class="tiny muted" style={{ marginBottom: 8 }}>عبّه إذا خلص يومك</div>}
          {d.date !== t0 && <div class="tiny muted" style={{ marginBottom: 8 }}>{relLabel(d.date)}</div>}
          <div class="card miss-card">
            {d.weigh && <WeighAsk date={d.date} />}
            {d.habits.map((h) => <HabitAsk key={h.id + d.date} h={h} date={d.date} />)}
          </div>
        </Section>
      ))}
    </div>
  );
}

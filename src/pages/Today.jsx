import { useEffect, useState } from 'preact/hooks';
import * as M from '../lib/model.js';
import * as S from '../lib/store.js';
import { today, DAY_NAMES, dow, gregLabel, hijriLabel, nowHM, hm12, diffDays } from '../lib/dates.js';
import { prayerList } from '../lib/prayer.js';
import { useStore, Section, Empty } from '../components/ui.jsx';
import { TaskItem, TaskList, openQuickAdd } from '../components/tasks.jsx';
import { RenewBanner } from './Calendar.jsx';
import { HabitRow } from '../components/habits.jsx';
import Icon from '../components/Icon.jsx';

const greet = () => { const h = +nowHM().slice(0, 2); return h < 12 ? 'صباح الخير' : h < 17 ? 'مساء النور' : 'مساء الخير'; };

export default function Today() {
  useStore();
  const [, tick] = useState(0);
  useEffect(() => { const id = setInterval(() => tick((x) => x + 1), 60000); return () => clearInterval(id); }, []);
  const d = today();
  const list = M.tasksOn(d);
  const open = list.filter((t) => !t._done);
  const done = list.filter((t) => t._done);
  const late = M.overdue();
  const linked = M.taskLinkedHabitIds();
  const habits = M.habits().filter((h) => M.isScheduled(h, d) && !linked.has(h.id));
  const habitsDone = habits.filter((h) => M.successOn(h, d)).length;
  const stale = M.staleFollowups();
  const now = nowHM();
  const name = M.settings().name || '';

  // خط اليوم: المهام بوقت + أوقات الصلاة + الحين
  // المنجز يبقى مكانه مشطوب
  const timed = list.filter((t) => t.time);
  const untimed = [...list.filter((t) => !t.time)].sort((a, b) => (a._done ? 1 : 0) - (b._done ? 1 : 0));
  const rows = [
    ...timed.map((t) => ({ k: 't' + t.id, time: t.time, t })),
    ...prayerList(d).map((p) => ({ k: 'p' + p.key, time: p.time, p })),
    { k: 'now', time: now, now: true },
  ].sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : a.now ? -1 : 0));
  const inboxNew = S.items(M.F.inbox).filter((x) => x.status === 'new').length;
  const missingN = M.missingDays(false).reduce((n, x) => n + x.habits.length + (x.weigh ? 1 : 0), 0);

  return (
    <div>
      <div class="eyebrow">
        <span>{DAY_NAMES[dow(d)]}</span>
        <span class="pill-date num">{gregLabel(d, true)}</span>
        <span class="hijri num">{hijriLabel(d)}</span>
      </div>
      <h1 class="hero">{greet()}{name ? ` يا ${name}` : ''}</h1>

      <RenewBanner />

      {missingN > 0 && (
        <a class="renew card" href="#/missing">
          <div class="renew-txt"><Icon name="review" size={20} /><div><b>عندك <span class="num">{missingN}</span> ناقص من الأيام اللي فاتت</b><div class="tiny muted">عادات أو وزن ما سجلتها. تعبيها بدقيقة</div></div></div>
          <span class="btn dark sm">عبّها</span>
        </a>
      )}

      <div class="grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))' }}>
        <div class="stat"><div class="v num">{open.length}</div><div class="k">باقي اليوم</div></div>
        <div class="stat"><div class="v num" style={{ color: late.length ? 'var(--red)' : undefined }}>{late.length}</div><div class="k">متأخر</div></div>
        <div class="stat"><div class="v num">{habitsDone}<span class="muted" style={{ fontSize: 18 }}>/{habits.length}</span></div><div class="k">عادات اليوم</div></div>
      </div>

      {late.length > 0 && (
        <Section title="متأخر" count={late.length}>
          <TaskList list={late} overdue />
        </Section>
      )}

      <Section title="خط اليوم" count={open.length} action={<button class="btn sm" onClick={() => openQuickAdd()}><Icon name="plus" size={16} />مهمة</button>}>
        <div class="timeline">
          {rows.map((r) =>
            r.now ? (
              <div class="tl-now" key="now"><span class="num">{hm12(now)}</span><span class="ln" /></div>
            ) : r.p ? (
              <div class="tl-prayer" key={r.k} style={{ opacity: r.time < now ? 0.5 : 1 }}><b>{r.p.name}</b><span class="num">{hm12(r.p.time)}</span><span class="ln" /></div>
            ) : (
              <div class="tl-item" key={r.k}><TaskItem t={r.t} /></div>
            ),
          )}
        </div>
        {untimed.length > 0 && <div style={{ marginTop: 12 }}><div class="small muted" style={{ marginBottom: 8 }}>بدون وقت</div><TaskList list={untimed} /></div>}
        {!list.length && <div style={{ marginTop: 10 }}><Empty>ما فيه مهام اليوم. اضغط + وأضف</Empty></div>}
        {!open.length && done.length > 0 && <div class="small muted" style={{ marginTop: 10 }}>خلصت كل مهام اليوم. عافية عليك 👏</div>}
      </Section>

      {habits.length > 0 && (
        <Section title="عادات اليوم" count={`${habitsDone}/${habits.length}`} action={<a class="btn sm ghost" href="#/habits">الكل</a>}>
          <div class="grid two">{habits.map((h) => <HabitRow key={h.id} h={h} date={d} />)}</div>
        </Section>
      )}

      {stale.length > 0 && (
        <Section title="متابعات تنتظرها" count={stale.length} action={<a class="btn sm ghost" href="#/followups">الكل</a>}>
          <div class="stack">
            {stale.map((f) => (
              <a class="task" href="#/followups">
                <Icon name="followups" size={20} />
                <div class="body"><div class="title"><b>{f.person}</b> · {f.subject}</div><div class="meta"><span class="tag red">من {diffDays(d, f.since)} يوم</span></div></div>
              </a>
            ))}
          </div>
        </Section>
      )}


      {inboxNew > 0 && (
        <a class="card row" href="#/inbox" style={{ marginTop: 26 }}>
          <Icon name="inbox" /><span>عندك <b class="num">{inboxNew}</b> في الوارد تحتاج فرز</span><span class="spacer" /><Icon name="chevL" />
        </a>
      )}
    </div>
  );
}

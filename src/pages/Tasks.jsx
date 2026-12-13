import { useState } from 'preact/hooks';
import * as M from '../lib/model.js';
import { today, addDays, weekDays } from '../lib/dates.js';
import { useStore, Chips, Section } from '../components/ui.jsx';
import { TaskList, openNewTask } from '../components/tasks.jsx';
import Icon from '../components/Icon.jsx';

const norm = (s) => (s || '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase();

export default function Tasks() {
  useStore();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('open');
  const [when, setWhen] = useState('all');
  const [prio, setPrio] = useState('all');
  const [proj, setProj] = useState('all');
  const t0 = today();
  const wk = weekDays(t0);

  let list = M.tasks().filter((t) => !M.isRecurring(t)).map((t) => ({ ...t, _date: t.date }));
  if (status !== 'all') list = list.filter((t) => t.status === status);
  if (prio !== 'all') list = list.filter((t) => t.priority === prio);
  if (proj !== 'all') list = list.filter((t) => (proj === 'none' ? !t.projectId : t.projectId === proj));
  if (when === 'today') list = list.filter((t) => t.date === t0);
  if (when === 'week') list = list.filter((t) => t.date >= wk[0] && t.date <= wk[6]);
  if (when === 'late') list = list.filter((t) => t.status === 'open' && t.date && t.date < t0);
  if (when === 'later') list = list.filter((t) => t.date && t.date > wk[6]);
  if (when === 'nodate') list = list.filter((t) => !t.date);
  if (q.trim()) { const n = norm(q); list = list.filter((t) => norm(t.title + ' ' + t.note + ' ' + t.person).includes(n)); }
  list.sort((a, b) => (status === 'done' ? ((b.completedAt || '') > (a.completedAt || '') ? 1 : -1) : (a.date || '9') < (b.date || '9') ? -1 : (a.date || '9') > (b.date || '9') ? 1 : M.byTime(a, b)));
  const recurring = M.tasks().filter(M.isRecurring);

  return (
    <div>
      <div class="row"><h1 style={{ flex: 1 }}>المهام</h1><button class="btn dark sm" onClick={() => openNewTask()}><Icon name="plus" size={16} />جديدة</button></div>
      <div class="search" style={{ marginBottom: 12 }}><Icon name="search" size={18} /><input class="input" placeholder="ابحث في المهام..." value={q} onInput={(e) => setQ(e.currentTarget.value)} /></div>
      <div class="stack" style={{ gap: 8 }}>
        <Chips value={status} onChange={setStatus} options={[['open', 'مفتوحة'], ['done', 'منجزة'], ['postponed', 'مؤجلة'], ['all', 'الكل']]} />
        <Chips value={when} onChange={setWhen} options={[['all', 'كل التواريخ'], ['today', 'اليوم'], ['week', 'هالأسبوع'], ['late', 'متأخرة'], ['later', 'بعدين'], ['nodate', 'بدون تاريخ']]} />
        <Chips value={prio} onChange={setPrio} options={[['all', 'كل الأولويات'], ['urgent', 'عاجل'], ['important', 'مهم'], ['normal', 'عادي']]} />
        <Chips value={proj} onChange={setProj} options={[['all', 'كل المشاريع'], ...M.projects().map((p) => [p.id, p.name, p.color]), ['none', 'بدون مشروع']]} />
      </div>
      <Section title="النتائج" count={list.length}>
        <TaskList list={list} showDate empty="ما فيه مهام بهالفلتر" />
      </Section>
      {recurring.length > 0 && (
        <Section title="المهام المتكررة" count={recurring.length}>
          <TaskList list={recurring.map((t) => ({ ...t, _date: today(), _done: M.isDoneOn(t, today()) }))} />
        </Section>
      )}
    </div>
  );
}

import { useState } from 'preact/hooks';
import * as M from '../lib/model.js';
import * as S from '../lib/store.js';
import { today, addDays, gregLabel, dow, weekStart } from '../lib/dates.js';
import { parseSentence } from '../lib/parse.js';
import { useStore, Empty, openSheet, toast, Seg } from '../components/ui.jsx';
import { TaskEditor } from '../components/tasks.jsx';
import { ProjectEditor, newProject } from './Projects.jsx';
import { GoalEditor } from './Goals.jsx';
import { openNote } from './Notes.jsx';
import { openEventEditor } from './Calendar.jsx';
import Icon from '../components/Icon.jsx';

const OUT = { task: 'مهمة', event: 'موعد', note: 'ملاحظة', project: 'مشروع', goal: 'هدف', archived: 'أرشفة', skipped: 'الأسبوع الجاي' };

export default function Inbox() {
  useStore();
  const [view, setView] = useState('sort');
  const all = S.items(M.F.inbox);
  const t0 = today();
  const fresh = all.filter((x) => x.status === 'new' && (!x.snoozeUntil || x.snoozeUntil <= t0)).sort((a, b) => (a.capturedAt < b.capturedAt ? -1 : 1));
  const snoozed = all.filter((x) => x.status === 'new' && x.snoozeUntil && x.snoozeUntil > t0);
  const sorted = all.filter((x) => x.status === 'sorted').sort((a, b) => ((b.updatedAt || '') > (a.updatedAt || '') ? 1 : -1)).slice(0, 50);
  const cur = fresh[0];
  const mark = (it, outcome, extra = {}) => S.patch(M.F.inbox, it.id, { status: 'sorted', outcome, sortedAt: new Date().toISOString(), ...extra });
  const isThu = dow(t0) === 4;

  const act = (kind) => {
    const it = cur;
    if (kind === 'task') { const p = parseSentence(it.text); openSheet(<TaskEditor isNew task={M.newTask({ title: p.title, date: p.date, time: p.time, area: p.area, projectId: p.projectId, priority: p.priority })} />); mark(it, 'task'); }
    if (kind === 'event') { openEventEditor({ title: it.text }); mark(it, 'event'); }
    if (kind === 'note') { openNote({ title: it.text.split('\n')[0].slice(0, 60), body: it.text }); mark(it, 'note'); }
    if (kind === 'project') { openSheet(<ProjectEditor isNew p={{ ...newProject(), name: it.text.slice(0, 40) }} />); mark(it, 'project'); }
    if (kind === 'goal') { openSheet(<GoalEditor isNew g={{ id: S.uid('g'), title: it.text, due: '', description: '', taskIds: [], habitIds: [] }} />); mark(it, 'goal'); }
    if (kind === 'archived') { mark(it, 'archived'); toast('انأرشف', { label: 'تراجع', fn: () => S.patch(M.F.inbox, it.id, { status: 'new', outcome: null }) }); }
    if (kind === 'skipped') { S.patch(M.F.inbox, it.id, { snoozeUntil: addDays(weekStart(t0), 7) }); toast('يرجع لك الأسبوع الجاي'); }
  };

  return (
    <div>
      <h1>الوارد</h1>
      {isThu && fresh.length > 0 && <div class="card" style={{ background: 'var(--highlight)', color: '#222', marginBottom: 14 }}>اليوم خميس. وقت الفرز 👇</div>}
      <Seg value={view} onChange={setView} options={[['sort', `فرز ${fresh.length}`], ['done', 'المفروز']]} />
      <div style={{ height: 16 }} />
      {view === 'sort' && (cur ? (
        <div class="fade-in" key={cur.id}>
          <div class="card" style={{ padding: 22 }}>
            <div class="tiny muted" style={{ marginBottom: 8 }}>التُقطت {gregLabel(cur.capturedAt.slice(0, 10))} · باقي <span class="num">{fresh.length}</span></div>
            <div style={{ fontSize: 20, fontWeight: 500, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{cur.text}</div>
          </div>
          <div class="small muted" style={{ margin: '16px 0 8px' }}>وش يصير له؟</div>
          <div class="tiles">
            {[['task', 'tasks'], ['event', 'calendar'], ['note', 'notes'], ['project', 'projects'], ['goal', 'goals'], ['archived', 'archive'], ['skipped', 'skip']].map(([k, ic]) => (
              <button class="tile" style={{ cursor: 'pointer', minHeight: 84, alignItems: 'flex-start', font: 'inherit', textAlign: 'start' }} onClick={() => act(k)}>
                <span class="ic"><Icon name={ic} size={20} /></span><b>{OUT[k]}</b>
              </button>
            ))}
            <button class="tile" style={{ cursor: 'pointer', minHeight: 84, alignItems: 'flex-start', font: 'inherit', textAlign: 'start' }} onClick={() => { if (confirm('تحذفها نهائياً؟')) S.remove(M.F.inbox, cur.id); }}>
              <span class="ic"><Icon name="trash" size={20} /></span><b>حذف</b>
            </button>
          </div>
        </div>
      ) : <Empty>الوارد فاضي. ما شاء الله 👌{snoozed.length ? ` (${snoozed.length} مؤجلة للأسبوع الجاي)` : ''}</Empty>)}
      {view === 'done' && (sorted.length ? (
        <div class="stack">{sorted.map((x) => (
          <div class="task"><div class="body"><div class="title">{x.text}</div><div class="meta"><span class="tag">{OUT[x.outcome] || x.outcome}</span></div></div>
            <button class="btn sm ghost" onClick={() => S.patch(M.F.inbox, x.id, { status: 'new', outcome: null })}>رجّعها</button></div>
        ))}</div>
      ) : <Empty>ما فيه شي</Empty>)}
    </div>
  );
}

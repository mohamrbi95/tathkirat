import { useEffect, useState } from 'preact/hooks';
import * as N from './lib/notify.js';
import { missingReminder } from './pages/Calendar.jsx';
import * as S from './lib/store.js';
import * as M from './lib/model.js';
import Icon from './components/Icon.jsx';
import { Layers, useStore } from './components/ui.jsx';
import { openQuickAdd } from './components/tasks.jsx';
import { applyTheme } from './lib/theme.js';

import Today from './pages/Today.jsx';
import Missing from './pages/Missing.jsx';
import Week from './pages/Week.jsx';
import Tasks from './pages/Tasks.jsx';
import Followups from './pages/Followups.jsx';
import Projects, { ProjectPage } from './pages/Projects.jsx';
import Habits from './pages/Habits.jsx';
import Metrics from './pages/Metrics.jsx';
import Weights from './pages/Weights.jsx';
import Goals from './pages/Goals.jsx';
import Learning from './pages/Learning.jsx';
import Notebook from './pages/Notebook.jsx';
import Notes from './pages/Notes.jsx';
import Capture from './pages/Capture.jsx';
import Inbox from './pages/Inbox.jsx';
import Review from './pages/Review.jsx';
import Settings from './pages/Settings.jsx';
import More from './pages/More.jsx';
import Setup from './pages/Setup.jsx';

export const ROUTES = {
  today: { title: 'اليوم', icon: 'today', C: Today },
  missing: { title: 'الناقص', icon: 'review', C: Missing },
  week: { title: 'الأسبوع', icon: 'week', C: Week },
  tasks: { title: 'المهام', icon: 'tasks', C: Tasks },
  followups: { title: 'المتابعات', icon: 'followups', C: Followups },
  projects: { title: 'المشاريع', icon: 'projects', C: Projects },
  project: { title: 'مشروع', icon: 'projects', C: ProjectPage, hidden: true },
  habits: { title: 'العادات', icon: 'habits', C: Habits },
  weights: { title: 'الأوزان', icon: 'scale', C: Weights },
  metrics: { title: 'المؤشرات', icon: 'metrics', C: Metrics },
  goals: { title: 'الأهداف', icon: 'goals', C: Goals },
  calendar: { title: 'الأسبوع', icon: 'week', C: Week, hidden: true },
  learning: { title: 'التعلم', icon: 'learning', C: Learning },
  notebook: { title: 'دفتر التعلم', icon: 'notebook', C: Notebook },
  notes: { title: 'الملاحظات', icon: 'notes', C: Notes },
  capture: { title: 'التقاط سريع', icon: 'capture', C: Capture },
  inbox: { title: 'الوارد', icon: 'inbox', C: Inbox },
  review: { title: 'المراجعة الأسبوعية', icon: 'review', C: Review },
  settings: { title: 'الإعدادات', icon: 'settings', C: Settings },
  more: { title: 'المزيد', icon: 'more', C: More, hidden: true },
};
const SIDE_GROUPS = [
  ['', ['today', 'missing', 'week', 'tasks', 'followups']],
  ['المشاريع والأهداف', ['projects', 'goals']],
  ['أنا', ['habits', 'weights', 'metrics', 'learning', 'notebook']],
  ['الأفكار', ['capture', 'inbox', 'notes', 'review']],
  ['', ['settings']],
];
const DOCK = ['today', 'week', 'projects', 'habits', 'more'];

const parseHash = () => {
  const h = location.hash.replace(/^#\/?/, '');
  const [name, ...rest] = h.split('/');
  return { name: ROUTES[name] ? name : 'today', arg: decodeURIComponent(rest.join('/') || '') };
};
export { go } from './lib/nav.js';

function SyncButton() {
  useStore();
  const st = S.getStatus();
  if (S.isLocal()) return <span class="sync" title="نسخة تجريبية محلية"><span class="dot" style={{ background: 'var(--highlight)' }} />محلي</span>;
  const label = st.state === 'syncing' ? 'يحدّث...' : st.state === 'offline' ? `بدون نت${st.pending ? ` · ${st.pending} معلّق` : ''}` : st.state === 'error' ? 'خطأ بالمزامنة' : st.pending ? `${st.pending} معلّق` : 'محدّث';
  return (
    <button class={'sync ' + st.state} onClick={() => S.refresh()} title={st.error || 'تحديث'}>
      {st.state === 'syncing' ? <Icon name="sync" size={15} /> : st.state === 'offline' ? <Icon name="wifiOff" size={15} /> : <span class="dot" />}
      {label}
    </button>
  );
}

export function Logo({ size = 42 }) {
  return <div class="logo" style={{ width: size, height: size }}>ت.</div>;
}

export default function App() {
  const [route, setRoute] = useState(parseHash());
  const [ready, setReady] = useState(!!S.getConfig());
  useStore();
  useEffect(() => {
    const on = () => { setRoute(parseHash()); window.scrollTo({ top: 0 }); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  useEffect(() => { if (ready) S.ensure([...M.CORE, ...M.recentHabitLogPaths(6), ...M.metricLogPaths()]); }, [ready]);
  useEffect(() => { applyTheme(); });
  useEffect(() => { if (ready) N.start(() => (missingReminder().on ? missingReminder().time : null)); }, [ready]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest('input,textarea,select,[contenteditable]')) return;
      if (e.key === 'n' || e.key === 'ى') { e.preventDefault(); openQuickAdd(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!ready) return <><Setup onDone={() => setReady(true)} /><Layers /></>;

  const R = ROUTES[route.name];
  const inboxNew = S.items(M.F.inbox).filter((x) => x.status === 'new').length;
  const overdueN = M.overdue().length;
  const missingN = M.missingCount();
  const active = (k) => route.name === k || (k === 'projects' && route.name === 'project') || (k === 'more' && !DOCK.includes(route.name) && route.name !== 'project');
  const counts = { inbox: inboxNew, today: overdueN, missing: missingN };

  return (
    <div class="app">
      <aside class="side">
        <div class="brand"><Logo />تذكيراتي</div>
        {SIDE_GROUPS.map(([label, keys]) => (
          <>
            {label ? <div class="sep">{label}</div> : <div style={{ height: 8 }} />}
            {keys.map((k) => (
              <a href={'#/' + k} class={active(k) ? 'on' : ''}>
                <Icon name={ROUTES[k].icon} size={19} />{ROUTES[k].title}
                {counts[k] > 0 && <span class="count num">{counts[k]}</span>}
              </a>
            ))}
          </>
        ))}
      </aside>
      <main class="main">
        <div class="topbar">
          <a href="#/today" class="brand-m"><Logo size={36} /></a>
          <div class="spacer" />
          <SyncButton />
          <a class="icon-btn" href="#/capture" aria-label="التقاط سريع"><Icon name="mic" size={20} /></a>
        </div>
        <div class="page" key={route.name + route.arg}><R.C arg={route.arg} /></div>
      </main>
      <nav class="dock">
        {DOCK.map((k) => (
          <a href={'#/' + k} class={active(k) ? 'on' : ''}>
            <Icon name={ROUTES[k].icon} size={21} />
            <span>{ROUTES[k].title}</span>
          </a>
        ))}
      </nav>
      <button class="fab" onClick={() => openQuickAdd()} aria-label="إضافة"><Icon name="plus" size={26} stroke={2.2} /></button>
      <Layers />
    </div>
  );
}

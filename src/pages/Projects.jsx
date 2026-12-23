import { useState } from 'preact/hooks';
import * as M from '../lib/model.js';
import { today } from '../lib/dates.js';
import * as S from '../lib/store.js';
import { PROJECT_COLORS } from '../lib/seed.js';
import { useStore, Section, Empty, openSheet, closeSheet, SheetHead, Field, Seg, Switch, toast, Progress } from '../components/ui.jsx';
import { TaskList, openNewTask } from '../components/tasks.jsx';
import { FollowupItem, openNewFollowup } from './Followups.jsx';
import { openNote, NoteCard } from './Notes.jsx';
import Icon from '../components/Icon.jsx';
import { go } from '../lib/nav.js';

export function ProjectEditor({ p: init, isNew }) {
  const [p, setP] = useState({ ...init, keywordsText: (init.keywords || []).join('، ') });
  const set = (k, v) => setP((x) => ({ ...x, [k]: v }));
  const save = () => {
    if (!p.name.trim()) return;
    const { keywordsText, ...rest } = p;
    S.upsert(M.F.projects, { ...rest, name: p.name.trim(), keywords: keywordsText.split(/[,،\n]/).map((x) => x.trim()).filter(Boolean) });
    closeSheet(); toast('انحفظ المشروع');
  };
  return (
    <div>
      <SheetHead title={isNew ? 'مشروع جديد' : 'تعديل المشروع'} />
      <div class="form-grid">
        <Field label="الاسم" full><input class="input big" value={p.name} onInput={(e) => set('name', e.currentTarget.value)} autoFocus={isNew} /></Field>
        <Field label="النوع" full><Seg value={p.area} onChange={(v) => set('area', v)} options={[['work', 'شغل'], ['personal', 'شخصي']]} /></Field>
        <Field label="اللون" full>
          <div class="row wrap">
            {PROJECT_COLORS.map((c) => <button class="icon-btn" onClick={() => set('color', c)} style={{ background: c, outline: p.color === c ? '3px solid var(--ink)' : 'none', outlineOffset: 2 }} aria-label={c} />)}
          </div>
        </Field>
        <Field label="كلمات تدل عليه (افصل بفاصلة)" full><input class="input" value={p.keywordsText} onInput={(e) => set('keywordsText', e.currentTarget.value)} placeholder="مثلاً: عميل، تقرير" /></Field>
        <Field label="ملاحظات" full><textarea class="input" value={p.notes} onInput={(e) => set('notes', e.currentTarget.value)} /></Field>
        {!isNew && <div class="full"><Switch label="مؤرشف" checked={p.archived} onChange={(v) => set('archived', v)} /></div>}
        <button class="btn dark full" onClick={save}>حفظ</button>
      </div>
    </div>
  );
}
export const newProject = () => ({ id: S.uid('p-'), name: '', color: PROJECT_COLORS[M.projects(true).length % PROJECT_COLORS.length], area: 'work', keywords: [], notes: '', archived: false });

export default function Projects() {
  useStore();
  const [showArch, setShowArch] = useState(false);
  const all = M.projects(true).filter((p) => showArch || !p.archived);
  const tasks = M.tasks();
  const card = (p) => {
    const mine = tasks.filter((t) => t.projectId === p.id && !M.isRecurring(t));
    const open = mine.filter((t) => t.status === 'open').length;
    const done = mine.filter((t) => t.status === 'done').length;
    const fu = M.followups().filter((f) => f.projectId === p.id && f.status !== 'done').length;
    return (
      <a class="tile" href={'#/project/' + p.id} style={{ opacity: p.archived ? 0.5 : 1 }}>
        <div class="row"><span class="ic" style={{ background: p.color, color: '#fff', fontWeight: 700 }}>{p.name.replace(/^ال/, '')[0]}</span><span class="spacer" /><span class="tag">{p.area === 'work' ? 'شغل' : 'شخصي'}</span></div>
        <b>{p.name}</b>
        <span class="num">{open} مفتوحة · {done} منجزة{fu ? ` · ${fu} متابعة` : ''}</span>
        <Progress value={mine.length ? done / mine.length : 0} />
      </a>
    );
  };
  return (
    <div>
      <div class="row"><h1 style={{ flex: 1 }}>المشاريع</h1><button class="btn dark sm" onClick={() => openSheet(<ProjectEditor p={newProject()} isNew />)}><Icon name="plus" size={16} />مشروع</button></div>
      <Section title="الشغل"><div class="tiles">{all.filter((p) => p.area === 'work').map(card)}</div></Section>
      <Section title="الشخصي"><div class="tiles">{all.filter((p) => p.area !== 'work').map(card)}</div></Section>
      <button class="btn ghost sm" style={{ marginTop: 16 }} onClick={() => setShowArch(!showArch)}><Icon name="archive" size={16} />{showArch ? 'خبّ المؤرشفة' : 'اعرض المؤرشفة'}</button>
    </div>
  );
}

export function ProjectPage({ arg }) {
  useStore();
  const [tab, setTab] = useState('open');
  const p = M.projectById(arg);
  if (!p) return <Empty>المشروع مو موجود. <a href="#/projects">ارجع للمشاريع</a></Empty>;
  const ts = M.tasks().filter((t) => t.projectId === p.id);
  const open = ts.filter((t) => (t.status !== 'done' && t.status !== 'missed') || M.isRecurring(t)).map((t) => (M.isRecurring(t) ? M.onDay(t, today()) : { ...t, _date: t.date })).sort((a, b) => ((a.date || '9') < (b.date || '9') ? -1 : 1));
  const done = ts.filter((t) => t.status === 'done' && !M.isRecurring(t)).sort((a, b) => ((b.completedAt || '') > (a.completedAt || '') ? 1 : -1));
  const fus = M.followups().filter((f) => f.projectId === p.id);
  const notes = S.items(M.F.notes).filter((n) => n.projectId === p.id);
  return (
    <div>
      <button class="btn ghost sm" onClick={() => go('projects')}><Icon name="chevR" size={16} />المشاريع</button>
      <div class="row" style={{ marginTop: 8 }}>
        <span class="dot" style={{ width: 16, height: 16, background: p.color }} />
        <h1 style={{ flex: 1, margin: 0 }}>{p.name}</h1>
        <button class="icon-btn" onClick={() => openSheet(<ProjectEditor p={p} />)} aria-label="تعديل"><Icon name="edit" /></button>
      </div>
      {p.notes && <p class="muted">{p.notes}</p>}
      <div style={{ margin: '16px 0' }}>
        <Seg value={tab} onChange={setTab} options={[['open', `مفتوحة ${open.length}`], ['done', `منجزة ${done.length}`], ['fu', `متابعات ${fus.length}`], ['notes', `ملاحظات ${notes.length}`]]} />
      </div>
      <div class="fade-in" key={tab}>
        {tab === 'open' && <><TaskList list={open} showDate empty="ما فيه مهام مفتوحة" /><button class="btn sm" style={{ marginTop: 12 }} onClick={() => openNewTask({ projectId: p.id, area: p.area })}><Icon name="plus" size={16} />مهمة</button></>}
        {tab === 'done' && <TaskList list={done.map((t) => ({ ...t, _date: t.date }))} showDate empty="ما انجز شي للحين" />}
        {tab === 'fu' && <><div class="stack">{fus.map((f) => <FollowupItem f={f} />)}</div>{!fus.length && <Empty>ما فيه متابعات</Empty>}<button class="btn sm" style={{ marginTop: 12 }} onClick={() => openNewFollowup({ projectId: p.id })}><Icon name="plus" size={16} />متابعة</button></>}
        {tab === 'notes' && <><div class="grid two">{notes.map((n) => <NoteCard n={n} />)}</div>{!notes.length && <Empty>ما فيه ملاحظات</Empty>}<button class="btn sm" style={{ marginTop: 12 }} onClick={() => openNote({ projectId: p.id })}><Icon name="plus" size={16} />ملاحظة</button></>}
      </div>
    </div>
  );
}

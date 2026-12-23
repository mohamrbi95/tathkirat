import { useState, useEffect, useRef } from 'preact/hooks';
import * as S from '../lib/store.js';
import * as M from '../lib/model.js';
import { hm12, relLabel, today, DAY_SHORT, DAY_NAMES, gregLabel, dow, addDays, nowHM, hmToMin, minToHm } from '../lib/dates.js';
import { parseSentence } from '../lib/parse.js';
import Icon from './Icon.jsx';
import { openSheet, closeSheet, SheetHead, Seg, Field, Switch, toast, Chips } from './ui.jsx';

export const PRIO = { urgent: 'عاجل', important: 'مهم', normal: 'عادي' };
export const AREA = { work: 'شغل', personal: 'شخصي' };
export const REPEAT = { none: 'بدون', daily: 'يومي', weekly: 'أسبوعي', monthly: 'شهري' };

export function ProjectTag({ id }) {
  const p = M.projectById(id);
  if (!p) return null;
  return <span class="tag"><span class="dot" style={{ background: p.color }} />{p.name}</span>;
}

export function TaskItem({ t, showDate, overdue }) {
  const p = M.projectById(t.projectId);
  const done = t._done ?? t.status === 'done';
  const missed = t._missed ?? t.status === 'missed';
  // المتكررة: الأزرار تطلع في يومها بس
  const live = !done && (!M.isRecurring(t) || (!!t._date && M.occursOn(t, t._date)));
  const subDone = (t.subtasks || []).filter((s) => s.done).length;
  const onToggle = () => {
    M.toggleTask(t);
    if (!done) toast('تم الإنجاز ✓', { label: 'تراجع', fn: () => M.toggleTask({ ...M.tasks().find((x) => x.id === t.id), _date: t._date }) });
  };
  const onMiss = () => {
    M.toggleMissed(t);
    if (!missed) toast('انسجلت: ما سويتها', { label: 'تراجع', fn: () => M.toggleMissed(t) });
  };
  return (
    <div class={'task fade-in' + (done ? ' done' : '') + (missed ? ' missed' : '') + (overdue ? ' overdue' : '')}>
      {p && <span class="bar" style={{ background: p.color }} />}
      <button class={`check p-${t.priority}` + (done ? ' on' : '')} onClick={onToggle} aria-label="إنجاز">
        <span><Icon name="check" size={15} stroke={2.4} /></span>
      </button>
      <div class="body" onClick={() => openTask(t)}>
        <div class="title">{t.title}</div>
        <div class="meta">
          {(showDate || overdue) && t._date && <span class={overdue ? 'tag red' : 'tag'}>{relLabel(t._date)}</span>}
          {t.time && <span class="num">{hm12(t.time)}</span>}
          {p && <ProjectTag id={t.projectId} />}
          {t.priority !== 'normal' && <span class={t.priority === 'urgent' ? 'tag red' : 'tag hl'}>{PRIO[t.priority]}</span>}
          {!t.mine && <span class="tag"><Icon name="user" size={12} />{t.person || 'مو حقتي'}</span>}
          {M.isRecurring(t) && <Icon name="repeat" size={13} />}
          {t.alarm && <Icon name="bell" size={13} />}
          {t.subtasks && t.subtasks.length > 0 && <span class="num">{subDone}/{t.subtasks.length}</span>}
          {t.source === 'chat' && <span class="tiny">من المحادثة</span>}
          {missed && <span class="tag red">ما سويتها</span>}
        </div>
      </div>
      {live && !missed && (
        <button class="check later" onClick={() => openPostpone(t)} aria-label="أجّلها" title="أجّلها">
          <span><Icon name="clock" size={15} stroke={2} /></span>
        </button>
      )}
      {live && (
        <button class={'check cross' + (missed ? ' on' : '')} onClick={onMiss} aria-label="ما سويتها" title="ما سويتها">
          <span><Icon name="close" size={14} stroke={2.4} /></span>
        </button>
      )}
    </div>
  );
}

export function TaskList({ list, showDate, overdue, empty }) {
  if (!list.length) return empty ? <div class="empty">{empty}</div> : null;
  return <div class="stack">{list.map((t) => <TaskItem key={t.id + (t._date || '')} t={t} showDate={showDate} overdue={overdue} />)}</div>;
}

// ===== التأجيل =====
const whenLabel = (d, time) => {
  const rel = relLabel(d);
  return rel + (time ? ' ' + hm12(time) : '');
};
function PostponeSheet({ t }) {
  const now = nowHM(), t0 = today();
  const cur = { date: t._date || t.date || t0, time: t.time || null };
  // الساعات تنحسب من وقت المهمة، وإذا فات تنحسب من الحين
  const future = cur.time && (cur.date > t0 || (cur.date === t0 && cur.time > now));
  const base = future ? cur : { date: t0, time: minToHm(Math.min(1439, Math.ceil(hmToMin(now) / 5) * 5)) };
  const plus = (h) => { const m = hmToMin(base.time) + h * 60; return { date: addDays(base.date, Math.floor(m / 1440)), time: minToHm(m) }; };
  const opts = [
    ['بعد ساعة', plus(1)], ['بعد 3 ساعات', plus(3)],
    ['بكرة', { date: addDays(t0, 1), time: cur.time }], ['بعد بكرة', { date: addDays(t0, 2), time: cur.time }],
    ['الأسبوع الجاي', { date: addDays(t0, 7), time: cur.time }],
  ].filter(([, o]) => o.date !== cur.date || o.time !== cur.time);
  const [date, setDate] = useState(addDays(t0, 1));
  const [time, setTime] = useState(cur.time || '');
  const go = (o) => {
    if (!o.date) return;
    if (o.date === cur.date && !o.time) { toast('حدد الوقت'); return; }
    if (o.date === cur.date && o.time === cur.time) { toast('هذا نفس وقتها الحين'); return; }
    if (o.date < t0 || (o.date === t0 && o.time && o.time <= now)) { toast('الوقت هذا فات'); return; }
    const res = M.postpone(t, o.date, o.time || null);
    const sync = () => window.dispatchEvent(new Event('tk-alarms'));
    closeSheet(); sync();
    toast(res.exists ? `${t.title} موجودة أصلاً ${whenLabel(o.date, o.time)}` : `تأجلت: ${whenLabel(o.date, o.time)}`, { label: 'تراجع', fn: () => { res.undo(); sync(); } });
  };
  return (
    <div>
      <SheetHead title="أجّلها لمتى؟" />
      <div class="small muted" style={{ marginBottom: 12 }}>{t.title}{M.isRecurring(t) && ' · يتأجل هذا اليوم بس، والتكرار يبقى مثل ما هو'}</div>
      <div class="stack">
        {opts.map(([label, o]) => (
          <button class="btn later-opt" onClick={() => go(o)}><b>{label}</b><span class="muted small num">{DAY_NAMES[dow(o.date)]} {gregLabel(o.date)}{o.time ? ' · ' + hm12(o.time) : ''}</span></button>
        ))}
      </div>
      <h3 style={{ margin: '18px 0 8px' }}>أو حدد بنفسك</h3>
      <div class="form-grid">
        <Field label="التاريخ"><input class="input num" type="date" min={t0} value={date} onInput={(e) => setDate(e.currentTarget.value)} /></Field>
        <Field label="الوقت"><input class="input num" type="time" value={time} onInput={(e) => setTime(e.currentTarget.value)} /></Field>
        <button class="btn dark full" onClick={() => go({ date, time })}>أجّلها</button>
      </div>
    </div>
  );
}
export const openPostpone = (t) => openSheet(<PostponeSheet t={t} />);

export const openTask = (t) => openSheet(<TaskEditor task={M.tasks().find((x) => x.id === t.id) || t} />);
export const openNewTask = (fields) => openSheet(<TaskEditor task={M.newTask(fields)} isNew />);

export function TaskEditor({ task, isNew }) {
  const [t, setT] = useState({ ...task, subtasks: task.subtasks || [], repeat: task.repeat || { type: 'none' } });
  const [sub, setSub] = useState('');
  const set = (k, v) => setT((x) => ({ ...x, [k]: v }));
  const projects = M.projects();
  const save = () => {
    if (!t.title.trim()) return;
    const clean = { ...t, title: t.title.trim() };
    if (!clean.projectId) clean.projectId = M.classify(clean.title);
    if (clean.area === 'work' && !clean.time && isNew) clean.time = M.settings().workDefaultTime || '10:00';
    M.saveTask(clean);
    closeSheet();
    toast(isNew ? 'انضافت المهمة' : 'انحفظ التعديل');
  };
  const del = () => {
    if (!confirm('تحذف المهمة؟')) return;
    const copy = M.tasks().find((x) => x.id === t.id);
    S.remove(M.F.tasks, t.id);
    closeSheet();
    toast('انحذفت', copy ? { label: 'تراجع', fn: () => S.upsert(M.F.tasks, copy) } : null);
  };
  const toggleDay = (d) => {
    const days = new Set(t.repeat.days || []);
    days.has(d) ? days.delete(d) : days.add(d);
    set('repeat', { ...t.repeat, days: [...days].sort() });
  };
  return (
    <div>
      <SheetHead title={isNew ? 'مهمة جديدة' : 'تعديل المهمة'}>
        {!isNew && <button class="icon-btn" onClick={del} aria-label="حذف"><Icon name="trash" /></button>}
      </SheetHead>
      <div class="form-grid">
        <Field label="العنوان" full>
          <input class="input big" value={t.title} onInput={(e) => set('title', e.currentTarget.value)} autoFocus={isNew} onKeyDown={(e) => e.key === 'Enter' && save()} />
        </Field>
        <Field label="التاريخ"><input class="input num" type="date" value={t.date || ''} onInput={(e) => set('date', e.currentTarget.value || null)} /></Field>
        <Field label="الوقت"><input class="input num" type="time" value={t.time || ''} onInput={(e) => set('time', e.currentTarget.value || null)} /></Field>
        <Field label="النوع" full><Seg value={t.area} options={[['work', 'شغل'], ['personal', 'شخصي']]} onChange={(v) => set('area', v)} /></Field>
        <Field label="المشروع" full>
          <Chips value={t.projectId || ''} onChange={(v) => setT((x) => ({ ...x, projectId: v || null, area: v ? (M.projectById(v)?.area || x.area) : x.area }))}
            options={[['', 'بدون'], ...projects.map((p) => [p.id, p.name, p.color])]} />
        </Field>
        <Field label="الأولوية" full><Seg value={t.priority} options={[['urgent', 'عاجل'], ['important', 'مهم'], ['normal', 'عادي']]} onChange={(v) => set('priority', v)} /></Field>
        <Field label="على مين" full>
          <Seg value={t.mine ? 'me' : 'other'} options={[['me', 'حقتي'], ['other', 'مو حقتي']]} onChange={(v) => set('mine', v === 'me')} />
        </Field>
        {!t.mine && <Field label="اسم الشخص" full><input class="input" value={t.person} onInput={(e) => set('person', e.currentTarget.value)} /></Field>}
        <Field label="الحالة" full><Seg value={t.status} options={[['open', 'مفتوحة'], ['done', 'منجزة'], ['missed', 'ما سويتها'], ['postponed', 'مؤجلة']]} onChange={(v) => setT((x) => ({ ...x, status: v, completedAt: v === 'done' ? new Date().toISOString() : null }))} /></Field>
        <Field label="التكرار" full>
          <Seg value={t.repeat.type} options={Object.entries(REPEAT)} onChange={(v) => set('repeat', { type: v, days: v === 'weekly' ? (t.repeat.days?.length ? t.repeat.days : [dow(t.date || today())]) : undefined })} />
        </Field>
        {t.repeat.type === 'weekly' && (
          <div class="full chips">
            {DAY_SHORT.map((d, i) => <button type="button" class={'chip' + ((t.repeat.days || []).includes(i) ? ' on' : '')} onClick={() => toggleDay(i)}>{d}</button>)}
          </div>
        )}
        <Field label="مهام فرعية" full>
          <div class="stack">
            {t.subtasks.map((s, i) => (
              <div class="row">
                <button class={'check' + (s.done ? ' on' : '')} onClick={() => set('subtasks', t.subtasks.map((x, j) => (j === i ? { ...x, done: !x.done } : x)))}><span><Icon name="check" size={14} stroke={2.4} /></span></button>
                <input class="input" value={s.title} onInput={(e) => set('subtasks', t.subtasks.map((x, j) => (j === i ? { ...x, title: e.currentTarget.value } : x)))} />
                <button class="icon-btn" onClick={() => set('subtasks', t.subtasks.filter((_, j) => j !== i))}><Icon name="close" size={18} /></button>
              </div>
            ))}
            <div class="row">
              <input class="input" placeholder="أضف خطوة..." value={sub} onInput={(e) => setSub(e.currentTarget.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && sub.trim()) { set('subtasks', [...t.subtasks, { id: S.uid('s'), title: sub.trim(), done: false }]); setSub(''); } }} />
              <button class="btn sm" onClick={() => { if (sub.trim()) { set('subtasks', [...t.subtasks, { id: S.uid('s'), title: sub.trim(), done: false }]); setSub(''); } }}><Icon name="plus" size={16} /></button>
            </div>
          </div>
        </Field>
        <Field label="ملاحظة" full><textarea class="input" value={t.note} onInput={(e) => set('note', e.currentTarget.value)} /></Field>
        <div class="full">
          <Switch label="لها منبه" checked={t.alarm} onChange={(v) => set('alarm', v)} />
          <Switch label="في التقويم" checked={t.inCalendar} onChange={(v) => set('inCalendar', v)} />
        </div>
        {!isNew && <div class="full tiny muted">المصدر: {t.source === 'chat' ? 'المحادثة' : 'الموقع'}{t.completedAt && ` · انجزت ${gregLabel(t.completedAt.slice(0, 10))}`}</div>}
        <div class="full row"><button class="btn dark" style={{ flex: 1 }} onClick={save}>حفظ</button></div>
      </div>
    </div>
  );
}

// ===== الإضافة السريعة بجملة =====
export function QuickAdd({ initial = '', defaults = {} }) {
  const [text, setText] = useState(initial);
  const [mode, setMode] = useState('task');
  const ref = useRef();
  useEffect(() => { setTimeout(() => ref.current && ref.current.focus(), 60); }, []);
  const p = text.trim() ? parseSentence(text) : null;
  const add = () => {
    if (!text.trim()) return;
    if (mode === 'inbox') {
      S.upsert(M.F.inbox, { id: S.uid('i'), text: text.trim(), capturedAt: new Date().toISOString(), status: 'new', outcome: null });
      closeSheet(); toast('انحفظت في الوارد');
      return;
    }
    M.saveTask(M.newTask({ title: p.title, date: p.date, time: p.time, area: p.area, projectId: p.projectId, priority: p.priority, mine: p.mine, person: p.person, ...defaults }));
    closeSheet(); toast('انضافت المهمة');
  };
  const detail = () => openSheet(<TaskEditor isNew task={M.newTask({ title: p ? p.title : '', date: p?.date, time: p?.time, area: p?.area || 'personal', projectId: p?.projectId, priority: p?.priority || 'normal', mine: p ? p.mine : true, person: p?.person || '', ...defaults })} />);
  return (
    <div>
      <SheetHead title="إضافة سريعة" />
      <Seg value={mode} options={[['task', 'مهمة'], ['inbox', 'فكرة للوارد']]} onChange={setMode} />
      <div style={{ height: 12 }} />
      <textarea ref={ref} class="input big" rows={2} style={{ minHeight: 84 }} placeholder={mode === 'task' ? 'مثلاً: مراجعة العرض بكرة الساعة 11 عاجل' : 'اكتب أو تكلم بمايك الكيبورد...'}
        value={text} onInput={(e) => setText(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); add(); } }} />
      {mode === 'task' && p && (
        <div class="card fade-in" style={{ marginTop: 12 }}>
          <div class="small muted" style={{ marginBottom: 8 }}>فهمت كذا:</div>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>{p.title}</div>
          <div class="row wrap">
            <span class="tag hl">{relLabel(p.date)} · {gregLabel(p.date)}</span>
            {p.time && <span class="tag num">{hm12(p.time)}</span>}
            <span class="tag">{AREA[p.area]}</span>
            {p.projectId && <ProjectTag id={p.projectId} />}
            {p.priority !== 'normal' && <span class={p.priority === 'urgent' ? 'tag red' : 'tag hl'}>{PRIO[p.priority]}</span>}
            {!p.mine && <span class="tag">على {p.person}</span>}
          </div>
        </div>
      )}
      <div class="row" style={{ marginTop: 14 }}>
        <button class="btn dark" style={{ flex: 1 }} onClick={add} disabled={!text.trim()}>{mode === 'task' ? 'أضف' : 'احفظ'}</button>
        {mode === 'task' && <button class="btn" onClick={detail}>تفاصيل أكثر</button>}
      </div>
      {mode === 'task' && <p class="tiny muted" style={{ marginTop: 12, lineHeight: 1.8 }}>أفهم: بكرة · بعد بكرة · الليلة · أيام الأسبوع · الساعة 3 · 4 ونص · الصبح · الظهر · العصر · المغرب · الليل · بعد العشاء · عاجل · مهم · اسم المشروع</p>}
    </div>
  );
}
export const openQuickAdd = (opts = {}) => openSheet(<QuickAdd {...opts} />);

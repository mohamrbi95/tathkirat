import { useState } from 'preact/hooks';
import * as M from '../lib/model.js';
import * as S from '../lib/store.js';
import { today, diffDays, gregLabel } from '../lib/dates.js';
import { useStore, Empty, openSheet, closeSheet, SheetHead, Field, toast, Ring, Progress } from '../components/ui.jsx';
import { TaskList } from '../components/tasks.jsx';
import { HabitRow } from '../components/habits.jsx';
import Icon from '../components/Icon.jsx';

export function GoalEditor({ g: init, isNew }) {
  const [g, setG] = useState({ taskIds: [], habitIds: [], ...init });
  const set = (k, v) => setG((x) => ({ ...x, [k]: v }));
  const toggle = (k, id) => set(k, g[k].includes(id) ? g[k].filter((x) => x !== id) : [...g[k], id]);
  const openTasks = M.tasks().filter((t) => (t.status !== 'done' && t.status !== 'missed') || g.taskIds.includes(t.id));
  return (
    <div>
      <SheetHead title={isNew ? 'هدف جديد' : 'تعديل الهدف'}>
        {!isNew && <button class="icon-btn" onClick={() => { if (confirm('تحذف الهدف؟')) { S.remove(M.F.goals, g.id); closeSheet(); } }}><Icon name="trash" /></button>}
      </SheetHead>
      <div class="form-grid">
        <Field label="الهدف" full><input class="input big" value={g.title} onInput={(e) => set('title', e.currentTarget.value)} /></Field>
        <Field label="الموعد" full><input class="input num" type="date" value={g.due || ''} onInput={(e) => set('due', e.currentTarget.value)} /></Field>
        <Field label="الوصف" full><textarea class="input" value={g.description} onInput={(e) => set('description', e.currentTarget.value)} /></Field>
        <Field label="العادات المربوطة" full>
          <div class="chips" style={{ flexWrap: 'wrap' }}>{M.habits().map((h) => <button class={'chip' + (g.habitIds.includes(h.id) ? ' on' : '')} onClick={() => toggle('habitIds', h.id)}>{h.name}</button>)}</div>
        </Field>
        <Field label="المهام المربوطة" full>
          <div class="stack" style={{ maxHeight: 220, overflowY: 'auto' }}>
            {openTasks.map((t) => (
              <label class="switch" style={{ borderBottom: '1px solid var(--line)' }}><span class="small">{t.title}</span><input type="checkbox" checked={g.taskIds.includes(t.id)} onChange={() => toggle('taskIds', t.id)} /></label>
            ))}
          </div>
        </Field>
        <button class="btn dark full" onClick={() => { if (!g.title.trim()) return; S.upsert(M.F.goals, g); closeSheet(); toast('انحفظ الهدف'); }}>حفظ</button>
      </div>
    </div>
  );
}

function GoalCard({ g }) {
  const [open, setOpen] = useState(false);
  const p = M.goalProgress(g);
  const left = g.due ? diffDays(g.due, today()) : null;
  const ts = (g.taskIds || []).map((id) => M.tasks().find((t) => t.id === id)).filter(Boolean).map((t) => ({ ...t, _date: t.date }));
  const hs = (g.habitIds || []).map((id) => M.habits().find((h) => h.id === id)).filter(Boolean);
  return (
    <div class="card">
      <div class="row" style={{ alignItems: 'flex-start' }}>
        <Ring value={p} size={64} label={`${Math.round(p * 100)}%`} color="var(--accent)" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div class="row"><h3 style={{ flex: 1 }}>{g.title}</h3><button class="icon-btn" onClick={() => openSheet(<GoalEditor g={g} />)}><Icon name="edit" size={18} /></button></div>
          {g.due && <div class="small" style={{ color: left < 0 ? 'var(--red)' : 'var(--muted)' }}>{gregLabel(g.due, true)} · {left < 0 ? `فات بـ ${-left} يوم` : `باقي ${left} يوم`}</div>}
          {g.description && <p class="small" style={{ margin: '6px 0 0', color: 'var(--ink-2)' }}>{g.description}</p>}
        </div>
      </div>
      <div style={{ margin: '14px 0 8px' }}><Progress value={p} /></div>
      <button class="btn ghost sm" onClick={() => setOpen(!open)}>{open ? 'إخفاء' : `${ts.length} مهام · ${hs.length} عادات`}</button>
      {open && <div class="stack fade-in" style={{ marginTop: 8 }}>{hs.map((h) => <HabitRow h={h} />)}<TaskList list={ts} showDate /></div>}
    </div>
  );
}

export default function Goals() {
  useStore();
  const gs = S.items(M.F.goals).slice().sort((a, b) => ((a.due || '9') < (b.due || '9') ? -1 : 1));
  return (
    <div>
      <div class="row"><h1 style={{ flex: 1 }}>الأهداف</h1><button class="btn dark sm" onClick={() => openSheet(<GoalEditor isNew g={{ id: S.uid('g'), title: '', due: '', description: '', taskIds: [], habitIds: [] }} />)}><Icon name="plus" size={16} />هدف</button></div>
      <p class="muted small" style={{ marginTop: -8 }}>اربط مهامك وعاداتك بهدف أكبر. النسبة تنحسب لحالها من المربوط.</p>
      {gs.length ? <div class="grid two">{gs.map((g) => <GoalCard key={g.id} g={g} />)}</div> : <Empty>ما فيه أهداف للحين. ابدأ بهدف واحد واضح.</Empty>}
    </div>
  );
}

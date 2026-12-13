import { useState } from 'preact/hooks';
import * as M from '../lib/model.js';
import * as S from '../lib/store.js';
import { gregLabel } from '../lib/dates.js';
import { useStore, Empty, openSheet, closeSheet, SheetHead, Field, Chips, toast } from '../components/ui.jsx';
import { ProjectTag } from '../components/tasks.jsx';
import Icon from '../components/Icon.jsx';

function NoteEditor({ n: init, isNew }) {
  const [n, setN] = useState(init);
  const set = (k, v) => setN((x) => ({ ...x, [k]: v }));
  const save = () => {
    if (!n.title.trim() && !n.body.trim()) return closeSheet();
    S.upsert(M.F.notes, { ...n, title: n.title.trim() || n.body.trim().split('\n')[0].slice(0, 60) });
    closeSheet(); toast('انحفظت');
  };
  return (
    <div>
      <SheetHead title={isNew ? 'ملاحظة جديدة' : 'ملاحظة'}>
        {!isNew && <button class="icon-btn" onClick={() => { if (confirm('تحذف الملاحظة؟')) { S.remove(M.F.notes, n.id); closeSheet(); } }}><Icon name="trash" /></button>}
      </SheetHead>
      <div class="stack" style={{ gap: 12 }}>
        <input class="input big" placeholder="العنوان" value={n.title} onInput={(e) => set('title', e.currentTarget.value)} />
        <textarea class="input" style={{ minHeight: 220 }} placeholder="اكتب..." value={n.body} onInput={(e) => set('body', e.currentTarget.value)} autoFocus={isNew} />
        <Field label="المشروع"><Chips value={n.projectId || ''} onChange={(v) => set('projectId', v || null)} options={[['', 'بدون'], ...M.projects().map((p) => [p.id, p.name, p.color])]} /></Field>
        <button class="btn dark" onClick={save}>حفظ</button>
      </div>
    </div>
  );
}
export const openNote = (fields = {}, existing) => openSheet(existing ? <NoteEditor n={existing} /> : <NoteEditor isNew n={{ id: S.uid('n'), title: '', body: '', projectId: null, ...fields }} />);

export function NoteCard({ n }) {
  return (
    <div class="card" style={{ cursor: 'pointer' }} onClick={() => openNote({}, n)}>
      <h3 style={{ marginBottom: 6 }}>{n.title}</h3>
      <div class="small" style={{ color: 'var(--ink-2)', whiteSpace: 'pre-wrap', maxHeight: 110, overflow: 'hidden' }}>{n.body}</div>
      <div class="row" style={{ marginTop: 10 }}><ProjectTag id={n.projectId} /><span class="spacer" /><span class="tiny muted num">{gregLabel((n.updatedAt || n.createdAt || '').slice(0, 10) || '2026-01-01')}</span></div>
    </div>
  );
}

export default function Notes() {
  useStore();
  const [q, setQ] = useState('');
  const [proj, setProj] = useState('all');
  let list = S.items(M.F.notes).slice().sort((a, b) => ((b.updatedAt || '') > (a.updatedAt || '') ? 1 : -1));
  if (proj !== 'all') list = list.filter((n) => (proj === 'none' ? !n.projectId : n.projectId === proj));
  if (q.trim()) list = list.filter((n) => (n.title + ' ' + n.body).includes(q.trim()));
  return (
    <div>
      <div class="row"><h1 style={{ flex: 1 }}>الملاحظات</h1><button class="btn dark sm" onClick={() => openNote()}><Icon name="plus" size={16} />ملاحظة</button></div>
      <div class="search" style={{ marginBottom: 10 }}><Icon name="search" size={18} /><input class="input" placeholder="ابحث..." value={q} onInput={(e) => setQ(e.currentTarget.value)} /></div>
      <Chips value={proj} onChange={setProj} options={[['all', 'الكل'], ...M.projects().map((p) => [p.id, p.name, p.color]), ['none', 'بدون مشروع']]} />
      <div style={{ height: 16 }} />
      {list.length ? <div class="grid two">{list.map((n) => <NoteCard n={n} key={n.id} />)}</div> : <Empty>ما فيه ملاحظات</Empty>}
    </div>
  );
}

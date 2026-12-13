import { useState } from 'preact/hooks';
import * as M from '../lib/model.js';
import * as S from '../lib/store.js';
import { today, diffDays, gregLabel } from '../lib/dates.js';
import { useStore, Section, Empty, openSheet, closeSheet, SheetHead, Field, Chips, Seg, toast } from '../components/ui.jsx';
import { ProjectTag } from '../components/tasks.jsx';
import Icon from '../components/Icon.jsx';

export function FollowupEditor({ f: init, isNew }) {
  const [f, setF] = useState(init);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const save = () => { if (!f.person.trim() || !f.subject.trim()) return; S.upsert(M.F.followups, f); closeSheet(); toast('انحفظت'); };
  return (
    <div>
      <SheetHead title={isNew ? 'متابعة جديدة' : 'تعديل المتابعة'}>
        {!isNew && <button class="icon-btn" onClick={() => { if (confirm('تحذفها؟')) { S.remove(M.F.followups, f.id); closeSheet(); } }}><Icon name="trash" /></button>}
      </SheetHead>
      <div class="form-grid">
        <Field label="الشخص"><input class="input" value={f.person} onInput={(e) => set('person', e.currentTarget.value)} autoFocus={isNew} /></Field>
        <Field label="من متى أنتظر"><input class="input num" type="date" value={f.since} onInput={(e) => set('since', e.currentTarget.value)} /></Field>
        <Field label="الموضوع" full><input class="input" value={f.subject} onInput={(e) => setF((x) => ({ ...x, subject: e.currentTarget.value, projectId: x.projectId || M.classify(e.currentTarget.value) }))} /></Field>
        <Field label="المشروع" full><Chips value={f.projectId || ''} onChange={(v) => set('projectId', v || null)} options={[['', 'بدون'], ...M.projects().map((p) => [p.id, p.name, p.color])]} /></Field>
        <Field label="الحالة" full><Seg value={f.status} onChange={(v) => set('status', v)} options={[['waiting', 'أنتظر'], ['done', 'وصل']]} /></Field>
        <Field label="ملاحظة" full><textarea class="input" value={f.note || ''} onInput={(e) => set('note', e.currentTarget.value)} /></Field>
        <button class="btn dark full" onClick={save}>حفظ</button>
      </div>
    </div>
  );
}
export const newFollowup = (fields = {}) => ({ id: S.uid('f'), person: '', subject: '', since: today(), lastMentioned: today(), projectId: null, status: 'waiting', note: '', ...fields });
export const openNewFollowup = (fields) => openSheet(<FollowupEditor f={newFollowup(fields)} isNew />);

export function FollowupItem({ f }) {
  const age = diffDays(today(), f.since);
  const quiet = diffDays(today(), f.lastMentioned || f.since);
  const stale = f.status !== 'done' && quiet >= (M.settings().followupDays || 3);
  return (
    <div class={'task' + (stale ? ' overdue' : '') + (f.status === 'done' ? ' done' : '')}>
      <button class={'check' + (f.status === 'done' ? ' on' : '')} onClick={() => S.patch(M.F.followups, f.id, { status: f.status === 'done' ? 'waiting' : 'done', doneAt: f.status === 'done' ? null : today() })}><span><Icon name="check" size={15} stroke={2.4} /></span></button>
      <div class="body" onClick={() => openSheet(<FollowupEditor f={f} />)}>
        <div class="title"><b>{f.person}</b> · {f.subject}</div>
        <div class="meta">
          <span class={stale ? 'tag red' : 'tag'}>أنتظر من <span class="num">{age}</span> يوم</span>
          <span>آخر مرة ذكرته: {f.lastMentioned === today() ? 'اليوم' : gregLabel(f.lastMentioned || f.since)}</span>
          <ProjectTag id={f.projectId} />
        </div>
      </div>
      {f.status !== 'done' && <button class="btn sm" onClick={() => { S.patch(M.F.followups, f.id, { lastMentioned: today() }); toast(`سجلت إنك ذكرت ${f.person}`); }}>ذكرته</button>}
    </div>
  );
}

export default function Followups() {
  useStore();
  const [tab, setTab] = useState('waiting');
  const list = M.followups().filter((f) => (tab === 'waiting' ? f.status !== 'done' : f.status === 'done')).sort((a, b) => (a.lastMentioned || a.since) < (b.lastMentioned || b.since) ? -1 : 1);
  return (
    <div>
      <div class="row"><h1 style={{ flex: 1 }}>المتابعات</h1><button class="btn dark sm" onClick={() => openNewFollowup()}><Icon name="plus" size={16} />جديدة</button></div>
      <p class="muted small" style={{ marginTop: -8 }}>أشياء تنتظرها من غيرك. اضغط "ذكرته" كل ما تذكّر الشخص.</p>
      <Seg value={tab} onChange={setTab} options={[['waiting', 'أنتظر'], ['done', 'وصلت']]} />
      <Section title={tab === 'waiting' ? 'أنتظر' : 'وصلت'} count={list.length}>
        {list.length ? <div class="stack">{list.map((f) => <FollowupItem f={f} key={f.id} />)}</div> : <Empty>ما فيه شي هنا</Empty>}
      </Section>
    </div>
  );
}

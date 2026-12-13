import { useState } from 'preact/hooks';
import * as M from '../lib/model.js';
import * as S from '../lib/store.js';
import { gregLabel } from '../lib/dates.js';
import { useStore, useEnsure, Empty, toast, Field } from '../components/ui.jsx';
import { learning, sources, videoState, setVideo } from './Learning.jsx';
import Icon from '../components/Icon.jsx';

function Entry({ vid }) {
  const src = sources().find((s) => (s.videos || []).some((v) => v.id === vid));
  const v = src ? src.videos.find((x) => x.id === vid) : { id: vid, title: videoState(vid)?.title || vid };
  const st = videoState(vid);
  const [notes, setNotes] = useState(st?.notes || '');
  const save = () => { setVideo(src || { id: st?.sourceId }, v, { notes }); toast('انحفظ'); };
  return (
    <div>
      <a class="btn ghost sm" href="#/notebook"><Icon name="chevR" size={16} />الدفتر</a>
      <h1 style={{ fontSize: 'clamp(22px,5vw,36px)', marginTop: 8 }}>{v.title}</h1>
      {src && <a class="small muted" href={'#/learning/' + src.id}>{src.title}</a>}
      <div class="stack" style={{ gap: 16, marginTop: 16 }}>
        <Field label="وش فهمت؟ (بكلامك)"><textarea class="input" style={{ minHeight: 220 }} value={notes} onInput={(e) => setNotes(e.currentTarget.value)} placeholder="اكتب الفكرة الأساسية، وش بتطبق منها، وش ما فهمته..." /></Field>
        <button class="btn dark" onClick={save}>حفظ</button>
        <div class="card">
          <div class="row"><Icon name="sparkle" size={18} /><h3>الملخص</h3></div>
          {st?.summary ? <div style={{ whiteSpace: 'pre-wrap', marginTop: 8, lineHeight: 1.8 }}>{st.summary}</div> : <p class="small muted" style={{ margin: '8px 0 0' }}>يضيفه Claude من المحادثة لما تطلب. قل له: "لخص لي فيديو {v.title} في دفتر التعلم".</p>}
        </div>
      </div>
    </div>
  );
}

export default function Notebook({ arg }) {
  useStore();
  useEnsure([M.F.learning]);
  if (arg) return <Entry vid={arg} />;
  const entries = learning().filter((x) => x.kind === 'video' && (x.notes || x.summary)).sort((a, b) => ((b.updatedAt || '') > (a.updatedAt || '') ? 1 : -1));
  const watchedNoNotes = learning().filter((x) => x.kind === 'video' && x.watched && !x.notes).slice(0, 10);
  return (
    <div>
      <h1>دفتر التعلم</h1>
      <p class="muted small" style={{ marginTop: -8 }}>لكل فيديو اكتب وش فهمت. هذا اللي يثبت المعلومة.</p>
      {watchedNoNotes.length > 0 && (
        <div class="card" style={{ background: 'var(--highlight)', color: '#222', marginBottom: 16 }}>
          <b class="small">شاهدتها وما كتبت عنها:</b>
          <div class="stack" style={{ marginTop: 8, gap: 4 }}>{watchedNoNotes.map((x) => <a class="small" style={{ textDecoration: 'underline' }} href={'#/notebook/' + x.videoId}>{x.title}</a>)}</div>
        </div>
      )}
      {entries.length ? (
        <div class="grid two">
          {entries.map((x) => (
            <a class="card" href={'#/notebook/' + x.videoId}>
              <h3 style={{ marginBottom: 6 }}>{x.title}</h3>
              <div class="small" style={{ color: 'var(--ink-2)', maxHeight: 90, overflow: 'hidden', whiteSpace: 'pre-wrap' }}>{x.notes || x.summary}</div>
              <div class="row" style={{ marginTop: 8 }}>{x.summary && <span class="tag hl">فيه ملخص</span>}<span class="spacer" /><span class="tiny muted num">{gregLabel((x.updatedAt || '').slice(0, 10) || '2026-01-01')}</span></div>
            </a>
          ))}
        </div>
      ) : <Empty>ما كتبت شي للحين. شاهد فيديو من التعلم واضغط "وش فهمت".</Empty>}
    </div>
  );
}

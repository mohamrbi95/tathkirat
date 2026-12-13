import { useState, useRef, useEffect } from 'preact/hooks';
import * as M from '../lib/model.js';
import * as S from '../lib/store.js';
import { useStore, toast } from '../components/ui.jsx';
import Icon from '../components/Icon.jsx';

export default function Capture() {
  useStore();
  const [text, setText] = useState('');
  const ref = useRef();
  useEffect(() => { ref.current && ref.current.focus(); }, []);
  const n = S.items(M.F.inbox).filter((x) => x.status === 'new').length;
  const save = () => {
    if (!text.trim()) return;
    S.upsert(M.F.inbox, { id: S.uid('i'), text: text.trim(), capturedAt: new Date().toISOString(), status: 'new', outcome: null });
    setText('');
    toast('انحفظت في الوارد ✓');
    ref.current && ref.current.focus();
  };
  return (
    <div class="capture">
      <h1>وش في بالك؟</h1>
      <textarea ref={ref} class="input" placeholder="اكتب أو اضغط مايك الكيبورد وتكلم..." value={text} onInput={(e) => setText(e.currentTarget.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save(); }} />
      <button class="btn accent" style={{ height: 56, fontSize: 16 }} onClick={save} disabled={!text.trim()}>احفظ في الوارد</button>
      <a class="card row" href="#/inbox"><Icon name="inbox" /><span>الوارد فيه <b class="num">{n}</b> شي ينتظر الفرز</span><span class="spacer" /><Icon name="chevL" /></a>
      <p class="tiny muted">لا تفكر وين يروح. اكتبه بس، وكل خميس تفرزه من صفحة الوارد.</p>
    </div>
  );
}

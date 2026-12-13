import { useState } from 'preact/hooks';
import * as S from '../lib/store.js';
import { seedLocalAll } from '../lib/bootstrap.js';
import { Field } from '../components/ui.jsx';
import Icon from '../components/Icon.jsx';

export function GitHubForm({ onDone, initial = {} }) {
  const [owner, setOwner] = useState(initial.owner || 'mohamrbi95');
  const [repo, setRepo] = useState(initial.repo || 'tathkirat-data');
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async () => {
    setBusy(true); setErr('');
    const cfg = { mode: 'github', owner: owner.trim(), repo: repo.trim(), token: token.trim() };
    try {
      const r = await S.testConnection(cfg);
      if (!r.canPush) throw new Error('المفتاح يقرأ بس. لازم صلاحية Contents: Read and write');
      S.resetDevice();
      S.setConfig(cfg);
      onDone();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <div class="stack" style={{ gap: 12 }}>
      <div class="form-grid">
        <Field label="صاحب المستودع"><input class="input" dir="ltr" value={owner} onInput={(e) => setOwner(e.currentTarget.value)} /></Field>
        <Field label="المستودع"><input class="input" dir="ltr" value={repo} onInput={(e) => setRepo(e.currentTarget.value)} /></Field>
        <Field label="المفتاح (Fine-grained token)" full><input class="input" dir="ltr" type="password" autoComplete="off" value={token} onInput={(e) => setToken(e.currentTarget.value)} placeholder="github_pat_..." /></Field>
      </div>
      {err && <div class="small" style={{ color: 'var(--red)' }}>{err}</div>}
      <button class="btn dark" onClick={go} disabled={busy || !token.trim()}>{busy ? 'يتحقق...' : 'اربط'}</button>
      <div class="tiny muted">المفتاح ينحفظ في هذا الجهاز بس، وما يطلع لأي مكان غير GitHub.</div>
    </div>
  );
}

export default function Setup({ onDone }) {
  const [show, setShow] = useState(false);
  return (
    <div class="setup page">
      <div class="brand" style={{ padding: 0, marginBottom: 28 }}><div class="logo">ت.</div>تذكيراتي</div>
      <h1 class="hero" style={{ fontSize: 'clamp(38px,10vw,64px)' }}>حياتك في مكان واحد.</h1>
      <p class="muted">أول مرة على هالجهاز؟ اربطه بمستودع البيانات حقك.</p>
      <div class="card" style={{ marginTop: 20 }}>
        <GitHubForm onDone={onDone} />
      </div>
      <button class="btn ghost sm" style={{ marginTop: 12 }} onClick={() => setShow(!show)}><Icon name="chevL" size={16} />كيف أسوي المفتاح؟</button>
      {show && (
        <ol class="steps fade-in">
          <li>افتح <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener" style={{ textDecoration: 'underline' }}>صفحة إنشاء مفتاح في GitHub</a>.</li>
          <li>الاسم: <code>tathkirat</code>. المدة: سنة (أو بدون انتهاء).</li>
          <li>Repository access: اختر <b>Only select repositories</b> ثم <code>tathkirat-data</code>.</li>
          <li>Permissions ← Repository permissions ← <b>Contents</b>: <b>Read and write</b>.</li>
          <li>اضغط Generate token، انسخه، والصقه فوق.</li>
        </ol>
      )}
      <div style={{ borderTop: '1px solid var(--line)', marginTop: 28, paddingTop: 18 }}>
        <button class="btn" style={{ width: '100%' }} onClick={() => { S.setConfig({ mode: 'local' }); seedLocalAll(); onDone(); }}>جرّب بدون ربط (بيانات تجريبية على هالجهاز)</button>
      </div>
    </div>
  );
}

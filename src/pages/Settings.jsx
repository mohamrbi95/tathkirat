import { useState } from 'preact/hooks';
import * as M from '../lib/model.js';
import * as S from '../lib/store.js';
import * as G from '../lib/google.js';
import * as Y from '../lib/youtube.js';
import { getThemePref, setThemePref } from '../lib/theme.js';
import { useStore, Section, Field, Seg, toast, openSheet, closeSheet, SheetHead } from '../components/ui.jsx';
import { ProjectEditor, newProject } from './Projects.jsx';
import { GitHubForm } from './Setup.jsx';
import Icon from '../components/Icon.jsx';
import { missingReminder, syncAlarms } from './Calendar.jsx';
import * as N from '../lib/notify.js';

function Row({ label, children }) {
  return <div class="row" style={{ justifyContent: 'space-between', minHeight: 52, borderBottom: '1px solid var(--line)', flexWrap: 'wrap', gap: 8 }}><span class="small">{label}</span>{children}</div>;
}

export default function Settings() {
  useStore();
  const s = M.settings();
  const cfg = S.getConfig() || {};
  const [theme, setTheme] = useState(getThemePref());
  const [yt, setYt] = useState(Y.getKey());
  const setS = (k, v) => S.patch(M.F.settings, 'main', { [k]: v });
  const hab = (id) => M.habits().find((h) => h.id === id);
  const setHab = (id, fields) => S.patch(M.F.habits, id, fields);
  const weight = M.metrics().find((m) => m.id === 'm-weight');

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(S.exportAll(), null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tathkirat-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };

  return (
    <div>
      <h1>الإعدادات</h1>

      <Section title="الشكل">
        <div class="card">
          <Row label="الوضع"><Seg value={theme} onChange={(v) => { setTheme(v); setThemePref(v); }} options={[['auto', 'حسب الجهاز'], ['light', 'نهاري'], ['dark', 'ليلي']]} /></Row>
          <Row label="اسمك"><input class="input" style={{ maxWidth: 200 }} value={s.name || ''} onChange={(e) => setS('name', e.currentTarget.value)} /></Row>
        </div>
      </Section>

      <Section title="الحدود">
        <div class="card">
          {hab('h-sleep') && <Row label="النوم البدري قبل"><input class="input num" type="time" style={{ maxWidth: 140 }} value={hab('h-sleep').target} onChange={(e) => setHab('h-sleep', { target: e.currentTarget.value })} /></Row>}
          {hab('h-wake') && <Row label="وقت الصحيان الثابت"><input class="input num" type="time" style={{ maxWidth: 140 }} value={hab('h-wake').target} onChange={(e) => setHab('h-wake', { target: e.currentTarget.value })} /></Row>}
          {hab('h-phone') && <Row label="حد الجوال (ساعات)"><input class="input num" type="number" step="0.5" style={{ maxWidth: 100 }} value={hab('h-phone').target} onChange={(e) => setHab('h-phone', { target: +e.currentTarget.value })} /></Row>}
          {hab('h-study') && <Row label="الدراسة اليومية (دقائق)"><input class="input num" type="number" style={{ maxWidth: 100 }} value={hab('h-study').target} onChange={(e) => setHab('h-study', { target: +e.currentTarget.value })} /></Row>}
          {weight && <Row label="الوزن المستهدف (كجم)"><input class="input num" type="number" step="0.1" style={{ maxWidth: 100 }} value={weight.target ?? ''} onChange={(e) => S.patch(M.F.metrics, 'm-weight', { target: e.currentTarget.value === '' ? null : +e.currentTarget.value })} /></Row>}
          <Row label="تنبيه المتابعة بعد (أيام)"><input class="input num" type="number" style={{ maxWidth: 100 }} value={s.followupDays ?? 3} onChange={(e) => setS('followupDays', +e.currentTarget.value)} /></Row>
          <Row label="وقت مهام الشغل الافتراضي"><input class="input num" type="time" style={{ maxWidth: 140 }} value={s.workDefaultTime || '10:00'} onChange={(e) => setS('workDefaultTime', e.currentTarget.value)} /></Row>
        </div>
      </Section>

      <Section title="تذكير الناقص">
        <div class="card">
          <Row label="تذكير كل ليلة في تقويمك (يطلع إشعار في الجوال)"><Seg value={missingReminder().on ? 'on' : 'off'} onChange={(v) => { setS('missingReminder', { ...missingReminder(), on: v === 'on' }); syncAlarms(true); }} options={[['on', 'شغال'], ['off', 'طافي']]} /></Row>
          {missingReminder().on && <Row label="الساعة"><input class="input num" type="time" style={{ maxWidth: 140 }} value={missingReminder().time} onChange={(e) => { setS('missingReminder', { ...missingReminder(), time: e.currentTarget.value }); syncAlarms(true); }} /></Row>}
          <div class="tiny muted" style={{ paddingTop: 10 }}>ينزل موعد يومي في تقويمك الشخصي. تضغط عليه يفتح لك صفحة الناقص</div>
        </div>
      </Section>

      <NotifySection />

      <Section title="المشاريع" action={<button class="btn sm" onClick={() => openSheet(<ProjectEditor p={newProject()} isNew />)}><Icon name="plus" size={16} />مشروع</button>}>
        <div class="card">
          {M.projects(true).map((p) => (
            <Row label={<span class="row"><span class="dot" style={{ background: p.color }} />{p.name}{p.archived && <span class="tag">مؤرشف</span>}</span>}>
              <span class="tiny muted" style={{ flex: 1, textAlign: 'start' }}>{(p.keywords || []).join('، ')}</span>
              <button class="icon-btn" onClick={() => openSheet(<ProjectEditor p={p} />)}><Icon name="edit" size={18} /></button>
            </Row>
          ))}
        </div>
      </Section>

      <Section title="قوقل">
        <div class="card">
          <Field label="OAuth Client ID"><input class="input" dir="ltr" value={s.googleClientId || ''} onChange={(e) => setS('googleClientId', e.currentTarget.value.trim())} placeholder="xxxx.apps.googleusercontent.com" /></Field>
          <div style={{ height: 10 }} />
          <Row label="إيميل الشغل"><input class="input" dir="ltr" style={{ maxWidth: 260 }} value={s.workEmail || ''} onChange={(e) => setS('workEmail', e.currentTarget.value.trim())} /></Row>
          <Row label="الإيميل الشخصي"><input class="input" dir="ltr" style={{ maxWidth: 260 }} value={s.personalEmail || ''} onChange={(e) => setS('personalEmail', e.currentTarget.value.trim())} /></Row>
          {['work', 'personal'].map((acc) => (
            <Row label={`تقويم ${acc === 'work' ? 'الشغل' : 'الشخصي'}`}>
              {G.scriptUrl(acc) ? <span class="tag" style={{ color: 'var(--green)' }}>ربط دائم</span> : G.getToken(acc) ? <span class="row"><span class="tag" style={{ color: 'var(--green)' }}>مربوط</span><button class="btn sm ghost" onClick={() => { G.unlink(acc); toast('انفك الربط'); }}>فك</button></span>
                : <button class="btn sm" onClick={() => G.connect(acc, acc === 'work' ? s.workEmail : s.personalEmail, s.googleClientId).then(() => toast('انربط ✓')).catch((e) => toast(e.message))}>{G.wasLinked(acc) ? 'تجديد' : 'ربط'}</button>}
            </Row>
          ))}
          <div style={{ height: 10 }} />
          <ScriptLinks />
          <div style={{ height: 10 }} />
          <Field label="مفتاح YouTube API (ينحفظ في هالجهاز بس)"><input class="input" dir="ltr" type="password" value={yt} onInput={(e) => setYt(e.currentTarget.value)} onChange={() => { Y.setKey(yt); toast('انحفظ المفتاح'); }} placeholder="AIza..." /></Field>
        </div>
      </Section>

      <Section title="البيانات">
        <div class="card">
          <Row label="الربط">{S.isLocal() ? <span class="tag hl">نسخة تجريبية محلية</span> : <span class="small num" dir="ltr">{cfg.owner}/{cfg.repo}</span>}</Row>
          <Row label="المزامنة"><button class="btn sm" onClick={() => S.refresh().then(() => toast('تحدّث'))}><Icon name="sync" size={16} />حدّث الحين</button></Row>
          <Row label="تصدير كل شي"><button class="btn sm" onClick={exportJson}><Icon name="download" size={16} />ملف JSON</button></Row>
          <Row label={S.isLocal() ? 'اربط بمستودع البيانات' : 'غيّر المفتاح'}>
            <button class="btn sm" onClick={() => openSheet(<div><SheetHead title="ربط GitHub" /><GitHubForm initial={cfg} onDone={() => { closeSheet(); location.reload(); }} /></div>)}>{S.isLocal() ? 'ربط' : 'تغيير'}</button>
          </Row>
          <Row label="فصل هالجهاز"><button class="btn sm danger" onClick={() => { if (confirm('يمسح المفتاح والنسخة المحلية من هالجهاز بس. البيانات في GitHub ما تنمس.')) { S.resetDevice(); location.reload(); } }}>فصل</button></Row>
        </div>
      </Section>
      <p class="tiny muted" style={{ marginTop: 20, textAlign: 'center' }}>تذكيراتي · نسخة 1.0</p>
    </div>
  );
}

// الربط الدائم: رابط سكربت قوقل لكل حساب (ينحفظ في هالجهاز بس لأنه سري)
function ScriptLinks() {
  const [v, setV] = useState({ work: G.scriptUrl('work'), personal: G.scriptUrl('personal') });
  const save = async (acc) => {
    const url = (v[acc] || '').trim();
    if (!url) { G.setScriptUrl(acc, ''); toast('انشال الرابط'); window.dispatchEvent(new Event('tk-cal')); return; }
    if (!/^https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec\?k=/.test(url)) { toast('الرابط لازم يبدأ بـ https://script.google.com/macros/s/ وفيه ?k='); return; }
    try { await G.testScript(url); G.setScriptUrl(acc, url); toast('اشتغل الربط الدائم ✓'); window.dispatchEvent(new Event('tk-cal')); }
    catch (e) { toast(e.message); }
  };
  return (
    <div>
      <div class="small" style={{ marginBottom: 8 }}><b>الربط الدائم</b> <span class="muted">(سكربت قوقل، ما يحتاج تجديد. ينحفظ في هالجهاز بس)</span></div>
      {['work', 'personal'].map((acc) => (
        <div class="row" style={{ gap: 8, marginBottom: 8 }}>
          <span class="small" style={{ width: 60 }}>{acc === 'work' ? 'الشغل' : 'الشخصي'}</span>
          <input class="input" dir="ltr" type="password" style={{ flex: 1 }} value={v[acc]} placeholder="https://script.google.com/macros/s/.../exec?k=..." onInput={(e) => setV({ ...v, [acc]: e.currentTarget.value })} />
          <button class="btn sm" onClick={() => save(acc)}>حفظ</button>
        </div>
      ))}
    </div>
  );
}

function NotifySection() {
  const [, re] = useState(0);
  const on = N.isOn();
  const go = async () => { try { await N.enable(); toast('الإشعارات شغالة ✓'); } catch (x) { toast(x.message); } re((v) => v + 1); };
  return (
    <Section title="إشعارات المنصة">
      <div class="card">
        <Row label="إشعار على الجهاز هذا وقت كل مهمة لها وقت، ووقت تذكير الناقص">
          {on ? <button class="btn sm" onClick={() => { N.disable(); re((v) => v + 1); }}>طفّها</button> : <button class="btn dark sm" onClick={go}>شغّلها</button>}
        </Row>
        <div class="tiny muted" style={{ paddingTop: 10 }}>{!N.supported() ? 'المتصفح هذا ما يدعم الإشعارات.' : on ? 'شغالة على الجهاز هذا. تطلع ما دام الموقع مفتوح أو مثبت كتطبيق. فعّلها في كل جهاز لحاله.' : 'تشتغل على كل جهاز لحاله. في الآيفون لازم تثبت الموقع على الشاشة الرئيسية أول.'}</div>
      </div>
    </Section>
  );
}

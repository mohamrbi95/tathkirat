import { useState } from 'preact/hooks';
import * as M from '../lib/model.js';
import * as S from '../lib/store.js';
import * as Y from '../lib/youtube.js';
import { today, addDays } from '../lib/dates.js';
import { useStore, useEnsure, Section, Empty, openSheet, closeSheet, SheetHead, Field, toast, Progress, Ring } from '../components/ui.jsx';
import Icon from '../components/Icon.jsx';
import { go } from '../lib/nav.js';

export const learning = () => S.items(M.F.learning);
export const sources = () => learning().filter((x) => x.kind === 'source');
export const videoState = (vid) => learning().find((x) => x.id === 'v_' + vid);
export function setVideo(src, v, fields) {
  const id = 'v_' + v.id;
  const cur = videoState(v.id);
  if (cur) S.patch(M.F.learning, id, fields);
  else S.upsert(M.F.learning, { id, kind: 'video', videoId: v.id, sourceId: src.id, title: v.title, watched: false, watchedAt: null, notes: '', summary: '', ...fields });
}
export function learnStreak() {
  const days = new Set(learning().filter((x) => x.kind === 'video' && x.watchedAt).map((x) => x.watchedAt.slice(0, 10)));
  let d = today(); if (!days.has(d)) d = addDays(d, -1);
  let n = 0; while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}
const srcStats = (src) => {
  const vids = src.videos || [];
  const watched = vids.filter((v) => videoState(v.id)?.watched);
  const left = vids.filter((v) => !videoState(v.id)?.watched).reduce((a, v) => a + (v.dur || 0), 0);
  return { total: vids.length, done: watched.length, left };
};

function AddSource() {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const add = async () => {
    setBusy(true);
    try {
      const s = await Y.resolveSource(url);
      const videos = await Y.fetchVideos(s.playlistId);
      S.upsert(M.F.learning, { id: 'src_' + s.playlistId, kind: 'source', ...s, videos, fetchedAt: new Date().toISOString() });
      closeSheet(); toast(`انضافت: ${s.title} (${videos.length} فيديو)`);
    } catch (e) { toast(e.message); } finally { setBusy(false); }
  };
  return (
    <div>
      <SheetHead title="أضف قناة أو قائمة" />
      <Field label="رابط القائمة أو القناة أو @الاسم"><input class="input" dir="ltr" value={url} onInput={(e) => setUrl(e.currentTarget.value)} placeholder="https://youtube.com/playlist?list=..." /></Field>
      <button class="btn dark" style={{ width: '100%', marginTop: 14 }} onClick={add} disabled={busy || !url.trim()}>{busy ? 'يجيب الفيديوهات...' : 'أضف'}</button>
      {!Y.getKey() && <p class="small" style={{ color: 'var(--red)' }}>لازم تحط مفتاح يوتيوب في الإعدادات أول.</p>}
    </div>
  );
}

function Player({ src }) {
  const [cur, setCur] = useState(() => (src.videos || []).find((v) => !videoState(v.id)?.watched) || (src.videos || [])[0]);
  const [hide, setHide] = useState(false);
  const st = cur && videoState(cur.id);
  const vids = (src.videos || []).filter((v) => !hide || !videoState(v.id)?.watched);
  const stats = srcStats(src);
  const markNext = () => {
    setVideo(src, cur, { watched: !st?.watched, watchedAt: st?.watched ? null : new Date().toISOString() });
    if (!st?.watched) { const i = src.videos.indexOf(cur); const nx = src.videos.slice(i + 1).find((v) => !videoState(v.id)?.watched); if (nx) setTimeout(() => setCur(nx), 300); toast('عافية عليك ✓'); }
  };
  return (
    <div>
      <button class="btn ghost sm" onClick={() => go('learning')}><Icon name="chevR" size={16} />التعلم</button>
      <h1 style={{ marginTop: 8, fontSize: 'clamp(24px,5vw,40px)' }}>{src.title}</h1>
      <div class="row small muted" style={{ marginTop: -10, marginBottom: 14 }}><span class="num">{stats.done}/{stats.total}</span> · باقي <span class="num">{Y.fmtDur(stats.left)}</span></div>
      {cur && (
        <div class="grid" style={{ gridTemplateColumns: 'minmax(0,1fr)' }}>
          <div class="video-frame"><iframe src={`https://www.youtube-nocookie.com/embed/${cur.id}?rel=0&modestbranding=1`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture" allowFullScreen title={cur.title} /></div>
          <div class="row wrap">
            <h3 style={{ flex: 1, minWidth: 200 }}>{cur.title}</h3>
            <button class={'btn ' + (st?.watched ? '' : 'dark')} onClick={markNext}><Icon name="check" size={18} />{st?.watched ? 'شاهدته ✓' : 'علّم شاهدته'}</button>
            <a class="btn" href={`#/notebook/${cur.id}`}><Icon name="notebook" size={18} />وش فهمت</a>
          </div>
        </div>
      )}
      <Section title="الفيديوهات" count={vids.length} action={<button class="btn sm ghost" onClick={() => setHide(!hide)}>{hide ? 'اعرض الكل' : 'خبّ المشاهد'}</button>}>
        <div class="stack" style={{ gap: 2 }}>
          {vids.map((v) => {
            const w = videoState(v.id)?.watched;
            return (
              <div class={'vid' + (cur && v.id === cur.id ? ' on' : '') + (w ? ' watched' : '')} onClick={() => { setCur(v); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                <img src={v.thumb} alt="" loading="lazy" />
                <div style={{ flex: 1, minWidth: 0 }}><div class="t">{v.title}</div><div class="tiny muted num">{Y.fmtDur(v.dur)}</div></div>
                {w && <Icon name="check" size={18} style={{ color: 'var(--green)' }} />}
              </div>
            );
          })}
        </div>
      </Section>
      <button class="btn danger sm" style={{ marginTop: 20 }} onClick={() => { if (confirm('تشيل هالمصدر من التعلم؟ (ملاحظاتك تبقى)')) { S.remove(M.F.learning, src.id); go('learning'); } }}>شيل المصدر</button>
    </div>
  );
}

export default function Learning({ arg }) {
  useStore();
  useEnsure([M.F.learning]);
  const src = arg && sources().find((s) => s.id === arg);
  if (src) return <Player src={src} />;
  const list = sources();
  const streak = learnStreak();
  const all = list.map(srcStats);
  const done = all.reduce((a, b) => a + b.done, 0), total = all.reduce((a, b) => a + b.total, 0);
  const left = all.reduce((a, b) => a + b.left, 0);
  const refresh = async (s) => {
    try { const videos = await Y.fetchVideos(s.playlistId); S.patch(M.F.learning, s.id, { videos, fetchedAt: new Date().toISOString() }); toast('تحدثت القائمة'); } catch (e) { toast(e.message); }
  };
  return (
    <div>
      <div class="row"><h1 style={{ flex: 1 }}>التعلم</h1><button class="btn dark sm" onClick={() => openSheet(<AddSource />)}><Icon name="plus" size={16} />مصدر</button></div>
      <p class="muted small" style={{ marginTop: -8 }}>قنواتك وقوائمك بس. بدون اقتراحات ولا تشتت.</p>
      <div class="grid" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
        <div class="stat"><div class="v num" style={{ color: streak ? 'var(--accent)' : undefined }}>{streak}</div><div class="k">يوم متواصل</div></div>
        <div class="stat"><div class="v num">{done}<span class="muted" style={{ fontSize: 16 }}>/{total}</span></div><div class="k">فيديو</div></div>
        <div class="stat"><div class="v num" style={{ fontSize: 26 }}>{Y.fmtDur(left)}</div><div class="k">باقي</div></div>
      </div>
      <Section title="مصادري" count={list.length}>
        {list.length ? (
          <div class="grid two">
            {list.map((s, i) => {
              const st = all[i];
              return (
                <div class="card">
                  <a class="row" href={'#/learning/' + s.id} style={{ alignItems: 'flex-start' }}>
                    {s.thumb ? <img src={s.thumb} alt="" style={{ width: 88, aspectRatio: '16/9', objectFit: 'cover', borderRadius: 8 }} /> : <span class="ic"><Icon name="learning" /></span>}
                    <div style={{ flex: 1, minWidth: 0 }}><h3>{s.title}</h3><div class="tiny muted">{s.type === 'channel' ? 'قناة' : 'قائمة'} · <span class="num">{st.done}/{st.total}</span> · باقي <span class="num">{Y.fmtDur(st.left)}</span></div></div>
                    <Ring value={st.total ? st.done / st.total : 0} size={44} label={`${st.total ? Math.round((st.done / st.total) * 100) : 0}%`} />
                  </a>
                  <div class="row" style={{ marginTop: 10 }}><Progress value={st.total ? st.done / st.total : 0} /><button class="icon-btn" onClick={() => refresh(s)} title="تحديث القائمة"><Icon name="sync" size={18} /></button></div>
                </div>
              );
            })}
          </div>
        ) : <Empty>أضف أول قناة أو قائمة من يوتيوب</Empty>}
      </Section>
    </div>
  );
}

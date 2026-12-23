import { useState } from 'preact/hooks';
import * as M from '../lib/model.js';
import { today, hm12, nowHM } from '../lib/dates.js';
import { prayerTimes } from '../lib/prayer.js';
import Icon from './Icon.jsx';
import Stage, { STAGE_NAMES } from './Stage.jsx';

export function habitTargetLabel(h) {
  switch (h.kind) {
    case 'bool': return 'نعم أو لا';
    case 'number': return `${h.direction === 'down' ? 'أقل من' : 'على الأقل'} ${h.target} ${h.unit || ''}`;
    case 'time': if (h.mode === 'fajr') { const p = prayerTimes(today()); return `من الفجر ${hm12(p.fajr)} إلى الشروق ${hm12(p.sunrise)}`; }
      return h.mode === 'early' ? `قبل ${hm12(h.target)}` : `حول ${hm12(h.target)} (±${h.tolerance ?? 30} د)`;
    case 'choice': return `المطلوب: ${(h.good || []).join(' أو ')}`;
    default: return '';
  }
}
export function valueLabel(h, v) {
  if (v === undefined || v === null || v === '') return '';
  if (h.kind === 'bool') return v ? 'تم' : 'لا';
  if (h.kind === 'time') return hm12(v);
  if (h.kind === 'number') return `${v} ${h.unit || ''}`;
  return String(v);
}

// صح وخطأ: للنادي وأي عادة مربوطة بمهمة
function Marks({ state, onSet, label }) {
  return (
    <div class="marks">
      <button class={'check' + (state === 'done' ? ' on' : '')} onClick={() => onSet(state === 'done' ? null : 'done')} aria-label={label + ': صح'}><span><Icon name="check" size={18} stroke={2.4} /></span></button>
      <button class={'check cross' + (state === 'missed' ? ' on' : '')} onClick={() => onSet(state === 'missed' ? null : 'missed')} aria-label={label + ': خطأ'}><span><Icon name="close" size={17} stroke={2.4} /></span></button>
    </div>
  );
}

// أداة التسجيل حسب نوع القياس
export function HabitControl({ h, date = today(), noNow }) {
  const v = M.logValue(h.id, date);
  const [draft, setDraft] = useState(v ?? '');
  const ok = M.isSuccess(h, v, date);
  if (h.kind === 'bool') {
    return <Marks label={h.name} state={v === true ? 'done' : v === false ? 'missed' : null} onSet={(st) => M.setLog(h.id, date, st === 'done' ? true : st === 'missed' ? false : undefined)} />;
  }
  if (h.kind === 'choice') {
    return (
      <div class="chips" style={{ maxWidth: 220 }}>
        {(h.options || []).map((o) => (
          <button class={'chip' + (v === o ? ' on' : '')} style={{ height: 40 }} onClick={() => M.setLog(h.id, date, v === o ? undefined : o)}>{o}</button>
        ))}
      </div>
    );
  }
  const commit = (val) => M.setLog(h.id, date, val === '' ? undefined : h.kind === 'number' ? +val : val);
  const mark = M.habitMark(h.id, date);
  return (
    <div class="row" style={{ gap: 6 }}>
      {mark !== undefined && <Marks label={h.name} state={mark} onSet={(st) => M.setHabitMark(h.id, date, st)} />}
      <input class="input num" style={{ width: h.kind === 'time' ? 104 : 76, padding: '10px 8px', borderColor: v !== undefined && v !== null ? (ok ? 'var(--green)' : 'var(--line)') : undefined }}
        type={h.kind === 'time' ? 'time' : 'number'} inputMode="decimal" step="any" value={draft}
        onInput={(e) => setDraft(e.currentTarget.value)} onBlur={() => draft !== (v ?? '') && commit(draft)}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
      {h.kind === 'time' && v === undefined && mark === undefined && !noNow && (
        <button class="btn sm ghost" style={{ padding: '0 6px' }} onClick={() => { const n = nowHM(); setDraft(n); commit(n); }}>الحين</button>
      )}
    </div>
  );
}

export function HabitRow({ h, date, onOpen }) {
  const st = M.stage(h);
  const s = M.streak(h);
  return (
    <div class="habit fade-in">
      <div onClick={onOpen} style={{ cursor: onOpen ? 'pointer' : 'default' }}><Stage style={h.style} stage={st.stage} size={48} /></div>
      <div class="info" onClick={onOpen} style={{ cursor: onOpen ? 'pointer' : 'default' }}>
        <div class="name">{h.name}</div>
        <div class="tiny muted">{habitTargetLabel(h)}</div>
        <div class="row tiny" style={{ gap: 8, marginTop: 2 }}>
          <span class="row" style={{ gap: 3, color: s ? 'var(--accent)' : 'var(--muted)' }}><Icon name="fire" size={13} /><b class="num">{s}</b> يوم</span>
          <span class="muted">{STAGE_NAMES[h.style]?.[st.stage]}</span>
        </div>
      </div>
      <div class="ctl"><HabitControl key={date + String(M.logValue(h.id, date || today()))} h={h} date={date || today()} /></div>
    </div>
  );
}

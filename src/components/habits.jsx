import { useState } from 'preact/hooks';
import * as M from '../lib/model.js';
import { today, hm12, nowHM } from '../lib/dates.js';
import Icon from './Icon.jsx';
import Stage, { STAGE_NAMES } from './Stage.jsx';

export function habitTargetLabel(h) {
  switch (h.kind) {
    case 'bool': return 'نعم أو لا';
    case 'number': return `${h.direction === 'down' ? 'أقل من' : 'على الأقل'} ${h.target} ${h.unit || ''}`;
    case 'time': return h.mode === 'early' ? `قبل ${hm12(h.target)}` : `حول ${hm12(h.target)} (±${h.tolerance ?? 30} د)`;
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

// أداة التسجيل حسب نوع القياس
export function HabitControl({ h, date = today(), noNow }) {
  const v = M.logValue(h.id, date);
  const [draft, setDraft] = useState(v ?? '');
  const ok = M.isSuccess(h, v);
  if (h.kind === 'bool') {
    return (
      <button class={'check' + (v === true ? ' on' : '')} style={{ margin: 0 }} onClick={() => M.setLog(h.id, date, v === true ? undefined : true)} aria-label={h.name}>
        <span style={{ width: 32, height: 32, borderRadius: 9 }}><Icon name="check" size={18} stroke={2.4} /></span>
      </button>
    );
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
  return (
    <div class="row" style={{ gap: 6 }}>
      <input class="input num" style={{ width: h.kind === 'time' ? 104 : 76, padding: '10px 8px', borderColor: v !== undefined ? (ok ? 'var(--green)' : 'var(--line)') : undefined }}
        type={h.kind === 'time' ? 'time' : 'number'} inputMode="decimal" step="any" value={draft}
        onInput={(e) => setDraft(e.currentTarget.value)} onBlur={() => draft !== (v ?? '') && commit(draft)}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
      {h.kind === 'time' && v === undefined && !noNow && (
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

import { useEffect, useState, useReducer } from 'preact/hooks';
import * as S from '../lib/store.js';
import Icon from './Icon.jsx';

// يعيد رسم المكون عند أي تغيير في البيانات
export function useStore() {
  const [, force] = useReducer((x) => x + 1, 0);
  useEffect(() => S.subscribe(force), []);
}
export function useEnsure(paths) {
  const key = paths.join('|');
  useEffect(() => { S.ensure(paths); }, [key]);
}

// ===== نوافذ و توست عامة =====
let sheetSetter = null, toastSetter = null;
export const openSheet = (node) => sheetSetter && sheetSetter(node);
export const closeSheet = () => sheetSetter && sheetSetter(null);
export function toast(text, action) {
  if (!toastSetter) return;
  toastSetter({ text, action, k: Date.now() });
}
export function Layers() {
  const [sheet, setSheet] = useState(null);
  const [t, setT] = useState(null);
  sheetSetter = setSheet; toastSetter = setT;
  useEffect(() => { if (!t) return; const id = setTimeout(() => setT(null), 4000); return () => clearTimeout(id); }, [t]);
  useEffect(() => {
    if (!sheet) return;
    const onKey = (e) => { if (e.key === 'Escape') setSheet(null); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [sheet]);
  return (
    <>
      {sheet && (
        <div class="overlay" onClick={(e) => e.target === e.currentTarget && setSheet(null)}>
          <div class="sheet" role="dialog"><div class="grab" />{sheet}</div>
        </div>
      )}
      {t && (
        <div class="toast" key={t.k}>
          <span>{t.text}</span>
          {t.action && <button onClick={() => { t.action.fn(); setT(null); }}>{t.action.label}</button>}
        </div>
      )}
    </>
  );
}

export function SheetHead({ title, children }) {
  return (
    <div class="sheet-head">
      <h2>{title}</h2>
      {children}
      <button class="icon-btn" onClick={closeSheet} aria-label="إغلاق"><Icon name="close" /></button>
    </div>
  );
}

export function Seg({ value, options, onChange }) {
  return (
    <div class="seg">
      {options.map(([v, label]) => (
        <button type="button" class={value === v ? 'on' : ''} onClick={() => onChange(v)}>{label}</button>
      ))}
    </div>
  );
}
export function Chips({ value, options, onChange }) {
  return (
    <div class="chips">
      {options.map(([v, label, color]) => (
        <button type="button" class={'chip' + (value === v ? ' on' : '')} onClick={() => onChange(v)}>
          {color && <span class="dot" style={{ background: color }} />}{label}
        </button>
      ))}
    </div>
  );
}
export function Switch({ label, checked, onChange, hint }) {
  return (
    <label class="switch">
      <span>{label}{hint && <div class="tiny muted">{hint}</div>}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.currentTarget.checked)} />
    </label>
  );
}
export function Field({ label, children, full }) {
  return <div class={'field' + (full ? ' full' : '')}><label>{label}</label>{children}</div>;
}
export function Section({ title, count, action, children }) {
  return (
    <section class="section">
      <div class="section-head">
        <h2>{title} {count !== undefined && <span class="count num">{count}</span>}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
export const Empty = ({ children }) => <div class="empty">{children}</div>;
export function Progress({ value }) {
  return <div class="progress"><i style={{ width: `${Math.round((value || 0) * 100)}%` }} /></div>;
}
export function Ring({ value = 0, size = 48, label, color = 'var(--ink)' }) {
  const r = (size - 6) / 2, c = 2 * Math.PI * r;
  return (
    <div class="ring" style={`width:${size}px;height:${size}px`}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" stroke-width="5" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} stroke-width="5" stroke-linecap="round" stroke-dasharray={c} stroke-dashoffset={c * (1 - Math.min(1, value))} />
      </svg>
      <div class="c num">{label}</div>
    </div>
  );
}
export function confirmDo(text, fn) {
  if (window.confirm(text)) fn();
}

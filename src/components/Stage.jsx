// رسومات التحفيز بالمراحل (SVG خفيف) — مؤقتة لين توصل الرسومات النهائية
export const STAGE_NAMES = {
  plant: ['بذرة', 'برعم', 'نبتة', 'شجرة'],
  moon: ['محاق', 'هلال', 'تربيع', 'بدر'],
  journey: ['مبتدئ', 'متدرب', 'محترف', 'بطل'],
};
export const STYLE_NAMES = { plant: 'نبتة', moon: 'قمر', journey: 'رحلة' };

function Plant({ s }) {
  return (
    <g stroke="var(--ink)" stroke-width="2" stroke-linecap="round" fill="none">
      <path d="M14 54h36" />
      {s === 0 && <ellipse cx="32" cy="49" rx="6" ry="4.5" fill="var(--accent)" stroke="none" />}
      {s >= 1 && <path d="M32 54V40" />}
      {s === 1 && <path d="M32 44c-6 0-9-4-9-8 5 0 9 3 9 8zM32 42c5 0 8-3 8-7-4 0-8 3-8 7z" fill="#12a150" stroke="none" />}
      {s === 2 && <><path d="M32 40V28" /><path d="M32 42c-8 0-12-5-12-11 7 0 12 4 12 11zM32 36c7 0 11-5 11-10-6 0-11 4-11 10z" fill="#12a150" stroke="none" /><circle cx="32" cy="26" r="3" fill="#12a150" stroke="none" /></>}
      {s === 3 && <><path d="M32 40V30" stroke-width="3" /><circle cx="32" cy="22" r="14" fill="#12a150" stroke="none" /><circle cx="24" cy="26" r="8" fill="#0e8a44" stroke="none" /><circle cx="27" cy="18" r="2" fill="var(--accent)" stroke="none" /><circle cx="38" cy="25" r="2" fill="var(--accent)" stroke="none" /></>}
    </g>
  );
}
function Moon({ s }) {
  const lit = '#f5c542';
  return (
    <g>
      <circle cx="32" cy="32" r="20" fill="var(--surface-2)" stroke="var(--ink)" stroke-width="1.6" />
      {s === 1 && <path d="M32 12a20 20 0 0 1 0 40 14 20 0 0 0 0-40z" fill={lit} />}
      {s === 2 && <path d="M32 12a20 20 0 0 1 0 40z" fill={lit} />}
      {s === 3 && <circle cx="32" cy="32" r="20" fill={lit} />}
      {s === 3 && <><circle cx="26" cy="27" r="3" fill="#e0ae2a" /><circle cx="37" cy="38" r="4" fill="#e0ae2a" /></>}
    </g>
  );
}
function Journey({ s }) {
  return (
    <g>
      <path d="M32 6l20 8v16c0 13-9 22-20 27-11-5-20-14-20-27V14z" fill={s === 3 ? 'var(--accent)' : 'var(--surface-2)'} stroke="var(--ink)" stroke-width="1.6" />
      {Array.from({ length: s + 1 }).map((_, i) => (
        <path d={`M22 ${38 - i * 7}l10 -6 10 6`} fill="none" stroke={s === 3 ? '#fff' : 'var(--ink)'} stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
      ))}
    </g>
  );
}

export default function Stage({ style = 'plant', stage = 0, size = 64 }) {
  return (
    <svg class="stage" width={size} height={size} viewBox="0 0 64 64" aria-label={STAGE_NAMES[style]?.[stage]}>
      {style === 'moon' ? <Moon s={stage} /> : style === 'journey' ? <Journey s={stage} /> : <Plant s={stage} />}
    </svg>
  );
}

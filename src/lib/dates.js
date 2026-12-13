// كل التواريخ بصيغة YYYY-MM-DD وبتوقيت الرياض
export const TZ = 'Asia/Riyadh';

const ymdFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const hmFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });

export const toISO = (d) => ymdFmt.format(d);
export const today = () => toISO(new Date());
export const nowHM = () => hmFmt.format(new Date()).replace(/^24/, '00');
export const hmOf = (d) => hmFmt.format(d).replace(/^24/, '00');

// تاريخ ISO → كائن Date في منتصف النهار UTC (عشان الحسابات ما تتأثر بالمنطقة)
export const parse = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d, 12)); };
export const fmt = (dt) => dt.toISOString().slice(0, 10);
export const addDays = (iso, n) => { const d = parse(iso); d.setUTCDate(d.getUTCDate() + n); return fmt(d); };
export const dow = (iso) => parse(iso).getUTCDay(); // 0 = الأحد
export const diffDays = (a, b) => Math.round((parse(a) - parse(b)) / 86400000); // a - b
export const weekStart = (iso) => addDays(iso, -dow(iso)); // الأحد
export const weekDays = (iso) => { const s = weekStart(iso); return [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(s, i)); };
export const monthKey = (iso) => iso.slice(0, 7);
export const monthDays = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: n }, (_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`);
};
export const addMonths = (ym, n) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
};
export const isWeekend = (iso) => { const w = dow(iso); return w === 5 || w === 6; };

export const DAY_NAMES = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const DAY_SHORT = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
export const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

export const gregLabel = (iso, withYear = false) => {
  const d = parse(iso);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}${withYear ? ' ' + d.getUTCFullYear() : ''}`;
};

const hijriFmt = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const hijriLabel = (iso) => { try { return hijriFmt.format(parse(iso)).replace(/\s*هـ$/, '') + 'هـ'; } catch { return ''; } };

export const relLabel = (iso) => {
  const t = today();
  const n = diffDays(iso, t);
  if (n === 0) return 'اليوم';
  if (n === 1) return 'بكرة';
  if (n === -1) return 'أمس';
  if (n === 2) return 'بعد بكرة';
  if (n > 2 && n < 7) return DAY_NAMES[dow(iso)];
  if (n < 0) return `قبل ${-n} أيام`;
  return gregLabel(iso);
};

// وقت HH:MM → دقائق
export const hmToMin = (hm) => { if (!hm) return null; const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
export const minToHm = (n) => { n = ((n % 1440) + 1440) % 1440; return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`; };
export const hm12 = (hm) => {
  if (!hm) return '';
  let [h, m] = hm.split(':').map(Number);
  const s = h < 12 ? 'ص' : 'م';
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, '0')} ${s}`;
};
export const isoWeekLabel = (iso) => { const s = weekStart(iso); return `${gregLabel(s)} - ${gregLabel(addDays(s, 6))}`; };
export const nowISO = () => new Date().toISOString();

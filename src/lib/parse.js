// فهم جملة عربية بقواعد بسيطة (بدون ذكاء اصطناعي)
import { today, addDays, dow, hmToMin, minToHm } from './dates.js';
import { prayerTimes } from './prayer.js';
import { classify, projectById } from './model.js';

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const toLatin = (s) => s.replace(/[٠-٩]/g, (d) => AR_DIGITS.indexOf(d));

const DAYS = [
  [0, ['الاحد', 'الأحد', 'احد', 'أحد']],
  [1, ['الاثنين', 'الإثنين', 'الاتنين', 'اثنين']],
  [2, ['الثلاثاء', 'الثلاثا', 'ثلاثاء']],
  [3, ['الاربعاء', 'الأربعاء', 'الاربعا', 'الأربعا', 'اربعاء']],
  [4, ['الخميس', 'خميس']],
  [5, ['الجمعة', 'الجمعه', 'جمعة']],
  [6, ['السبت', 'سبت']],
];

const WORK_WORDS = ['شغل', 'الدوام', 'دوام', 'اجتماع', 'عميل', 'عملاء', 'تقرير'];

export function parseSentence(input, base = today()) {
  let s = ' ' + toLatin(input).replace(/\s+/g, ' ').trim() + ' ';
  const found = [];
  let date = null, time = null, priority = 'normal', area = null, timeFromWord = false, pm = null;
  const take = (re) => { const m = s.match(re); if (m) { s = s.replace(m[0], ' '); return m; } return null; };
  const pt = prayerTimes(base);

  // التاريخ
  if (take(/\s(بعد\s?بكر[ةه])\s/)) { date = addDays(base, 2); found.push('بعد بكرة'); }
  else if (take(/\s(بكر[ةه]|غدا|غداً|بكرا)\s/)) { date = addDays(base, 1); found.push('بكرة'); }
  else if (take(/\s(الليل[ةه])\s/)) { date = base; found.push('الليلة'); if (!time) { time = '21:00'; timeFromWord = true; } }
  else if (take(/\s(اليوم)\s/)) { date = base; found.push('اليوم'); }
  if (!date) {
    for (const [n, words] of DAYS) {
      const re = new RegExp(`\\s(يوم\\s)?(${words.join('|')})\\s`);
      if (take(re)) { let k = (n - dow(base) + 7) % 7; if (k === 0) k = 7; date = addDays(base, k); found.push(words[0].replace(/^ال/, '')); break; }
    }
  }
  const dm = take(/\s(\d{1,2})\/(\d{1,2})\s/);
  if (dm && !date) {
    const y = +base.slice(0, 4);
    let d = `${y}-${String(+dm[2]).padStart(2, '0')}-${String(+dm[1]).padStart(2, '0')}`;
    if (d < base) d = `${y + 1}${d.slice(4)}`;
    date = d; found.push(dm[0].trim());
  }

  // أوقات من الصلاة والكلمات
  if (take(/\s(بعد\s?(صلا[ةه]\s?)?(العشاء|العشا))\s/)) { time = minToHm(hmToMin(pt.isha) + 30); found.push('بعد العشاء'); timeFromWord = true; }
  else if (take(/\s(بعد\s?(صلا[ةه]\s?)?المغرب)\s/)) { time = minToHm(hmToMin(pt.maghrib) + 20); found.push('بعد المغرب'); timeFromWord = true; }
  else if (take(/\s(بعد\s?(صلا[ةه]\s?)?العصر)\s/)) { time = minToHm(hmToMin(pt.asr) + 20); found.push('بعد العصر'); timeFromWord = true; }
  else if (take(/\s(بعد\s?(صلا[ةه]\s?)?الظهر)\s/)) { time = minToHm(hmToMin(pt.dhuhr) + 20); found.push('بعد الظهر'); timeFromWord = true; }
  else if (take(/\s(الفجر)\s/)) { time = pt.fajr; found.push('الفجر'); timeFromWord = true; }

  // الوقت بالرقم: "الساعة 3" أو "3:30" أو "8 الصبح" أو "4 ونص"
  const TM_RE = /\s(?:الساع[ةه]\s?(\d{1,2})(?:[:.](\d{2}))?|(\d{1,2})[:.](\d{2})|(\d{1,2})(?=\s(?:الصبح|الصباح|الظهر|العصر|المغرب|الليل|بالليل|مساء|المسا|ونص|وربع|الا ربع|إلا ربع)\s))\s?(ونص|وربع|الا\s?ربع|إلا\s?ربع)?\s/;
  const raw = s.match(TM_RE);
  const tm = raw && +(raw[1] || raw[3] || raw[5]) <= 24 ? take(TM_RE) : null;
  if (tm) tm.splice(1, 5, tm[1] || tm[3] || tm[5], tm[2] || tm[4], tm[6]);
  if (tm) {
    let h = +tm[1], m = tm[2] ? +tm[2] : 0;
    if (tm[3]) { if (/نص/.test(tm[3])) m = 30; else if (/الا|إلا/.test(tm[3])) { h -= 1; m = 45; } else m = 15; }
    if (h <= 24 && m < 60) { time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; timeFromWord = false; found.push('الساعة ' + tm[0].trim().replace(/^الساع[ةه]\s?/, '')); }
  }
  if (take(/\s(الصبح|الصباح|صباحا|صباحاً)\s/)) { pm = false; found.push('الصبح'); if (!time) { time = '10:00'; timeFromWord = true; } }
  if (take(/\s(الظهر|ظهرا|ظهراً)\s/)) { found.push('الظهر'); if (!time) { time = pt.dhuhr; timeFromWord = true; } else pm = +time.slice(0, 2) < 6; }
  if (take(/\s(العصر|عصرا)\s/)) { found.push('العصر'); if (!time) { time = pt.asr; timeFromWord = true; } else pm = true; }
  if (take(/\s(المغرب)\s/)) { found.push('المغرب'); if (!time) { time = pt.maghrib; timeFromWord = true; } else pm = true; }
  if (take(/\s(الليل|بالليل|مساء|مساءً|المسا)\s/)) { found.push('الليل'); if (!time) { time = minToHm(hmToMin(pt.isha) + 60); timeFromWord = true; } else pm = true; }

  // رقم بدون صبح/مساء: 1-6 يعني العصر/المغرب
  if (time && !timeFromWord) {
    let h = +time.slice(0, 2);
    if (pm === true && h < 12) h += 12;
    else if (pm === null && h >= 1 && h <= 6) h += 12;
    time = `${String(h % 24).padStart(2, '0')}${time.slice(2)}`;
  }

  if (take(/\s(عاجل|ضروري|مستعجل)\s/)) { priority = 'urgent'; found.push('عاجل'); }
  else if (take(/\s(مهم|مهمه|مهمة)\s/)) { priority = 'important'; found.push('مهم'); }

  // "مو حقتي: فلان" أو "انتظر فلان" تعني المهمة على شخص ثاني
  let person = '', mine = true;
  const pm2 = take(/\s(?:مو حقتي|انتظر|بانتظار)[:،]?\s([^\s]+)\s/);
  if (pm2) { mine = false; person = pm2[1]; found.push('على ' + person); }

  const title = s.replace(/\s+/g, ' ').trim();
  const projectId = classify(input);
  const proj = projectId && projectById(projectId);
  if (proj) { area = proj.area; found.push(proj.name); }
  if (!area) area = WORK_WORDS.some((w) => input.includes(w)) ? 'work' : 'personal';
  if (!date) date = base;
  if (!time && area === 'work') time = '10:00';

  return { title: title || input.trim(), date, time, priority, area, projectId, mine, person, found };
}

// إشعارات المنصة نفسها: تطلع على الجهاز وقت المهام اللي لها وقت، ووقت تذكير الناقص.
// تشتغل ما دام الموقع مفتوح (تبويب أو تطبيق مثبت). المنبه الأكيد يبقى موعد التقويم.
import * as M from './model.js';
import { today, nowHM } from './dates.js';

const KEY = 'tk.notify';
const SENT = 'tk.notified';
export const supported = () => typeof Notification !== 'undefined';
export const isOn = () => supported() && Notification.permission === 'granted' && localStorage.getItem(KEY) !== '0';

export async function show(title, body, url = '#/today') {
  const opt = { body, icon: './icon-192.png', badge: './icon-192.png', dir: 'rtl', lang: 'ar', tag: title, data: { url } };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) return reg.showNotification(title, opt);
  } catch { /* يكمل تحت */ }
  const n = new Notification(title, opt);
  n.onclick = () => { window.focus(); location.hash = url; n.close(); };
}

export async function enable() {
  if (!supported()) throw new Error('المتصفح هذا ما يدعم الإشعارات');
  const p = await Notification.requestPermission();
  if (p !== 'granted') throw new Error('ما سمحت بالإشعارات. فعلها من إعدادات المتصفح للموقع');
  localStorage.setItem(KEY, '1');
  await show('تذكيراتي', 'الإشعارات شغالة 👍');
}
export const disable = () => localStorage.setItem(KEY, '0');

function once(k) {
  const s = JSON.parse(localStorage.getItem(SENT) || '[]');
  if (s.includes(k)) return false;
  localStorage.setItem(SENT, JSON.stringify([...s, k].slice(-200)));
  return true;
}

export function check(missingTime) {
  if (!isOn()) return;
  const d = today(), now = nowHM();
  for (const t of M.tasksOn(d)) {
    if (!t.time || t._done || t._missed || t.time !== now) continue;
    if (t.habit && !t.alarm) continue;
    if (once(`t_${t.id}_${d}_${now}`)) show('⏰ ' + t.title, 'افتح تذكيراتي وصح عليها إذا خلصتها');
  }
  if (missingTime && now === missingTime && once('m_' + d)) {
    const n = M.missingCount() + M.missingDays(true).filter((x) => x.date === d).reduce((a, x) => a + x.habits.length + (x.weigh ? 1 : 0), 0);
    if (n) show('عبّ الناقص', `عندك ${n} ما سجلتها. تاخذ منك دقيقة`, '#/missing');
  }
}

let timer = null;
export function start(getMissingTime) {
  if (timer) return;
  const tick = () => check(getMissingTime());
  tick();
  timer = setInterval(tick, 20000);
}

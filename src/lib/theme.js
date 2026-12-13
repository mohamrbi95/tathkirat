// الوضع الليلي: يتبع الجهاز أو اختيار يدوي (محفوظ في الجهاز)
const KEY = 'tk.theme';
export const getThemePref = () => localStorage.getItem(KEY) || 'auto';
export function setThemePref(v) { localStorage.setItem(KEY, v); applyTheme(); }
const mq = window.matchMedia('(prefers-color-scheme: dark)');
export function applyTheme() {
  const p = getThemePref();
  const dark = p === 'dark' || (p === 'auto' && mq.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? '#111111' : '#f8f8f8';
}
mq.addEventListener('change', applyTheme);

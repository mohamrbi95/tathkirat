// ربط تقويم قوقل من المتصفح (Google Identity Services) — حسابين: شغل وشخصي
import { addDays } from './dates.js';
const SCOPE = 'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.readonly';
const LS = (acc) => `tk.gtoken.${acc}`;
let gisPromise = null;

function loadGis() {
  if (window.google && window.google.accounts) return Promise.resolve();
  if (gisPromise) return gisPromise;
  gisPromise = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => res();
    s.onerror = () => { gisPromise = null; rej(new Error('ما قدرت أحمّل خدمة قوقل')); };
    document.head.appendChild(s);
  });
  return gisPromise;
}

export function getToken(acc) {
  try {
    const t = JSON.parse(localStorage.getItem(LS(acc)));
    if (t && t.exp > Date.now() + 60000) return t.token;
  } catch {}
  return null;
}
// كم دقيقة باقي على انتهاء الربط (0 = منتهي)
export function minutesLeft(acc) {
  try { const t = JSON.parse(localStorage.getItem(LS(acc))); return t ? Math.max(0, Math.floor((t.exp - Date.now()) / 60000)) : 0; } catch { return 0; }
}
// ربط دائم عن طريق Google Apps Script داخل حساب قوقل (ما يحتاج تجديد)
const LSS = (acc) => `tk.gscript.${acc}`;
export const scriptUrl = (acc) => localStorage.getItem(LSS(acc)) || '';
export function setScriptUrl(acc, url) { url = (url || '').trim(); if (url) localStorage.setItem(LSS(acc), url); else localStorage.removeItem(LSS(acc)); }
export const ready = (acc) => !!scriptUrl(acc) || !!getToken(acc);
export const wasLinked = (acc) => !!scriptUrl(acc) || !!localStorage.getItem(LS(acc));
export const unlink = (acc) => localStorage.removeItem(LS(acc));

// يطلب توكن. أول مرة يطلب الموافقة، بعدها ضغطة وحدة بدون إزعاج
export async function connect(acc, email, clientId) {
  if (!clientId) throw new Error('أضف Client ID في الإعدادات أول');
  await loadGis();
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPE,
      hint: email,
      prompt: wasLinked(acc) ? '' : 'consent',
      callback: (r) => {
        if (r.error) {
          const blocked = /admin_policy|access_denied|org_internal|disallowed/i.test(r.error + ' ' + (r.error_description || ''));
          reject(new Error(blocked ? 'الشركة تمنع ربط هذا الحساب بتطبيق خارجي' : r.error_description || r.error));
          return;
        }
        localStorage.setItem(LS(acc), JSON.stringify({ token: r.access_token, exp: Date.now() + (r.expires_in || 3600) * 1000 }));
        resolve(r.access_token);
      },
      error_callback: (e) => reject(new Error(e.type === 'popup_closed' ? 'انقفلت نافذة قوقل' : e.message || e.type)),
    });
    client.requestAccessToken();
  });
}

async function viaScript(url, path, opts) {
  let res;
  try { res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ method: opts.method || 'GET', path, body: opts.body || null }) }); }
  catch { throw new Error('ما قدرت أوصل لسكربت قوقل'); }
  const j = await res.json().catch(() => null);
  if (!j) throw new Error('رد غريب من سكربت قوقل');
  if (j.status >= 400) throw new Error(j.data?.error?.message || j.data?.error || 'خطأ من سكربت قوقل');
  return j.data;
}
// يختار الطريق: السكربت (دائم) أو التوكن (ساعة)
async function call(acc, path, opts = {}) {
  const url = scriptUrl(acc);
  if (url) return viaScript(url, path, opts);
  const token = getToken(acc);
  if (!token) { const e = new Error('يحتاج تجديد'); e.expired = true; throw e; }
  return api(token, path, opts);
}
export async function testScript(url) { return viaScript(url, '/calendars/primary/events?maxResults=1', {}); }

async function api(token, path, opts = {}) {
  const res = await fetch('https://www.googleapis.com/calendar/v3' + path, { ...opts, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(opts.headers || {}) } });
  if (res.status === 401) { const e = new Error('انتهى الربط. اضغط تجديد'); e.expired = true; throw e; }
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error?.message || res.statusText);
  return res.status === 204 ? null : res.json();
}

export async function listEvents(acc, fromIso, toIso) {
  const q = new URLSearchParams({ timeMin: `${fromIso}T00:00:00+03:00`, timeMax: `${toIso}T23:59:59+03:00`, singleEvents: 'true', orderBy: 'startTime', maxResults: '250', timeZone: 'Asia/Riyadh' });
  const j = await call(acc, `/calendars/primary/events?${q}`);
  return (j.items || []).map((e) => ({
    id: e.id, acc, recurringEventId: e.recurringEventId || null, title: e.summary || '(بدون عنوان)', link: e.htmlLink, location: e.location || '',
    allDay: !!e.start.date,
    date: e.start.date || toRiyadh(e.start.dateTime).date,
    start: e.start.dateTime ? toRiyadh(e.start.dateTime).time : null,
    end: e.end.dateTime ? toRiyadh(e.end.dateTime).time : null,
  }));
}
function toRiyadh(dt) {
  const d = new Date(dt);
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(d);
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Riyadh', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
  return { date, time };
}

export async function deleteEvent(acc, id) {
  return call(acc, `/calendars/primary/events/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function addEvent(acc, { title, date, start, end, allDay, description, alarm, recurrence }) {
  const body = allDay || !start
    ? { summary: title, description, start: { date }, end: { date: addDays(date, 1) } }
    : { summary: title, description, start: { dateTime: `${date}T${start}:00`, timeZone: 'Asia/Riyadh' }, end: { dateTime: `${date}T${end || start}:00`, timeZone: 'Asia/Riyadh' } };
  if (recurrence) body.recurrence = recurrence;
  if (alarm) { body.reminders = { useDefault: false, overrides: [{ method: 'popup', minutes: 0 }] }; body.transparency = 'transparent'; }
  return call(acc, '/calendars/primary/events', { method: 'POST', body: JSON.stringify(body) });
}

// طبقة البيانات: نسخة محلية + قائمة تعديلات معلقة + مزامنة مع GitHub بدون ما يضيع شي
import { createRepo } from './github.js';

export const SCHEMA_VERSION = 1;
const LS_CACHE = 'tk.cache.v1';
const LS_PENDING = 'tk.pending.v1';
const LS_CONFIG = 'tk.config.v1';

const storage = typeof localStorage !== 'undefined' ? localStorage : (() => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; })();
const load = (k, d) => { try { return JSON.parse(storage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { storage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn('storage full', e); } };

export const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

let config = load(LS_CONFIG, null); // { mode: 'github'|'local', token, owner, repo }
let cache = load(LS_CACHE, {}); // path → { items, sha, at }
let pending = load(LS_PENDING, []); // [{ opId, path, type, itemId, patch, create, at }]
let repo = null;
let status = { state: 'idle', lastSync: null, error: null };
const listeners = new Set();
const loaded = new Set();
let flushing = null;
let timer = null;

const emit = () => { for (const fn of listeners) fn(); };
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const getStatus = () => ({ ...status, pending: pending.length });
const setStatus = (s) => { status = { ...status, ...s }; emit(); };

export const getConfig = () => config;
export function setConfig(c) {
  config = c;
  if (c) save(LS_CONFIG, c); else storage.removeItem(LS_CONFIG);
  repo = c && c.mode === 'github' ? createRepo(c) : null;
}
if (config && config.mode === 'github') repo = createRepo(config);
export const isLocal = () => !config || config.mode === 'local';
export const testConnection = (c) => createRepo(c).check();

function applyOps(items, ops) {
  const map = new Map(items.map((x) => [x.id, x]));
  for (const op of ops) {
    if (op.type === 'delete') { map.delete(op.itemId); continue; }
    const cur = map.get(op.itemId);
    if (cur) map.set(op.itemId, { ...cur, ...op.patch });
    else if (op.create) map.set(op.itemId, { ...op.patch });
  }
  return [...map.values()];
}

const persist = () => { save(LS_CACHE, cache); save(LS_PENDING, pending); };

// العناصر الحالية (النسخة المحلية فيها التعديلات المعلقة مطبقة)
export function items(path) {
  return cache[path] ? cache[path].items : [];
}
export const has = (path) => !!cache[path];

function localApply(op) {
  const cur = cache[op.path] || { items: [], sha: null, at: 0 };
  cache[op.path] = { ...cur, items: applyOps(cur.items, [op]) };
}

export function upsert(path, item) {
  const now = new Date().toISOString();
  const exists = items(path).some((x) => x.id === item.id);
  const id = item.id || uid();
  const patch = { ...item, id, updatedAt: now };
  if (!exists) patch.createdAt = item.createdAt || now;
  const op = { opId: uid('op'), path, type: 'upsert', itemId: id, patch, create: !exists, at: now };
  pending.push(op);
  localApply(op);
  persist();
  emit();
  scheduleFlush();
  return id;
}
// تعديل حقول محددة فقط (عشان ما نمسح تعديل جهاز ثاني على حقل ثاني)
export function patch(path, id, fields) {
  const now = new Date().toISOString();
  const op = { opId: uid('op'), path, type: 'upsert', itemId: id, patch: { ...fields, updatedAt: now }, create: false, at: now };
  pending.push(op);
  localApply(op);
  persist();
  emit();
  scheduleFlush();
}
export function remove(path, id) {
  const op = { opId: uid('op'), path, type: 'delete', itemId: id, at: new Date().toISOString() };
  pending.push(op);
  localApply(op);
  persist();
  emit();
  scheduleFlush();
}

function scheduleFlush() {
  if (isLocal()) { pending = []; persist(); return; }
  clearTimeout(timer);
  timer = setTimeout(() => flush(), 600);
}

async function pullOne(path) {
  const remote = await repo.read(path);
  const base = remote ? (Array.isArray(remote.data.items) ? remote.data.items : []) : [];
  const mine = pending.filter((o) => o.path === path);
  cache[path] = { items: applyOps(base, mine), sha: remote ? remote.sha : null, at: Date.now(), exists: !!remote };
}

// يجيب الملفات من GitHub (أو من النسخة المحلية إذا ما فيه نت)
export async function ensure(paths) {
  const need = paths.filter((p) => !loaded.has(p));
  need.forEach((p) => loaded.add(p));
  if (!need.length) return;
  if (isLocal()) { need.forEach((p) => { if (!cache[p]) cache[p] = { items: [], sha: null, at: Date.now() }; }); persist(); emit(); return; }
  await refresh(need);
}

export async function refresh(paths = [...loaded]) {
  if (isLocal() || !repo) return;
  setStatus({ state: 'syncing' });
  try {
    await flush(true);
    await Promise.all(paths.map(pullOne));
    persist();
    setStatus({ state: 'idle', lastSync: Date.now(), error: null });
  } catch (e) {
    setStatus({ state: e.status === 0 ? 'offline' : 'error', error: e.message });
  }
}

export async function flush(silent = false) {
  if (isLocal() || !repo) return;
  if (flushing) return flushing;
  if (!pending.length) return;
  flushing = (async () => {
    if (!silent) setStatus({ state: 'syncing' });
    try {
      const paths = [...new Set(pending.map((o) => o.path))];
      for (const path of paths) await flushPath(path);
      persist();
      if (!silent) setStatus({ state: 'idle', lastSync: Date.now(), error: null });
    } catch (e) {
      setStatus({ state: e.status === 0 ? 'offline' : 'error', error: e.message });
    } finally {
      flushing = null;
    }
  })();
  return flushing;
}

async function flushPath(path) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const ops = pending.filter((o) => o.path === path);
    if (!ops.length) return;
    const remote = await repo.read(path);
    const base = remote ? (Array.isArray(remote.data.items) ? remote.data.items : []) : [];
    const merged = applyOps(base, ops);
    const doc = { schemaVersion: (remote && remote.data.schemaVersion) || SCHEMA_VERSION, items: merged };
    try {
      const sha = await repo.write(path, doc, remote ? remote.sha : undefined, `تحديث من الموقع: ${path}`);
      const done = new Set(ops.map((o) => o.opId));
      pending = pending.filter((o) => !done.has(o.opId));
      const later = pending.filter((o) => o.path === path);
      cache[path] = { items: applyOps(merged, later), sha, at: Date.now(), exists: true };
      persist();
      emit();
      return;
    } catch (e) {
      if (e.status === 409 || e.status === 422) { await new Promise((r) => setTimeout(r, 300 + attempt * 400)); continue; }
      throw e;
    }
  }
  throw new Error('تعذر الحفظ بعد عدة محاولات');
}

// بدون نت: يرفع أول ما يرجع
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => flush());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
  setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 120000);
}

// للتصدير ولاستيراد البيانات الأولى
export function exportAll() {
  const out = {};
  for (const [p, v] of Object.entries(cache)) out[p] = { schemaVersion: SCHEMA_VERSION, items: v.items };
  return out;
}
export function seedLocal(path, list) {
  cache[path] = { items: list, sha: null, at: Date.now() };
  persist();
  emit();
}
export function resetDevice() {
  storage.removeItem(LS_CACHE); storage.removeItem(LS_PENDING); storage.removeItem(LS_CONFIG);
  cache = {}; pending = []; config = null; repo = null; loaded.clear();
}

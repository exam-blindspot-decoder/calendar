// 本機資料庫（IndexedDB），不連網
const NAME = 'ting-calendar', VER = 1, STORES = ['events', 'todos', 'photos', 'kv'];
let dbp;
function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(NAME, VER);
    r.onupgradeneeded = () => { const db = r.result; for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: s === 'kv' ? 'k' : 'id' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(store, mode); const s = t.objectStore(store); let out;
    Promise.resolve(fn(s)).then(v => { out = v; });
    t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
  });
}
const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
export const all = store => tx(store, 'readonly', s => req(s.getAll()));
export const get = (store, id) => tx(store, 'readonly', s => req(s.get(id)));
export const put = (store, v) => tx(store, 'readwrite', s => { s.put(v); });
export const del = (store, id) => tx(store, 'readwrite', s => { s.delete(id); });
export const clear = store => tx(store, 'readwrite', s => { s.clear(); });
export const kvGet = async (k, d) => { const r = await get('kv', k); return r ? r.v : d; };
export const kvSet = (k, v) => put('kv', { k, v });
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const b64 = blob => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });
export async function exportAll() {
  const photos = [];
  for (const p of await all('photos')) photos.push({ id: p.id, type: p.blob.type, data: await b64(p.blob), created: p.created });
  return { app: 'ting-calendar', version: 1, exportedAt: new Date().toISOString(), events: await all('events'), todos: await all('todos'), kv: await all('kv'), photos };
}
export async function importAll(data) {
  if (!data || data.app !== 'ting-calendar') throw new Error('不是這個 App 的備份檔');
  for (const s of STORES) await clear(s);
  for (const e of data.events || []) await put('events', e);
  for (const t of data.todos || []) await put('todos', t);
  for (const k of data.kv || []) await put('kv', k);
  for (const p of data.photos || []) { const blob = await (await fetch(p.data)).blob(); await put('photos', { id: p.id, blob, created: p.created }); }
}

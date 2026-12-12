// 日期工具：一律用「YYYY-MM-DD」字串與「天數」（1970-01-01 起算），避免時區誤差
export const pad = n => String(n).padStart(2, '0');
export const dn = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 864e5);
export const ymd = s => s.split('-').map(Number);
export const toDn = s => { const [y, m, d] = ymd(s); return dn(y, m, d); };
export const fromDn = n => { const t = new Date(n * 864e5); return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`; };
export const addDays = (s, k) => fromDn(toDn(s) + k);
export const dow = s => ((toDn(s) % 7) + 7 + 4) % 7; // 0=日
export const dim = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const today = () => { const t = new Date(); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; };
export const nowMin = () => { const t = new Date(); return t.getHours() * 60 + t.getMinutes(); };
export const mkDate = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
export const addMonths = (s, k) => { let [y, m, d] = ymd(s); m += k; y += Math.floor((m - 1) / 12); m = ((m - 1) % 12 + 12) % 12 + 1; return mkDate(y, m, Math.min(d, dim(y, m))); };
export const t2m = t => { if (!t) return null; const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const m2t = m => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
export const WD = ['日', '一', '二', '三', '四', '五', '六'];
export const fmtMD = s => { const [, m, d] = ymd(s); return `${m}月${d}日`; };
export const fmtTime = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); const p = h < 12 ? '上午' : '下午'; const hh = h % 12 || 12; return `${p}${hh}:${pad(m)}`; };

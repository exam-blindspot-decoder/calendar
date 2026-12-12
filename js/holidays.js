// 假日、節慶、節氣
import { TW_DAYS, TW_YEARS } from './data.js';
import { toLunar, solarTerm, lunarToSolar, termDate } from './lunar.js';
import { ymd, dow, dim, mkDate, addDays } from './date.js';

let custom = {}; // 使用者匯入的官方 CSV：{ 'YYYY-MM-DD': ['off'|'work', 名稱] }，以及 years
let customYears = [];
export function setCustomTW(map, years) { custom = map || {}; customYears = years || []; }
const twYears = () => new Set([...TW_YEARS, ...customYears]);

const nth = (y, m, wd, n) => { // 第 n 個星期 wd；n=-1 為最後一個
  if (n > 0) { const first = dow(mkDate(y, m, 1)); return mkDate(y, m, 1 + ((wd - first + 7) % 7) + (n - 1) * 7); }
  const last = dim(y, m), ld = dow(mkDate(y, m, last)); return mkDate(y, m, last - ((ld - wd + 7) % 7));
};
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
    h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
    mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
  return mkDate(y, mo, da);
}

const cache = new Map();
function yearTable(y) {
  if (cache.has(y)) return cache.get(y);
  const t = {}; const add = (d, kind, name) => { if (!d) return; (t[d] ||= []).push({ kind, name }); };
  // 中華節慶（農曆）
  const L = (m, d, n) => add(lunarToSolar(y, m, d), 'cn', n);
  L(1, 1, '春節'); L(1, 15, '元宵節'); L(5, 5, '端午節'); L(7, 7, '七夕'); L(7, 15, '中元節'); L(8, 15, '中秋節'); L(9, 9, '重陽節'); L(12, 8, '臘八'); L(12, 16, '尾牙');
  const ny = lunarToSolar(y + 1, 1, 1) || lunarToSolar(y, 1, 1);
  for (const nyd of [lunarToSolar(y, 1, 1), lunarToSolar(y + 1, 1, 1)]) { if (nyd) { const ce = addDays(nyd, -1); if (+ce.slice(0, 4) === y) add(ce, 'cn', '除夕'); } }
  add(termDate(y, '清明'), 'cn', '清明節'); add(termDate(y, '冬至'), 'cn', '冬至');
  add(nth(y, 5, 0, 2), 'cn', '母親節'); add(mkDate(y, 8, 8), 'cn', '父親節');
  // 日本
  const J = (d, n) => add(d, 'jp', n);
  J(mkDate(y, 1, 1), '日本元日'); J(nth(y, 1, 1, 2), '成人之日'); J(mkDate(y, 2, 11), '建國紀念日'); J(mkDate(y, 2, 23), '天皇誕生日'); J(mkDate(y, 3, 3), '女兒節');
  J(termDate(y, '春分'), '春分之日'); J(mkDate(y, 4, 29), '昭和之日'); J(mkDate(y, 5, 3), '憲法紀念日'); J(mkDate(y, 5, 4), '綠之日'); J(mkDate(y, 5, 5), '兒童之日');
  J(nth(y, 7, 1, 3), '海之日'); J(mkDate(y, 8, 11), '山之日'); J(nth(y, 9, 1, 3), '敬老之日'); J(termDate(y, '秋分'), '秋分之日'); J(nth(y, 10, 1, 2), '體育之日');
  J(mkDate(y, 11, 3), '文化之日'); J(mkDate(y, 11, 15), '七五三'); J(mkDate(y, 11, 23), '勤勞感謝日');
  // 韓國
  const K = (d, n) => add(d, 'kr', n); const KL = (m, d, n, k = 0) => { const s = lunarToSolar(y, m, d); if (s) K(addDays(s, k), n); };
  K(mkDate(y, 1, 1), '韓國新正'); KL(1, 1, '韓國春節', -1); KL(1, 1, '韓國春節'); KL(1, 1, '韓國春節', 1); K(mkDate(y, 3, 1), '三一節'); K(mkDate(y, 5, 5), '韓國兒童節');
  KL(4, 8, '佛誕日'); K(mkDate(y, 6, 6), '顯忠日'); K(mkDate(y, 8, 15), '韓國光復節'); KL(8, 15, '秋夕', -1); KL(8, 15, '秋夕'); KL(8, 15, '秋夕', 1);
  K(mkDate(y, 10, 3), '開天節'); K(mkDate(y, 10, 9), '韓文日');
  // 美國
  const U = (d, n) => add(d, 'us', n);
  U(mkDate(y, 1, 1), '美國新年'); U(nth(y, 1, 1, 3), '金恩紀念日'); U(mkDate(y, 2, 14), '情人節'); U(nth(y, 2, 1, 3), '總統日'); U(nth(y, 5, 1, -1), '陣亡將士紀念日');
  U(mkDate(y, 6, 19), '六月節'); U(mkDate(y, 7, 4), '美國獨立紀念日'); U(nth(y, 9, 1, 1), '美國勞動節'); U(nth(y, 10, 1, 2), '哥倫布日'); U(mkDate(y, 10, 31), '萬聖節');
  U(mkDate(y, 11, 11), '退伍軍人節'); U(nth(y, 11, 4, 4), '感恩節'); U(mkDate(y, 12, 25), '聖誕節');
  // 歐洲
  const E = (d, n) => add(d, 'eu', n); const es = easter(y);
  E(mkDate(y, 1, 1), '歐洲新年'); E(mkDate(y, 1, 6), '主顯節'); E(mkDate(y, 2, 14), '情人節'); E(addDays(es, -47), '狂歡節'); E(addDays(es, -2), '耶穌受難日'); E(es, '復活節');
  E(addDays(es, 1), '復活節星期一'); E(mkDate(y, 5, 1), '五一節'); E(mkDate(y, 5, 9), '歐洲日'); E(addDays(es, 39), '耶穌升天日'); E(addDays(es, 50), '聖靈降臨節星期一');
  E(mkDate(y, 11, 1), '諸聖節'); E(mkDate(y, 12, 24), '平安夜'); E(mkDate(y, 12, 25), '聖誕節'); E(mkDate(y, 12, 26), '節禮日'); E(mkDate(y, 12, 31), '跨年夜');
  cache.set(y, t); return t;
}

// 台灣固定國定假日（官方資料沒有的年份只顯示名稱）
const TW_FIXED = { '01-01': '開國紀念日', '02-28': '和平紀念日', '04-04': '兒童節', '05-01': '勞動節', '09-28': '教師節', '10-10': '國慶日', '10-25': '光復節', '12-25': '行憲紀念日' };

export function twInfo(s) {
  const y = +s.slice(0, 4);
  const c = custom[s] || (customYears.includes(y) ? null : TW_DAYS[s]);
  const known = twYears().has(y);
  const weekend = [0, 6].includes(dow(s));
  if (c) return { off: c[0] === 'off', work: c[0] === 'work', name: c[1], known };
  if (known) return { off: weekend, work: false, name: null, known };
  const name = TW_FIXED[s.slice(5)] || null;
  return { off: weekend || !!name, work: false, name, known };
}
export const isWorkday = s => { const t = twInfo(s); return t.work || !t.off; };
export function prevWorkday(s) { let d = s; for (let i = 0; i < 20 && !isWorkday(d); i++) d = addDays(d, -1); return d; }

// 一天的所有標籤，依優先順序
export function dayInfo(s, prefs = {}) {
  const tw = twInfo(s);
  const lunar = toLunar(s);
  const term = solarTerm(s);
  const all = yearTable(+s.slice(0, 4))[s] || [];
  const show = { cn: true, jp: !!prefs.jp, kr: !!prefs.kr, us: !!prefs.us, eu: !!prefs.eu };
  const fest = [];
  const seen = new Set();
  for (const f of all) if (show[f.kind] && !seen.has(f.name)) { seen.add(f.name); fest.push(f); }
  const labels = [];
  if (tw.name) labels.push({ text: tw.name, kind: 'holiday' });
  for (const f of fest) if (!labels.some(l => l.text.includes(f.name) || f.name.includes(l.text))) labels.push({ text: f.name, kind: f.kind === 'cn' ? 'festival' : 'foreign' });
  if (term && !labels.some(l => l.text.startsWith(term))) labels.push({ text: term, kind: 'term' });
  return { tw, lunar, term, labels, short: labels[0]?.text || (lunar ? lunar.label : '') , shortKind: labels[0]?.kind || 'lunar' };
}

// 解析人事行政總處 CSV（西元日期,星期,是否放假,備註）
export function parseDGPA(text) {
  const map = {}; const years = new Set();
  for (const line of text.replace(/^﻿/, '').split(/\r?\n/)) {
    const c = line.split(',').map(x => x.trim().replace(/^"|"$/g, ''));
    const m = c[0] && c[0].match(/^(\d{4})(\d{2})(\d{2})$/); if (!m) continue;
    const d = `${m[1]}-${m[2]}-${m[3]}`; years.add(+m[1]);
    const off = c[2] === '2'; const wkend = [0, 6].includes(dow(d)); const note = (c[3] || '').trim();
    if (off && !wkend) map[d] = ['off', note || '放假'];
    else if (!off && wkend) map[d] = ['work', note || '補行上班'];
    else if (note) map[d] = [off ? 'off' : 'work', note];
  }
  return { map, years: [...years] };
}

// 農曆換算與節氣（本機計算，資料表涵蓋 2020–2061）
import { LUNAR, LUNAR_BASE, TERMS, TERM_BASE } from './data.js';
import { toDn, ymd } from './date.js';

const MN = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '臘'];
const DN = ['初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十', '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十', '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'];
export const TERM_NAMES = ['小寒', '大寒', '立春', '雨水', '驚蟄', '春分', '清明', '穀雨', '立夏', '小滿', '芒種', '夏至', '小暑', '大暑', '立秋', '處暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至'];

// 回傳 {year, month, day, leap, monthDays, label, monthName}；超出範圍回傳 null
export function toLunar(s) {
  const n = toDn(s);
  for (let i = LUNAR.length - 1; i >= 0; i--) {
    const [start, leap, bits] = LUNAR[i];
    if (n < start) continue;
    let off = n - start;
    for (let k = 0; k < bits.length; k++) {
      const len = bits[k] === '1' ? 30 : 29;
      if (off < len) {
        let month, isLeap = false;
        if (leap && k === leap) { month = leap; isLeap = true; }
        else month = leap && k > leap ? k : k + 1;
        const day = off + 1;
        const monthName = (isLeap ? '閏' : '') + MN[month - 1] + '月';
        return { year: LUNAR_BASE + i, month, day, leap: isLeap, monthDays: len, monthName, dayName: DN[day - 1], label: day === 1 ? monthName : DN[day - 1] };
      }
      off -= len;
    }
    return null;
  }
  return null;
}

// 某天是否為節氣，回傳名稱或 null
export function solarTerm(s) {
  const [y, m, d] = ymd(s);
  const row = TERMS[y - TERM_BASE];
  if (!row) return null;
  for (const i of [(m - 1) * 2, (m - 1) * 2 + 1]) if (+row.substr(i * 2, 2) === d) return TERM_NAMES[i];
  return null;
}
export function termDate(y, name) {
  const row = TERMS[y - TERM_BASE]; const i = TERM_NAMES.indexOf(name);
  if (!row || i < 0) return null;
  return `${y}-${String(Math.floor(i / 2) + 1).padStart(2, '0')}-${row.substr(i * 2, 2)}`;
}
// 農曆月日 → 國曆（找該國曆年內的那一天）
export function lunarToSolar(gy, lm, ld) {
  for (const ly of [gy - 1, gy]) {
    const row = LUNAR[ly - LUNAR_BASE]; if (!row) continue;
    const [start, leap, bits] = row;
    let off = 0;
    for (let k = 0; k < bits.length; k++) {
      const isLeap = leap && k === leap; const month = leap && k > leap ? k : (isLeap ? leap : k + 1);
      const len = bits[k] === '1' ? 30 : 29;
      if (!isLeap && month === lm) {
        const day = ld === 30 && len === 29 ? 29 : ld;
        const t = new Date((start + off + day - 1) * 864e5);
        if (t.getUTCFullYear() === gy) return `${gy}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
      }
      off += len;
    }
  }
  return null;
}

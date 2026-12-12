// 口述內容解析：完全在本機執行，不連網
import { lunarToSolar } from './lunar.js';
import { today as todayFn, addDays, dow, ymd, mkDate, dim, toDn, pad } from './date.js';

const CN = { 零: 0, 〇: 0, 一: 1, 二: 2, 兩: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
function cnNum(s) {
  if (/^\d+$/.test(s)) return +s;
  if (s.includes('十')) {
    const [a, b] = s.split('十');
    return (a ? CN[a] : 1) * 10 + (b ? CN[b] : 0);
  }
  return [...s].reduce((v, c) => v * 10 + CN[c], 0);
}
const WDMAP = { 日: 0, 天: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 };
const W = '(?:週|周|星期|禮拜|礼拜)';
const P = '(?:凌晨|清晨|早上|上午|早|中午|下午|午後|傍晚|晚上|晚間|晚|半夜|夜間|夜裡)';

export function normalize(t) {
  t = t.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/：/g, ':').replace(/／/g, '/').replace(/～|〜/g, '~').replace(/[－—–]/g, '-')
    .replace(/(\S)\s+(?=\S)/g, (m, a, off, str) => {
      const b = str[off + m.length];
      return /[A-Za-z]/.test(a) && /[A-Za-z]/.test(b) ? a + ' ' : a;
    }).trim();
  // 中文數字（後面接時間單位時）轉阿拉伯數字
  t = t.replace(/([零〇一二兩两三四五六七八九十]+)(?=點|點鐘|時|分|號|号|日|月|年|天|次|個|个|週|周|星期|禮拜|小時|鐘頭|刻|半)/g, (m, n, off, str) => {
    const prev = str.slice(Math.max(0, off - 2), off);
    if (/(週|周|期|拜)$/.test(prev) && n.length === 1) return m; // 週三、星期一
    return String(cnNum(n));
  });
  t = t.replace(/(大)?后天/g, '$1後天').replace(/(然|以|之|稍|隨|随|最)后/g, '$1後').replace(/(\d+(?:天|週|周|星期|禮拜|個月|个月|年|小時|小时))后/g, '$1後');
  t = t.replace(/(\d+)(?:点)/g, '$1點').replace(/号/g, '號').replace(/个/g, '個').replace(/礼拜/g, '禮拜');
  return t;
}

// 斷句：標點與連接詞
const SEP = /[，,。；;\n!！?？]+|(?:還有|然後|另外|以及|接著|再來)/;
function splitItems(text) {
  return text.split(new RegExp(SEP.source, 'g')).map(s => s.trim()).filter(Boolean);
}

// 時間相關片段（也用於送 AI 前的遮蔽：只保留這些片段）
const TIME_PARTS = [
  `每(?:隔)?(?:\\d+)?個?${W}的?${W}?[一二三四五六日天](?:(?:、|跟|和|與|及|或|到|至|-|~)?${W}?[一二三四五六日天])*`,
  `每(?:隔)?(?:\\d+)?個?月的?(?:第\\d個|最後(?:一|1)個)${W}[一二三四五六日天]`, '每(?:隔)?(?:\\d+)?個?月的?(?:\\d{1,2}[號日]|最後(?:一|1)天|月底)',
  `每(?:隔)?(?:\\d+)?個?(?:天|日|${W}|月|年)`, `隔(?:週|周)(?:[一二三四五六日天](?:(?:、|跟|和|與|及|或)?${W}?[一二三四五六日天])*)?`, '天天', '平日', '工作日', '週末|周末',
  `(?:下下|下|這|这|本|上)?個?${W}[一二三四五六日天](?:(?:、|跟|和|與|及|或|到|至|-|~)?${W}?[一二三四五六日天])*`,
  `第\\d個${W}[一二三四五六日天]`, `最後(?:一|1)個${W}[一二三四五六日天]`, '最後(?:一|1)天', '月底', '月初',
  '今天|今日|今晚|明天|明日|明晚|後天|大後天|昨天',
  '(?:下下|下|這|这|本)個?月', '\\d+(?:天|週|周|個月|年)(?:後|以後)',
  '(?:民國)?\\d{2,4}年', '\\d{1,2}月(?:\\d{1,2}[日號]?)?', '\\d{1,2}[日號]', '\\d{1,2}/\\d{1,2}',
  `${P}?\\d{1,2}(?::\\d{2}|點(?:鐘)?(?:\\d{1,2}分?|半|\\d刻)?|時(?:\\d{1,2}分)?)`, P,
  '\\d+(?:個)?(?:小時|鐘頭)(?:半)?', '半小時', '整天|全天|一整天',
  '到|至|~|-|從|起|開始|為止|結束|之前|以前|前', '共?\\d+次', '的', '農曆', '每',
];
export const TIME_RE = new RegExp(TIME_PARTS.join('|'), 'g');

function nextWeekday(base, wd, mode) {
  // mode: 'next'=下週X, 'next2'=下下週X, 'this'=這週X, 'auto'=最近一個（含今天）
  const bd = dow(base);
  if (mode === 'auto') return addDays(base, (wd - bd + 7) % 7);
  const mon = addDays(base, -((bd + 6) % 7)); // 本週一
  const idx = (wd + 6) % 7; // 週一=0 … 週日=6
  const add = mode === 'next' ? 7 : mode === 'next2' ? 14 : 0;
  return addDays(mon, add + idx);
}
function fixYear(m, d, base) {
  let [y] = ymd(base);
  let s = mkDate(y, m, Math.min(d, dim(y, m)));
  if (toDn(s) < toDn(base)) s = mkDate(y + 1, m, Math.min(d, dim(y + 1, m)));
  return s;
}
function applyPeriod(h, p) {
  if (!p) return h >= 1 && h <= 6 ? h + 12 : h; // 沒講上下午：1–6 點當下午
  if (/中午/.test(p)) return h <= 4 ? h + 12 : h;
  if (/下午|午後|傍晚|晚|夜間|夜裡/.test(p)) return h < 12 ? h + 12 : h;
  if (/半夜|凌晨/.test(p)) return h === 12 ? 0 : h;
  return h === 12 ? 0 : h; // 上午、早上
}
function parseClock(s) {
  // s 例：晚上7點半、19:30、7點15分
  const m = s.match(new RegExp(`^(${P})?(\\d{1,2})(?::(\\d{2})|點(?:鐘)?(?:(\\d{1,2})分?|(半)|(\\d)刻)?|時(?:(\\d{1,2})分)?)$`));
  if (!m) return null;
  const p = m[1]; let h = +m[2]; let min = +(m[3] || m[4] || m[7] || 0);
  if (m[5]) min = 30; if (m[6]) min = 15 * +m[6];
  if (h > 24 || min > 59) return null;
  const explicit24 = h >= 13 || (!!m[3] && !p);
  if (!explicit24) h = applyPeriod(h, p);
  return { h: h % 24, m: min, p, hadPeriod: !!p || explicit24 };
}
const hm = c => `${pad(c.h)}:${pad(c.m)}`;

// 口說時的指令詞（「加入」「新增到行事曆」「幫我記一下」）不是事項名稱
const FILLER = '(?:(?:請|麻煩|幫我|幫忙|替我|我想|我要|要)?(?:加入|加進|加到|加上|新增|增加|排入|排進|排上|安排|記下來|記下|記一下|記錄|登記|寫入|寫進|寫上|放進|放到|放入|放在|建立|設定|設一個|設個|提醒我|提醒)(?:\\d*個)?(?:一下)?(?:到|進|在|成)?(?:我的)?(?:行事曆|行程|日曆|月曆|待辦)?(?:裡面|裡|上面|上|中)?|(?:到|進|在)?(?:我的)?(?:行事曆|日曆|月曆)(?:裡面|裡|上面|上|中)?)';
const HEAD = new RegExp(`^(?:${FILLER}|要|去|有|在|是|的|和|跟|與|從|起|開始|到|至|記得|幫我|我|要去|會|那天|當天|\\d*個|、|及|或|還有|以及)+`);
const TAIL = new RegExp(`(?:${FILLER}|的|要|起|開始|為止|結束|之前|前|有|在|到|至|、|跟|和|與|及|或|還有|以及|喔|哦|囉|吧|啊|一下)+$`);
function cleanTitle(s) {
  let prev;
  do { prev = s; s = s.replace(HEAD, '').replace(TAIL, '').trim(); } while (s !== prev && s);
  // 句中夾著指令詞：「研討會要加入」→「研討會」
  s = s.replace(new RegExp(`(?:要|請|幫我)?(?:加入|加進|加到|新增|排入|排進|記下|登記|寫入|放進|放到)(?:到|進|在)?(?:我的)?(?:行事曆|日曆|月曆)?(?:裡面|裡|上)?(?=$|\\s)`), '').trim();
  return s;
}

export function parseOne(raw, base = todayFn()) {
  const text = normalize(raw);
  const used = []; // [start,end]
  const take = (re, fn) => {
    const r = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    let m;
    while ((m = r.exec(text))) {
      const s = m.index, e = s + m[0].length;
      if (used.some(([a, b]) => s < b && e > a)) { r.lastIndex = s + 1; continue; }
      if (fn(m) !== false) used.push([s, e]);
    }
  };
  const it = { raw, title: '', date: null, endDate: null, startTime: null, endTime: null, allDay: false, rrule: null, kind: 'event', flags: [] };

  // ---- 重複規則 ----
  const wdList = s => [...new Set([...s.replace(new RegExp(W, 'g'), '').matchAll(/[一二三四五六日天]/g)].map(x => WDMAP[x[0]]))];
  take(new RegExp(`每(?:隔)?(\\d+)?個?${W}的?${W}?([一二三四五六日天](?:(?:、|跟|和|與|及|或)?${W}?[一二三四五六日天])*)(?:(?:到|至|-|~)${W}?([一二三四五六日天]))?`), m => {
    let days = wdList(m[2]);
    if (m[3]) { const a = days[0], b = WDMAP[m[3]]; days = []; for (let i = a; ; i = (i + 1) % 7) { days.push(i); if (i === b || days.length > 7) break; } }
    it.rrule = { freq: 'weekly', interval: m[1] ? +m[1] : 1, byday: days.sort() };
  });
  take(new RegExp(`隔(?:週|周)([一二三四五六日天](?:(?:、|跟|和|與|及|或)?${W}?[一二三四五六日天])*)?`), m => { it.rrule = { freq: 'weekly', interval: 2, byday: m[1] ? wdList(m[1]).sort() : [] }; });
  take(new RegExp(`每?(?:個)?(?:平日|工作日)|每${W}?(?:一到五|1到5)`), () => { it.rrule = { freq: 'weekly', interval: 1, byday: [1, 2, 3, 4, 5] }; });
  take(/每個?(?:週末|周末)/, () => { it.rrule = { freq: 'weekly', interval: 1, byday: [0, 6] }; });
  take(/每(?:隔)?(\d+)?個?(?:天|日)(?!\d)|天天/, m => { it.rrule = { freq: 'daily', interval: m[1] ? +m[1] : 1 }; });
  take(new RegExp(`每(?:隔)?(\\d+)?個?月的?(?:第(\\d)個|(最後(?:一|1))個)${W}([一二三四五六日天])`), m => {
    it.rrule = { freq: 'monthly', interval: m[1] ? +m[1] : 1, nth: m[3] ? -1 : +m[2], wd: WDMAP[m[4]] };
  });
  take(/每(?:隔)?(\d+)?個?月的?(?:(\d{1,2})[號日]|(最後(?:一|1)天|月底))/, m => {
    it.rrule = { freq: 'monthly', interval: m[1] ? +m[1] : 1, bymonthday: m[3] ? -1 : +m[2] };
  });
  take(/每年的?(農曆)?(\d{1,2})月(\d{1,2})[日號]?/, m => {
    if (m[1]) { it.rrule = { freq: 'yearly', interval: 1, lunar: { m: +m[2], d: +m[3] } }; it.flags.push('lunar'); }
    else { it.rrule = { freq: 'yearly', interval: 1 }; it.date = fixYear(+m[2], +m[3], base); }
  });
  take(/每(?:隔)?(\d+)?個?(週|周|星期|禮拜|月|年)(?![一二三四五六日天\d])/, m => {
    if (it.rrule) return false;
    const f = /月/.test(m[2]) ? 'monthly' : /年/.test(m[2]) ? 'yearly' : 'weekly';
    it.rrule = { freq: f, interval: m[1] ? +m[1] : 1 }; if (f === 'weekly') it.rrule.byday = [];
  });
  if (it.rrule) {
    take(/(?:共|總共)?(\d+)次/, m => { it.rrule.count = +m[1]; });
    take(/(?:到|至|直到)(?:(\d{4})年)?(\d{1,2})月(?:(\d{1,2})[日號]?|底)(?:為止|結束)?/, m => {
      const y = m[1] ? +m[1] : null, mo = +m[2];
      let s = m[3] ? (y ? mkDate(y, mo, +m[3]) : fixYear(mo, +m[3], base)) : (y ? mkDate(y, mo, dim(y, mo)) : fixYear(mo, 1, base).replace(/-01$/, '-' + pad(dim(+fixYear(mo, 1, base).slice(0, 4), mo))));
      it.rrule.until = s;
    });
  }

  // ---- 日期 ----
  const setDate = (s, m) => { if (!it.date) it.date = s; else if (!it.endDate && toDn(s) >= toDn(it.date)) it.endDate = s; else return false; };
  take(/(?:從)?(?:民國(\d{2,3})|(\d{4}))年(\d{1,2})月(\d{1,2})[日號]?(?:起|開始)?/, m => {
    const y = m[1] ? +m[1] + 1911 : +m[2]; return setDate(mkDate(y, +m[3], +m[4]));
  });
  take(/(?:從)?(\d{1,2})月(\d{1,2})(?:[日號]|(?![\d:點時]))(?:起|開始)?(?:(?:到|至|-|~)(\d{1,2})[日號])?/, m => {
    const mo = +m[1], d = +m[2]; if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
    const r = setDate(fixYear(mo, d, base));
    if (r === false) return false;
    if (m[3] && +m[3] > d) it.endDate = mkDate(+it.date.slice(0, 4), mo, +m[3]);
  });
  take(/(\d{1,2})\/(\d{1,2})(?!\d)/, m => { const mo = +m[1], d = +m[2]; if (mo > 12 || d > 31) return false; return setDate(fixYear(mo, d, base)); });
  take(/大後天|後天|明天|明日|明晚|今天|今日|今晚/, m => {
    const k = { 今天: 0, 今日: 0, 今晚: 0, 明天: 1, 明日: 1, 明晚: 1, 後天: 2, 大後天: 3 }[m[0]];
    if (/晚/.test(m[0])) it._period = '晚上';
    return setDate(addDays(base, k));
  });
  take(new RegExp(`(下下|下|這|这|本)?個?${W}([一二三四五六日天])`), m => {
    if (it.rrule && it.rrule.freq === 'weekly') { if (it.rrule.byday.length) return false; it.rrule.byday = [WDMAP[m[2]]]; return; }
    const mode = m[1] === '下下' ? 'next2' : m[1] === '下' ? 'next' : m[1] ? 'this' : 'auto';
    return setDate(nextWeekday(base, WDMAP[m[2]], mode));
  });
  take(/(下下|下|這|这|本)個?月的?(\d{1,2})[號日]/, m => {
    const k = m[1] === '下下' ? 2 : m[1] === '下' ? 1 : 0;
    let [y, mo] = ymd(base); mo += k; while (mo > 12) { mo -= 12; y++; }
    return setDate(mkDate(y, mo, Math.min(+m[2], dim(y, mo))));
  });
  take(/(\d+)(天|週|周|個月)(?:後|以後)/, m => {
    const n = +m[1]; if (m[2] === '天') return setDate(addDays(base, n));
    if (/週|周/.test(m[2])) return setDate(addDays(base, 7 * n));
    let [y, mo, d] = ymd(base); mo += n; while (mo > 12) { mo -= 12; y++; } return setDate(mkDate(y, mo, Math.min(d, dim(y, mo))));
  });
  take(/(?:(\d{1,2})月)?月底/, m => {
    let [y, mo] = ymd(base); if (m[1]) { const t = fixYear(+m[1], 1, mkDate(y, mo, 1)); y = +t.slice(0, 4); mo = +m[1]; }
    return setDate(mkDate(y, mo, dim(y, mo)));
  });
  take(/(?<![\d月\/])(\d{1,2})[號日](?!\d)/, m => {
    const d = +m[1]; if (d < 1 || d > 31) return false;
    if (it.rrule && it.rrule.freq === 'monthly' && !it.rrule.bymonthday) { it.rrule.bymonthday = d; return; }
    let [y, mo] = ymd(base); let s = mkDate(y, mo, Math.min(d, dim(y, mo)));
    if (toDn(s) < toDn(base)) { mo++; if (mo > 12) { mo = 1; y++; } s = mkDate(y, mo, Math.min(d, dim(y, mo))); }
    return setDate(s);
  });

  // ---- 時間 ----
  take(/整天|全天|一整天/, () => { it.allDay = true; });
  const clockRe = `(?:${P})?\\d{1,2}(?::\\d{2}|點(?:鐘)?(?:\\d{1,2}分?|半|\\d刻)?|時(?:\\d{1,2}分)?)`;
  take(new RegExp(`(?:從)?(${P})?(${clockRe.replace(`(?:${P})?`, '')})(?:(?:到|至|-|~)(${clockRe}))?`), m => {
    if (it.startTime) {
      if (it.endTime || !/(?:到|至|~|-)\s*$/.test(text.slice(0, m.index)) || m[3]) return false;
      const b = parseClock((m[1] || '') + m[2]) || null; if (!b) return false;
      const [sh, sm] = it.startTime.split(':').map(Number); let bm = b.h * 60 + b.m; const am = sh * 60 + sm;
      if (!m[1] && /下午|晚|傍晚|午後|夜/.test(it._p0 || '') && b.h < 12) bm = (b.h + 12) * 60 + b.m;
      if (bm <= am && bm + 720 > am) bm += 720;
      it.endTime = `${pad(Math.floor(bm / 60) % 24)}:${pad(bm % 60)}`; return;
    }
    const p = m[1] || it._period || null;
    const a = parseClock((p || '') + m[2]); if (!a) return false;
    it._p0 = a.p || '';
    if (!m[1] && it._period && !a.hadPeriod) { /* 今晚8點 */ }
    it.startTime = hm(a);
    if (m[3]) {
      let b = parseClock(m[3]) || null;
      if (b) {
        if (!/^(凌晨|清晨|早上|上午|早|中午|下午|午後|傍晚|晚上|晚間|晚|半夜|夜間|夜裡)/.test(m[3]) && a.p) b = parseClock(a.p + m[3]) || b;
        let bm = b.h * 60 + b.m; const am = a.h * 60 + a.m;
        if (bm <= am && bm + 720 > am) bm += 720;
        it.endTime = `${pad(Math.floor(bm / 60) % 24)}:${pad(bm % 60)}`;
      }
    }
  });
  take(/(\d+)(?:個)?(?:小時|鐘頭)(半)?|半小時/, m => {
    if (!it.startTime || it.endTime) return false;
    const mins = m[0] === '半小時' ? 30 : (+m[1]) * 60 + (m[2] ? 30 : 0);
    const [h, mi] = it.startTime.split(':').map(Number); const e = h * 60 + mi + mins;
    it.endTime = `${pad(Math.floor(e / 60) % 24)}:${pad(e % 60)}`;
  });
  take(new RegExp(P), m => { if (it.startTime) return false; it._period = m[0]; });

  // ---- 種類與標題 ----
  const rest = [...text].map((c, i) => used.some(([a, b]) => i >= a && i < b) ? '\u0000' : c).join('');
  let title = rest.split('\u0000').map(s => s.trim()).filter(Boolean).map(cleanTitle).filter(Boolean).join(' ');
  it.title = title.replace(/\s+/g, ' ').trim();
  const firstTitle = [...rest].findIndex(c => c !== '\u0000' && c.trim()), firstUsed = used.length ? Math.min(...used.map(u => u[0])) : -1;
  it._titleFirst = !!it.title && firstTitle >= 0 && firstUsed >= 0 && firstTitle < firstUsed;
  if (/卡費|信用卡|繳費|帳單|繳款/.test(it.title)) it.kind = 'payment';
  if (it.kind === 'payment' && it.rrule && it.rrule.freq === 'monthly' && !it.rrule.bymonthday && !it.rrule.nth && it.date) it.rrule.bymonthday = +it.date.slice(8);

  // ---- 補齊開始日 ----
  if (it.rrule) {
    const r = it.rrule;
    if (r.freq === 'weekly' && !r.byday.length) r.byday = [dow(it.date || base)];
    if (r.freq === 'monthly' && !r.bymonthday && r.nth == null) r.bymonthday = +(it.date || base).slice(8);
    if (r.freq === 'yearly' && r.lunar) {
      const y = +base.slice(0, 4); let s = lunarToSolar(y, r.lunar.m, r.lunar.d);
      if (!s || toDn(s) < toDn(base)) s = lunarToSolar(y + 1, r.lunar.m, r.lunar.d);
      it.date = s;
    }
    if (!it.date) it.date = firstMatch(r, base);
    else if (!r.lunar) { const f = firstMatch(r, it.date); if (f) it.date = f; }
  }
  if (!it.date && !it.rrule) {
    if (it.startTime) { it.date = base; it.flags.push('assumedToday'); }
    else it.flags.push('nodate');
  }
  if (!it.startTime && it.date) it.allDay = true;
  if (it.startTime && !it.endTime) { const [h, mi] = it.startTime.split(':').map(Number); const e = Math.min(h * 60 + mi + 60, 23 * 60 + 59); it.endTime = `${pad(Math.floor(e / 60))}:${pad(e % 60)}`; it.flags.push('assumedEnd'); }
  if (!it.title) it.flags.push('notitle');
  delete it._period; delete it._p0;
  return it;
}

// 從 base（含）起第一個符合規則的日子
export function firstMatch(r, base) {
  for (let i = 0; i < 800; i++) {
    const s = addDays(base, i), [y, m, d] = ymd(s);
    if (r.freq === 'daily') return s;
    if (r.freq === 'weekly' && r.byday.includes(dow(s))) return s;
    if (r.freq === 'monthly') {
      if (r.bymonthday != null) { const t = r.bymonthday === -1 ? dim(y, m) : r.bymonthday; if (d === t) return s; }
      else if (r.nth != null && dow(s) === r.wd) { const k = Math.ceil(d / 7); if (k === r.nth || (r.nth === -1 && d + 7 > dim(y, m))) return s; }
    }
    if (r.freq === 'yearly' && !r.lunar) return s;
  }
  return null;
}

// 整段口述 → 多筆
const LJ = '(?:、|跟|和|與|及|或|還有|以及)';
// 「12月15、22、29日」「15、22跟29號」展開成一個一個日期
export function expandDateLists(t) {
  t = t.replace(new RegExp(`(\\d{1,2})月(\\d{1,2})[日號]?((?:${LJ}\\d{1,2}(?![\\d月\\/:點])[日號]?)+)`, 'g'), (m, mo, d1, rest) => {
    const ds = [d1, ...rest.split(new RegExp(LJ)).map(x => x.replace(/[日號]/, '')).filter(Boolean)];
    return ds.map(d => `${mo}月${d}日`).join('、');
  });
  t = t.replace(new RegExp(`(?<![\\d月\\/:點])(\\d{1,2})((?:${LJ}\\d{1,2})+)([日號])`, 'g'), (m, d1, rest, suf) => {
    const ds = [d1, ...rest.split(new RegExp(LJ)).filter(Boolean)];
    return ds.map(d => d + suf).join('、');
  });
  return t;
}
export function parseText(text, base = todayFn()) {
  const out = [];
  for (const seg of splitItems(expandDateLists(normalize(text)))) {
    for (const part of autoSplit(seg)) out.push(parseOne(part, base));
  }
  return shareTitles(joinTitleOnly(out.filter(it => it.title || it.date || it.rrule || it.startTime)));
}
// 口說常把名稱和時間分兩句：「研討會，然後後天下午」「讀書會，12月15號，12月22號」「後天下午，研討會」
function joinTitleOnly(items) {
  const titleOnly = it => it.title && !it.date && !it.rrule && !it.startTime;
  const untitled = it => !it.title && (it.date || it.rrule || it.startTime);
  const give = (to, from) => {
    to.title = from.title; to._titleFirst = from._titleFirst;
    if (/卡費|信用卡|繳費|帳單|繳款/.test(to.title)) to.kind = 'payment';
    to.flags = to.flags.filter(f => f !== 'notitle'); to.flags.push('sharedTitle');
  };
  for (let i = 0; i < items.length; i++) {
    if (!titleOnly(items[i])) continue;
    let j = i + 1; while (j < items.length && untitled(items[j])) j++;
    // 後面緊接「日期在前、名稱在後」的一筆（12月15、22號讀書會），那些日期歸它，不歸這個名稱
    if (j > i + 2 && items[j] && items[j].title && !items[j]._titleFirst) j = i + 2;
    let k = i - 1; while (k >= 0 && untitled(items[k])) k--;
    if (j > i + 1) { for (let x = i + 1; x < j; x++) give(items[x], items[i]); }
    else if (k < i - 1) { for (let x = k + 1; x < i; x++) give(items[x], items[i]); }
    else continue;
    items.splice(i, 1); i--;
  }
  return items;
}
// 只講日期、沒講名稱的那幾筆，跟著同一句裡的事項名稱與時間
function shareTitles(items) {
  const bare = it => !it.title && it.date && !it.rrule && !it.flags.includes('assumedToday');
  const onlyTime = it => !it.title && it.flags.includes('assumedToday') && !it.rrule;
  const copy = (to, from) => {
    to.title = from.title; to.kind = from.kind;
    if (!to.startTime && from.startTime) { to.startTime = from.startTime; to.endTime = from.endTime; to.allDay = false; }
    to.flags = to.flags.filter(f => f !== 'notitle'); to.flags.push('sharedTitle');
  };
  for (let i = 0; i < items.length; i++) {
    if (!bare(items[i])) continue;
    let j = i; while (j < items.length && bare(items[j])) j++;
    const after = items[j], before = items[i - 1];
    let donor = null;
    if (after && after.title && !after._titleFirst && after.date && !after.rrule) donor = after;
    else if (before && before.title && before._titleFirst && before.date && !before.rrule) donor = before;
    else if (after && after.title && !after.rrule) donor = after;
    if (donor) for (let k = i; k < j; k++) copy(items[k], donor);
    i = j - 1;
  }
  // 最後補一句「晚上七點」：套用到前面還沒有時間、同名稱的幾筆
  for (let i = items.length - 1; i > 0; i--) {
    const t = items[i]; if (!onlyTime(t)) continue;
    const prev = items[i - 1]; if (!prev.title) continue;
    let k = i - 1;
    while (k >= 0 && items[k].title === prev.title && !items[k].rrule) {
      if (!items[k].startTime || items[k].flags.includes('assumedEnd') && !t.flags.includes('assumedEnd')) { items[k].startTime = t.startTime; items[k].endTime = t.endTime; items[k].allDay = false; items[k].flags = items[k].flags.filter(f => f !== 'assumedEnd'); if (t.flags.includes('assumedEnd')) items[k].flags.push('assumedEnd'); }
      k--;
    }
    items.splice(i, 1);
  }
  items.forEach(it => delete it._titleFirst);
  return items;
}

// 沒有標點時，依「時間片段／事項名稱」交替出現的位置切開
export function autoSplit(seg) {
  const spans = [];
  const re = new RegExp(TIME_RE.source, 'g'); let m;
  while ((m = re.exec(seg))) { if (!m[0]) { re.lastIndex++; continue; } spans.push([m.index, m.index + m[0].length]); }
  const glue = /^(?:到|至|~|-|的|從|起|開始|為止|結束|之前|以前|前|每)$/;
  // 合併相鄰的時間片段
  const groups = [];
  for (const [a, b] of spans) {
    const word = seg.slice(a, b);
    const last = groups[groups.length - 1];
    if (last && a === last[1]) last[1] = b;
    else if (!glue.test(word) || !last) groups.push([a, b]);
    else if (last) groups.push([a, b]);
  }
  const real = groups.filter(([a, b]) => !glue.test(seg.slice(a, b)));
  if (real.length < 2) return [seg];
  const startsWithTime = real[0][0] === 0;
  const cuts = [];
  for (let i = 1; i < real.length; i++) {
    const gap = seg.slice(real[i - 1][1], real[i][0]);
    if (!gap.replace(/[到至~\-的從起、跟和與及或]|還有|以及/g, '').trim() && !/^[到至~\-]/.test(gap.trim()) && /[、跟和與及或]|還有|以及/.test(gap)) { cuts.push(startsWithTime ? real[i][0] : real[i - 1][1]); continue; }
    if (!gap.replace(/[到至~\-的從起]/g, '').trim()) continue; // 兩段時間之間沒有事項名稱
    const w = seg.slice(real[i][0], real[i][1]);
    if (/^(?:到|至|直到|共|總共)|^\d+次|(?:為止|結束)$/.test(w)) continue; // 結束日、次數屬於前一筆
    if (startsWithTime) cuts.push(real[i][0]);
    else {
      // 事項在前：在下一段事項開始處切（時間片段之後）
      if (real[i - 1][1] < real[i][0]) cuts.push(real[i - 1][1]);
    }
  }
  if (!cuts.length) return [seg];
  const parts = []; let p = 0;
  for (const c of cuts) { parts.push(seg.slice(p, c)); p = c; }
  parts.push(seg.slice(p));
  // 若事項在前的切法導致最後一段沒有時間，則合併回去
  return parts.map(s => s.trim()).filter(Boolean);
}

// 送 AI 前遮蔽：只保留時間相關片段，其他換成代號
export function mask(seg) {
  const text = normalize(seg); const map = {}; let k = 0; let out = ''; let last = 0;
  const re = new RegExp(TIME_RE.source, 'g'); let m;
  const code = s => { const c = '事項' + String.fromCharCode(65 + k++); map[c] = s; return c; };
  while ((m = re.exec(text))) {
    if (!m[0]) { re.lastIndex++; continue; }
    if (m.index > last) out += `[${code(text.slice(last, m.index))}]`;
    out += m[0]; last = m.index + m[0].length;
  }
  if (last < text.length) out += `[${code(text.slice(last))}]`;
  return { masked: out, map };
}
export function unmask(s, map) { return (s || '').replace(/\[?(事項[A-Z])\]?/g, (x, c) => map[c] ?? x); }

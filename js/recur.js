// 重複行程展開（依 RFC 5545 的意思：COUNT 從第一次算起、EXDATE 不影響次數）
import { toDn, fromDn, ymd, dim, dow, addDays, t2m } from './date.js';
import { lunarToSolar } from './lunar.js';

export function matches(r, start, s) {
  const n = toDn(s), n0 = toDn(start);
  if (n < n0) return false;
  const [y, m, d] = ymd(s), [y0, m0, d0] = ymd(start);
  const iv = r.interval || 1;
  switch (r.freq) {
    case 'daily': return (n - n0) % iv === 0;
    case 'weekly': {
      const wk = x => Math.floor((x + 3) / 7); // 週一為一週開始
      if ((wk(n) - wk(n0)) % iv) return false;
      return (r.byday && r.byday.length ? r.byday : [dow(start)]).includes(dow(s));
    }
    case 'monthly': {
      if (((y - y0) * 12 + m - m0) % iv) return false;
      if (r.nth != null) {
        if (dow(s) !== r.wd) return false;
        return r.nth === -1 ? d + 7 > dim(y, m) : Math.ceil(d / 7) === r.nth;
      }
      const md = r.bymonthday ?? d0;
      if (md === -1) return d === dim(y, m);
      if (r.clamp) return d === Math.min(md, dim(y, m));
      return d === md;
    }
    case 'yearly': {
      if ((y - y0) % iv) return false;
      if (r.lunar) return lunarToSolar(y, r.lunar.m, r.lunar.d) === s;
      return m === m0 && d === d0;
    }
  }
  return false;
}

// 傳回 [from, to] 之間（含）每一次發生的日期（原始日期，未套用個別修改）
export function rawDates(ev, from, to) {
  const out = [];
  if (!ev.rrule) { if (ev.date >= from && ev.date <= to) out.push(ev.date); return out; }
  const r = ev.rrule; const lim = r.until && r.until < to ? r.until : to;
  let count = 0;
  const startScan = r.count ? ev.date : (from > ev.date ? from : ev.date);
  // 月、年規則逐月跳以加快
  for (let n = toDn(startScan), e = toDn(lim); n <= e; n++) {
    const s = fromDn(n);
    if (matches(r, ev.date, s)) {
      count++;
      if (r.count && count > r.count) break;
      if (s >= from) out.push(s);
    }
  }
  return out;
}

// 展開成實際顯示的行程（含單次修改、取消、改期）
export function expand(ev, from, to) {
  const ov = ev.overrides || {}, ex = new Set(ev.exdates || []);
  const res = [];
  const span = ev.endDate ? toDn(ev.endDate) - toDn(ev.date) : 0;
  const wFrom = span ? addDays(from, -span) : from;
  for (const d of rawDates(ev, wFrom, to)) {
    if (ex.has(d)) continue;
    const o = ov[d];
    if (o && o.date && o.date !== d) continue; // 改期的另外處理
    res.push(inst(ev, d, o));
  }
  for (const [orig, o] of Object.entries(ov)) {
    if (!o.date || o.date === orig || ex.has(orig)) continue;
    if (o.date >= wFrom && o.date <= to && rawDates(ev, orig, orig).length) res.push(inst(ev, orig, o));
  }
  return res.filter(x => (x.endDate || x.date) >= from);
}
function inst(ev, orig, o = {}) {
  const span = ev.endDate ? toDn(ev.endDate) - toDn(ev.date) : 0;
  const date = o.date || orig;
  const x = { ...ev, ...o, id: ev.id, key: ev.id + '|' + orig, orig, date, recurring: !!ev.rrule };
  x.endDate = span ? addDays(date, span) : null;
  delete x.overrides; delete x.exdates;
  return x;
}

// 時間重疊檢查（只檢查有時間的行程）
export function conflicts(cand, events, horizonDays = 120) {
  if (cand.allDay || !cand.startTime) return [];
  const from = cand.date, to = cand.rrule ? addDays(cand.date, horizonDays) : cand.date;
  const mine = expand(cand, from, to).map(x => x.date);
  const set = new Set(mine); const hits = new Map();
  const a0 = t2m(cand.startTime), a1 = t2m(cand.endTime) ?? a0 + 60;
  for (const ev of events) {
    if (ev.id === cand.id || ev.allDay || !ev.startTime) continue;
    for (const o of expand(ev, from, to)) {
      if (!set.has(o.date) || o.allDay) continue;
      const b0 = t2m(o.startTime), b1 = t2m(o.endTime) ?? b0 + 60;
      if (a0 < b1 && b0 < a1) { if (!hits.has(ev.id)) hits.set(ev.id, { title: o.title, date: o.date, startTime: o.startTime, endTime: o.endTime }); }
    }
  }
  return [...hits.values()];
}

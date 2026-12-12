// 匯出 .ics（含提醒），交給 iPhone 內建行事曆在本機發通知
import { expand, rawDates } from './recur.js';
import { addDays, today, t2m, pad, toDn, dow } from './date.js';
import { prevWorkday } from './holidays.js';

const WD2 = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const esc = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const d8 = s => s.replace(/-/g, '');
const dt = (s, t) => `${d8(s)}T${t.replace(':', '')}00`;
function fold(line) {
  const enc = new TextEncoder(); if (enc.encode(line).length <= 75) return line;
  const out = []; let cur = '', n = 0;
  for (const ch of line) { const b = enc.encode(ch).length; if (n + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; n = 0; } cur += ch; n += b; }
  out.push(cur); return out.join('\r\n ');
}
const dur = mins => { const neg = mins < 0; mins = Math.abs(mins); const h = Math.floor(mins / 60), m = mins % 60; return `${neg ? '-' : ''}PT${h ? h + 'H' : ''}${m || !h ? m + 'M' : ''}`; };
const alarm = (trig, text) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(text)}`, `TRIGGER:${trig}`, 'END:VALARM'];

function ruleStr(r, ev) {
  const p = [`FREQ=${r.freq.toUpperCase()}`];
  if ((r.interval || 1) > 1) p.push(`INTERVAL=${r.interval}`);
  if (r.freq === 'weekly') p.push(`BYDAY=${(r.byday && r.byday.length ? r.byday : [dow(ev.date)]).map(i => WD2[i]).join(',')}`);
  if (r.freq === 'monthly') { if (r.nth != null) p.push(`BYDAY=${r.nth}${WD2[r.wd]}`); else p.push(`BYMONTHDAY=${r.bymonthday ?? +ev.date.slice(8)}`); }
  if (r.count) p.push(`COUNT=${r.count}`);
  else if (r.until) p.push(ev.allDay ? `UNTIL=${d8(r.until)}` : `UNTIL=${d8(addDays(r.until, 1))}T000000Z`.replace(/T000000Z$/, 'T155959Z').replace(d8(addDays(r.until, 1)), d8(r.until)));
  return p.join(';');
}

// 提醒設定：單一行程的設定優先，否則用全域開關
// 預設不寫名稱：iCloud 同步後只看得到時間
let SHOW = false;
const N = t => SHOW ? t : '行程';
export const remindOn = (ev, s, key) => (ev.reminders && ev.reminders[key] != null) ? ev.reminders[key] : !!s[key];

function alarmsFor(ev, s) {
  const out = [];
  const [eh, em] = (s.eveTime || '20:00').split(':').map(Number); const eve = eh * 60 + em; // 前一天提醒的時間
  if (ev.allDay) {
    if (remindOn(ev, s, 'dayBefore')) out.push(...alarm(dur(-(1440 - eve)), `明天：${N(ev.title)}`));
  } else {
    const st = t2m(ev.startTime);
    if (remindOn(ev, s, 'dayBefore')) out.push(...alarm(dur(-(st + 1440 - eve)), `明天 ${ev.startTime} ${N(ev.title)}`));
    if (remindOn(ev, s, 'hourBefore')) out.push(...alarm('-PT1H', `一小時後：${N(ev.title)}`));
  }
  return out;
}

function timeLines(ev, date) {
  if (ev.allDay || !ev.startTime) {
    const end = addDays(ev.endDate && ev.endDate > date ? ev.endDate : date, 1);
    return [`DTSTART;VALUE=DATE:${d8(date)}`, `DTEND;VALUE=DATE:${d8(end)}`];
  }
  let et = ev.endTime || ev.startTime; let ed = date;
  if (t2m(et) <= t2m(ev.startTime)) { if (et === ev.startTime) { const m = t2m(et) + 60; et = `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`; if (m >= 1440) ed = addDays(date, 1); } else ed = addDays(date, 1); }
  return [`DTSTART;TZID=Asia/Taipei:${dt(date, ev.startTime)}`, `DTEND;TZID=Asia/Taipei:${dt(ed, et)}`];
}

export function buildICS(events, todosByDay, s, opts = {}) {
  SHOW = !!s.showNames;
  const from = opts.from || today();
  const horizon = opts.horizon || 120;
  const to = addDays(from, horizon);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TING//Personal Calendar//ZH', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:我的行事曆', 'X-WR-TIMEZONE:Asia/Taipei',
    'BEGIN:VTIMEZONE', 'TZID:Asia/Taipei', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0800', 'TZOFFSETTO:+0800', 'TZNAME:CST', 'END:STANDARD', 'END:VTIMEZONE'];
  const V = (uid, lines, extra = []) => L.push('BEGIN:VEVENT', `UID:${uid}`, `DTSTAMP:${stamp}`, ...lines, ...extra, 'END:VEVENT');

  for (const ev of events) {
    if (ev.kind === 'payment') continue;
    const base = [`SUMMARY:${esc(N(ev.title))}`]; if (ev.note && SHOW) base.push(`DESCRIPTION:${esc(ev.note)}`);
    if (!ev.rrule) { if ((ev.endDate || ev.date) < from) continue; V(`${ev.id}@ting-cal`, [...timeLines(ev, ev.date), ...base], alarmsFor(ev, s)); continue; }
    if (ev.rrule.lunar) { // 農曆年度：逐年展開
      for (const o of expand(ev, from, addDays(from, 366 * 3))) V(`${ev.id}-${d8(o.orig)}@ting-cal`, [...timeLines(o, o.date), `SUMMARY:${esc(N(o.title))}`], alarmsFor(o, s));
      continue;
    }
    if (ev.rrule.until && ev.rrule.until < from) continue;
    const lines = [...timeLines(ev, ev.date), ...base, `RRULE:${ruleStr(ev.rrule, ev)}`];
    const ex = [...(ev.exdates || [])];
    for (const [orig, o] of Object.entries(ev.overrides || {})) if (o.cancelled) ex.push(orig);
    for (const d of ex) lines.push(ev.allDay ? `EXDATE;VALUE=DATE:${d8(d)}` : `EXDATE;TZID=Asia/Taipei:${dt(d, ev.startTime)}`);
    V(`${ev.id}@ting-cal`, lines, alarmsFor(ev, s));
    for (const [orig, o] of Object.entries(ev.overrides || {})) {
      if (o.cancelled || (ev.exdates || []).includes(orig)) continue;
      const x = { ...ev, ...o, date: o.date || orig };
      const rid = ev.allDay ? `RECURRENCE-ID;VALUE=DATE:${d8(orig)}` : `RECURRENCE-ID;TZID=Asia/Taipei:${dt(orig, ev.startTime)}`;
      V(`${ev.id}@ting-cal`, [rid, ...timeLines(x, x.date), `SUMMARY:${esc(N(x.title))}`], alarmsFor(x, s));
    }
  }

  // 繳款：逐期匯出，遇假日提前到前一個工作日；已繳的不帶提醒
  for (const ev of events.filter(e => e.kind === 'payment')) {
    for (const o of expand(ev, addDays(from, -31), addDays(from, 400))) {
      const pay = prevWorkday(o.date); if (pay < from && !(ev.paid || {})[o.orig]) { if (o.date < from) continue; }
      const paid = !!(ev.paid || {})[o.orig];
      const shifted = pay !== o.date;
      const title = !SHOW ? '行程' : paid ? `已繳：${o.title}` : shifted ? `提前繳：${o.title}（${+o.date.slice(5, 7)}/${+o.date.slice(8)} 到期遇假日）` : `繳款：${o.title}`;
      const x = { ...o, allDay: true, endDate: null };
      const al = [];
      if (!paid) {
        const [eh, em] = (s.eveTime || '20:00').split(':').map(Number);
        if (remindOn(ev, s, 'dayBefore')) al.push(...alarm(dur(-(1440 - eh * 60 - em)), SHOW ? `明天要繳：${o.title}` : '明天：行程'));
        if (remindOn(ev, s, 'hourBefore')) al.push(...alarm('PT9H', SHOW ? `今天要繳：${o.title}` : '今天：行程'));
      }
      V(`${ev.id}-${d8(o.orig)}@ting-cal`, [...timeLines(x, pay), `SUMMARY:${esc(title)}`], al);
    }
  }

  // 當天總整理：每天早上一筆，列出當天行程
  if (s.summary) {
    const st = s.summaryTime || '08:00';
    const byDay = {};
    for (const ev of events) for (const o of expand(ev, from, to)) {
      if (!remindOn(ev, s, 'summary')) continue;
      if (ev.kind === 'payment') { if ((ev.paid || {})[o.orig]) continue; const pay = prevWorkday(o.date); (byDay[pay] ||= []).push({ t: '', title: N(`繳款 ${o.title}`) }); continue; }
      const days = o.endDate ? Array.from({ length: toDn(o.endDate) - toDn(o.date) + 1 }, (_, i) => addDays(o.date, i)) : [o.date];
      for (const d of days) (byDay[d] ||= []).push({ t: o.allDay ? '' : o.startTime, title: N(o.title) });
    }
    for (const [d, list] of Object.entries(todosByDay || {})) for (const t of list) (byDay[d] ||= []).push({ t: '', title: N(`待辦 ${t}`) });
    for (const [d, list] of Object.entries(byDay).sort()) {
      if (d < from || d > to) continue;
      list.sort((a, b) => (a.t || '').localeCompare(b.t || ''));
      const sum = `今日 ${list.length} 項：` + list.map(x => (x.t ? x.t + ' ' : '') + x.title).join('、');
      const desc = list.map(x => (x.t ? x.t + '  ' : '全天  ') + x.title).join('\n');
      const [h, m] = st.split(':').map(Number); const e = h * 60 + m + 5;
      V(`sum-${d8(d)}@ting-cal`, [`DTSTART;TZID=Asia/Taipei:${dt(d, st)}`, `DTEND;TZID=Asia/Taipei:${dt(d, `${pad(Math.floor(e / 60))}:${pad(e % 60)}`)}`, `SUMMARY:${esc(sum.length > 60 ? sum.slice(0, 58) + '…' : sum)}`, `DESCRIPTION:${esc(desc)}`, 'TRANSP:TRANSPARENT'], alarm('PT0M', sum));
    }
  }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}

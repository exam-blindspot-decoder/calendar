import * as DB from './db.js';
import { today, addDays, dow, dim, mkDate, ymd, toDn, WD, fmtMD, fmtTime, t2m, m2t, pad, nowMin } from './date.js';
import { toLunar } from './lunar.js';
import { dayInfo, prevWorkday, setCustomTW, parseDGPA } from './holidays.js';
import { TW_YEARS } from './data.js';
import { expand, conflicts, rawDates } from './recur.js';
import { parseText, mask } from './parse.js';
import { toTrad } from './s2t.js';
import { buildICS } from './ics.js';
import { THEMES, DEFAULT_THEME_BY_MONTH, MONTH_TITLES } from './themes.js';
import { aiParse } from './ai.js';

const $ = (s, r = document) => r.querySelector(s);
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const I = {
  gear: '<path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  check: '<path d="M9 11l3 3 8-8"/><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>', tick: '<path d="M20 6 9 17l-5-5"/>',
  rep: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
};
const icon = (n, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const COLORS = [['朱', '#c4472f'], ['藍', '#2e4a6e'], ['綠', '#3d6b52'], ['金', '#c8973a'], ['紫', '#7a5c99'], ['灰', '#7d7d7d']];
const DEF = { dayBefore: true, eveTime: '20:00', summary: true, summaryTime: '08:00', hourBefore: true, showNames: false, fest: { jp: false, kr: false, us: false, eu: false }, themes: {}, aiOn: false, aiKey: '' };
const S = { events: [], todos: [], set: { ...DEF }, view: 'month', y: 0, m: 0, sel: today() };
let DL = null;
const inFrame = (() => { try { return window.top !== window.self; } catch { return true; } })();

// ---------- 資料 ----------
async function load() {
  try { await navigator.storage?.persist?.(); } catch {}
  S.events = await DB.all('events');
  S.todos = await DB.all('todos');
  S.set = { ...DEF, ...(await DB.kvGet('settings', {})) }; S.set.fest = { ...DEF.fest, ...S.set.fest };
  const tw = await DB.kvGet('twCustom', null); if (tw) setCustomTW(tw.map, tw.years);
  await purgeTodos();
}
const saveSet = () => DB.kvSet('settings', S.set);
async function putEv(ev) { await DB.put('events', ev); const i = S.events.findIndex(x => x.id === ev.id); if (i >= 0) S.events[i] = ev; else S.events.push(ev); }
async function delEv(id) { await DB.del('events', id); S.events = S.events.filter(x => x.id !== id); }
async function purgeTodos() { const t = today(); for (const x of S.todos.filter(x => x.date < t)) await DB.del('todos', x.id); S.todos = S.todos.filter(x => x.date >= t); }

// 一段期間內的所有行程（繳款顯示在實際該繳的工作日）
function occ(from, to) {
  const out = [];
  for (const ev of S.events) {
    for (const o of expand(ev, from, addDays(to, ev.kind === 'payment' ? 12 : 0))) {
      if (ev.kind === 'payment') { o.due = o.date; o.date = prevWorkday(o.date); o.paidInfo = (ev.paid || {})[o.orig] || null; if (o.date < from || o.date > to) continue; }
      out.push(o);
    }
  }
  return out;
}
function byDay(list) {
  const m = {};
  for (const o of list) {
    const end = o.endDate || o.date;
    for (let d = o.date; d <= end; d = addDays(d, 1)) (m[d] ||= []).push(o);
  }
  for (const k in m) m[k].sort(sortOcc);
  return m;
}
const sortOcc = (a, b) => (a.allDay === b.allDay ? (a.startTime || '').localeCompare(b.startTime || '') : a.allDay ? -1 : 1);
const colorOf = o => o.color || (o.kind === 'payment' ? (o.paidInfo ? 'var(--muted)' : '#c4472f') : o.recurring ? '#3d6b52' : 'var(--accent2)');

// ---------- 主畫面 ----------
function theme(y = S.y, m = S.m) { return THEMES[S.set.themes[m] || DEFAULT_THEME_BY_MONTH[m - 1]] || THEMES.kyoto; }
function applyTheme(t) {
  const r = document.documentElement.style;
  r.setProperty('--paper', t.paper); r.setProperty('--paper2', t.paperDark); r.setProperty('--ink', t.ink);
  r.setProperty('--accent', t.accent); r.setProperty('--accent2', t.dark ? t.accent3 : t.accent2); r.setProperty('--muted', t.muted);
  document.documentElement.classList.toggle('dark', !!t.dark);
  $('meta[name=theme-color]')?.setAttribute('content', t.paper);
}
// 插畫轉成圖片快取：換月時不用重新繪製 SVG 濾鏡
const ART = new Map();
function artURL(t) {
  if (!ART.has(t)) ART.set(t, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(t.art(t)));
  return ART.get(t);
}
function preloadNear() {
  if (typeof Image === 'undefined') return;
  for (const k of [-1, 1]) { let m = S.m + k, y = S.y; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } const im = new Image(); im.src = artURL(theme(y, m)); im.decode?.().catch(() => {}); }
}
function render() {
  const t = theme(); applyTheme(t);
  const app = $('#app');
  app.innerHTML = `
  <header class="hero">
    <div class="art"><img alt="" src="${artURL(t)}" decoding="async"></div><div class="frame"></div>
    <div class="bar"><button class="ibtn" id="bSet" aria-label="設定">${icon('gear')}</button>
      <div class="grp"><button class="ibtn txt" id="bToday">今天</button><button class="ibtn" id="bView" aria-label="${S.view === 'month' ? '列表' : '月曆'}">${icon(S.view === 'month' ? 'list' : 'cal')}</button></div></div>
  </header>
  ${S.view === 'month' ? monthHTML() : listHTML()}
  <nav class="dock">
    <button class="side" id="bAdd">${icon('pen')}<span>手動新增</span></button>
    <button class="mic" id="bVoice">${icon('mic')}<span>口述新增</span></button>
    <button class="side" id="bTodo" style="position:relative">${icon('check')}<span>今日待辦</span>${todoBadge()}</button>
  </nav>`;
  bindMain();
}
const todoBadge = () => { const n = S.todos.filter(x => !x.done).length; return n ? `<i class="badge">${n}</i>` : ''; };

function monthHTML() {
  const first = mkDate(S.y, S.m, 1), lead = dow(first), days = dim(S.y, S.m);
  const rows = Math.ceil((lead + days) / 7), start = addDays(first, -lead), end = addDays(start, rows * 7 - 1);
  const map = byDay(occ(start, end)), td = today();
  let cells = '';
  for (let i = 0; i < rows * 7; i++) {
    const d = addDays(start, i), [, mm, dd] = ymd(d), w = i % 7, info = dayInfo(d, S.set.fest);
    const its = map[d] || [];
    const cls = ['d', mm !== S.m && 'o', w === 0 && 'sun', w === 6 && 'sat', info.tw.off && info.tw.name && 'off', info.tw.work && 'work', d === td && 'today', d === S.sel && 'sel'].filter(Boolean).join(' ');
    const lab = info.labels[0];
    const dots = its.slice(0, 4).map(o => `<i class="dot${o.kind === 'payment' ? ' p' + (o.paidInfo ? ' paid' : '') : o.recurring ? ' r' : ''}" style="--c:${colorOf(o)}"></i>`).join('');
    const aria = `${mm}月${dd}日${lab ? ' ' + lab.text : ''}${its.length ? ' ' + its.length + '項' : ''}`;
    cells += `<button class="${cls}" data-d="${d}" aria-label="${e(aria)}"><span class="n">${dd}</span><span class="l">${e(info.lunar ? info.lunar.label : '')}</span>${lab ? `<span class="f ${lab.kind}">${e(lab.text.length > 4 ? lab.text.slice(0, 4) : lab.text)}</span>` : ''}${info.tw.work ? '<span class="ban">班</span>' : ''}<span class="dots">${dots}</span></button>`;
  }
  return `<section class="cal" id="cal">
    <div class="mhead"><h2>${S.y}年${S.m}月</h2><div class="nav"><button id="bPrev" aria-label="上個月">${icon('left')}</button><button id="bNext" aria-label="下個月">${icon('right')}</button></div></div>
    <div class="wk">${WD.map(w => `<span>${w}</span>`).join('')}</div>
    <div class="grid">${cells}</div></section>
  <section class="day">${dayHTML(S.sel, map[S.sel] || occ(S.sel, S.sel))}</section>`;
}
function itemHTML(o) {
  const tm = o.allDay || !o.startTime ? '全天' : `${o.startTime}${o.endTime ? '<br>' + o.endTime : ''}`;
  let meta = '';
  if (o.kind === 'payment') meta = (o.due !== o.date ? `到期 ${fmtMD(o.due)}` : '') + (o.paidInfo ? '' : '');
  else if (o.endDate) meta = `${fmtMD(o.date)} – ${fmtMD(o.endDate)}`;
  const chip = o.kind === 'payment' ? `<span class="chip ${o.paidInfo ? 'paid' : 'unpaid'}">${o.paidInfo ? '已繳' : '未繳'}</span>` : '';
  return `<li><button class="it" data-k="${e(o.key)}" style="--c:${colorOf(o)}"><span class="bar"></span><span class="tm">${tm}</span><span class="tx"><span class="tt">${e(o.title)}</span>${meta || o.recurring ? `<span class="meta">${o.recurring ? icon('rep', 'i s') : ''}${e(meta)}</span>` : ''}</span>${chip}</button></li>`;
}
function dayHTML(d, list) {
  const info = dayInfo(d, S.set.fest), lu = info.lunar;
  const sub = [lu ? `農曆${lu.monthName}${lu.dayName}` : '', ...info.labels.map(l => `<span class="${l.kind}">${e(l.text)}</span>`), info.tw.work ? '<span class="holiday">補班</span>' : ''].filter(Boolean).join('');
  const todo = d === today() ? `<button class="todo-row" id="bTodo2">${icon('check')}今日待辦 ${S.todos.filter(x => x.done).length}/${S.todos.length}</button>` : '';
  return `<h3>${fmtMD(d)} 週${WD[dow(d)]}</h3><div class="sub">${sub}</div>
  <ul class="items">${list.map(itemHTML).join('')}</ul>${list.length ? '' : '<div class="empty">沒有行程</div>'}${todo}`;
}
function listHTML() {
  const from = today(), to = addDays(from, 90), map = byDay(occ(from, to));
  const days = Object.keys(map).sort();
  return `<section class="list">${days.map(d => { const info = dayInfo(d, S.set.fest); return `<div class="dh">${fmtMD(d)} 週${WD[dow(d)]}<small>${e(info.labels.map(l => l.text).join('、'))}</small></div><ul class="items">${map[d].map(itemHTML).join('')}</ul>`; }).join('') || '<div class="empty">沒有行程</div>'}</section>`;
}
function bindMain() {
  $('#bSet').onclick = openSettings;
  $('#bToday').onclick = () => { const t = today(); [S.y, S.m] = ymd(t); S.sel = t; render(); };
  $('#bView').onclick = () => { S.view = S.view === 'month' ? 'list' : 'month'; render(); };
  $('#bAdd').onclick = () => openForm({ date: S.sel });
  $('#bVoice').onclick = () => openVoice();
  $('#bTodo').onclick = openTodos;
  const t2 = $('#bTodo2'); if (t2) t2.onclick = openTodos;
  $('#bPrev')?.addEventListener('click', () => shiftMonth(-1));
  $('#bNext')?.addEventListener('click', () => shiftMonth(1));
  document.querySelectorAll('.d').forEach(b => b.onclick = () => { const d = b.dataset.d; const [y, m] = ymd(d); if (m !== S.m) { S.y = y; S.m = m; } S.sel = d; render(); });
  document.querySelectorAll('.it').forEach(b => b.onclick = () => openDetail(b.dataset.k));
  const cal = $('#cal');
  if (cal) bindSwipe(cal);
  preloadNear();
}
let sliding = false;
function bindSwipe(cal) {
  const grid = $('.grid', cal), head = $('.mhead h2', cal);
  let sx = 0, sy = 0, dx = 0, t0 = 0, lock = null;
  const set = (x, tr) => { for (const el of [grid, head]) { el.style.transition = tr || 'none'; el.style.transform = x ? `translateX(${x}px)` : ''; el.style.opacity = x ? String(1 - Math.min(Math.abs(x) / cal.clientWidth, 1) * .5) : ''; } };
  cal.addEventListener('touchstart', ev => { if (sliding || ev.touches.length > 1) { lock = 'x'; return; } sx = ev.touches[0].clientX; sy = ev.touches[0].clientY; dx = 0; lock = null; t0 = performance.now(); }, { passive: true });
  cal.addEventListener('touchmove', ev => {
    if (lock === 'x' || lock === 'v') return;
    const x = ev.touches[0].clientX - sx, y = ev.touches[0].clientY - sy;
    if (!lock) { if (Math.abs(x) < 8 && Math.abs(y) < 8) return; lock = Math.abs(x) > Math.abs(y) ? 'h' : 'v'; if (lock === 'v') return; }
    dx = x; set(dx);
  }, { passive: true });
  const end = () => {
    if (lock !== 'h') { lock = null; return; }
    lock = null; const W = cal.clientWidth, v = Math.abs(dx) / Math.max(1, performance.now() - t0);
    if (Math.abs(dx) > W * .22 || (v > .45 && Math.abs(dx) > 30)) {
      const k = dx < 0 ? 1 : -1; sliding = true;
      set(-k * W, 'transform .16s ease-in, opacity .16s ease-in');
      setTimeout(() => { sliding = false; shiftMonth(k); }, 150);
    } else set(0, 'transform .22s cubic-bezier(.2,.8,.2,1), opacity .22s');
  };
  cal.addEventListener('touchend', end, { passive: true });
  cal.addEventListener('touchcancel', end, { passive: true });
}
function shiftMonth(k) { let m = S.m + k, y = S.y; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } S.y = y; S.m = m; const td = today(); S.sel = (td.startsWith(`${y}-${pad(m)}`)) ? td : mkDate(y, m, 1); render(); slideIn(k); }
function slideIn(k) {
  const cal = $('#cal'); if (!cal) return;
  const els = [$('.grid', cal), $('.mhead h2', cal)], W = cal.clientWidth;
  els.forEach(el => { el.style.transition = 'none'; el.style.transform = `translateX(${k * W * .3}px)`; el.style.opacity = '0'; });
  requestAnimationFrame(() => requestAnimationFrame(() => els.forEach(el => { el.style.transition = 'transform .24s cubic-bezier(.2,.8,.2,1), opacity .2s'; el.style.transform = ''; el.style.opacity = ''; })));
}

// ---------- 面板與對話框 ----------
let stack = [];
let swPending = false;
const swapNow = () => { if (stack.length || document.activeElement?.matches?.('input,textarea')) { swPending = true; return; } location.reload(); };
function sheet(build) {
  const back = document.createElement('div'); back.className = 'back';
  const sh = document.createElement('div'); sh.className = 'sheet'; sh.setAttribute('role', 'dialog');
  document.body.append(back, sh);
  const ctl = { el: sh, close: () => { sh.classList.remove('on'); back.classList.remove('on'); setTimeout(() => { sh.remove(); back.remove(); }, 260); stack = stack.filter(x => x !== ctl); if (!stack.length && swPending) setTimeout(swapNow, 300); } };
  back.onclick = () => ctl.close();
  dragToClose(sh, back, ctl);
  stack.push(ctl); build(sh, ctl);
  requestAnimationFrame(() => { back.classList.add('on'); sh.classList.add('on'); });
  return ctl;
}
// 跟 iPhone 一樣：在頂端往下拉就關閉
function dragToClose(sh, back, ctl) {
  let y0 = null, dy = 0, t0 = 0, active = false;
  sh.addEventListener('touchstart', ev => {
    if (ev.touches.length !== 1 || sh.scrollTop > 0 || ev.target.closest('input,textarea,select,.sw')) { y0 = null; return; }
    y0 = ev.touches[0].clientY; dy = 0; t0 = Date.now(); active = false;
  }, { passive: true });
  sh.addEventListener('touchmove', ev => {
    if (y0 == null) return;
    dy = ev.touches[0].clientY - y0;
    if (!active && dy > 8 && sh.scrollTop <= 0) { active = true; sh.style.transition = 'none'; }
    if (!active) { if (dy < 0) y0 = null; return; }
    ev.preventDefault();
    sh.style.transform = `translateY(${Math.max(0, dy)}px)`;
    back.style.opacity = String(Math.max(0, 1 - dy / 400));
  }, { passive: false });
  const end = () => {
    if (y0 == null || !active) { y0 = null; return; }
    const fast = dy / Math.max(1, Date.now() - t0) > 0.6;
    sh.style.transition = ''; back.style.opacity = '';
    if (dy > 120 || (fast && dy > 40)) { sh.style.transform = ''; ctl.close(); } else sh.style.transform = '';
    y0 = null; active = false;
  };
  sh.addEventListener('touchend', end); sh.addEventListener('touchcancel', end);
}
function ask(title, msg, buttons) {
  return new Promise(res => {
    const d = document.createElement('div'); d.className = 'dlg';
    d.innerHTML = `<div class="box" role="alertdialog"><div class="bd"><h5>${e(title)}</h5>${msg ? `<p>${e(msg)}</p>` : ''}</div><div class="bs">${buttons.map((b, i) => `<button data-i="${i}" class="${b.cls || ''}">${e(b.t)}</button>`).join('')}</div></div>`;
    d.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; d.remove(); res(buttons[+b.dataset.i].v); };
    document.body.append(d);
  });
}
function toast(t) { let el = $('.toast'); if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.append(el); } el.textContent = t; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 1800); }
const sw = (id, on, label) => `<label class="sw"><input type="checkbox" id="${id}" ${on ? 'checked' : ''} aria-label="${e(label)}"><i></i></label>`;

// ---------- 文字描述 ----------
const CNN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
function ruleText(r, ev) {
  if (!r) return '不重複';
  const iv = r.interval || 1, unit = { daily: '天', weekly: '週', monthly: '個月', yearly: '年' }[r.freq];
  let s = iv > 1 ? `每${iv}${unit}` : { daily: '每天', weekly: '每週', monthly: '每月', yearly: '每年' }[r.freq];
  if (r.freq === 'weekly') { const b = r.byday && r.byday.length ? r.byday : [dow(ev.date)]; s += (iv > 1 ? '的' : '') + (b.length === 5 && !b.includes(0) && !b.includes(6) ? '平日' : b.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map(i => '週' + WD[i]).join('、')); }
  if (r.freq === 'monthly') s += r.nth != null ? (r.nth === -1 ? '最後一個' : `第${r.nth}個`) + '週' + WD[r.wd] : (r.bymonthday === -1 ? '最後一天' : `${r.bymonthday ?? +ev.date.slice(8)}日`);
  if (r.freq === 'yearly') s += r.lunar ? `農曆${CNN[r.lunar.m]}月${toLunar(ev.date)?.dayName || r.lunar.d}` : `${+ev.date.slice(5, 7)}月${+ev.date.slice(8)}日`;
  if (r.count) s += `，共${r.count}次`; else if (r.until) s += `，到${r.until.replace(/-/g, '/')}`;
  return s;
}
function whenText(x) {
  const d = `${fmtMD(x.date)} 週${WD[dow(x.date)]}`;
  if (x.endDate && x.endDate !== x.date) return `${d} – ${fmtMD(x.endDate)} 週${WD[dow(x.endDate)]}`;
  if (x.allDay || !x.startTime) return `${d} 全天`;
  return `${d} ${x.startTime}${x.endTime ? ' – ' + x.endTime : ''}`;
}

// ---------- 口述新增 ----------
function itemToEv(it) {
  const ev = { id: DB.uid(), title: it.title || '', kind: it.kind || 'event', date: it.date, endDate: it.endDate || null, allDay: !!it.allDay || !it.startTime, startTime: it.startTime || null, endTime: it.endTime || null, rrule: it.rrule ? { ...it.rrule } : null, exdates: [], overrides: {}, reminders: {}, color: null, note: '', created: Date.now(), raw: it.raw };
  if (ev.kind === 'payment') { ev.allDay = true; ev.startTime = ev.endTime = null; if (ev.rrule?.freq === 'monthly' && ev.rrule.nth == null) ev.rrule.clamp = true; }
  if (ev.allDay) ev.startTime = ev.endTime = null;
  return ev;
}
function openVoice(prefill = '') {
  let drafts = [];
  sheet((sh, ctl) => {
    sh.innerHTML = `<div class="sh-h"><button class="act l" id="vC">取消</button><h4>口述新增</h4><button class="act" id="vP">解析</button></div>
      <textarea id="vt" rows="4" aria-label="口述內容" autocomplete="off" enterkeyhint="done">${e(prefill)}</textarea><div id="vr"></div>`;
    const ta = $('#vt', sh); ta.focus();
    $('#vC', sh).onclick = ctl.close;
    const parse = async () => {
      const txt = await toTrad(ta.value.trim()); if (!txt) return;
      drafts = parseText(txt).map(it => ({ it, ev: it.date ? itemToEv(it) : null }));
      ta.blur(); draw();
    };
    $('#vP', sh).onclick = parse;
    ta.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); parse(); } });
    const draw = () => {
      const ok = drafts.filter(x => x.ev && x.ev.title);
      $('#vr', sh).innerHTML = drafts.map((x, i) => {
        if (!x.ev) return `<div class="card bad"><div class="ct"><b>${e(x.it.title || x.it.raw)}</b></div><div class="cd">沒有聽出日期</div><div class="ca"><button data-a="edit" data-i="${i}">補上日期</button>${S.set.aiOn && S.set.aiKey ? `<button data-a="ai" data-i="${i}">用 AI 解析</button>` : ''}<button data-a="rm" data-i="${i}">移除</button></div></div>`;
        const c = conflicts(x.ev, S.events.concat(ok.filter(y => y !== x).map(y => y.ev)));
        return `<div class="card${x.ev.title ? '' : ' bad'}"><div class="ct"><b>${e(x.ev.title || '（沒有名稱）')}</b>${x.ev.kind === 'payment' ? '<span class="chip unpaid">繳款</span>' : ''}</div>
          <div class="cd">${e(whenText(x.ev))}${x.ev.rrule ? '<br>' + e(ruleText(x.ev.rrule, x.ev)) : ''}</div>
          ${c.length ? `<div class="warn">與「${e(c[0].title)}」時間重疊（${fmtMD(c[0].date)} ${c[0].startTime}）${c.length > 1 ? `等 ${c.length} 筆` : ''}</div>` : ''}
          <div class="ca"><button data-a="edit" data-i="${i}">編輯</button><button data-a="rm" data-i="${i}">移除</button></div></div>`;
      }).join('') + (ok.length ? `<button class="btn" id="vS">儲存 ${ok.length} 筆</button>` : '');
      $('#vr', sh).querySelectorAll('button[data-a]').forEach(b => b.onclick = async () => {
        const i = +b.dataset.i, x = drafts[i];
        if (b.dataset.a === 'rm') { drafts.splice(i, 1); draw(); }
        if (b.dataset.a === 'edit') openForm({ draft: x.ev || itemToEv({ ...x.it, date: S.sel }), onDraft: ev => { x.ev = ev; draw(); } });
        if (b.dataset.a === 'ai') {
          const { masked } = mask(x.it.raw);
          const go = await ask('要送出這段文字嗎？', masked, [{ t: '送出', v: 1, cls: 'strong' }, { t: '取消', v: 0 }]);
          if (!go) return;
          try { const { item } = await aiParse(x.it.raw, S.set.aiKey, today()); if (!item.date) throw new Error('AI 也沒有找到日期'); x.ev = itemToEv({ ...item, raw: x.it.raw, kind: /卡費|信用卡|繳費|帳單|繳款/.test(item.title) ? 'payment' : 'event' }); draw(); }
          catch (err) { toast(err.message); }
        }
      });
      const sv = $('#vS', sh); if (sv) sv.onclick = async () => { for (const x of ok) await putEv(x.ev); ctl.close(); const f = ok[0].ev; [S.y, S.m] = ymd(f.date); S.sel = f.date; render(); toast(`已儲存 ${ok.length} 筆`); };
    };
    if (prefill) parse();
  });
}

// ---------- 新增／編輯表單 ----------
function blankEv(date) { const n = Math.min(23, Math.floor(nowMin() / 60) + 1); return { id: DB.uid(), title: '', kind: 'event', date: date || today(), endDate: null, allDay: false, startTime: `${pad(n)}:00`, endTime: `${pad(Math.min(23, n + 1))}:00`, rrule: null, exdates: [], overrides: {}, reminders: {}, color: null, note: '', created: Date.now() }; }
function openForm({ ev, inst, draft, date, onDraft }) {
  const editing = !!ev;
  let f = structuredClone(draft || (inst ? { ...ev, ...(ev.overrides?.[inst.orig] || {}), date: inst.date, endDate: inst.endDate } : null) || blankEv(date));
  f.rrule = f.rrule ? { ...f.rrule } : null; f.reminders = { ...(f.reminders || {}) };
  sheet((sh, ctl) => {
    const draw = () => {
      const r = f.rrule, freq = r ? r.freq : 'none';
      const mmode = r && r.freq === 'monthly' ? (r.nth != null ? 'nth' : r.bymonthday === -1 ? 'last' : 'day') : 'day';
      const emode = r ? (r.count ? 'count' : r.until ? 'until' : 'never') : 'never';
      const rem = k => { const v = f.reminders[k]; return v == null ? 'def' : v ? 'on' : 'off'; };
      const remRow = (k, lab) => `<div class="f-row"><label for="r_${k}">${lab}</label><select id="r_${k}"><option value="def" ${rem(k) === 'def' ? 'selected' : ''}>預設（${S.set[k] ? '開' : '關'}）</option><option value="on" ${rem(k) === 'on' ? 'selected' : ''}>開</option><option value="off" ${rem(k) === 'off' ? 'selected' : ''}>關</option></select></div>`;
      const nthOf = d => { const n = Math.ceil(+d.slice(8) / 7); return n > 4 ? -1 : n; };
      sh.innerHTML = `<div class="sh-h"><button class="act l" id="fC">取消</button><h4>${editing ? '編輯' : '新增'}</h4><button class="act" id="fS">${onDraft ? '完成' : '儲存'}</button></div>
      <input class="f-title" id="fT" type="text" value="${e(f.title)}" aria-label="名稱" placeholder="名稱">
      <div class="f-row"><span>類型</span><div class="seg" id="fK"><button data-v="event" class="${f.kind !== 'payment' ? 'on' : ''}">一般</button><button data-v="payment" class="${f.kind === 'payment' ? 'on' : ''}">繳款</button></div></div>
      ${f.kind === 'payment' ? '' : `<div class="f-row"><label for="fA">全天</label>${sw('fA', f.allDay, '全天')}</div>`}
      <div class="f-row"><label for="fD">${f.kind === 'payment' ? '繳款日' : '日期'}</label><input type="date" id="fD" value="${f.date || ''}"></div>
      ${f.allDay && f.kind !== 'payment' ? `<div class="f-row"><label for="fE">結束日期</label><input type="date" id="fE" value="${f.endDate || ''}" min="${f.date}"></div>` : ''}
      ${!f.allDay && f.kind !== 'payment' ? `<div class="f-row"><label for="fST">開始</label><input type="time" id="fST" value="${f.startTime || ''}"></div><div class="f-row"><label for="fET">結束</label><input type="time" id="fET" value="${f.endTime || ''}"></div>` : ''}
      ${`
      <div class="f-row"><label for="fR">重複</label><select id="fR">${[['none', '不重複'], ['daily', '每天'], ['weekly', '每週'], ['monthly', '每月'], ['yearly', '每年']].map(([v, t]) => `<option value="${v}" ${freq === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      ${r ? `<div class="f-row"><label for="fI">間隔</label><span>每 <input type="number" id="fI" min="1" max="99" value="${r.interval || 1}"> ${{ daily: '天', weekly: '週', monthly: '個月', yearly: '年' }[freq]}</span></div>` : ''}
      ${freq === 'weekly' ? `<div class="wdays" id="fW">${[1, 2, 3, 4, 5, 6, 0].map(i => `<button data-v="${i}" class="${(r.byday && r.byday.length ? r.byday : [dow(f.date)]).includes(i) ? 'on' : ''}" aria-label="週${WD[i]}">${WD[i]}</button>`).join('')}</div>` : ''}
      ${freq === 'monthly' ? `<div class="f-row"><span>方式</span><div class="seg" id="fM"><button data-v="day" class="${mmode === 'day' ? 'on' : ''}">${+f.date.slice(8)}日</button><button data-v="nth" class="${mmode === 'nth' ? 'on' : ''}">${nthOf(f.date) === -1 ? '最後' : '第' + nthOf(f.date)}個週${WD[dow(f.date)]}</button><button data-v="last" class="${mmode === 'last' ? 'on' : ''}">最後一天</button></div></div>` : ''}
      ${freq === 'yearly' ? `<div class="f-row"><label for="fL">農曆</label>${sw('fL', !!r.lunar, '依農曆')}</div>` : ''}
      ${r ? `<div class="f-row"><label for="fEM">結束重複</label><select id="fEM"><option value="never" ${emode === 'never' ? 'selected' : ''}>永不</option><option value="until" ${emode === 'until' ? 'selected' : ''}>到某一天</option><option value="count" ${emode === 'count' ? 'selected' : ''}>共幾次</option></select></div>
      ${emode === 'until' ? `<div class="f-row"><label for="fU">結束於</label><input type="date" id="fU" value="${r.until || ''}" min="${f.date}"></div>` : ''}
      ${emode === 'count' ? `<div class="f-row"><label for="fN">次數</label><input type="number" id="fN" min="1" max="999" value="${r.count || 10}"></div>` : ''}` : ''}`}
      <div class="sec">提醒</div>${remRow('dayBefore', '前一天')}${remRow('summary', '當天總整理')}${remRow('hourBefore', f.allDay || f.kind === 'payment' ? '當天' : '前一小時')}
      <div class="sec">顏色</div><div class="colors" id="fCo"><button data-v="" class="${!f.color ? 'on' : ''}" style="--c:var(--muted);background:conic-gradient(#c4472f 0 33%,#2e4a6e 0 66%,#3d6b52 0)" aria-label="依類型"></button>${COLORS.map(([n, c]) => `<button data-v="${c}" class="${f.color === c ? 'on' : ''}" style="--c:${c}" aria-label="${n}"></button>`).join('')}</div>
      <div class="sec">備註</div><textarea id="fNo" rows="3" aria-label="備註">${e(f.note || '')}</textarea>
      ${editing ? '<button class="btn danger" id="fDel">刪除</button>' : ''}`;
      bind();
    };
    const val = id => $('#' + id, sh)?.value;
    const sync = () => {
      f.title = val('fT') ?? f.title; f.note = val('fNo') ?? f.note;
      if (val('fD')) f.date = val('fD');
      if ($('#fE', sh)) f.endDate = val('fE') && val('fE') > f.date ? val('fE') : null;
      if ($('#fST', sh)) { f.startTime = val('fST') || null; f.endTime = val('fET') || null; }
      if (f.rrule) {
        if ($('#fI', sh)) f.rrule.interval = Math.max(1, +val('fI') || 1);
        if ($('#fU', sh)) f.rrule.until = val('fU') || null;
        if ($('#fN', sh)) f.rrule.count = Math.max(1, +val('fN') || 1);
      }
      for (const k of ['dayBefore', 'summary', 'hourBefore']) { const v = val('r_' + k); if (v) f.reminders[k] = v === 'def' ? null : v === 'on'; }
    };
    const bind = () => {
      $('#fC', sh).onclick = ctl.close;
      $('#fK', sh).onclick = ev => { const b = ev.target.closest('button'); if (!b) return; sync(); f.kind = b.dataset.v; if (f.kind === 'payment') { f.allDay = true; if (!f.rrule) f.rrule = { freq: 'monthly', interval: 1, bymonthday: +f.date.slice(8), clamp: true }; } draw(); };
      const a = $('#fA', sh); if (a) a.onchange = () => { sync(); f.allDay = a.checked; if (!f.allDay && !f.startTime) { f.startTime = '09:00'; f.endTime = '10:00'; } draw(); };
      $('#fD', sh).onchange = () => { sync(); if (f.rrule?.freq === 'monthly' && f.rrule.nth == null && f.rrule.bymonthday !== -1) f.rrule.bymonthday = +f.date.slice(8); if (f.rrule?.freq === 'weekly' && (f.rrule.byday || []).length <= 1) f.rrule.byday = [dow(f.date)]; if (f.rrule?.lunar) { const l = toLunar(f.date); f.rrule.lunar = { m: l.month, d: l.day }; } draw(); };
      const st = $('#fST', sh); if (st) st.onchange = () => { const old = t2m(f.startTime), oe = t2m(f.endTime); sync(); if (old != null && oe != null && f.startTime) { f.endTime = m2t(Math.min(t2m(f.startTime) + (oe - old > 0 ? oe - old : 60), 23 * 60 + 59)); $('#fET', sh).value = f.endTime; } };
      const R = $('#fR', sh); if (R) R.onchange = () => { sync(); const v = R.value; f.rrule = v === 'none' ? null : { freq: v, interval: 1, ...(v === 'weekly' ? { byday: [dow(f.date)] } : {}), ...(v === 'monthly' ? { bymonthday: +f.date.slice(8), clamp: f.kind === 'payment' } : {}) }; draw(); };
      const W2 = $('#fW', sh); if (W2) W2.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; sync(); const v = +b.dataset.v; let s = new Set(f.rrule.byday && f.rrule.byday.length ? f.rrule.byday : [dow(f.date)]); s.has(v) ? s.delete(v) : s.add(v); if (!s.size) s.add(dow(f.date)); f.rrule.byday = [...s]; draw(); };
      const M = $('#fM', sh); if (M) M.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; sync(); const v = b.dataset.v, r = f.rrule; delete r.nth; delete r.wd; if (v === 'day') r.bymonthday = +f.date.slice(8); if (v === 'last') r.bymonthday = -1; if (v === 'nth') { delete r.bymonthday; const n = Math.ceil(+f.date.slice(8) / 7); r.nth = n > 4 ? -1 : n; r.wd = dow(f.date); } draw(); };
      const L = $('#fL', sh); if (L) L.onchange = () => { sync(); if (L.checked) { const l = toLunar(f.date); f.rrule.lunar = { m: l.month, d: l.day }; } else delete f.rrule.lunar; draw(); };
      const EM = $('#fEM', sh); if (EM) EM.onchange = () => { sync(); const v = EM.value; f.rrule.count = v === 'count' ? 10 : null; f.rrule.until = v === 'until' ? addDays(f.date, 90) : null; draw(); };
      $('#fCo', sh).onclick = ev => { const b = ev.target.closest('button'); if (!b) return; sync(); f.color = b.dataset.v || null; draw(); };
      $('#fS', sh).onclick = save;
      const D = $('#fDel', sh); if (D) D.onclick = async () => { if (await deleteFlow(ev, inst)) ctl.close(); };
    };
    const save = async () => {
      sync();
      if (!f.title.trim()) { $('#fT', sh).focus(); return; }
      if (!f.date) return;
      f.title = f.title.trim();
      if (f.allDay || f.kind === 'payment') { f.startTime = f.endTime = null; }
      if (f.kind === 'payment') f.endDate = null;
      if (f.rrule && f.rrule.until && f.rrule.until < f.date) f.rrule.until = f.date;
      if (onDraft) { onDraft(structuredClone(f)); ctl.close(); return; }
      const c = conflicts(f, S.events);
      if (c.length) {
        const go = await ask('時間重疊', c.slice(0, 4).map(x => `${x.title}　${fmtMD(x.date)} ${x.startTime}–${x.endTime || ''}`).join('\n'), [{ t: '仍要儲存', v: 1, cls: 'strong' }, { t: '返回', v: 0 }]);
        if (!go) return;
      }
      if (editing && ev.rrule && inst) {
        const scope = await ask('要套用到哪些？', '', [{ t: '只改這一次', v: 'one' }, { t: '這次以後全部', v: 'after' }, { t: '取消', v: null }]);
        if (!scope) return;
        if (scope === 'one') {
          const ov = { date: f.date, title: f.title, allDay: f.allDay, startTime: f.startTime, endTime: f.endTime, note: f.note, color: f.color, reminders: f.reminders };
          const nev = structuredClone(ev); nev.overrides = { ...(nev.overrides || {}), [inst.orig]: ov }; await putEv(nev);
        } else await splitSeries(ev, inst.orig, f);
      } else {
        await putEv({ ...f, exdates: f.exdates || [], overrides: f.overrides || {} });
      }
      ctl.close(); stack.slice().forEach(s => s.el.dataset.detail && s.close());
      [S.y, S.m] = ymd(f.date); S.sel = f.date; render(); toast('已儲存');
    };
    draw();
    if (!editing && !draft) setTimeout(() => $('#fT', sh)?.focus(), 30);
  });
}
// 這次以後全部：把原系列在這次之前結束，從這次起變成新系列
async function splitSeries(ev, orig, f) {
  if (orig === ev.date) { const keep = structuredClone(ev); await putEv({ ...keep, ...f, rrule: f.rrule ?? keep.rrule, id: ev.id, exdates: keep.exdates, overrides: keep.overrides, paid: keep.paid }); return; }
  const old = structuredClone(ev), nev = structuredClone(ev);
  const before = rawDates(ev, ev.date, addDays(orig, -1)).length;
  old.rrule = { ...old.rrule, until: addDays(orig, -1), count: null };
  const shift = toDn(f.date) - toDn(orig);
  Object.assign(nev, { ...f, id: DB.uid(), created: Date.now() });
  nev.rrule = { ...(f.rrule || ev.rrule) }; if (ev.rrule.count) nev.rrule.count = Math.max(1, ev.rrule.count - before);
  const mv = (obj, keep) => { const a = {}, b = {}; for (const [k, v] of Object.entries(obj || {})) (k >= orig ? b : a)[k] = v; return keep ? a : b; };
  old.overrides = mv(ev.overrides, true); old.paid = mv(ev.paid, true); old.exdates = (ev.exdates || []).filter(d => d < orig);
  nev.overrides = shift ? {} : mv(ev.overrides, false); nev.paid = mv(ev.paid, false); nev.exdates = shift ? [] : (ev.exdates || []).filter(d => d >= orig);
  await putEv(old); await putEv(nev);
}
async function deleteFlow(ev, inst) {
  if (ev.rrule && inst) {
    const v = await ask('刪除重複行程', '', [{ t: '只刪這一次', v: 'one', cls: 'danger' }, { t: '這次以後全部', v: 'after', cls: 'danger' }, { t: '整個系列', v: 'all', cls: 'danger' }, { t: '取消', v: null }]);
    if (!v) return false;
    if (v === 'all' || (v === 'after' && inst.orig === ev.date)) await delEv(ev.id);
    else if (v === 'one') { const n = structuredClone(ev); n.exdates = [...(n.exdates || []), inst.orig]; if (n.overrides) delete n.overrides[inst.orig]; await putEv(n); }
    else { const n = structuredClone(ev); n.rrule = { ...n.rrule, until: addDays(inst.orig, -1), count: null }; await putEv(n); }
  } else {
    const v = await ask(`刪除「${ev.title}」？`, '', [{ t: '刪除', v: 1, cls: 'danger' }, { t: '取消', v: 0 }]);
    if (!v) return false; await delEv(ev.id);
  }
  stack.slice().forEach(s => s.close()); render(); toast('已刪除'); return true;
}

// ---------- 詳細內容 ----------
function findInst(key) {
  const [id, orig] = key.split('|'); const ev = S.events.find(x => x.id === id); if (!ev) return {};
  const o = expand(ev, addDays(orig, -400), addDays(orig, 400)).find(x => x.orig === orig) || expand({ ...ev, rrule: null, date: orig }, orig, orig)[0];
  if (ev.kind === 'payment' && o) { o.due = o.date; o.date = prevWorkday(o.date); o.paidInfo = (ev.paid || {})[orig] || null; }
  return { ev, o };
}
function openDetail(key) {
  sheet((sh, ctl) => {
    sh.dataset.detail = '1';
    const draw = async () => {
      const { ev, o } = findInst(key); if (!ev) { ctl.close(); return; }
      const rems = ['dayBefore', 'summary', 'hourBefore'].filter(k => (o.reminders && o.reminders[k] != null) ? o.reminders[k] : S.set[k]).map(k => ({ dayBefore: '前一天', summary: '當天總整理', hourBefore: o.allDay || ev.kind === 'payment' ? '當天' : '前一小時' })[k]);
      let pay = '';
      if (ev.kind === 'payment') {
        const p = o.paidInfo; let img = '';
        if (p?.photoId) { const ph = await DB.get('photos', p.photoId); if (ph) img = `<img class="proof" alt="繳款截圖" src="${URL.createObjectURL(ph.blob)}">`; }
        pay = `<div class="card"><div class="ct"><b>本期 ${fmtMD(o.due)}</b><span class="chip ${p ? 'paid' : 'unpaid'}">${p ? '已繳' : '未繳'}</span></div>
          ${o.due !== o.date ? `<div class="cd">遇假日，${fmtMD(o.date)} 週${WD[dow(o.date)]} 前繳</div>` : ''}${img}
          ${p ? '<div class="ca"><button id="pU">改為未繳</button></div>' : `<label class="btn" style="display:grid;place-items:center">上傳繳款截圖<input type="file" accept="image/*" id="pF" class="sr"></label><button class="btn sec2" id="pM">標記已繳</button>`}</div>`;
      }
      sh.innerHTML = `<div class="sh-h"><button class="act l" id="dC">關閉</button><h4></h4><button class="act" id="dE">編輯</button></div>
        <div class="det-t">${e(o.title)}</div>
        <div class="det-l">${e(ev.kind === 'payment' ? `${fmtMD(o.date)} 週${WD[dow(o.date)]}` : whenText(o))}${ev.rrule ? `<br>${icon('rep', 'i s')} ${e(ruleText(ev.rrule, ev))}` : ''}${rems.length ? `<br>提醒：${rems.join('、')}` : ''}${o.note ? `<br><span style="white-space:pre-wrap">${e(o.note)}</span>` : ''}</div>
        ${pay}<button class="btn danger" id="dD">刪除</button>`;
      $('#dC', sh).onclick = ctl.close;
      $('#dE', sh).onclick = () => openForm({ ev, inst: ev.rrule ? o.orig && { orig: o.orig, date: ev.kind === 'payment' ? o.due : o.date, endDate: o.endDate } : null });
      $('#dD', sh).onclick = () => deleteFlow(ev, ev.rrule ? { orig: o.orig } : null);
      const markPaid = async photoId => { const n = structuredClone(ev); n.paid = { ...(n.paid || {}), [o.orig]: { at: Date.now(), photoId: photoId || null } }; await putEv(n); render(); draw(); afterPaid(); };
      const F = $('#pF', sh); if (F) F.onchange = async () => { const file = F.files[0]; if (!file) return; const id = DB.uid(); await DB.put('photos', { id, blob: file, created: Date.now() }); await markPaid(id); };
      const M = $('#pM', sh); if (M) M.onclick = () => markPaid(null);
      const U = $('#pU', sh); if (U) U.onclick = async () => { const ok = await ask('改為未繳？', '繳款截圖會一起刪除', [{ t: '改為未繳', v: 1, cls: 'danger' }, { t: '取消', v: 0 }]); if (!ok) return; const n = structuredClone(ev); const p = n.paid[o.orig]; if (p?.photoId) await DB.del('photos', p.photoId); delete n.paid[o.orig]; await putEv(n); render(); draw(); };
    };
    draw();
  });
}
async function afterPaid() {
  const v = await ask('已繳', 'iPhone 行事曆裡這期的提醒，要重新匯出才會停止', [{ t: '重新匯出提醒', v: 1, cls: 'strong' }, { t: '稍後', v: 0 }]);
  if (v) exportICS();
}

// ---------- 今日待辦 ----------
function openTodos() {
  sheet((sh, ctl) => {
    const draw = () => {
      const list = S.todos.slice().sort((a, b) => (a.done - b.done) || a.created - b.created);
      sh.innerHTML = `<div class="sh-h"><span style="width:44px"></span><h4>今日待辦</h4><button class="act" id="tC">完成</button></div>
      ${list.map(t => `<div class="todo${t.done ? ' done' : ''}"><button class="ck" data-id="${t.id}" aria-label="${t.done ? '取消完成' : '完成'}">${t.done ? icon('tick', 'i s') : ''}</button><span class="tt">${e(t.text)}</span><button class="x" data-del="${t.id}" aria-label="刪除">${icon('x')}</button></div>`).join('')}
      <form class="addrow" id="tF"><input id="tI" type="text" aria-label="新增待辦" enterkeyhint="done" autocomplete="off"><button>新增</button></form>`;
      $('#tC', sh).onclick = () => { ctl.close(); render(); };
      $('#tF', sh).onsubmit = async ev => { ev.preventDefault(); const v = $('#tI', sh).value.trim(); if (!v) return; const t = { id: DB.uid(), text: v, done: false, date: today(), created: Date.now() }; await DB.put('todos', t); S.todos.push(t); draw(); $('#tI', sh).focus(); };
      sh.querySelectorAll('.ck').forEach(b => b.onclick = async () => { const t = S.todos.find(x => x.id === b.dataset.id); t.done = !t.done; await DB.put('todos', t); draw(); });
      sh.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { await DB.del('todos', b.dataset.del); S.todos = S.todos.filter(x => x.id !== b.dataset.del); draw(); });
    };
    draw();
    if (!S.todos.length) setTimeout(() => $('#tI', sh)?.focus(), 30);
  });
}

// ---------- 匯出 ----------
async function saveFile(name, mime, text, preferOpen) {
  const blob = new Blob([text], { type: mime });
  if (DL) { try { await DL.save({ filename: name, data: text }); } catch {} return; }
  if (inFrame) { toast('這裡無法下載檔案'); return; }
  const url = URL.createObjectURL(blob);
  if (preferOpen) { location.href = url; return; }
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
async function shareFile(name, mime, text) {
  const file = new File([text], name, { type: mime });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch { return true; } }
  return false;
}
async function exportICS() {
  const todos = { [today()]: S.todos.filter(t => !t.done).map(t => t.text) };
  const ics = buildICS(S.events, todos, S.set, { from: today(), horizon: 120 });
  const name = `我的行事曆-${today()}.ics`;
  if (DL) return saveFile(name, 'text/calendar', ics);
  const v = await ask('匯出到 iPhone 行事曆', '', [{ t: '加入行事曆', v: 'open', cls: 'strong' }, { t: '儲存檔案', v: 'save' }, { t: '分享', v: 'share' }, { t: '取消', v: null }]);
  if (v === 'open') saveFile(name, 'text/calendar', ics, true);
  if (v === 'save') saveFile(name, 'text/calendar', ics);
  if (v === 'share' && !(await shareFile(name, 'text/calendar', ics))) saveFile(name, 'text/calendar', ics);
}
async function exportBackup() {
  const data = JSON.stringify(await DB.exportAll());
  const name = `行事曆備份-${today()}.json`;
  if (DL) return saveFile(name, 'application/json', data);
  const v = await ask('匯出備份', '', [{ t: '儲存檔案', v: 'save', cls: 'strong' }, { t: '分享', v: 'share' }, { t: '取消', v: null }]);
  if (v === 'save') saveFile(name, 'application/json', data);
  if (v === 'share' && !(await shareFile(name, 'application/json', data))) saveFile(name, 'application/json', data);
}
const readText = file => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsText(file); });

// ---------- 設定 ----------
function openSettings() {
  sheet((sh, ctl) => {
    sh.classList.add('settings-bg');
    let page = 'main';
    const row = (label, ctrl, id = '') => `<div class="g-row"><label${id ? ` for="${id}"` : ''}>${label}</label>${ctrl}</div>`;
    const nav = (label, val, to) => `<button class="g-row nav" data-go="${to}"><span>${label}</span><span class="g-val">${val}</span></button>`;
    const act = (label, id, cls = '') => `<button class="g-row act-row ${cls}" id="${id}"><span>${label}</span></button>`;
    const head = (title, back) => `<div class="sh-h">${back ? `<button class="act l back-btn" data-go="main" aria-label="返回設定">‹ 設定</button>` : '<span style="width:44px"></span>'}<h4>${title}</h4><button class="act" id="sC">完成</button></div>`;
    const themeName = m => THEMES[S.set.themes[m] || DEFAULT_THEME_BY_MONTH[m - 1]]?.name || '';
    const draw = (dir = 0) => {
      const s = S.set;
      let h = '';
      if (page === 'main') {
        h = head('設定') + `
        <div class="g-h">提醒</div><div class="grp">
          ${row('前一天', sw('s_dayBefore', s.dayBefore, '前一天提醒'), 's_dayBefore')}
          ${s.dayBefore ? row('時間', `<input type="time" id="s_eve" value="${s.eveTime}">`, 's_eve') : ''}
          ${row('當天總整理', sw('s_summary', s.summary, '當天總整理'), 's_summary')}
          ${s.summary ? row('時間', `<input type="time" id="s_sumT" value="${s.summaryTime}">`, 's_sumT') : ''}
          ${row('前一小時', sw('s_hourBefore', s.hourBefore, '前一小時提醒'), 's_hourBefore')}
          ${row('提醒顯示名稱', sw('s_showNames', s.showNames, '提醒顯示名稱'), 's_showNames')}
          ${act('匯出到 iPhone 行事曆', 'sICS', 'blue')}
        </div>
        <div class="g-h">顯示</div><div class="grp">
          ${nav('每月主題', themeName(S.m), 'themes')}
          ${nav('外國節日', ['jp', 'kr', 'us', 'eu'].filter(k => s.fest[k]).length + ' 個', 'fest')}
          ${nav('國定假日', twYears().join('、'), 'tw')}
        </div>
        <div class="g-h">資料</div><div class="grp">
          ${nav('備份與還原', '', 'data')}
          ${nav('AI 備援', s.aiOn ? '開' : '關', 'ai')}
        </div>`;
      } else if (page === 'themes') {
        h = head('每月主題', 1) + `<div class="grp">${MONTH_TITLES.map((t, i) => row(t, `<select id="s_t_${i + 1}" data-m="${i + 1}">${Object.entries(THEMES).map(([k, th]) => `<option value="${k}" ${(s.themes[i + 1] || DEFAULT_THEME_BY_MONTH[i]) === k ? 'selected' : ''}>${th.name}</option>`).join('')}</select>`, `s_t_${i + 1}`)).join('')}</div>`;
      } else if (page === 'fest') {
        h = head('外國節日', 1) + `<div class="grp">${[['jp', '日本'], ['kr', '韓國'], ['us', '美國'], ['eu', '歐洲']].map(([k, n]) => row(n, sw('s_f_' + k, s.fest[k], n + '節日'), 's_f_' + k)).join('')}</div>`;
      } else if (page === 'tw') {
        h = head('國定假日', 1) + `<div class="grp">${row('資料年份', `<span class="g-val">${twYears().join('、')}</span>`)}
          <label class="g-row act-row blue"><span>匯入人事行政總處行事曆（CSV）</span><input type="file" accept=".csv,text/csv" id="sTW" class="sr"></label></div>`;
      } else if (page === 'data') {
        h = head('備份與還原', 1) + `<div class="grp">${act('匯出備份', 'sExp', 'blue')}
          <label class="g-row act-row blue"><span>匯入備份</span><input type="file" accept=".json,application/json" id="sImp" class="sr"></label></div>
          <div class="grp">${act('清除所有資料', 'sClr', 'red')}</div>`;
      } else if (page === 'ai') {
        h = head('AI 備援', 1) + `<div class="grp">${row('本機解析不了時用 AI', sw('s_ai', s.aiOn, 'AI 備援'), 's_ai')}
          ${s.aiOn ? row('API 金鑰', `<input type="password" id="s_key" value="${e(s.aiKey)}" autocomplete="off">`, 's_key') : ''}</div>`;
      }
      sh.innerHTML = `<div class="pg${dir ? (dir > 0 ? ' in-r' : ' in-l') : ''}">${h}</div>`;
      sh.scrollTop = 0;
      bind();
    };
    const go = to => { const dir = to === 'main' ? -1 : 1; page = to; draw(dir); };
    const on = (id, fn, ev = 'onchange') => { const el = $('#' + id, sh); if (el) el[ev] = fn; };
    const bind = () => {
      $('#sC', sh).onclick = () => { ctl.close(); render(); };
      sh.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
      for (const k of ['dayBefore', 'summary', 'hourBefore', 'showNames']) on('s_' + k, ev => { S.set[k] = ev.target.checked; saveSet(); draw(); });
      on('s_eve', ev => { S.set.eveTime = ev.target.value || '20:00'; saveSet(); });
      on('s_sumT', ev => { S.set.summaryTime = ev.target.value || '08:00'; saveSet(); });
      on('sICS', exportICS, 'onclick');
      for (const k of ['jp', 'kr', 'us', 'eu']) on('s_f_' + k, ev => { S.set.fest[k] = ev.target.checked; saveSet(); });
      sh.querySelectorAll('select[data-m]').forEach(sel => sel.onchange = () => { const m = +sel.dataset.m; if (sel.value === DEFAULT_THEME_BY_MONTH[m - 1]) delete S.set.themes[m]; else S.set.themes[m] = sel.value; saveSet(); if (m === S.m) { applyTheme(theme()); } });
      on('sTW', async ev => {
        const file = ev.target.files[0]; if (!file) return;
        try { const { map, years } = parseDGPA(await readText(file)); if (!years.length) throw 0; const old = (await DB.kvGet('twCustom', null)) || { map: {}, years: [] }; const merged = { map: { ...old.map, ...map }, years: [...new Set([...old.years, ...years])].sort() }; await DB.kvSet('twCustom', merged); setCustomTW(merged.map, merged.years); S._twy = merged.years; toast(`已匯入 ${years.join('、')} 年`); draw(); }
        catch { toast('看不懂這個檔案'); }
      });
      on('sExp', exportBackup, 'onclick');
      on('sImp', async ev => {
        const file = ev.target.files[0]; if (!file) return;
        const ok = await ask('匯入備份', '會覆蓋目前所有行程、待辦、照片與設定', [{ t: '覆蓋並匯入', v: 1, cls: 'danger' }, { t: '取消', v: 0 }]);
        if (!ok) { ev.target.value = ''; return; }
        try { await DB.importAll(JSON.parse(await readText(file))); await load(); ctl.close(); render(); toast('已還原'); }
        catch (err) { toast(err.message || '匯入失敗'); }
      });
      on('sClr', async () => {
        const ok = await ask('清除所有資料？', '行程、待辦、繳款截圖與設定都會刪除，無法復原', [{ t: '全部清除', v: 1, cls: 'danger' }, { t: '取消', v: 0 }]);
        if (!ok) return;
        for (const st of ['events', 'todos', 'photos', 'kv']) await DB.clear(st);
        await load(); setCustomTW({}, []); ctl.close(); render(); toast('已清除');
      }, 'onclick');
      on('s_ai', async ev => {
        if (ev.target.checked) { const ok = await ask('開啟 AI 備援', '只會送出時間相關的字，事項名稱、地點、人名、金額會先換成代號；每次送出前都會先給你看。', [{ t: '開啟', v: 1, cls: 'strong' }, { t: '取消', v: 0 }]); if (!ok) { ev.target.checked = false; return; } }
        S.set.aiOn = ev.target.checked; saveSet(); draw();
      });
      on('s_key', ev => { S.set.aiKey = ev.target.value.trim(); saveSet(); });
    };
    draw();
  });
}
function twYears() { return [...new Set([...TW_YEARS, ...(S._twy || [])])]; }

// ---------- 網址捷徑（#voice、#add=文字、#todo、#new） ----------
function handleHash() {
  const h = decodeURIComponent(location.hash || '');
  if (!h) return;
  history.replaceState(null, '', location.pathname + location.search);
  if (h === '#voice') openVoice();
  else if (h.startsWith('#add=')) openVoice(h.slice(5));
  else if (h === '#todo') openTodos();
  else if (h === '#new') openForm({ date: today() });
}

// ---------- 啟動 ----------
async function start() {
  [S.y, S.m] = ymd(today());
  try { window.claude?.use?.('downloads').then(d => { DL = d; }).catch(() => {}); } catch {}
  await load();
  const tw = await DB.kvGet('twCustom', null); S._twy = tw ? tw.years : [];
  render(); handleHash();
  addEventListener('hashchange', handleHash);
  let last = today();
  const tick = async () => { if (today() !== last) { last = today(); await purgeTodos(); if (!stack.length) render(); } };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  setInterval(tick, 60000);
  if ('serviceWorker' in navigator && !inFrame && location.protocol === 'https:') autoUpdate();
}

// 新版自動換上：回到 App 時檢查更新，有新版且沒有開著的編輯畫面就直接重新載入，不用關掉 App 重開
function autoUpdate() {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) swapNow(); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (swPending) swapNow(); else check(); });
    setInterval(check, 30 * 60000);
  }).catch(() => {});
}
start().catch(err => { document.body.innerHTML = `<p style="padding:24px">無法開啟本機資料庫：${e(err.message || err)}</p>`; });

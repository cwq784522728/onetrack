'use strict';

const APP_VER = 'v14';
const LS_KEY = 'onetrack_lite_v2';
const QUADRANTS = [
  { name: '今日处理', sub: '重要且紧急', color: '#ff6b6b' },
  { name: '长期坚持', sub: '重要不紧急', color: '#ffa94d' },
  { name: '等待推进', sub: '不重要紧急', color: '#b197fc' },
  { name: '以后再说', sub: '不重要不紧急', color: '#69db7c' },
];
const WD = ['一', '二', '三', '四', '五', '六', '日'];

function uid() { return Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function pad(n) { return String(n).padStart(2, '0'); }
function todayKey() { return keyOf(Date.now()); }
function keyOf(ts) { const d = new Date(ts); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function keyToDate(k) { return new Date(k + 'T00:00:00'); }
function fmt(ms) {
  ms = Math.max(0, Math.floor(ms / 1000) * 1000);
  const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  return pad(h) + ':' + pad(m) + ':' + pad(ss);
}
function fmtHM(ms) { const t = Math.round(ms / 60000), h = Math.floor(t / 60), m = t % 60; if (h && m) return h + 'h' + m + 'm'; if (h) return h + 'h'; return m + 'm'; }
function clockOf(ts) { const d = new Date(ts); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function fullClock(ts) { const d = new Date(ts); return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function dayDiff(ts) { if (!ts) return null; const a = new Date(ts); a.setHours(0, 0, 0, 0); const b = new Date(); b.setHours(0, 0, 0, 0); return Math.round((b - a) / 86400000); }
function dateLabel(key) {
  const t = todayKey(); if (key === t) return '今天';
  const d = keyToDate(key); const td = new Date(); td.setHours(0, 0, 0, 0);
  const diff = Math.round((d - td) / 86400000);
  if (diff === 1) return '明天'; if (diff === -1) return '昨天';
  return (d.getMonth() + 1) + '月' + d.getDate() + '日';
}
function hmLabel(min) { min = ((Math.round(min) % 1440) + 1440) % 1440; return pad(Math.floor(min / 60)) + ':' + pad(min % 60); }
function nowDate() { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function nowTime() { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }

function defaultState() {
  return {
    activeTab: 'home', homeSub: 'timer', todoDate: todayKey(), noticeDays: 3,
    sleepRange: 'week', sleepOffset: 0, footMonthOffset: 0, footDetail: null, footAllView: false,
    timers: [
      { id: uid(), name: '起床', emoji: '☀️', color: '#ffb020', special: true, startAt: null, records: [] },
      { id: uid(), name: '睡眠', emoji: '🌙', color: '#9b6dff', special: true, startAt: null, records: [] },
      { id: uid(), name: '琐事', emoji: '🧩', color: '#5b8def', startAt: null, records: [] },
      { id: uid(), name: '运动', emoji: '🏃', color: '#ff8a3d', startAt: null, records: [] },
      { id: uid(), name: '学习', emoji: '📖', color: '#4dabf7', startAt: null, records: [] },
      { id: uid(), name: '浪费时间', emoji: '🗑️', color: '#adb5bd', startAt: null, records: [] },
      { id: uid(), name: '吃饭', emoji: '🍴', color: '#f06595', startAt: null, records: [] },
    ],
    footprints: [
      { id: uid(), name: '理发', emoji: '✂️', records: [] },
      { id: uid(), name: '出去吃饭', emoji: '🍽️', records: [] },
      { id: uid(), name: '剪指甲', emoji: '💅', records: [] },
      { id: uid(), name: '玩游戏', emoji: '🎮', records: [] },
      { id: uid(), name: '吃零食', emoji: '🍪', records: [] },
    ],
    todos: [],
  };
}
function migrate(s) {
  if (s.activeTab === 'sleep') { s.activeTab = 'home'; s.homeSub = 'sleep'; }
  else if (s.activeTab === 'stats') { s.activeTab = 'home'; s.homeSub = 'stats'; }
  else if (s.activeTab === 'todo') { s.activeTab = 'home'; }
  if (s.activeTab !== 'home' && s.activeTab !== 'foot') s.activeTab = 'home';
  s.homeSub = s.homeSub || 'timer';
  s.todoDate = s.todoDate || todayKey();
  if (s.todoDate < todayKey()) s.todoDate = todayKey();
  if (!s.noticeDays) s.noticeDays = 3;
  s.sleepRange = s.sleepRange || 'week';
  if (s.sleepOffset == null) s.sleepOffset = 0;
  if (s.footMonthOffset == null) s.footMonthOffset = 0;
  s.footDetail = null;
  s.footAllView = false;
  (s.timers || []).forEach(t => {
    if (!Array.isArray(t.records)) { t.records = []; if (t.lastMs) t.records.push({ s: Date.now() - t.lastMs, e: Date.now() }); delete t.lastMs; }
  });
  (s.footprints || []).forEach(f => {
    if (!Array.isArray(f.records)) { f.records = []; if (f.lastAt) f.records.push(f.lastAt); delete f.lastAt; }
    f.records = f.records.map(r => {
      if (typeof r === 'number') return { id: uid(), s: r, e: null, note: '' };
      return { id: r.id || uid(), s: r.s, e: r.e || null, note: r.note || '' };
    });
  });
  if (!Array.isArray(s.todos)) s.todos = [];
  return s;
}
function load() {
  for (const k of [LS_KEY, 'onetrack_lite_v1']) {
    try { const s = JSON.parse(localStorage.getItem(k)); if (s && Array.isArray(s.timers)) return migrate(s); } catch (e) {}
  }
  return defaultState();
}
function save() { localStorage.setItem(LS_KEY, JSON.stringify(state)); }

let state = load();
const app = document.getElementById('app');
let toastTimer = null;
let lpTimer = null, lpFired = false, lpStart = null;
let dueDismissed = false;

/* ---------- 计算 ---------- */
function timerLastMs(t) { if (!t.records.length) return 0; const r = t.records[t.records.length - 1]; return Math.max(0, r.e - r.s); }
function todayMs(t) {
  const k = todayKey(); let sum = 0;
  t.records.forEach(r => { if (keyOf(r.e) === k) sum += (r.e - r.s); });
  if (t.startAt) sum += (Date.now() - t.startAt);
  return sum;
}
function countToday(t) { const k = todayKey(); let c = t.records.filter(r => keyOf(r.e) === k).length; if (t.startAt) c += 1; return c; }

/* ---------- 主页：二级菜单 ---------- */
function subnavHTML() {
  const items = [['timer', '计时'], ['sleep', '睡眠'], ['stats', '统计']];
  return `<div class="subnav">${items.map(([k, l]) => `<button class="${state.homeSub === k ? 'on' : ''}" data-home-sub="${k}">${l}</button>`).join('')}</div>`;
}
function timerTile(t, big) {
  const running = !!t.startAt;
  const ms = running ? Date.now() - t.startAt : timerLastMs(t);
  return `<div class="timer ${big ? 'big' : ''} ${running ? 'running' : ''}" data-timer="${t.id}" style="--c:${t.color}">
    <span class="t-emoji">${esc(t.emoji)}</span><span class="t-name">${esc(t.name)}</span>
    <span class="t-time" data-time="${t.id}">${fmt(ms)}</span>
    <span class="t-sub">${running ? '计时中 · 点击结束' : '上次时长'}</span></div>`;
}
function todoItemHTML(t) {
  const q = QUADRANTS[t.q] || QUADRANTS[0];
  return `<div class="todo ${t.done ? 'done' : ''}">
    <button class="chk ${t.done ? 'on' : ''}" data-toggle-todo="${t.id}">${t.done ? '✓' : ''}</button>
    <div class="todo-main"><div class="todo-text">${esc(t.text)}</div>
      <div class="todo-meta"><span class="chip" style="--c:${q.color}">${q.name}</span><span class="td">${dateLabel(t.date)}</span>${t.notice != null && Number(t.notice) > 0 ? `<span class="td">提前${t.notice}天提醒</span>` : ''}</div></div>
    <button class="todo-del" data-del-todo="${t.id}">✕</button></div>`;
}
function sortTodos(list) { return list.slice().sort((a, b) => (a.done !== b.done) ? (a.done ? 1 : -1) : (a.q || 0) - (b.q || 0)); }

function shiftMonthKey(key, delta) {
  const d = keyToDate(key); const day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + delta);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return keyOf(d.getTime());
}
function todoCalHTML() {
  const base = keyToDate(state.todoDate);
  const y = base.getFullYear(), m = base.getMonth();
  const first = new Date(y, m, 1); const lead = (first.getDay() + 6) % 7; const days = new Date(y, m + 1, 0).getDate();
  const marks = new Set();
  state.todos.forEach(t => { const d = keyToDate(t.date); if (d.getFullYear() === y && d.getMonth() === m) marks.add(d.getDate()); });
  const today = todayKey();
  let cells = WD.map(w => `<div class="cal-h">${w}</div>`).join('');
  for (let i = 0; i < lead; i++) cells += `<div class="cal-c empty"></div>`;
  for (let d = 1; d <= days; d++) {
    const key = y + '-' + pad(m + 1) + '-' + pad(d);
    const cls = 'cal-c' + (marks.has(d) ? ' mark' : '') + (key === state.todoDate ? ' sel' : '') + (key === today ? ' today' : '');
    cells += `<div class="${cls}" data-todo-day="${key}">${d}</div>`;
  }
  return `<div class="tcal"><div class="tcal-nav"><button class="nav-ar" data-todo-month="-1">‹</button><span class="dlbl">${y}年${m + 1}月</span><button class="nav-ar" data-todo-month="1">›</button></div><div class="cal">${cells}</div></div>`;
}

function timerViewHTML() {
  const specials = state.timers.filter(t => t.special);
  const normals = state.timers.filter(t => !t.special);
  const list = sortTodos(state.todos.filter(t => t.date === state.todoDate));
  const body = list.length ? list.map(todoItemHTML).join('') : `<div class="empty">这天没有待办，加一条吧</div>`;
  return `
  <div class="big-row">${specials.map(t => timerTile(t, true)).join('')}</div>
  <div class="grid">${normals.map(t => timerTile(t, false)).join('')}<div class="add-tile" data-add-timer>＋</div></div>
  <p class="muted" style="font-size:11px;text-align:center;margin:10px 0 0">长按任意计时项目可删除 · <b style="font-weight:400">${APP_VER}</b></p>
  <div class="card" style="margin-top:18px">
    <div class="section-head"><h3>清单</h3><button class="add-btn" data-add-todo>＋</button></div>
    ${todoCalHTML()}
    <div class="dsub" style="margin-top:12px">${dateLabel(state.todoDate)} · ${state.todoDate}</div>
    ${body}
  </div>`;
}

/* ---------- 睡眠 ---------- */
function getMonday(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); const wd = (x.getDay() + 6) % 7; x.setDate(x.getDate() - wd); return x; }
function sleepRangeInfo() {
  const days = [];
  if (state.sleepRange === 'month') {
    const base = new Date(); base.setHours(0, 0, 0, 0); base.setDate(1); base.setMonth(base.getMonth() + state.sleepOffset);
    const y = base.getFullYear(), m = base.getMonth(), n = new Date(y, m + 1, 0).getDate();
    for (let i = 1; i <= n; i++) days.push(new Date(y, m, i));
    return { days, label: y + '年' + (m + 1) + '月', type: 'month' };
  }
  const base = getMonday(new Date()); base.setDate(base.getDate() + state.sleepOffset * 7);
  for (let i = 0; i < 7; i++) { const d = new Date(base); d.setDate(base.getDate() + i); days.push(d); }
  return { days, label: (base.getMonth() + 1) + '月' + base.getDate() + '日 - ' + (days[6].getMonth() + 1) + '月' + days[6].getDate() + '日', type: 'week' };
}
function sleepHTML() {
  const info = sleepRangeInfo();
  const sleep = state.timers.find(t => t.name === '睡眠');
  const keys = new Set(info.days.map(d => keyOf(d.getTime())));
  const recs = (sleep ? sleep.records : []).filter(r => keys.has(keyOf(r.e)) && r.e > r.s);
  const perDay = info.days.map(d => { const k = keyOf(d.getTime()); return { d, ms: recs.filter(r => keyOf(r.e) === k).reduce((a, r) => a + (r.e - r.s), 0) }; });
  const maxMs = Math.max(12 * 3600000, ...perDay.map(p => p.ms));
  let bedSum = 0, wakeSum = 0, durSum = 0;
  recs.forEach(r => { let bm = new Date(r.s).getHours() * 60 + new Date(r.s).getMinutes(); if (bm < 720) bm += 1440; bedSum += bm; wakeSum += new Date(r.e).getHours() * 60 + new Date(r.e).getMinutes(); durSum += (r.e - r.s); });
  const n = recs.length;
  const avgBed = n ? hmLabel(bedSum / n) : '--:--';
  const avgWake = n ? hmLabel(wakeSum / n) : '--:--';
  const avgDur = n ? fmtHM(durSum / n) : '--:--';
  const bars = perDay.map(p => {
    const h = p.ms ? Math.max(3, Math.round(p.ms / maxMs * 100)) : 0;
    const lbl = info.type === 'week' ? WD[(p.d.getDay() + 6) % 7] : p.d.getDate();
    const val = p.ms ? (Math.round(p.ms / 3600000 * 10) / 10) + 'h' : '';
    return `<div class="bar-wrap"><div class="bar-v">${val}</div><div class="bar" style="height:${h}%"></div><div class="bar-lbl">${lbl}</div></div>`;
  }).join('');
  return `
  <div class="range-bar"><button class="nav-ar" data-sleep-prev>‹</button><span class="dlbl">${info.label}</span><button class="nav-ar" data-sleep-next>›</button></div>
  <div class="seg-switch"><button class="${state.sleepRange === 'week' ? 'on' : ''}" data-sleep-range="week">周</button><button class="${state.sleepRange === 'month' ? 'on' : ''}" data-sleep-range="month">月</button></div>
  <div class="card" style="margin-top:14px"><h3>🌙 睡眠概览</h3>
    <div class="sov" style="margin-top:16px"><div><div class="k">平均入睡</div><div class="v">${avgBed}</div></div><div><div class="k">平均醒来</div><div class="v">${avgWake}</div></div><div><div class="k">平均时长</div><div class="v">${avgDur}</div></div></div>
  </div>
  <div class="card" style="margin-top:14px"><div class="section-head"><h3>每天时长</h3><span class="muted" style="font-size:12px">${n} 条记录</span></div><div class="chart">${bars}</div></div>
  <div class="card" style="margin-top:14px"><h3>详细记录</h3>
    ${recs.length ? recs.slice().sort((a, b) => b.e - a.e).map(r => `<div class="srow"><div class="ic" style="background:#f3edff">🌙</div><div class="nm"><b>${fullClock(r.s)} → ${clockOf(r.e)}</b><small>时长 ${fmtHM(r.e - r.s)}</small></div></div>`).join('') : '<div class="empty">这段时间没有睡眠记录</div>'}
  </div>`;
}

/* ---------- 总统计 ---------- */
function statsHTML() {
  const total = state.timers.reduce((a, t) => a + todayMs(t), 0);
  let acc = 0; const segs = [];
  state.timers.forEach(t => { const d = todayMs(t); if (d <= 0) return; const pct = total ? d / total * 100 : 0; segs.push(`${t.color} ${acc}% ${acc + pct}%`); acc += pct; });
  const ringBg = segs.length ? `conic-gradient(${segs.join(',')})` : '#ececf0';
  const rows = state.timers.filter(t => todayMs(t) > 0).sort((a, b) => todayMs(b) - todayMs(a))
    .map(t => `<div class="srow"><div class="ic" style="background:${t.color}22">${esc(t.emoji)}</div><div class="nm"><b>${esc(t.name)}</b><small>${total ? (todayMs(t) / total * 100).toFixed(1) : 0}% 占比 · ${countToday(t)} 次</small></div><div class="val">${fmt(todayMs(t))}</div></div>`).join('');
  let weekMs = 0; const wk = new Set(); for (let i = 0; i < 7; i++) wk.add(keyOf(Date.now() - i * 86400000));
  state.timers.forEach(t => t.records.forEach(r => { if (wk.has(keyOf(r.e))) weekMs += (r.e - r.s); }));
  return `
  <div class="card" style="text-align:center"><div class="ring" style="background:${ringBg}"><div class="ring-inner"><div class="k">今日总计</div><div class="big">${(total / 3600000).toFixed(1)}<span>h</span></div></div></div><div class="muted" style="font-size:12.5px">本周累计 ${fmtHM(weekMs)}</div></div>
  <div class="card" style="margin-top:14px"><h3>分类统计</h3><div style="margin-top:6px">${rows || '<div class="empty">今天还没有计时记录</div>'}</div></div>`;
}

/* ---------- 足迹：一级（图标）---------- */
function footGridHTML() {
  const tiles = state.footprints.map(f => {
    const last = f.records.length ? Math.max(...f.records.map(r => r.s)) : null;
    const d = dayDiff(last);
    const sub = !f.records.length ? '未记录' : d === 0 ? '今天' : d === 1 ? '昨天' : d + ' 天前';
    return `<div class="foot" data-open-foot="${f.id}"><div class="f-emoji">${esc(f.emoji)}</div><span class="f-name">${esc(f.name)}</span><span class="f-sub">${sub}</span></div>`;
  }).join('');
  return `
  <div class="section-head"><h3 style="font-size:20px">足迹追踪</h3><button class="add-btn" data-add-foot>＋</button></div>
  <p class="muted" style="font-size:12.5px;margin:-2px 2px 18px">点图标进入详情；长按图标可删除项目</p>
  <div class="foot-grid">${tiles}
    <div class="foot" data-add-foot><div class="f-emoji" style="border:1.5px dashed #d9d9e0;background:transparent;color:#b8b8c2">＋</div><span class="f-name" style="color:#b8b8c2">添加</span><span class="f-sub">&nbsp;</span></div>
  </div>`;
}

/* ---------- 足迹：二级（日历详情）---------- */
function footAllHTML(f) {
  const recs = f.records.slice().sort((a, b) => b.s - a.s);
  const rows = recs.map(r => {
    const d = new Date(r.s);
    const dt = d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + (r.e ? '–' + clockOf(r.e) : '');
    return `<div class="rec-row" data-rec-chip="${f.id}|${r.id}"><div class="rr-t">${dt}</div><div class="rr-n">${esc(r.note || '（无备注）')}</div></div>`;
  }).join('');
  return `
  <div class="detail-head">
    <button class="nav-ar" data-foot-all-back>‹</button>
    <div class="fic" style="cursor:default">${esc(f.emoji)}</div>
    <div style="flex:1"><div class="fname">${esc(f.name)}</div><div class="fmeta">全部记录</div></div>
  </div>
  <div class="card" style="margin-top:16px">
    <div class="section-head" style="margin-bottom:6px"><h3>全部记录</h3><span class="fcount">${recs.length} 条</span></div>
    ${rows || '<div class="empty">还没有记录</div>'}
    <p class="muted" style="font-size:11.5px;text-align:center;margin:8px 0 0">点某条可删除</p>
  </div>`;
}
function footMonthInfo() { const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + state.footMonthOffset); return { y: base.getFullYear(), m: base.getMonth(), label: base.getFullYear() + '年' + (base.getMonth() + 1) + '月' }; }
function calHTML(f, info) {
  const first = new Date(info.y, info.m, 1); const lead = (first.getDay() + 6) % 7; const days = new Date(info.y, info.m + 1, 0).getDate();
  const marks = new Set(); f.records.forEach(r => { const d = new Date(r.s); if (d.getFullYear() === info.y && d.getMonth() === info.m) marks.add(d.getDate()); });
  const today = new Date(); const isThisMonth = today.getFullYear() === info.y && today.getMonth() === info.m;
  let cells = WD.map(w => `<div class="cal-h">${w}</div>`).join('');
  for (let i = 0; i < lead; i++) cells += `<div class="cal-c empty"></div>`;
  for (let d = 1; d <= days; d++) cells += `<div class="cal-c${marks.has(d) ? ' on' : ''}${(isThisMonth && today.getDate() === d) ? ' today' : ''}">${d}</div>`;
  return `<div class="cal">${cells}</div>`;
}
function footDetailHTML() {
  const f = state.footprints.find(x => x.id === state.footDetail);
  if (!f) { state.footDetail = null; return footGridHTML(); }
  if (state.footAllView) return footAllHTML(f);
  const info = footMonthInfo();
  const monthRecs = f.records.map(r => ({ r, d: new Date(r.s) })).filter(o => o.d.getFullYear() === info.y && o.d.getMonth() === info.m).sort((a, b) => b.r.s - a.r.s);
  const last = f.records.length ? Math.max(...f.records.map(r => r.s)) : null;
  const chips = monthRecs.map(o => {
    const t = (o.d.getMonth() + 1) + '/' + o.d.getDate() + ' ' + pad(o.d.getHours()) + ':' + pad(o.d.getMinutes()) + (o.r.e ? '–' + clockOf(o.r.e) : '');
    const nt = o.r.note ? ' · ' + esc(o.r.note) : '';
    return `<span class="rec-chip" data-rec-chip="${f.id}|${o.r.id}">${t}${nt}</span>`;
  }).join('');
  const byNote = {};
  f.records.forEach(r => { const k = (r.note || '').trim(); if (!k) return; if (!byNote[k] || r.s > byNote[k]) byNote[k] = r.s; });
  const pkeys = Object.keys(byNote).sort((a, b) => byNote[b] - byNote[a]);
  const peopleRows = pkeys.map(k => { const dd = dayDiff(byNote[k]); return `<div class="prow"><span>和 ${esc(k)}</span><b>${dd === 0 ? '今天' : dd === 1 ? '昨天' : dd + ' 天前'}</b></div>`; }).join('');
  const peopleCard = pkeys.length ? `<div class="card" style="margin-top:16px"><h3>和谁玩过</h3><div class="people" style="margin-top:6px">${peopleRows}</div></div>` : '';
  return `
  <div class="detail-head">
    <button class="nav-ar" data-foot-back>‹</button>
    <div class="fic" data-record-foot="${f.id}">${esc(f.emoji)}</div>
    <div style="flex:1"><div class="fname">${esc(f.name)}</div><div class="fmeta">${last ? '最近：' + fullClock(last) : '还没记录过'}</div></div>
  </div>
  <div class="mnav" style="margin-top:16px"><button class="nav-ar" data-foot-prev>‹</button><span class="dlbl">${info.label}</span><button class="nav-ar" data-foot-next>›</button></div>
  ${peopleCard}
  <div class="card" style="margin-top:${pkeys.length ? '14px' : '0'}">
    <div class="section-head" style="margin-bottom:2px"><h3>本月记录</h3><span class="fcount">${monthRecs.length} 次</span></div>
    ${calHTML(f, info)}
    ${chips ? `<div class="rec-chips">${chips}</div>` : '<div class="empty" style="padding:14px 0">本月还没记录</div>'}
    <button class="link-more" data-foot-all>查看全部记录（共 ${f.records.length} 条）›</button>
    <button class="big-record" data-record-foot="${f.id}">＋ 记录一场</button>
    <p class="muted" style="font-size:11.5px;text-align:center;margin:8px 0 0">点某条记录可删除 · 长按上方图标可删除整个项目</p>
  </div>`;
}

/* ---------- 渲染 ---------- */
function addDaysKey(n) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return keyOf(d.getTime()); }
function todoLead(x) { return x.notice == null ? (Number(state.noticeDays) || 0) : Number(x.notice); }
function dueList() {
  return state.todos.filter(x => !x.done && x.date <= addDaysKey(todoLead(x))).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
}
function dueBannerHTML() {
  if (dueDismissed) return '';
  const list = dueList();
  if (!list.length) return '';
  const t = todayKey();
  const items = list.map(x => {
    const diff = Math.round((keyToDate(x.date) - keyToDate(t)) / 86400000);
    const rel = diff < 0 ? '已过期 ' + (-diff) + ' 天' : diff === 0 ? '今天' : diff + ' 天后';
    return `<div class="due-item" data-goto-date="${x.date}"><span class="due-dot"></span><span class="due-t">${esc(x.text)}</span><span class="due-d">${rel}</span></div>`;
  }).join('');
  const opts = [1, 3, 5, 7, 14, 30].map(n => `<option value="${n}" ${Number(state.noticeDays) === n ? 'selected' : ''}>${n}</option>`).join('');
  return `<div class="due-card"><div class="due-head"><b>待办提醒</b><label class="due-lead">提前 <select data-notice-days>${opts}</select> 天</label></div>${items}<button class="due-ok" data-due-dismiss>知道了</button></div>`;
}
function render() {
  document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === state.activeTab));
  let html = dueBannerHTML();
  if (state.activeTab === 'home') {
    let body = state.homeSub === 'sleep' ? sleepHTML() : state.homeSub === 'stats' ? statsHTML() : timerViewHTML();
    html += subnavHTML() + body;
  } else {
    html += state.footDetail ? footDetailHTML() : footGridHTML();
  }
  app.innerHTML = html;
}

/* ---------- 动作 ---------- */
function toggleTimer(id) {
  const t = state.timers.find(x => x.id === id); if (!t) return;
  if (t.startAt) { t.records.push({ s: t.startAt, e: Date.now() }); t.startAt = null; if (t.records.length > 2000) t.records = t.records.slice(-2000); }
  else {
    if (t.name === '起床' || t.name === '睡眠') {
      const other = state.timers.find(x => (x.name === '起床' || x.name === '睡眠') && x.id !== t.id && x.startAt);
      if (other) { other.records.push({ s: other.startAt, e: Date.now() }); other.startAt = null; }
    }
    t.startAt = Date.now();
  }
  save(); render();
}
function toggleTodo(id) { const t = state.todos.find(x => x.id === id); if (!t) return; t.done = !t.done; save(); render(); }
function delTodo(id) { state.todos = state.todos.filter(t => t.id !== id); save(); render(); }
function delTimer(id) { const t = state.timers.find(x => x.id === id); if (!t) return; if (!window.confirm('删除「' + t.name + '」？它的计时记录也会一起删掉。')) return; state.timers = state.timers.filter(x => x.id !== id); save(); render(); }
function delFoot(id) { const f = state.footprints.find(x => x.id === id); if (!f) return; if (!window.confirm('删除「' + f.name + '」？它的足迹记录也会一起删掉。')) return; state.footprints = state.footprints.filter(x => x.id !== id); if (state.footDetail === id) state.footDetail = null; save(); render(); }
function shiftTodoDate(n) { const d = keyToDate(state.todoDate); d.setDate(d.getDate() + n); state.todoDate = keyOf(d.getTime()); save(); render(); }

function recordFoot(id) { openFootRecordForm(id); }
function openFootRecordForm(id) {
  const f = state.footprints.find(x => x.id === id); if (!f) return;
  const recent = [...new Set(f.records.map(r => (r.note || '').trim()).filter(Boolean))].slice(-10).reverse();
  showForm('记录 ' + f.name, [
    { name: 'whenDate', label: '日期', type: 'date', value: nowDate() },
    { name: 'whenTime', label: '开始时间（24小时制）', type: 'time', value: nowTime() },
    { name: 'endTime', label: '结束时间（可留空，24小时制）', type: 'time', value: '' },
    { name: 'note', label: '备注（玩的啥 / 和谁 / 吃了啥…，可留空）', type: 'text', value: '', placeholder: recent[0] ? '上次：' + recent[0] : '比如：篮球 和 老王' },
  ], v => {
    const s = new Date(v.whenDate + 'T' + (v.whenTime || '00:00')).getTime(); if (!s || isNaN(s)) return;
    let e = v.endTime ? new Date(v.whenDate + 'T' + v.endTime).getTime() : null; if (e && isNaN(e)) e = null; if (e && e < s) e = null;
    const rec = { id: uid(), s, e, note: (v.note || '').trim() };
    f.records.push(rec); save();
    if (state.activeTab === 'foot') render(); else { state.activeTab = 'foot'; state.footDetail = id; render(); }
    showToast('已记录 ' + fullClock(s) + (e ? ' – ' + clockOf(e) : ''), () => { f.records = f.records.filter(x => x.id !== rec.id); save(); render(); });
  });
}
function showToast(text, undo) {
  const el = document.getElementById('toast');
  el.innerHTML = `<span>${esc(text)}</span>` + (undo ? '<button id="undoBtn">撤销</button>' : '');
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 4500);
  if (undo) el.querySelector('#undoBtn').onclick = () => { el.classList.remove('show'); undo(); };
}

app.addEventListener('click', e => {
  if (lpFired) { lpFired = false; return; }
  let el;
  if (e.target.closest('[data-due-dismiss]')) { dueDismissed = true; render(); return; }
  if ((el = e.target.closest('[data-goto-date]'))) { state.activeTab = 'home'; state.homeSub = 'timer'; state.todoDate = el.dataset.gotoDate; save(); render(); return; }
  if ((el = e.target.closest('[data-todo-month]'))) { state.todoDate = shiftMonthKey(state.todoDate, Number(el.dataset.todoMonth)); save(); render(); return; }
  if ((el = e.target.closest('[data-todo-day]'))) { state.todoDate = el.dataset.todoDay; save(); render(); return; }
  if (e.target.closest('[data-foot-all-back]')) { state.footAllView = false; save(); render(); return; }
  if (e.target.closest('[data-foot-all]')) { state.footAllView = true; save(); render(); return; }
  if (e.target.closest('[data-foot-back]')) { state.footDetail = null; state.footAllView = false; save(); render(); return; }
  if ((el = e.target.closest('[data-rec-chip]'))) {
    e.stopPropagation();
    const [fid, rid] = el.dataset.recChip.split('|');
    showSheet('这条记录', [{ label: '删除这条记录', danger: true, onTap: () => { const f = state.footprints.find(x => x.id === fid); if (f) f.records = f.records.filter(x => String(x.id) !== rid); save(); render(); } }]);
    return;
  }
  if ((el = e.target.closest('[data-del-todo]'))) { delTodo(el.dataset.delTodo); return; }
  if ((el = e.target.closest('[data-toggle-todo]'))) { toggleTodo(el.dataset.toggleTodo); return; }
  if ((el = e.target.closest('[data-timer]'))) { toggleTimer(el.dataset.timer); return; }
  if ((el = e.target.closest('[data-record-foot]'))) { recordFoot(el.dataset.recordFoot); return; }
  if ((el = e.target.closest('[data-open-foot]'))) { state.footDetail = el.dataset.openFoot; state.footAllView = false; save(); render(); return; }
  if ((el = e.target.closest('[data-home-sub]'))) { state.homeSub = el.dataset.homeSub; save(); render(); return; }
  if (e.target.closest('[data-todo-prev]')) { shiftTodoDate(-1); return; }
  if (e.target.closest('[data-todo-next]')) { shiftTodoDate(1); return; }
  if (e.target.closest('[data-sleep-prev]')) { state.sleepOffset--; save(); render(); return; }
  if (e.target.closest('[data-sleep-next]')) { state.sleepOffset++; save(); render(); return; }
  if ((el = e.target.closest('[data-sleep-range]'))) { state.sleepRange = el.dataset.sleepRange; state.sleepOffset = 0; save(); render(); return; }
  if (e.target.closest('[data-foot-prev]')) { state.footMonthOffset--; save(); render(); return; }
  if (e.target.closest('[data-foot-next]')) { state.footMonthOffset++; save(); render(); return; }
  if (e.target.closest('[data-add-timer]')) { addTimerForm(); return; }
  if (e.target.closest('[data-add-foot]')) { addFootForm(); return; }
  if (e.target.closest('[data-add-todo]')) { addTodoForm(); return; }
});

document.querySelectorAll('.tabbar button').forEach(b => {
  b.addEventListener('click', () => {
    state.activeTab = b.dataset.tab;
    if (state.activeTab === 'foot') state.footDetail = null;
    save(); render();
  });
});

app.addEventListener('change', e => {
  const sel = e.target.closest('[data-notice-days]');
  if (sel) { state.noticeDays = Number(sel.value) || 3; save(); render(); }
});

/* ---------- 长按删除 ---------- */
app.addEventListener('pointerdown', e => {
  const t = e.target.closest('[data-timer],[data-open-foot],[data-record-foot]');
  if (!t) return;
  lpFired = false; lpStart = { x: e.clientX, y: e.clientY };
  clearTimeout(lpTimer);
  lpTimer = setTimeout(() => { lpFired = true; openDeleteMenu(t); }, 600);
});
app.addEventListener('pointermove', e => {
  if (lpStart && (Math.abs(e.clientX - lpStart.x) > 10 || Math.abs(e.clientY - lpStart.y) > 10)) clearTimeout(lpTimer);
});
['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => app.addEventListener(ev, () => clearTimeout(lpTimer)));
app.addEventListener('contextmenu', e => { if (e.target.closest('[data-timer],[data-open-foot],[data-record-foot]')) e.preventDefault(); });

function openDeleteMenu(t) {
  if (t.dataset.timer) {
    const tm = state.timers.find(x => x.id === t.dataset.timer); if (!tm) return;
    showSheet('「' + tm.name + '」', [{ label: '删除这个计时项目', danger: true, onTap: () => { state.timers = state.timers.filter(x => x.id !== tm.id); save(); render(); } }]);
  } else {
    const id = t.dataset.openFoot || t.dataset.recordFoot;
    const f = state.footprints.find(x => x.id === id); if (!f) return;
    showSheet('「' + f.name + '」', [{ label: '删除这个足迹项目', danger: true, onTap: () => { state.footprints = state.footprints.filter(x => x.id !== f.id); if (state.footDetail === f.id) state.footDetail = null; save(); render(); } }]);
  }
}
function showSheet(title, items) {
  modalRoot.innerHTML = `<div class="overlay" id="ov"><div class="modal sheet"><h3>${esc(title)}</h3>${items.map((it, i) => `<button class="sheet-btn ${it.danger ? 'danger' : ''}" data-sheet="${i}">${esc(it.label)}</button>`).join('')}<button class="sheet-btn cancel" data-sheet="-1">取消</button></div></div>`;
  const ov = modalRoot.querySelector('#ov');
  const close = () => { modalRoot.innerHTML = ''; };
  ov.addEventListener('click', e => { if (e.target === ov) close(); });
  modalRoot.querySelectorAll('[data-sheet]').forEach(btn => btn.onclick = () => { const i = Number(btn.dataset.sheet); close(); if (i >= 0 && items[i]) items[i].onTap(); });
}

/* ---------- 表单 ---------- */
const modalRoot = document.getElementById('modal-root');
function showForm(title, fields, cb) {
  const inner = fields.map(fd => {
    if (fd.type === 'select') return `<label class="fld"><span>${fd.label}</span><select name="${fd.name}">${fd.options.map(o => `<option value="${o.value}" ${String(o.value) === String(fd.value) ? 'selected' : ''}>${esc(o.text)}</option>`).join('')}</select></label>`;
    return `<label class="fld"><span>${fd.label}</span><input type="${fd.type || 'text'}" name="${fd.name}" value="${fd.value != null ? esc(fd.value) : ''}" placeholder="${esc(fd.placeholder || '')}" ${fd.type === 'text' ? 'autocomplete="off"' : ''}></label>`;
  }).join('');
  modalRoot.innerHTML = `<div class="overlay" id="ov"><div class="modal"><h3>${esc(title)}</h3><form id="mform">${inner}<div class="modal-actions"><button type="button" class="btn-ghost" id="mcancel">取消</button><button type="submit" class="btn-primary">确定</button></div></form></div></div>`;
  const ov = modalRoot.querySelector('#ov'); const close = () => { modalRoot.innerHTML = ''; };
  ov.addEventListener('click', e => { if (e.target === ov) close(); });
  modalRoot.querySelector('#mcancel').onclick = close;
  modalRoot.querySelector('#mform').onsubmit = e => { e.preventDefault(); const fd = new FormData(e.target); const v = {}; fd.forEach((val, k) => v[k] = val); close(); cb(v); };
  const first = modalRoot.querySelector('input,select'); if (first) setTimeout(() => first.focus(), 50);
}
function addTimerForm() {
  showForm('新建计时项目', [{ name: 'name', label: '名称', type: 'text', placeholder: '比如：阅读、健身' }, { name: 'emoji', label: '图标（可留空）', type: 'text', value: '⏱️' }], v => {
    const name = (v.name || '').trim(); if (!name) { showToast('请先填写名称'); return; }
    state.timers.push({ id: uid(), name, emoji: (v.emoji || '⏱️').trim() || '⏱️', color: '#8a8f98', startAt: null, records: [], custom: true }); save(); render();
  });
}
function addFootForm() {
  showForm('新建足迹项目', [{ name: 'name', label: '名称', type: 'text', placeholder: '比如：理发、看电影' }, { name: 'emoji', label: '图标（可留空）', type: 'text', value: '📍' }], v => {
    const name = (v.name || '').trim(); if (!name) { showToast('请先填写名称'); return; }
    state.footprints.push({ id: uid(), name, emoji: (v.emoji || '📍').trim() || '📍', records: [], custom: true }); save(); render();
  });
}
function addTodoForm() {
  showForm('新建待办', [
    { name: 'text', label: '内容', type: 'text', placeholder: '要做什么？' },
    { name: 'date', label: '日期', type: 'date', value: state.todoDate || todayKey() },
    { name: 'q', label: '分类', type: 'select', value: 0, options: QUADRANTS.map((q, i) => ({ value: i, text: q.name + ' · ' + q.sub })) },
    { name: 'notice', label: '提前几天提醒', type: 'select', value: 3, options: [0, 1, 3, 5, 7, 14, 30].map(n => ({ value: n, text: n === 0 ? '当天才提醒' : '提前 ' + n + ' 天' })) },
  ], v => {
    const text = (v.text || '').trim();
    if (!text) { showToast('请先填写待办内容'); return; }
    const td = v.date || todayKey();
    state.todos.push({ id: uid(), text, date: td, q: Number(v.q) || 0, notice: Number(v.notice) || 0, done: false });
    state.homeSub = 'timer'; state.todoDate = td;
    save(); render();
  });
}

setInterval(() => {
  document.querySelectorAll('[data-time]').forEach(el => { const t = state.timers.find(x => x.id === el.dataset.time); if (t && t.startAt) el.textContent = fmt(Date.now() - t.startAt); });
}, 1000);

if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
render();

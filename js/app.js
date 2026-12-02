import * as L from './logic.js?v=3';
const { store } = L;

// ---------- helpers ----------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kcal = x => Math.round(x || 0).toLocaleString('en');
const g1 = x => { x = x || 0; return x > 0 && x < 10 ? (Math.round(x * 10) / 10) : Math.round(x); };
const gr = x => `${g1(x)} g`;
const n1 = x => Math.round((x || 0) * 10) / 10;
const clone = o => JSON.parse(JSON.stringify(o));
const metric = () => store.profile?.metric !== false;
const kgToLb = kg => kg * 2.20462;
const wt = kg => metric() ? `${n1(kg)} kg` : `${Math.round(kgToLb(kg))} lb`;
const pad2 = n => String(n).padStart(2, '0');
const toLocalInput = t => { const d = new Date(t); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
const fmtDay = d => new Date(d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtDate = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const usd = x => x < 0.01 ? `US$${x.toFixed(4)}` : `US$${x.toFixed(3)}`;

// ---------- icons (custom line set) ----------
const I = (d, s = 22, w = 1.8) => `<svg class="ic" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const P = {
  today: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/>',
  progress: '<path d="M4 19h16"/><path d="M7 15l3.5-4 3 2.5L19 7"/><circle cx="19" cy="7" r="1.2"/>',
  foods: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
  settings: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  camera: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="13" r="3.5"/>',
  barcode: '<path d="M4 6v12M7 6v12M10.5 6v12M13 6v12M16.5 6v12M20 6v12"/><path d="M3 4h3M18 4h3M3 20h3M18 20h3"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
  sunrise: '<path d="M4 18h16M7 18a5 5 0 0 1 10 0"/><path d="M12 4v4M5 10l1.5 1.5M19 10l-1.5 1.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
  moon: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>',
  apple: '<path d="M12 7c-1-1.6-4.5-2-6 .5S5 14 7 17s3.5 3 5 2c1.5 1 3 1 5-2s2.5-7 1-9.5S13 5.4 12 7z"/><path d="M12 7c0-2 1-3.5 3-4"/>',
  drop: '<path d="M12 3.5s6 6.4 6 10.5a6 6 0 0 1-12 0c0-4.1 6-10.5 6-10.5z"/>',
  flame: '<path d="M12 21c3.9 0 6.5-2.6 6.5-6.2 0-4.3-3.6-6.3-4.6-10.3-2.2 1.6-3.4 3.8-3.4 6-1-.6-1.6-1.6-1.8-2.8C7 9.3 5.5 11.7 5.5 14.8 5.5 18.4 8.1 21 12 21z"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  left: '<path d="M15 6l-6 6 6 6"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  scale: '<rect x="3.5" y="4" width="17" height="16" rx="3"/><path d="M8.5 9a4.5 4.5 0 0 1 7 0l-2.2 2.2"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l2.5 2.5M14 9l2 2"/>',
  down: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  up: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12.5A1.5 1.5 0 0 0 8.5 21h7a1.5 1.5 0 0 0 1.5-1.5L18 7M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M20.5 16l-5-5-9 8.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4"/>',
};

const MEALS = {
  breakfast: { label: 'Breakfast', icon: 'sunrise', tint: 'var(--saffron)' },
  lunch: { label: 'Lunch', icon: 'sun', tint: 'var(--tomato)' },
  dinner: { label: 'Dinner', icon: 'moon', tint: 'var(--plum)' },
  snack: { label: 'Snack', icon: 'apple', tint: 'var(--brand)' },
};
const CONF = { high: 'High', medium: 'Medium', low: 'Low' };
const SRC_ICON = { manual: 'pen', database: 'search', search: 'search', barcode: 'barcode', photo: 'camera', aiText: 'sparkle', saved: 'star' };

// ---------- UI state ----------
const ui = {
  tab: 'today', day: L.startOfDay(new Date()), stack: [], range: 7, ob: null, toast: null, lastStackLen: 0,
  hideInstall: localStorage.getItem('plateHideInstall') === '1',
};
const top = () => ui.stack[ui.stack.length - 1];
const isToday = () => L.sameDay(ui.day, new Date());
function logDate() {
  if (isToday()) return Date.now();
  const n = new Date(), d = new Date(ui.day);
  d.setHours(n.getHours(), n.getMinutes(), 0, 0);
  return d.getTime();
}
function push(sheet) { ui.stack.push(sheet); render(); }
function pop() { const s = ui.stack.pop(); s?.cleanup?.(); render(); }
function closeAll() { ui.stack.forEach(s => s.cleanup?.()); ui.stack = []; render(); }
function toast(msg) {
  ui.toast = msg; renderToast();
  clearTimeout(toast.t); toast.t = setTimeout(() => { ui.toast = null; renderToast(); }, 2200);
}
function renderToast() { $('#toast').innerHTML = ui.toast ? `<div class="toast">${I(P.check, 16, 2.4)} ${esc(ui.toast)}</div>` : ''; }

// ---------- components ----------
function arc(r, c, p, color, width, track, warnOver = !!track) {
  const C = 2 * Math.PI * r, q = Math.max(0, Math.min(p || 0, 1));
  return `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${track || color}" stroke-opacity="${track ? 1 : .14}" stroke-width="${width}"/>
    ${q > 0 ? `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${warnOver && p > 1.05 ? 'var(--over)' : color}" stroke-width="${width}" stroke-linecap="round"
      stroke-dasharray="${C * q} ${C}" transform="rotate(-90 ${c} ${c})" class="arc"/>` : ''}`;
}
/// The signature dashboard: a plate seen from above. Calories fill the rim, macros ring the well.
function plateHero(t, p) {
  const S = 260, c = S / 2, left = p.calorieGoal - t.cal;
  return `<div class="plate" role="img" aria-label="${kcal(Math.abs(left))} calories ${left >= 0 ? 'left' : 'over'}">
  <svg viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">
    <defs>
      <radialGradient id="rim" cx="50%" cy="42%" r="60%"><stop offset="0" stop-color="var(--plate-hi)"/><stop offset="1" stop-color="var(--plate-lo)"/></radialGradient>
      <radialGradient id="well" cx="50%" cy="38%" r="65%"><stop offset="0" stop-color="var(--well-hi)"/><stop offset="1" stop-color="var(--well-lo)"/></radialGradient>
    </defs>
    <circle cx="${c}" cy="${c + 5}" r="126" fill="var(--plate-shadow)"/>
    <circle cx="${c}" cy="${c}" r="126" fill="url(#rim)"/>
    ${arc(111, c, p.calorieGoal ? t.cal / p.calorieGoal : 0, 'var(--saffron)', 14, 'var(--rim-track)')}
    <circle cx="${c}" cy="${c}" r="96" fill="url(#well)" stroke="var(--well-edge)" stroke-width="1.5"/>
    ${arc(86, c, p.proteinGoal ? t.p / p.proteinGoal : 0, 'var(--tomato)', 6)}
    ${arc(77, c, p.carbsGoal ? t.c / p.carbsGoal : 0, 'var(--carbs)', 6)}
    ${arc(68, c, p.fatGoal ? t.f / p.fatGoal : 0, 'var(--plum)', 6)}
  </svg>
  <div class="plate-in">
    <span class="pl-k">${left >= 0 ? 'kcal left' : 'kcal over'}</span>
    <b class="pl-n ${left < 0 ? 'overc' : ''}">${kcal(Math.abs(left))}</b>
    <span class="pl-s">${kcal(t.cal)} of ${kcal(p.calorieGoal)}</span>
  </div></div>`;
}
const confBadge = c => c ? `<span class="badge conf-${c}"><i></i>${CONF[c] || c} confidence</span>` : '';
function sourceBadge(src) {
  const s = L.SOURCES[src] || L.SOURCES.manual;
  return `<span class="src ${s.estimate ? 'est' : ''}">${I(P[SRC_ICON[src] || 'pen'], 13, 2)} ${s.label}</span>`;
}
const macroLine = t => `<span class="ml"><b class="cp">P ${gr(t.p)}</b><b class="cc">C ${gr(t.c)}</b><b class="cf">F ${gr(t.f)}</b></span>`;
function amountLabel(d) {
  if (d.unit === 'g') return `${g1(Number(d.amount))} g`;
  const a = n1(Number(d.amount));
  return `${a} serving${a === 1 ? '' : 's'}${d.gramsPerServing ? ` · ~${Math.round(a * d.gramsPerServing)} g` : ''}`;
}
function sheetHead(title, left = 'Close', right = '') {
  const back = left === 'Back';
  return `<div class="sh-grab"></div><div class="sh-head"><button class="link hb" data-act="${back ? 'back' : 'close'}">${back ? I(P.left, 18, 2.2) + 'Back' : 'Close'}</button>
    <h2>${esc(title)}</h2><div class="sh-r">${right}</div></div>`;
}
const disclaimer = `<p class="foot">${I(P.info, 14)} Photo and text estimates are approximate, typically within 15–30%, mostly because of hidden oil and portion size. Weighing with a food scale and correcting the grams is the most accurate.</p>`;
const tile = (icon, tint) => `<span class="tile" style="--t:${tint}">${I(P[icon], 20, 2)}</span>`;

// ---------- main render ----------
function render() {
  const app = $('#app');
  if (!store.profile || ui.ob) { app.innerHTML = onboardingView(); $('#sheet').innerHTML = ''; return; }
  const view = ui.tab === 'today' ? todayView() : ui.tab === 'progress' ? progressView() : ui.tab === 'foods' ? foodsView() : settingsView();
  const tab = (k, l) => `<button class="${ui.tab === k ? 'on' : ''}" data-act="tab" data-arg="${k}" aria-label="${l}">${I(P[k], 23, ui.tab === k ? 2.2 : 1.8)}<span>${l}</span></button>`;
  app.innerHTML = `<main class="page">${view}</main>
    <nav class="tabs">${tab('today', 'Today')}${tab('progress', 'Progress')}
      <button class="tab-add" data-act="openAdd" aria-label="Log food">${I(P.plus, 28, 2.6)}</button>
      ${tab('foods', 'Foods')}${tab('settings', 'Settings')}</nav>`;
  renderSheet();
}
function renderSheet() {
  const s = top(), el = $('#sheet');
  if (!s) { el.innerHTML = ''; ui.lastStackLen = 0; document.body.classList.remove('noscroll'); return; }
  const anim = ui.stack.length > ui.lastStackLen;
  ui.lastStackLen = ui.stack.length;
  const old = el.querySelector('.sheet-body');
  const keepScroll = !anim && old ? old.scrollTop : 0;
  el.innerHTML = `<div class="backdrop" data-act="close"></div><div class="sheet ${anim ? 'anim' : ''}">${SHEETS[s.type](s)}</div>`;
  const nb = el.querySelector('.sheet-body'); if (nb) nb.scrollTop = keepScroll;
  document.body.classList.add('noscroll');
  s.after?.(el); s.after = null;
}
function live() { document.querySelectorAll('[data-live]').forEach(el => { el.innerHTML = LIVE[el.dataset.live](el.dataset.arg); }); }

// ---------- TODAY ----------
function dayEntries(day) { return store.entries.filter(e => L.sameDay(e.date, day)).sort((a, b) => a.date - b.date); }
function greeting() { const h = new Date().getHours(); return h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
function todayView() {
  const p = store.profile, day = ui.day;
  const entries = dayEntries(day), t = L.sum(entries);
  const wml = store.water.filter(w => L.sameDay(w.date, day)).reduce((a, w) => a + w.ml, 0);
  const st = L.streak(store.entries);
  const today = L.startOfDay(new Date());
  const end = isToday() ? day : new Date(Math.min(L.addDays(day, 3).getTime(), today.getTime()));
  const logged = new Set(store.entries.map(e => L.dayKey(e.date)));
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const cups = Math.max(1, Math.round(p.waterGoalMl / 250)), filled = Math.round(wml / 250);
  const mac = (n, v, gl, cls) => `<div class="mc"><span class="mc-l"><i class="dot ${cls}"></i>${n}</span><b class="num">${Math.round(v)}<small> / ${Math.round(gl)} g</small></b>
    <div class="mbar"><i class="${cls}" style="width:${Math.min(100, v / Math.max(1, gl) * 100)}%"></i></div></div>`;

  return `
  <header class="hero-head">
    <div><div class="eyebrow">${esc(new Date(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }))}</div>
      <h1 class="serif">${isToday() ? greeting() : 'Looking back'}</h1></div>
    <span class="streak ${st ? 'hot' : ''}" aria-label="${st} day streak">${I(P.flame, 18, 2)}<b>${st}</b></span>
  </header>
  ${!standalone && !ui.hideInstall ? `<div class="card install"><b class="serif">Put Plate on your Home Screen</b>
    <p>In Safari tap <b>Share</b> ${I(P.up, 15, 2)} then <b>Add to Home Screen</b>. It opens full-screen like an app, and Safari won't clear your data.</p>
    <button class="link" data-act="hideInstall">Got it</button></div>` : ''}
  <div class="days">
    <button class="chev" data-act="dayShift" data-arg="-1" aria-label="Previous day">${I(P.left, 20, 2.2)}</button>
    ${L.lastDays(7, end).map(d => `<button class="day ${L.sameDay(d, day) ? 'sel' : ''}" data-act="pickDay" data-arg="${d.getTime()}">
      <small>${d.toLocaleDateString('en-GB', { weekday: 'narrow' })}</small><b>${d.getDate()}</b><i class="${logged.has(L.dayKey(d)) ? 'dot' : ''}"></i></button>`).join('')}
    <button class="chev" data-act="dayShift" data-arg="1" ${isToday() ? 'disabled' : ''} aria-label="Next day">${I(P.chev, 20, 2.2)}</button>
  </div>
  <section class="hero">
    ${plateHero(t, p)}
    ${entries.some(e => L.SOURCES[e.source]?.estimate) ? `<div class="estflag">${I(P.camera, 13, 2)} Includes photo/text estimates</div>` : ''}
    <div class="macs">${mac('Protein', t.p, p.proteinGoal, 'cp')}${mac('Carbs', t.c, p.carbsGoal, 'cc')}${mac('Fat', t.f, p.fatGoal, 'cf')}</div>
  </section>
  <section class="card water">
    <div class="row"><span class="wl">${I(P.drop, 18, 2)} <b>Water</b></span><span class="muted num">${kcal(wml)} / ${kcal(p.waterGoalMl)} ml</span></div>
    <div class="cups" aria-hidden="true">${Array.from({ length: Math.min(cups, 16) }, (_, i) => `<i class="${i < filled ? 'f' : ''}"></i>`).join('')}</div>
    <div class="row"><span class="wbtns"><button class="pill w" data-act="water" data-arg="250">+ 250 ml</button>
      <button class="pill w" data-act="water" data-arg="500">+ 500 ml</button></span>
      <button class="pill icon" data-act="undoWater" ${wml ? '' : 'disabled'} aria-label="Undo last water">${I(P.undo, 17, 2)}</button></div>
  </section>
  <h3 class="sec">Meals</h3>
  ${Object.entries(MEALS).map(([k, m]) => {
    const items = entries.filter(e => e.meal === k), tk = items.reduce((a, e) => a + L.totals(e).cal, 0);
    return `<section class="card meal"><div class="row mh">${tile(m.icon, m.tint)}<span class="mt"><b>${m.label}</b><small class="muted">${items.length ? `${items.length} item${items.length === 1 ? '' : 's'}` : 'Nothing yet'}</small></span>
      <span class="mk num">${tk ? kcal(tk) + '<small> kcal</small>' : ''}</span><button class="add" data-act="openAdd" data-arg="${k}" aria-label="Add to ${m.label}">${I(P.plus, 18, 2.4)}</button></div>
      ${items.map(e => entryRow(e)).join('')}</section>`;
  }).join('')}
  <div class="spacer"></div>`;
}
function entryRow(e) {
  const t = L.totals(e);
  return `<button class="entry" data-act="editEntry" data-arg="${e.id}">
    <div class="el"><div class="en">${esc(e.name)}</div>
      <div class="muted sm">${amountLabel(e)}${e.brand ? ` · ${esc(e.brand)}` : ''}</div>
      ${macroLine(t)}
      ${L.SOURCES[e.source]?.estimate ? `<div class="bdg">${sourceBadge(e.source)} ${confBadge(e.confidence)}</div>` : ''}</div>
    <div class="ek num"><b>${kcal(t.cal)}</b><small>kcal</small></div></button>`;
}

// ---------- LOG FOOD ----------
function recents(limit = 12) {
  const seen = new Set(), out = [];
  for (const e of [...store.entries].sort((a, b) => b.date - a.date)) {
    const k = (e.name + '|' + (e.brand || '')).toLowerCase();
    if (seen.has(k)) continue; seen.add(k); out.push(e);
    if (out.length >= limit) break;
  }
  return out;
}
const METHODS = [
  ['barcode', 'barcode', 'Barcode', 'Most accurate', 'var(--brand)'], ['search', 'search', 'Search', 'Food list + database', 'var(--saffron)'],
  ['describe', 'sparkle', 'Describe it', 'AI from words', 'var(--plum)'], ['manual', 'pen', 'Manual', 'Copy the label', 'var(--tomato)'],
];
const SHEETS = {
  add(s) {
    return `${sheetHead('Log food')}<div class="sheet-body">
      <div class="seg">${Object.entries(MEALS).map(([k, m]) => `<button class="${s.meal === k ? 'on' : ''}" data-act="setMeal" data-arg="${k}">${m.label}</button>`).join('')}</div>
      <p class="muted sm center">${isToday() ? 'Logging for today' : 'Logging for ' + esc(fmtDay(ui.day))}</p>
      <button class="feature" data-act="method" data-arg="photo">
        <span class="ft-ic">${I(P.camera, 30, 1.8)}</span>
        <span class="ft-t"><b class="serif">Snap your meal</b><small>AI estimates every item, its grams and calories. You check and correct.</small></span>${I(P.chev, 20, 2)}</button>
      <div class="grid">${METHODS.map(([k, i, l, d, t]) => `<button class="method" data-act="method" data-arg="${k}">${tile(i, t)}<b>${l}</b><small>${d}</small></button>`).join('')}</div>
      <button class="method wide" data-act="method" data-arg="saved">${tile('star', 'var(--saffron)')}<span><b>My foods</b><small>Saved and most logged</small></span>${I(P.chev, 18, 2)}</button>
      ${recents().length ? `<h3>Recent</h3><div class="list">${recents().map(e => `<button class="li" data-act="logRecent" data-arg="${e.id}">
        <span><b>${esc(e.name)}</b><small class="muted">${amountLabel(e)}${e.brand ? ' · ' + esc(e.brand) : ''}</small></span><span class="k num">${kcal(L.totals(e).cal)} kcal</span></button>`).join('')}</div>` : ''}
    </div>`;
  },

  search(s) {
    return `${sheetHead('Search', 'Back')}<div class="sheet-body">
      <form class="searchbar" data-form="search"><span class="sb-ic">${I(P.search, 18, 2)}</span><input id="q" type="search" placeholder="roti canai, banana, Milo…" value="${esc(s.q)}" enterkeyhint="search" autocomplete="off"><button class="btn sm">Search</button></form>
      <div data-live="searchRes">${LIVE.searchRes()}</div></div>`;
  },

  barcode(s) {
    return `${sheetHead('Barcode', 'Back')}<div class="sheet-body">
      ${s.scanning ? `<div class="scan"><video id="cam" playsinline muted></video><div class="scanframe"><i></i></div></div>
        <p class="muted sm center">Fill the frame with the barcode and hold steady.</p>
        <button class="btn ghost" data-act="stopScan">Stop camera</button>`
        : `<div class="barhero">${I(P.barcode, 44, 1.5)}<p>Packaged food? The barcode gives the exact label values: the most accurate way to log.</p></div>
           <button class="btn" data-act="startScan">${I(P.camera, 20, 2)} Scan with camera</button>
           <label class="btn ghost filebtn">${I(P.image, 20, 2)} Scan from a photo<input type="file" accept="image/*" data-file="barcodePhoto" hidden></label>`}
      <h3>Or type the numbers</h3>
      <form class="searchbar" data-form="barcode"><input id="code" inputmode="numeric" placeholder="e.g. 9556001128007" value="${esc(s.code)}"><button class="btn sm">Look up</button></form>
      ${s.loading ? `<p class="muted center">Looking up ${esc(s.code)}…</p>` : ''}
      ${s.err ? `<p class="err">${esc(s.err)}</p>${s.notFound ? `<button class="btn ghost" data-act="manualFromCode">Enter the label manually</button>` : ''}` : ''}
      <p class="foot">Product data comes from Open Food Facts, a free crowd-sourced database. Check it against the label.</p>
    </div>`;
  },

  photo(s) { return estimateSheet(s, true); },
  describe(s) { return estimateSheet(s, false); },

  saved() { return `${sheetHead('My foods', 'Back')}<div class="sheet-body">${foodLists()}</div>`; },

  editor(s) {
    const d = s.draft;
    const title = s.mode === 'entry' ? 'Edit food' : s.mode === 'item' ? 'Edit item' : d.source === 'manual' ? 'Manual entry' : 'Review';
    const quick = d.unit === 'g' ? (d.gramsPerServing ? [0.5, 1, 1.5, 2].map(k => Math.round(d.gramsPerServing * k)) : [50, 100, 150, 200]) : [0.5, 1, 1.5, 2];
    const isSaved = store.saved.some(x => x.name === d.name && (x.brand || '') === (d.brand || ''));
    return `${sheetHead(title, ui.stack.length > 1 ? 'Back' : 'Close')}<div class="sheet-body">
      <div class="group">
        <input class="namein serif" data-in="name" value="${esc(d.name)}" placeholder="Food name">
        ${d.brand ? `<div class="row sm"><span class="muted">Brand</span><span>${esc(d.brand)}</span></div>` : ''}
        <div class="row bdg">${sourceBadge(d.source)} ${L.SOURCES[d.source]?.estimate ? confBadge(d.confidence) : ''}</div>
        ${d.portion ? `<div class="hint">${I(P.eye, 15)} <span>Assumed: ${esc(d.portion)}</span></div>` : ''}
        ${d.note ? `<div class="hint">${I(P.bulb, 15)} <span>${esc(d.note)}</span></div>` : ''}
      </div>
      <h3>How much</h3>
      <div class="group">
        <div class="row"><span>Amount</span><span class="amt"><input id="amt" data-in="amount" inputmode="decimal" value="${n1(d.amount)}">
          <span class="muted">${d.unit === 'g' ? 'g' : 'servings'}</span></span></div>
        ${d.gramsPerServing ? `<div class="seg">${[['g', 'Grams'], ['serving', 'Servings']].map(([k, l]) => `<button class="${d.unit === k ? 'on' : ''}" data-act="unit" data-arg="${k}">${l}</button>`).join('')}</div>` : ''}
        <div class="quick">${quick.map(a => `<button class="pill" data-act="quick" data-arg="${a}">${d.unit === 'g' ? a + ' g' : '×' + a}</button>`).join('')}</div>
      </div>
      <p class="foot">${I(P.scale, 14)} ${d.unit === 'g' ? 'Weigh it on a food scale for the most accurate number. Everything rescales automatically.' : 'Know the weight? Switch to grams for better accuracy.'}</p>
      <h3>Total for this amount</h3>
      <div class="group" data-live="edTotals">${LIVE.edTotals()}</div>
      <h3>Nutrition ${d.unit === 'g' ? 'per 100 g' : 'per serving'}</h3>
      <div class="group">
        ${[['cal', 'Calories', 'kcal'], ['p', 'Protein', 'g'], ['c', 'Carbs', 'g'], ['f', 'Fat', 'g']].map(([k, l, u]) =>
          `<div class="row"><span>${l}</span><span class="amt"><input data-in="base" data-arg="${k}" inputmode="decimal" value="${n1(d.base[k])}"><span class="muted">${u}</span></span></div>`).join('')}
        <div data-live="edCheck">${LIVE.edCheck()}</div>
      </div>
      <p class="foot">Copy these from the nutrition label for packaged food.</p>
      ${s.mode !== 'item' ? `<div class="group">
        <div class="row"><span>Meal</span><select data-in="meal">${Object.entries(MEALS).map(([k, m]) => `<option value="${k}" ${s.meal === k ? 'selected' : ''}>${m.label}</option>`).join('')}</select></div>
        <div class="row"><span>Time</span><input type="datetime-local" data-in="date" value="${toLocalInput(s.date)}"></div>
      </div>
      <button class="btn ghost" data-act="toggleSave">${I(P.star, 18, 2)} ${isSaved ? 'Saved in My foods · tap to remove' : 'Save to My foods'}</button>` : ''}
      ${s.mode === 'entry' ? `<button class="btn ghost" data-act="logAgain">${I(P.refresh, 18, 2)} Log again now</button>
        <button class="btn danger" data-act="deleteEntry">${I(P.trash, 18, 2)} Delete entry</button>` : ''}
      <div class="spacer s"></div>
    </div>
    <div class="sh-foot"><button class="btn" data-act="editorDone" data-live="edBtn">${LIVE.edBtn()}</button></div>`;
  },
};

function estimateSheet(s, isPhoto) {
  const r = s.result, title = isPhoto ? 'Photo estimate' : 'Describe it';
  const hasKey = !!store.settings.apiKey;
  const photos = s.photos || [];
  if (!r) {
    return `${sheetHead(title, 'Back')}<div class="sheet-body">
      ${isPhoto ? `
        ${photos.length ? `<div class="shots">${photos.map((ph, i) => `<div class="shot"><img src="${ph.preview}" alt="Photo ${i + 1}"><button class="x" data-act="removePhoto" data-arg="${i}" aria-label="Remove photo">${I(P.close, 14, 2.4)}</button></div>`).join('')}
          ${photos.length < 3 ? `<label class="shot add filebtn">${I(P.plus, 22, 2)}<small>Another angle</small><input type="file" accept="image/*" capture="environment" data-file="photo" hidden></label>` : ''}</div>`
        : `<div class="ph">${I(P.camera, 40, 1.4)}<b class="serif">Photograph your plate</b>
            <ul><li>Shoot from above, then add a side angle for depth</li><li>Keep a fork, spoon or your hand in the frame for scale</li><li>Good light, whole plate in view, before you start eating</li></ul></div>
          <div class="two"><label class="btn filebtn">${I(P.camera, 20, 2)} Camera<input type="file" accept="image/*" capture="environment" data-file="photo" hidden></label>
          <label class="btn ghost filebtn">${I(P.image, 20, 2)} Library<input type="file" accept="image/*" data-file="photo" hidden></label></div>`}
        <textarea data-in="hint" rows="2" placeholder="Anything the photo can't show? e.g. 'fried in a lot of oil', 'teh tarik kurang manis', 'I'll eat half the rice'">${esc(s.hint || '')}</textarea>`
      : `<textarea data-in="hint" rows="4" placeholder="Be specific: what, how much, how it was cooked. e.g. 'nasi lemak with fried chicken drumstick, extra sambal, and a teh tarik'">${esc(s.hint || '')}</textarea>`}
      ${s.err ? `<p class="err">${esc(s.err)}</p>` : ''}
      ${s.loading ? loadingCard() : hasKey
        ? `<button class="btn" data-act="runEstimate" ${isPhoto && !photos.length ? 'disabled' : ''}>${I(P.sparkle, 20, 2)} Estimate calories</button>
           <p class="foot center">About ${usd(L.typicalCost(store.settings.model, Math.max(1, photos.length)))} with Claude ${esc(L.MODELS[store.settings.model]?.label || '')}, billed to your Anthropic account.</p>`
        : `<div class="card note"><b class="serif">Add your Anthropic API key to use this</b><p>Settings › Photo AI. Your key stays on this iPhone.</p>
           <button class="btn ghost" data-act="goKey">${I(P.key, 18, 2)} Open Settings</button></div>
           <button class="btn ghost" data-act="runDemo">Try a demo (a sample result, not your photo)</button>`}
      ${disclaimer}
    </div>`;
  }
  const items = s.drafts;
  return `${sheetHead(title, 'Back')}<div class="sheet-body">
    ${r.demo ? `<div class="card demo"><b>DEMO SAMPLE</b> A built-in example, not an analysis of your photo.</div>` : ''}
    ${photos.length ? `<div class="shots small">${photos.map(ph => `<div class="shot"><img src="${ph.preview}" alt=""></div>`).join('')}</div>` : ''}
    <div class="group sum"><b class="serif">${esc(r.meal_summary || 'Estimate')}</b>
      <div class="row">${confBadge(r.overall_confidence)}<span class="muted sm">${r.demo ? 'Demo · no cost' : `Cost ${usd(s.totalCost || r.cost || 0)}`}</span></div>
      ${r.notes ? `<div class="hint">${I(P.info, 15)} <span>${esc(r.notes)}</span></div>` : ''}</div>
    ${r.clarifying_question ? `<div class="card ask"><div class="ask-q">${I(P.sparkle, 18, 2)} <b>${esc(r.clarifying_question)}</b></div>
      <textarea data-in="answer" rows="2" placeholder="Your answer">${esc(s.answer || '')}</textarea>
      ${s.loading ? loadingCard() : `<button class="btn ghost" data-act="refine">${I(P.refresh, 18, 2)} Refine estimate${r.demo ? '' : ` · about ${usd(L.typicalCost(store.settings.model, photos.length))}`}</button>`}
      ${s.err ? `<p class="err">${esc(s.err)}</p>` : ''}</div>` : ''}
    ${items.length ? '' : `<p class="err">No food was found. Try again or log it manually.</p>`}
    <h3>Items · correct the grams if you can</h3>
    ${items.map((d, i) => `<div class="group item">
      <div class="row"><b>${esc(d.name)}</b><button class="x" data-act="removeItem" data-arg="${i}" aria-label="Remove">${I(P.close, 14, 2.4)}</button></div>
      <div class="row"><span class="amt"><input data-in="itemAmt" data-arg="${i}" inputmode="decimal" value="${n1(d.amount)}"><span class="muted">${d.unit === 'g' ? 'g' : 'servings'}</span></span>
        <span class="num" data-live="itemKcal" data-arg="${i}">${LIVE.itemKcal(i)}</span></div>
      <div class="bdg">${confBadge(d.confidence)}</div>
      ${d.portion ? `<div class="hint">${I(P.eye, 15)} <span>Assumed: ${esc(d.portion)}</span></div>` : ''}
      ${d.note ? `<div class="hint">${I(P.bulb, 15)} <span>${esc(d.note)}</span></div>` : ''}
      <button class="link sm" data-act="editItem" data-arg="${i}">Edit name & nutrition ${I(P.chev, 14, 2)}</button>
    </div>`).join('')}
    ${disclaimer}
    <div class="spacer s"></div></div>
    <div class="sh-foot"><button class="btn" data-act="logAll" data-live="logAllBtn" ${items.length ? '' : 'disabled'}>${LIVE.logAllBtn()}</button></div>`;
}
const loadingCard = () => `<div class="loading"><span class="spin"></span><div><b>Looking closely…</b><small>Measuring portions against the plate and utensils. 10–40 seconds.</small></div></div>`;

const LIVE = {
  searchRes() {
    const s = top();
    if (!s || s.type !== 'search') return '';
    const row = (d, i, kind) => `<button class="li" data-act="pickResult" data-arg="${kind}:${i}">
      <span><b>${esc(d.name)}</b><small class="muted">${d.brand ? esc(d.brand) + ' · ' : ''}${d.unit === 'g' ? `${kcal(d.base.cal)} kcal / 100 g` : `${kcal(d.base.cal)} kcal / serving`}</small></span>${I(P.chev, 16, 2)}</button>`;
    let h = '';
    if (s.local.length) h += `<h3>Food list</h3><div class="list">${s.local.map((d, i) => row(d, i, 'local')).join('')}</div>`;
    if (s.loading) h += `<div class="loading slim"><span class="spin"></span><small>Searching Open Food Facts…</small></div>`;
    if (s.off.length) h += `<h3>Open Food Facts</h3><div class="list">${s.off.map((d, i) => row(d, i, 'off')).join('')}</div>`;
    if (s.err) h += `<p class="err">${esc(s.err)}</p>`;
    if (s.done && !s.local.length && !s.off.length && !s.loading) h += `<p class="muted center">Nothing found. Try other words, or use Describe it or Manual.</p>`;
    if (!s.q) h += `<p class="foot">Search the built-in list of common foods (including Malaysian dishes) and packaged products on Open Food Facts.</p>`;
    return h;
  },
  edTotals() {
    const s = top(); if (!s?.draft) return '';
    const t = L.totals(s.draft);
    return `<div class="tot">${[['Calories', kcal(t.cal), 'var(--saffron)'], ['Protein', gr(t.p), 'var(--tomato)'], ['Carbs', gr(t.c), 'var(--carbs)'], ['Fat', gr(t.f), 'var(--plum)']]
      .map(([l, v, c]) => `<div><b class="num" style="color:${c}">${v}</b><small>${l}</small></div>`).join('')}</div>`;
  },
  edCheck() {
    const s = top(); if (!s?.draft) return '';
    const b = s.draft.base, fm = b.p * 4 + b.c * 4 + b.f * 9;
    return b.cal > 0 && Math.abs(fm - b.cal) / b.cal > 0.2 ? `<div class="warn">Macros add up to ${kcal(fm)} kcal, which doesn't match. Double-check the label.</div>` : '';
  },
  edBtn() {
    const s = top(); if (!s?.draft) return '';
    const c = kcal(L.totals(s.draft).cal);
    return s.mode === 'entry' ? `Save · ${c} kcal` : s.mode === 'item' ? 'Done' : `Log ${c} kcal`;
  },
  itemKcal(i) { const s = top(); const d = s?.drafts?.[i]; return d ? `<b>${kcal(L.totals(d).cal)}</b> <small class="muted">kcal</small>` : ''; },
  logAllBtn() {
    const s = top(); if (!s?.drafts) return '';
    const m = ui.stack.find(x => x.type === 'add')?.meal || L.suggestedMeal();
    return `Log ${s.drafts.length} item${s.drafts.length === 1 ? '' : 's'} · ${kcal(L.sum(s.drafts).cal)} kcal to ${MEALS[m].label}`;
  },
  goalCheck() {
    const g = ui.ob ? ui.ob.goals : store.profile;
    const mk = (g.proteinGoal * 4 + g.carbsGoal * 4 + g.fatGoal * 9);
    return `<div class="row ${Math.abs(mk - g.calorieGoal) > 50 ? 'warnc' : 'muted'}"><span>Macros add up to</span><span class="num">${kcal(mk)} kcal</span></div>`;
  },
  obPlan() { return planPreview(ui.ob); },
  autoNote() {
    const p = store.profile;
    return p.auto === false
      ? `<div class="autonote custom">${I(P.pen, 15, 2)} <span>Custom targets: they won't change as your weight changes.</span><button class="link sm" data-act="useAuto">Use automatic</button></div>`
      : `<div class="autonote">${I(P.refresh, 15, 2)} <span>Automatic: recalculated from your trend weight and plan as you go.</span></div>`;
  },
};

// ---------- FOODS ----------
function mostLogged() {
  const m = new Map();
  for (const e of store.entries) {
    const k = (e.name + '|' + (e.brand || '')).toLowerCase();
    const a = m.get(k); if (a) { a.n++; if (e.date > a.e.date) a.e = e; } else m.set(k, { n: 1, e });
  }
  return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 25);
}
function foodLists() {
  const saved = store.saved, freq = mostLogged();
  return `<h3>Saved</h3>${saved.length ? `<div class="list">${saved.map((d, i) => `<div class="li"><button class="lib" data-act="logSaved" data-arg="${i}">
      <span><b>${esc(d.name)}</b><small class="muted">${amountLabel(d)}${d.brand ? ' · ' + esc(d.brand) : ''}</small></span><span class="k num">${kcal(L.totals(d).cal)} kcal</span></button>
      <button class="x" data-act="unsave" data-arg="${i}" aria-label="Remove">${I(P.close, 14, 2.4)}</button></div>`).join('')}</div>`
    : `<div class="empty">${I(P.star, 28, 1.6)}<p>Open any food and tap <b>Save to My foods</b> to keep it here for one-tap logging.</p></div>`}
    <h3>Most logged</h3>${freq.length ? `<div class="list">${freq.map((x, i) => `<button class="li" data-act="logFreq" data-arg="${i}">
      <span><b>${esc(x.e.name)}</b><small class="muted">${x.n}× · ${amountLabel(x.e)}</small></span><span class="k num">${kcal(L.totals(x.e).cal)} kcal</span></button>`).join('')}</div>`
    : `<p class="foot">Foods you log show up here.</p>`}`;
}
function foodsView() {
  return `<header class="hero-head"><div><div class="eyebrow">Your kitchen</div><h1 class="serif">Foods</h1></div></header>${foodLists()}<div class="spacer"></div>`;
}

// ---------- PROGRESS & PLAN ----------
function barChart(days, values, goal, color, fmt) {
  const W = 340, H = 160, top_ = 14, bot = 22, n = days.length;
  const max = Math.max(goal * 1.25, ...values, 1);
  const bw = (W - 8) / n, y = v => top_ + (H - top_ - bot) * (1 - v / max);
  const bars = values.map((v, i) => {
    const x = 4 + i * bw + bw * 0.2, w = bw * 0.6, h = H - bot - y(v);
    return v > 0 ? `<rect x="${x}" y="${y(v)}" width="${w}" height="${h}" rx="${Math.min(5, w / 2)}" fill="${goal && v > goal * 1.05 ? 'var(--over)' : color}"><title>${fmt(v)}</title></rect>` : `<rect x="${x}" y="${H - bot - 2}" width="${w}" height="2" rx="1" fill="var(--line)"/>`;
  }).join('');
  const labels = days.map((d, i) => (n <= 7 || i % 5 === (n - 1) % 5) ? `<text x="${4 + i * bw + bw / 2}" y="${H - 6}" text-anchor="middle">${n <= 7 ? d.toLocaleDateString('en-GB', { weekday: 'short' }) : d.getDate()}</text>` : '').join('');
  const gl = goal ? `<line x1="0" x2="${W}" y1="${y(goal)}" y2="${y(goal)}" class="goal"/><text x="${W - 2}" y="${y(goal) - 5}" text-anchor="end" class="gt">Goal ${fmt(goal)}</text>` : '';
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">${gl}${bars}${labels}</svg>`;
}
function lineChart(points, target) {
  const W = 340, H = 170, pl = 34, pr = 8, top_ = 14, bot = 22;
  if (points.length < 2) return `<p class="foot">Weigh in on at least two days to see your trend.</p>`;
  const conv = metric() ? x => x : kgToLb;
  let t = null; const trend = points.map(p => (t = t === null ? p.kg : t + 0.25 * (p.kg - t)));
  const vals = points.map(p => conv(p.kg)).concat(target ? [conv(target)] : []);
  let mn = Math.min(...vals), mx = Math.max(...vals); if (mx - mn < 2) { mn -= 1; mx += 1; }
  const t0 = points[0].date, t1 = points[points.length - 1].date, span = Math.max(1, t1 - t0);
  const x = tt => pl + (W - pl - pr) * (tt - t0) / span, y = v => top_ + (H - top_ - bot) * (1 - (v - mn) / (mx - mn));
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(conv(trend[i])).toFixed(1)}`).join(' ');
  const area = `${path} L${x(t1).toFixed(1)},${H - bot} L${x(t0).toFixed(1)},${H - bot} Z`;
  const tg = target ? `<line x1="${pl}" x2="${W - pr}" y1="${y(conv(target))}" y2="${y(conv(target))}" class="goal"/><text x="${W - pr}" y="${y(conv(target)) - 5}" text-anchor="end" class="gt">Target ${wt(target)}</text>` : '';
  const ticks = [mn, (mn + mx) / 2, mx].map(v => `<text x="${pl - 6}" y="${y(v) + 4}" text-anchor="end">${Math.round(v)}</text>`).join('');
  const fd = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--brand)" stop-opacity=".22"/><stop offset="1" stop-color="var(--brand)" stop-opacity="0"/></linearGradient></defs>
    ${tg}${ticks}<path d="${area}" fill="url(#wg)"/>
    ${points.map(p => `<circle cx="${x(p.date)}" cy="${y(conv(p.kg))}" r="2.6" fill="var(--muted)" opacity=".55"/>`).join('')}
    <path d="${path}" fill="none" stroke="var(--brand)" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/>
    <text x="${pl}" y="${H - 6}">${fd(t0)}</text><text x="${W - pr}" y="${H - 6}" text-anchor="end">${fd(t1)}</text></svg>`;
}
function planCard() {
  const p = store.profile;
  const trend = L.trendWeight(store.weights) || p.weightKg;
  const g = L.calcGoals({ ...p, weightKg: trend });
  // Pace and arrival from the daily target you actually follow (may be custom).
  const dir = p.goal === 'gain' ? 1 : -1;
  const actualRate = (p.calorieGoal - g.tdee) * dir > 0 ? Math.abs(p.calorieGoal - g.tdee) * 7 / 7700 : 0;
  if (p.goal !== 'maintain' && (p.auto === false || Math.abs(p.calorieGoal - g.calories) > 20)) {
    g.realRate = actualRate;
    g.weeks = actualRate > 0.01 ? Math.abs(trend - p.targetKg) / actualRate : null;
    g.eta = g.weeks ? L.addDays(new Date(), Math.round(g.weeks * 7)).getTime() : null;
  }
  const start = p.startKg || p.weightKg;
  const total = Math.abs(start - p.targetKg);
  const pct = p.goal === 'maintain' || !total ? 0 : Math.max(0, Math.min(1, (p.goal === 'lose' ? start - trend : trend - start) / total));
  const reached = p.goal !== 'maintain' && ((p.goal === 'lose' && trend <= p.targetKg) || (p.goal === 'gain' && trend >= p.targetKg));
  return `<section class="card plan">
    <div class="row"><span class="eyebrow">${I(P.target, 15, 2)} Your plan</span><button class="link sm" data-act="recalc">Edit</button></div>
    ${p.goal === 'maintain' ? `<p class="plan-big serif">Maintain around <b>${wt(trend)}</b></p>` : reached
      ? `<p class="plan-big serif">You reached <b>${wt(p.targetKg)}</b>. Time to set a new goal.</p>`
      : `<p class="plan-big serif">${wt(trend)} → <b>${wt(p.targetKg)}</b></p>
         <div class="track"><i style="width:${pct * 100}%"></i><span style="left:${pct * 100}%"></span></div>
         <div class="row sm muted"><span>Started ${wt(start)}</span><span>${wt(Math.abs(trend - p.targetKg))} to go</span></div>
         <div class="plan-stats">
           <div><b class="num">${g.eta ? new Date(g.eta).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '—'}</b><small>${g.eta ? `≈ ${Math.round(g.weeks)} weeks` : 'No progress at this intake'}</small></div>
           <div><b class="num">${n1(g.realRate)} kg</b><small>per week</small></div>
           <div><b class="num">${kcal(p.calorieGoal)}</b><small>kcal a day</small></div>
         </div>`}
    <p class="foot tight">Trend weight smooths out day-to-day water swings. ${p.measuredTdee ? `Based on your measured maintenance of ${kcal(p.measuredTdee)} kcal.` : `Based on the ${g.formula} estimate of ${kcal(g.formulaTdee)} kcal maintenance.`}</p>
  </section>`;
}
function adaptiveCard() {
  const p = store.profile, a = L.adaptiveTDEE(store.entries, store.weights);
  const current = p.measuredTdee || L.calcGoals(p).formulaTdee;
  if (!a.ok) {
    return `<section class="card adapt"><div class="eyebrow">${I(P.sparkle, 15, 2)} Learning your metabolism</div>
      <p>Formulas can be off by 10% or more. Plate measures your <b>real</b> maintenance calories from what you log and how your weight moves, then sets an exact target.</p>
      <div class="steps"><div class="${a.days >= 10 ? 'ok' : ''}">${I(a.days >= 10 ? P.check : P.pen, 16, 2.2)} ${Math.min(a.days, 10)}/10 full days logged</div>
        <div class="${a.weighIns >= 4 ? 'ok' : ''}">${I(a.weighIns >= 4 ? P.check : P.scale, 16, 2.2)} ${Math.min(a.weighIns, 4)}/4 weigh-ins</div></div>
      <p class="foot tight">Still needed: ${esc(a.need.join(', '))}. Log everything you eat on the days you log, and weigh in each morning after the toilet.</p></section>`;
  }
  const diff = a.tdee - current;
  return `<section class="card adapt"><div class="eyebrow">${I(P.sparkle, 15, 2)} Your measured maintenance</div>
    <p class="plan-big serif"><b>${kcal(a.tdee)}</b> kcal a day</p>
    <p class="sm">From ${a.days} logged days (average ${kcal(a.avgIntake)} kcal) and ${a.weighIns} weigh-ins (${a.weeklyKg <= 0 ? 'losing' : 'gaining'} ${n1(Math.abs(a.weeklyKg))} kg a week).
      ${Math.abs(diff) >= 50 ? `That's ${kcal(Math.abs(diff))} kcal ${diff > 0 ? 'more' : 'less'} than your plan assumes.` : 'Your plan already matches it.'}</p>
    ${Math.abs(diff) >= 50 ? `<button class="btn" data-act="applyTdee" data-arg="${a.tdee}">Update my targets</button>` : ''}
    <p class="foot tight">Only accurate if you log everything you eat on the days you log.</p></section>`;
}
function progressView() {
  const p = store.profile, n = ui.range, days = L.lastDays(n);
  const tm = L.dayTotalsMap(store.entries);
  const cals = days.map(d => tm.get(L.dayKey(d))?.cal || 0);
  const loggedDays = days.filter(d => tm.has(L.dayKey(d)));
  const avg = k => loggedDays.length ? loggedDays.reduce((a, d) => a + tm.get(L.dayKey(d))[k], 0) / loggedDays.length : 0;
  const waterBy = new Map(); store.water.forEach(w => waterBy.set(L.dayKey(w.date), (waterBy.get(L.dayKey(w.date)) || 0) + w.ml));
  const waters = days.map(d => waterBy.get(L.dayKey(d)) || 0), wl = waters.filter(Boolean);
  const since = L.addDays(L.startOfDay(new Date()), -(n === 7 ? 30 : 90)).getTime();
  const ws = [...store.weights].sort((a, b) => a.date - b.date).filter(w => w.date >= since);
  const onTarget = loggedDays.filter(d => Math.abs(tm.get(L.dayKey(d)).cal - p.calorieGoal) <= p.calorieGoal * 0.1).length;
  const latest = ws[ws.length - 1];
  return `<header class="hero-head"><div><div class="eyebrow">How it's going</div><h1 class="serif">Progress</h1></div></header>
  ${planCard()}
  <section class="card"><div class="row"><b class="serif ttl">Weight</b><span class="muted sm">${latest ? `Last ${wt(latest.kg)} · trend ${wt(L.trendWeight(store.weights))}` : 'No weigh-ins yet'}</span></div>
    ${lineChart(ws, p.goal !== 'maintain' ? p.targetKg : null)}
    <form class="searchbar" data-form="weight"><span class="sb-ic">${I(P.scale, 18, 2)}</span><input id="wkg" inputmode="decimal" placeholder="Today's weight (${metric() ? 'kg' : 'lb'})"><button class="btn sm">Add</button></form></section>
  ${adaptiveCard()}
  <div class="seg">${[[7, 'Week'], [30, 'Month']].map(([k, l]) => `<button class="${n === k ? 'on' : ''}" data-act="range" data-arg="${k}">${l}</button>`).join('')}</div>
  <div class="stats">
    <div class="card st"><b class="num">${L.streak(store.entries)}</b><small>day streak</small></div>
    <div class="card st"><b class="num">${L.longestStreak(store.entries)}</b><small>best streak</small></div>
    <div class="card st"><b class="num">${onTarget}/${loggedDays.length}</b><small>days on target</small></div>
  </div>
  <section class="card"><div class="row"><b class="serif ttl">Calories</b><span class="muted sm">avg ${kcal(avg('cal'))} kcal on logged days</span></div>
    ${barChart(days, cals, p.calorieGoal, 'var(--saffron)', v => kcal(v))}</section>
  <section class="card"><b class="serif ttl">Average macros</b>
    ${[['Protein', avg('p'), p.proteinGoal, 'cp'], ['Carbs', avg('c'), p.carbsGoal, 'cc'], ['Fat', avg('f'), p.fatGoal, 'cf']]
      .map(([l, v, gl, c]) => `<div class="mrow"><div class="row sm"><span>${l}</span><span class="muted num">${Math.round(v)} / ${Math.round(gl)} g</span></div>
        <div class="mbar big"><i class="${c}" style="width:${Math.min(100, v / Math.max(1, gl) * 100)}%"></i></div></div>`).join('')}</section>
  <section class="card"><div class="row"><b class="serif ttl">Water</b><span class="muted sm">avg ${kcal(wl.reduce((a, b) => a + b, 0) / Math.max(1, wl.length))} ml on days logged</span></div>
    ${barChart(days, waters, p.waterGoalMl, 'var(--water)', v => `${kcal(v)} ml`)}</section>
  <div class="spacer"></div>`;
}

// ---------- SETTINGS ----------
function settingsView() {
  const p = store.profile, s = store.settings;
  const goalRow = (k, l, u, cls) => `<div class="row"><span><i class="dot ${cls}"></i>${l}</span><span class="amt"><input data-in="goal" data-arg="${k}" inputmode="numeric" value="${Math.round(p[k])}"><span class="muted">${u}</span></span></div>`;
  return `<header class="hero-head"><div><div class="eyebrow">Make it yours</div><h1 class="serif">Settings</h1></div></header>
  <h3>Daily targets · tap to edit</h3>
  <div class="group">${goalRow('calorieGoal', 'Calories', 'kcal', 'ck')}${goalRow('proteinGoal', 'Protein', 'g', 'cp')}${goalRow('carbsGoal', 'Carbs', 'g', 'cc')}${goalRow('fatGoal', 'Fat', 'g', 'cf')}${goalRow('waterGoalMl', 'Water', 'ml', 'cw')}
    <div data-live="goalCheck">${LIVE.goalCheck()}</div></div>
  <div data-live="autoNote">${LIVE.autoNote()}</div>
  <button class="btn ghost" data-act="recalc">${I(P.target, 18, 2)} Change my goal or target</button>
  <p class="foot">${p.sex === 'male' ? 'Male' : 'Female'}, ${p.age}, ${Math.round(p.heightCm)} cm, ${wt(p.weightKg)}${p.bodyFat ? `, ${p.bodyFat}% body fat` : ''}, ${L.ACTIVITY[p.activity].label.toLowerCase()}, ${p.goal === 'maintain' ? 'maintaining' : `${p.goal === 'lose' ? 'losing' : 'gaining'} to ${wt(p.targetKg)} ${p.planMode === 'date' && p.targetDate ? `by ${fmtDate(p.targetDate)}` : `at ${p.rate} kg a week`}`}.${p.measuredTdee ? ` Using your measured maintenance (${kcal(p.measuredTdee)} kcal). <button class="link sm" data-act="clearTdee">Use the formula instead</button>` : ''}</p>
  <div class="group"><div class="row"><span>Metric units (kg)</span><input type="checkbox" class="sw" data-in="metric" ${metric() ? 'checked' : ''}></div></div>

  <h3>Photo AI</h3>
  <div class="group">
    <p class="sm">Photo and text estimates use Claude with <b>your own</b> Anthropic API key (it starts with <code>sk-ant-</code>). Create one at console.anthropic.com › API keys and paste it here. It's stored only on this iPhone and sent only to api.anthropic.com. Never share it in chats or messages.</p>
    ${s.apiKey ? `<div class="row"><span class="ok">${I(P.lock, 17, 2)} Key saved on this iPhone</span><button class="link danger" data-act="removeKey">Remove</button></div>`
      : `<form class="searchbar" data-form="key"><span class="sb-ic">${I(P.key, 18, 2)}</span><input id="key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste your API key"><button class="btn sm">Save</button></form>`}
    <div class="row"><span>Model</span><select data-in="model">${Object.entries(L.MODELS).map(([k, m]) => `<option value="${k}" ${s.model === k ? 'selected' : ''}>${m.label}</option>`).join('')}</select></div>
    <div class="row"><span>Cost per photo (typical)</span><b class="num">${usd(L.typicalCost(s.model))}</b></div>
    <div class="row"><span>Spent so far</span><span class="num">${usd(s.spend)} · ${s.count} <button class="link sm" data-act="resetSpend">Reset</button></span></div>
    <div class="row"><span>Where you usually eat</span><input class="txt" data-in="region" value="${esc(s.region)}" placeholder="e.g. Malaysia"></div>
  </div>
  <p class="foot">Opus looks most carefully (best for accuracy). Each extra angle adds about ${usd(1600 / 1e6 * (L.MODELS[s.model]?.in || 4))}, and answering the AI's follow-up question costs one more request. You pay Anthropic directly.</p>

  <h3>Your data</h3>
  <div class="group">
    <p class="sm">${I(P.lock, 15, 2)} Everything is stored only in this app on this iPhone: no account, no ads, no analytics. Food searches go to Open Food Facts; photo/text estimates go to Anthropic.</p>
    <button class="btn ghost" data-act="exportData">${I(P.down, 18, 2)} Export a backup file</button>
    <label class="btn ghost filebtn">${I(P.up, 18, 2)} Restore from a backup<input type="file" accept="application/json,.json" data-file="import" hidden></label>
    <button class="btn danger" data-act="eraseAll">${I(P.trash, 18, 2)} Erase all data</button>
  </div>
  <p class="foot">Export a backup now and then (save it to Files or iCloud Drive). Backups never include your API key.</p>
  <p class="colophon serif">Plate</p>
  <div class="spacer"></div>`;
}

// ---------- ONBOARDING ----------
function startOnboarding(fromProfile) {
  const p = fromProfile;
  const latest = store.weights.length ? [...store.weights].sort((a, b) => b.date - a.date)[0].kg : null;
  const tw = L.trendWeight(store.weights);
  ui.ob = p ? {
    step: 1, mode: 'recalc', sex: p.sex, age: p.age, metric: p.metric !== false, heightCm: p.heightCm,
    weightKg: tw ? n1(tw) : (latest || p.weightKg), bodyFat: p.bodyFat || null,
    activity: p.activity, goal: p.goal, rate: p.rate, targetKg: p.targetKg, measuredTdee: p.measuredTdee || null,
    planMode: p.planMode || 'pace', targetDate: p.targetDate || null,
  } : { step: 0, sex: 'male', age: 30, metric: true, heightCm: 170, weightKg: 70, bodyFat: null, activity: 'light', goal: 'lose', rate: 0.5, targetKg: null, planMode: 'pace', targetDate: null };
}
function planPreview(o) {
  if (o.goal === 'maintain' || !o.targetKg) return '';
  if (o.planMode === 'date' && !o.targetDate) return `<p class="foot">Pick the date you want to reach ${wt(o.targetKg)} by.</p>`;
  const g = L.calcGoals(o);
  if (!g.eta) return `<div class="warn">The target should be ${o.goal === 'lose' ? 'below' : 'above'} your current weight.</div>`;
  return `<div class="preview-plan"><div><b class="num">${kcal(g.calories)}</b><small>kcal a day</small></div>
    <div><b class="num">${n1(g.realRate)} kg</b><small>per week</small></div>
    <div><b class="num">${Math.round(g.weeks)}</b><small>weeks</small></div>
    <div><b class="num">${new Date(g.eta).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</b><small>${new Date(g.eta).getFullYear()}</small></div></div>
    ${g.warnings.map(w => `<div class="warn">${esc(w)}</div>`).join('')}`;
}
function onboardingView() {
  if (!ui.ob) startOnboarding(null);
  const o = ui.ob, st = o.step;
  const titles = ['Plate', 'About you', 'Your body', 'Your week', 'Your goal', 'Your plan'];
  const subs = ['', 'Used in the energy equations.', 'Weigh yourself in the morning for the best starting point.', 'Your activity outside of tracked meals.', 'Pick a pace you can keep.', 'Tap any number to adjust it.'];
  let body = '';
  if (st === 0) body = `<div class="welcome">
    <div class="w-plate">${plateHero({ cal: 1180, p: 95, c: 120, f: 38 }, { calorieGoal: 1800, proteinGoal: 140, carbsGoal: 180, fatGoal: 60 })}</div>
    <h2 class="serif">Eat well. Know exactly what's on your plate.</h2>
    <div class="feat">${tile('target', 'var(--brand)')}<p><b>A plan built for you</b>Calorie and protein targets for your goal weight, and a date you'll get there.</p></div>
    <div class="feat">${tile('camera', 'var(--saffron)')}<p><b>Snap, scan or search</b>Photos with AI, barcodes, or a food-scale gram count.</p></div>
    <div class="feat">${tile('lock', 'var(--plum)')}<p><b>Private by design</b>Everything stays on this iPhone. No account, no ads, no tracking.</p></div></div>`;
  if (st === 1) body = `<div class="group">
    <div class="seg">${['male', 'female'].map(k => `<button class="${o.sex === k ? 'on' : ''}" data-act="ob" data-arg="sex:${k}">${k === 'male' ? 'Male' : 'Female'}</button>`).join('')}</div>
    <div class="row"><span>Age</span><span class="amt"><input data-in="ob" data-arg="age" inputmode="numeric" value="${o.age}"><span class="muted">years</span></span></div></div>`;
  if (st === 2) body = `<div class="group">
    <div class="row"><span>Metric units (kg, cm)</span><input type="checkbox" class="sw" data-in="obMetric" ${o.metric ? 'checked' : ''}></div>
    ${o.metric ? `<div class="row"><span>Height</span><span class="amt"><input data-in="ob" data-arg="heightCm" inputmode="decimal" value="${n1(o.heightCm)}"><span class="muted">cm</span></span></div>
      <div class="row"><span>Weight</span><span class="amt"><input data-in="ob" data-arg="weightKg" inputmode="decimal" value="${n1(o.weightKg)}"><span class="muted">kg</span></span></div>`
    : `<div class="row"><span>Height</span><span class="amt"><input class="xs" data-in="ob" data-arg="ft" inputmode="numeric" value="${Math.floor(Math.round(o.heightCm / 2.54) / 12)}"><span class="muted">ft</span>
        <input class="xs" data-in="ob" data-arg="in" inputmode="numeric" value="${Math.round(o.heightCm / 2.54) % 12}"><span class="muted">in</span></span></div>
      <div class="row"><span>Weight</span><span class="amt"><input data-in="ob" data-arg="lb" inputmode="decimal" value="${Math.round(kgToLb(o.weightKg))}"><span class="muted">lb</span></span></div>`}
    <div class="row"><span>Body fat <small class="muted">optional</small></span><span class="amt"><input data-in="ob" data-arg="bodyFat" inputmode="decimal" placeholder="—" value="${o.bodyFat || ''}"><span class="muted">%</span></span></div></div>
    <p class="foot">Know your body fat % from a smart scale or scan? It makes the calculation more accurate (Katch-McArdle). Leave it empty if you're not sure.</p>`;
  if (st === 3) body = `<div class="list">${Object.entries(L.ACTIVITY).map(([k, a]) => `<button class="li ${o.activity === k ? 'sel' : ''}" data-act="ob" data-arg="activity:${k}">
    <span><b>${a.label}</b><small class="muted">${a.detail}</small></span>${o.activity === k ? `<span class="check">${I(P.check, 20, 2.6)}</span>` : ''}</button>`).join('')}</div>
    <p class="foot">Not sure? Pick the lower one. Plate learns your real burn from your log after a few weeks.</p>`;
  if (st === 4) {
    body = `<div class="seg">${[['lose', 'Lose'], ['maintain', 'Maintain'], ['gain', 'Gain']].map(([k, l]) => `<button class="${o.goal === k ? 'on' : ''}" data-act="ob" data-arg="goal:${k}">${l}</button>`).join('')}</div>
    ${o.goal !== 'maintain' ? `<div class="group"><div class="row"><span>Target weight</span><span class="amt"><input data-in="ob" data-arg="target" inputmode="decimal" value="${o.targetKg ? (o.metric ? n1(o.targetKg) : Math.round(kgToLb(o.targetKg))) : ''}"><span class="muted">${o.metric ? 'kg' : 'lb'}</span></span></div></div>
      <h3>How to plan it</h3>
      <div class="seg">${[['pace', 'Steady pace'], ['date', 'By a date']].map(([k, l]) => `<button class="${o.planMode === k ? 'on' : ''}" data-act="ob" data-arg="planMode:${k}">${l}</button>`).join('')}</div>
      ${o.planMode === 'date'
        ? `<div class="group"><div class="row"><span>Reach it by</span><input type="date" data-in="ob" data-arg="targetDate" min="${toLocalInput(L.addDays(new Date(), 14)).slice(0, 10)}" value="${o.targetDate ? toLocalInput(o.targetDate).slice(0, 10) : ''}"></div></div>`
        : `<div class="seg">${[0.25, 0.5, 0.75, 1.0].map(r => `<button class="${o.rate === r ? 'on' : ''}" data-act="ob" data-arg="rate:${r}">${o.metric ? r + ' kg' : n1(kgToLb(r)) + ' lb'}</button>`).join('')}</div>`}
      <div data-live="obPlan">${planPreview(o)}</div>
      <p class="foot">${o.planMode === 'date' ? 'Your daily calories are worked out from how much you want to change and by when, so they follow your target weight.' : 'With a steady pace, a different target changes your arrival date, not your daily calories. Choose "By a date" to have calories follow the target.'} 0.25–0.5 kg a week is the easiest to sustain and keeps the most muscle.</p>` : ''}`;
  }
  if (st === 5) {
    const r = o.res, gl = o.goals;
    const gr_ = (k, l, u, cls) => `<div class="row"><span><i class="dot ${cls}"></i>${l}</span><span class="amt"><input data-in="obGoal" data-arg="${k}" inputmode="numeric" value="${Math.round(gl[k])}"><span class="muted">${u}</span></span></div>`;
    body = `${r.eta ? `<div class="card plan"><span class="eyebrow">${I(P.target, 15, 2)} Arrival</span>
        <p class="plan-big serif">${wt(o.targetKg)} by <b>${fmtDate(r.eta)}</b></p><p class="sm muted">About ${Math.round(r.weeks)} weeks at ${n1(r.realRate)} kg a week.</p></div>` : ''}
      ${r.warnings.map(w => `<div class="warn">${esc(w)}</div>`).join('')}
      <h3>Daily targets</h3><div class="group">${gr_('calorieGoal', 'Calories', 'kcal', 'ck')}${gr_('proteinGoal', 'Protein', 'g', 'cp')}${gr_('carbsGoal', 'Carbs', 'g', 'cc')}${gr_('fatGoal', 'Fat', 'g', 'cf')}${gr_('waterGoalMl', 'Water', 'ml', 'cw')}
      <div data-live="goalCheck">${LIVE.goalCheck()}</div></div>
      <div class="group how">
        <div class="row"><span>Resting burn (BMR)</span><b class="num">${kcal(r.bmr)} kcal</b></div>
        <div class="row"><span>Maintenance ${r.measured ? '(measured)' : '(TDEE)'}</span><b class="num">${kcal(r.tdee)} kcal</b></div>
        <div class="row"><span>Daily ${o.goal === 'gain' ? 'surplus' : 'deficit'}</span><b class="num">${kcal(Math.abs(r.tdee - r.calories))} kcal</b></div></div>
      <p class="foot">${r.measured ? 'Maintenance measured from your own log and weigh-ins.' : `Calculated with ${r.formula}, typically within about 10%.`} Protein is ${o.goal === 'lose' ? 'set from your target weight to protect muscle while you lose fat' : 'set for your body weight'}. Plate refines this from your real results after 2–4 weeks.</p>`;
  }
  const first = o.mode === 'recalc' ? 1 : 0;
  return `<main class="page ob"><div class="obbar"><i style="width:${st / 5 * 100}%"></i></div>
    <header class="hero-head">${st === 0 ? `<div class="brand">${logoSvg(34)}<span class="serif">Plate</span></div>` : `<div><div class="eyebrow">Step ${st} of 5</div><h1 class="serif">${titles[st]}</h1><p class="muted sm sub">${subs[st]}</p></div>`}
      ${o.mode === 'recalc' ? `<button class="link" data-act="obCancel">Cancel</button>` : ''}</header>
    ${body}<div class="spacer"></div></main>
    <div class="obfoot">${st > first ? `<button class="btn ghost" data-act="obBack">Back</button>` : ''}
      <button class="btn" data-act="obNext">${st === 0 ? 'Get started' : st === 5 ? (o.mode === 'recalc' ? 'Save my plan' : 'Start tracking') : 'Continue'}</button></div>`;
}
function logoSvg(s) {
  return `<svg width="${s}" height="${s}" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="var(--brand)"/><circle cx="32" cy="32" r="21" fill="var(--paper)"/>
    <circle cx="32" cy="32" r="14" fill="none" stroke="var(--saffron)" stroke-width="4.5" stroke-dasharray="66 88" stroke-linecap="round" transform="rotate(-90 32 32)"/></svg>`;
}

// ---------- actions ----------
async function saveEntry(draft, meal, date) { const e = { ...clone(draft), id: L.uid(), meal, date }; store.entries.push(e); return e; }
function openEditor(draft, mode, extra = {}) {
  const ctx = ui.stack.find(x => x.type === 'add');
  push({ type: 'editor', draft, mode, meal: ctx?.meal || L.suggestedMeal(), date: ctx?.date || logDate(), ...extra });
}
let zxingLoaded;
function loadZXing() {
  if (!zxingLoaded) zxingLoaded = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'vendor/zxing.min.js'; s.onload = res; s.onerror = () => rej(new Error("Couldn't load the scanner."));
    document.head.appendChild(s);
  });
  return zxingLoaded;
}
function makeReader() {
  const Z = window.ZXing, hints = new Map();
  hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E, Z.BarcodeFormat.CODE_128]);
  hints.set(Z.DecodeHintType.TRY_HARDER, true);
  const r = new Z.MultiFormatReader(); r.setHints(hints); return r;
}
function decodeCanvas(reader, canvas) {
  const Z = window.ZXing;
  try { return reader.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(canvas)))).getText(); }
  catch { return null; }
}
async function lookupBarcode(s, code) {
  s.code = code; s.loading = true; s.err = null; s.notFound = false; render();
  try { const d = await L.offProduct(code); s.loading = false; openEditor(d, 'log'); }
  catch (e) { s.loading = false; s.err = e.message; s.notFound = /isn't in|no calorie/.test(e.message); render(); }
}
function applyGoals(g) { Object.assign(store.profile, { calorieGoal: g.calories, proteinGoal: g.protein, carbsGoal: g.carbs, fatGoal: g.fat, waterGoalMl: g.water }); }
/// Keep daily targets in step with the plan: recalculated from your current trend weight,
/// target and pace/date, unless you've typed your own numbers in Settings.
function currentGoals() { const p = store.profile; return L.calcGoals({ ...p, weightKg: L.trendWeight(store.weights) || p.weightKg }); }
async function autoUpdateGoals() {
  const p = store.profile; if (!p || p.auto === false) return false;
  const g = currentGoals();
  if (g.calories === p.calorieGoal && g.protein === p.proteinGoal && g.carbs === p.carbsGoal && g.fat === p.fatGoal && g.water === p.waterGoalMl) return false;
  applyGoals(g); await L.save('profile'); return true;
}

const ACT = {
  tab(a) { ui.tab = a; if (a === 'today') ui.day = L.startOfDay(new Date()); window.scrollTo(0, 0); render(); },
  hideInstall() { ui.hideInstall = true; localStorage.setItem('plateHideInstall', '1'); render(); },
  dayShift(a) { const d = L.addDays(ui.day, +a); if (d <= new Date()) { ui.day = d; render(); } },
  pickDay(a) { ui.day = new Date(+a); render(); },
  async water(a) { store.water.push({ id: L.uid(), date: logDate(), ml: +a }); await L.save('water'); render(); },
  async undoWater() {
    const list = store.water.filter(w => L.sameDay(w.date, ui.day)).sort((a, b) => a.date - b.date);
    const last = list[list.length - 1]; if (!last) return;
    store.water = store.water.filter(w => w.id !== last.id); await L.save('water'); render();
  },
  openAdd(a) { push({ type: 'add', meal: a || L.suggestedMeal(), date: logDate() }); },
  close() { closeAll(); },
  back() { pop(); },
  setMeal(a) { top().meal = a; render(); },
  method(a) {
    if (a === 'search') push({ type: 'search', q: '', local: [], off: [], after: el => el.querySelector('#q')?.focus() });
    if (a === 'barcode') push({ type: 'barcode', code: '', cleanup() { stopCamera(this); } });
    if (a === 'photo') push({ type: 'photo', hint: '', photos: [] });
    if (a === 'describe') push({ type: 'describe', hint: '' });
    if (a === 'manual') openEditor(L.newDraft({ source: 'manual', amount: 1, unit: 'serving' }), 'log');
    if (a === 'saved') push({ type: 'saved' });
  },
  logRecent(a) { const e = store.entries.find(x => x.id === a); if (!e) return; const d = clone(e); delete d.id; delete d.meal; delete d.date; openEditor(d, 'log'); },
  pickResult(a) { const [kind, i] = a.split(':'); const s = top(); openEditor(clone((kind === 'local' ? s.local : s.off)[+i]), 'log'); },
  logSaved(a) { const d = clone(store.saved[+a]); d.source = d.source || 'saved'; openEditor(d, 'log'); },
  logFreq(a) { const e = mostLogged()[+a]?.e; if (!e) return; const d = clone(e); delete d.id; delete d.meal; delete d.date; openEditor(d, 'log'); },
  async unsave(a) { store.saved.splice(+a, 1); await L.save('saved'); render(); },
  editEntry(a) { const e = store.entries.find(x => x.id === a); if (!e) return; push({ type: 'editor', draft: clone(e), mode: 'entry', entryId: e.id, meal: e.meal, date: e.date }); },
  unit(a) { L.convertUnit(top().draft, a); render(); },
  quick(a) { top().draft.amount = +a; render(); },
  async toggleSave() {
    const d = top().draft;
    const i = store.saved.findIndex(x => x.name === d.name && (x.brand || '') === (d.brand || ''));
    if (i >= 0) store.saved.splice(i, 1); else { const c = clone(d); delete c.id; delete c.meal; delete c.date; store.saved.unshift(c); }
    await L.save('saved'); render();
  },
  async logAgain() { const s = top(); await saveEntry(s.draft, s.meal, Date.now()); await L.save('entries'); closeAll(); toast('Logged again'); },
  async deleteEntry() {
    const s = top(); if (!confirm('Delete this entry?')) return;
    store.entries = store.entries.filter(e => e.id !== s.entryId); await L.save('entries'); closeAll(); toast('Deleted');
  },
  async editorDone() {
    const s = top(), d = s.draft;
    if (!d.name.trim()) { toast('Give the food a name first'); return; }
    if (s.mode === 'item') { pop(); return; }
    if (s.mode === 'entry') {
      const i = store.entries.findIndex(e => e.id === s.entryId);
      if (i >= 0) store.entries[i] = { ...clone(d), id: s.entryId, meal: s.meal, date: s.date };
      await L.save('entries'); closeAll(); toast('Saved'); return;
    }
    await saveEntry(d, s.meal, s.date); await L.save('entries');
    ui.day = L.startOfDay(s.date); closeAll(); toast(`Logged ${kcal(L.totals(d).cal)} kcal`);
  },
  goKey() { closeAll(); ui.tab = 'settings'; render(); setTimeout(() => $('#key')?.focus(), 50); },
  removePhoto(a) { top().photos.splice(+a, 1); render(); },
  async runEstimate() {
    const s = top(); s.loading = true; s.err = null; render();
    try { setResult(s, await L.estimate({ images: (s.photos || []).map(p => p.b64), text: s.hint })); }
    catch (e) { s.err = e.message; }
    s.loading = false; render();
  },
  async refine() {
    const s = top(); if (!(s.answer || '').trim()) { toast('Type an answer first'); return; }
    s.loading = true; s.err = null; render();
    try {
      if (s.result.demo) { await new Promise(r => setTimeout(r, 900)); setResult(s, { ...s.result, clarifying_question: '', notes: `DEMO: with a real key, Claude re-estimates the whole meal using your answer ("${s.answer}").` }); }
      else setResult(s, await L.estimate({ images: (s.photos || []).map(p => p.b64), text: s.hint, refine: { previous: s.result, answer: s.answer.trim() } }));
      s.answer = '';
    } catch (e) { s.err = e.message; }
    s.loading = false; render();
  },
  async runDemo() { const s = top(); s.loading = true; render(); setResult(s, await L.demoEstimate()); s.loading = false; render(); },
  removeItem(a) { top().drafts.splice(+a, 1); render(); },
  editItem(a) { const s = top(); push({ type: 'editor', draft: s.drafts[+a], mode: 'item' }); },
  async logAll() {
    const s = top(), ctx = ui.stack.find(x => x.type === 'add');
    const meal = ctx?.meal || L.suggestedMeal(), date = ctx?.date || logDate();
    for (const d of s.drafts) await saveEntry(d, meal, date);
    await L.save('entries');
    const n = s.drafts.length; ui.day = L.startOfDay(date); closeAll(); toast(`Logged ${n} item${n === 1 ? '' : 's'}`);
  },
  async startScan() {
    const s = top();
    try {
      await loadZXing();
      s.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    } catch (e) {
      s.err = e.name === 'NotAllowedError' ? 'Camera access was blocked. Allow it in Settings › Safari › Camera, or scan from a photo / type the numbers.' : (e.message || 'Camera not available.');
      render(); return;
    }
    s.scanning = true; s.err = null; render();
    const v = $('#cam'); v.srcObject = s.stream; await v.play().catch(() => {});
    const reader = makeReader(), c = document.createElement('canvas'), ctx = c.getContext('2d', { willReadFrequently: true });
    const tick = () => {
      if (!s.scanning) return;
      if (v.videoWidth) {
        const w = v.videoWidth, h = Math.round(v.videoHeight * 0.5);
        c.width = w; c.height = h; ctx.drawImage(v, 0, (v.videoHeight - h) / 2, w, h, 0, 0, w, h);
        const code = decodeCanvas(reader, c);
        if (code) { stopCamera(s); navigator.vibrate?.(50); lookupBarcode(s, code); return; }
      }
      s.timer = setTimeout(tick, 180);
    };
    tick();
  },
  stopScan() { stopCamera(top()); render(); },
  manualFromCode() { const s = top(); openEditor(L.newDraft({ source: 'barcode', barcode: s.code, unit: 'g', amount: 100 }), 'log'); },
  range(a) { ui.range = +a; render(); },
  async useAuto() { store.profile.auto = true; applyGoals(currentGoals()); await L.save('profile'); render(); toast(`Daily target ${kcal(store.profile.calorieGoal)} kcal`); },
  recalc() { startOnboarding(store.profile); render(); window.scrollTo(0, 0); },
  async applyTdee(a) {
    const p = store.profile; p.measuredTdee = +a; p.auto = true;
    applyGoals(currentGoals());
    await L.save('profile'); render(); toast('Targets updated from your real data');
  },
  async clearTdee() {
    const p = store.profile; p.measuredTdee = null; p.auto = true;
    applyGoals(currentGoals());
    await L.save('profile'); render(); toast('Back to the formula');
  },
  async removeKey() { if (!confirm('Remove the API key from this iPhone?')) return; store.settings.apiKey = ''; await L.save('settings'); render(); },
  async resetSpend() { store.settings.spend = 0; store.settings.count = 0; await L.save('settings'); render(); },
  async exportData() {
    const blob = new Blob([L.exportJSON()], { type: 'application/json' });
    const name = `plate-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const file = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Plate backup' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  },
  async eraseAll() {
    if (!confirm('Erase ALL your Plate data on this iPhone? This cannot be undone. Export a backup first if you might want it.')) return;
    await L.eraseAll(); ui.ob = null; ui.tab = 'today'; render();
  },
  ob(a) { const [k, v] = a.split(':'), o = ui.ob; o[k] = k === 'rate' ? +v : v; render(); },
  obBack() { ui.ob.step--; render(); },
  obCancel() { ui.ob = null; render(); },
  async obNext() {
    const o = ui.ob;
    if (o.step === 1 && !(o.age >= 14 && o.age <= 100)) { toast('Enter an age between 14 and 100'); return; }
    if (o.step === 2) {
      if (!(o.heightCm >= 120 && o.heightCm <= 230) || !(o.weightKg >= 30 && o.weightKg <= 300)) { toast('Check your height and weight'); return; }
      if (o.bodyFat && !(o.bodyFat >= 4 && o.bodyFat <= 60)) { toast('Body fat should be 4–60%, or leave it empty'); return; }
      if (!o.targetKg) o.targetKg = Math.round(o.weightKg * 0.93 * 2) / 2;
    }
    if (o.step === 4) {
      o.goalsEdited = false;
      if (o.goal !== 'maintain' && (!o.targetKg || Math.sign(o.targetKg - o.weightKg) !== (o.goal === 'gain' ? 1 : -1))) { toast(`Set a target ${o.goal === 'lose' ? 'below' : 'above'} your current weight`); return; }
      if (o.goal !== 'maintain' && o.planMode === 'date' && !(o.targetDate > L.addDays(new Date(), 7).getTime())) { toast('Pick a date at least a week from now'); return; }
      o.res = L.calcGoals(o);
      o.goals = { calorieGoal: o.res.calories, proteinGoal: o.res.protein, carbsGoal: o.res.carbs, fatGoal: o.res.fat, waterGoalMl: o.res.water };
    }
    if (o.step < 5) { o.step++; render(); window.scrollTo(0, 0); return; }
    const prev = store.profile;
    store.profile = {
      sex: o.sex, age: o.age, heightCm: o.heightCm, weightKg: o.weightKg, bodyFat: o.bodyFat || null, activity: o.activity, goal: o.goal, rate: o.rate,
      targetKg: o.targetKg, metric: o.metric, ...o.goals, measuredTdee: o.measuredTdee || null,
      planMode: o.planMode || 'pace', targetDate: o.planMode === 'date' ? o.targetDate : null, auto: !o.goalsEdited,
      startKg: prev && prev.goal === o.goal && prev.targetKg === o.targetKg ? (prev.startKg || prev.weightKg) : o.weightKg,
      created: prev?.created || Date.now(),
    };
    if (!o.mode) {
      const today = store.weights.find(w => L.sameDay(w.date, new Date()));
      if (today) today.kg = o.weightKg; else store.weights.push({ id: L.uid(), date: Date.now(), kg: o.weightKg });
    }
    await L.save('profile', 'weights');
    const recalc = o.mode === 'recalc';
    ui.ob = null; ui.tab = recalc ? 'progress' : 'today'; render(); window.scrollTo(0, 0);
    if (recalc) toast('Plan updated');
  },
};

function setResult(s, r) {
  s.totalCost = (s.totalCost || 0) + (r.cost || 0);
  s.result = r;
  s.drafts = (r.items || []).map(it => L.draftFromEstimate(it, s.type === 'photo' ? 'photo' : 'aiText'));
}
function stopCamera(s) { if (!s) return; s.scanning = false; clearTimeout(s.timer); s.stream?.getTracks().forEach(t => t.stop()); s.stream = null; }

const num = v => { const x = parseFloat(String(v).replace(',', '.')); return Number.isFinite(x) ? x : 0; };
const INP = {
  name(v) { top().draft.name = v; },
  amount(v) { top().draft.amount = Math.max(0, num(v)); },
  base(v, k) { top().draft.base[k] = Math.max(0, num(v)); },
  meal(v) { top().meal = v; },
  date(v) { const t = new Date(v).getTime(); if (t) top().date = t; },
  hint(v) { top().hint = v; },
  answer(v) { top().answer = v; },
  itemAmt(v, i) { top().drafts[+i].amount = Math.max(0, num(v)); },
  async goal(v, k) {
    store.profile[k] = Math.max(0, num(v));
    if (store.profile.auto !== false) { store.profile.auto = false; const el = document.querySelector('[data-live=autoNote]'); if (el) el.innerHTML = LIVE.autoNote(); }
    await L.save('profile');
  },
  async metric(v, k, el) { store.profile.metric = el.checked; await L.save('profile'); render(); },
  async model(v) { store.settings.model = v; await L.save('settings'); render(); },
  async region(v) { store.settings.region = v.trim(); await L.save('settings'); },
  ob(v, k) {
    const o = ui.ob, x = num(v);
    if (k === 'age') o.age = Math.round(x);
    if (k === 'heightCm') o.heightCm = x;
    if (k === 'weightKg') o.weightKg = x;
    if (k === 'bodyFat') o.bodyFat = x || null;
    if (k === 'ft' || k === 'in') {
      const tin = Math.round(o.heightCm / 2.54), ft = k === 'ft' ? x : Math.floor(tin / 12), inch = k === 'in' ? x : tin % 12;
      o.heightCm = (ft * 12 + inch) * 2.54;
    }
    if (k === 'lb') o.weightKg = x / 2.20462;
    if (k === 'target') o.targetKg = x ? (o.metric ? x : x / 2.20462) : null;
    if (k === 'targetDate') { const d = v ? new Date(v + 'T12:00') : null; o.targetDate = d && !isNaN(d) ? d.getTime() : null; }
  },
  obMetric(v, k, el) { ui.ob.metric = el.checked; render(); },
  obGoal(v, k) { ui.ob.goals[k] = Math.max(0, num(v)); ui.ob.goalsEdited = true; },
};
const FORMS = {
  async search(form) {
    const s = top(); const q = form.querySelector('#q').value.trim(); s.q = q;
    s.local = L.searchLocal(q); s.off = []; s.err = null; s.done = false;
    if (!q) { live(); return; }
    s.loading = true; live(); document.activeElement?.blur();
    try { s.off = await L.offSearch(q); } catch { s.err = "Couldn't reach Open Food Facts. The food list above still works offline."; }
    s.loading = false; s.done = true; if (top() === s) live();
  },
  barcode(form) { lookupBarcode(top(), form.querySelector('#code').value.replace(/\D/g, '')); },
  async weight(form) {
    const v = num(form.querySelector('#wkg').value); if (!v) return;
    const kg = metric() ? v : v / 2.20462;
    if (kg < 25 || kg > 350) { toast('That weight looks off'); return; }
    const today = store.weights.find(w => L.sameDay(w.date, new Date()));
    if (today) today.kg = kg; else store.weights.push({ id: L.uid(), date: Date.now(), kg });
    store.profile.weightKg = kg; await L.save('weights', 'profile');
    const changed = await autoUpdateGoals(); render(); toast(changed ? `Weight saved · daily target now ${kcal(store.profile.calorieGoal)} kcal` : 'Weight saved');
  },
  async key(form) {
    const v = form.querySelector('#key').value.trim(); if (!v) return;
    if (!v.startsWith('sk-ant-')) { toast("That isn't an Anthropic key (they start with sk-ant-)"); return; }
    store.settings.apiKey = v; await L.save('settings'); render(); toast('Key saved on this iPhone');
  },
};
const FILES = {
  async photo(file) {
    const s = top();
    try { const r = await L.prepareImage(file); (s.photos ||= []).push(r); s.err = null; } catch (e) { s.err = e.message; }
    render();
  },
  async barcodePhoto(file) {
    const s = top();
    try {
      await loadZXing();
      const r = await L.prepareImage(file), img = new Image();
      img.src = r.preview; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0);
      const code = decodeCanvas(makeReader(), c);
      if (code) lookupBarcode(s, code); else { s.err = "Couldn't read a barcode in that photo. Try closer and in focus, or type the numbers."; render(); }
    } catch (e) { s.err = e.message; render(); }
  },
  async import(file) {
    try {
      if (!confirm('Replace the data on this iPhone with this backup?')) return;
      await L.importJSON(await file.text()); render(); toast('Backup restored');
    } catch (e) { alert(e.message || 'Could not read that file.'); }
  },
};

// ---------- wiring ----------
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  e.preventDefault();
  ACT[el.dataset.act]?.(el.dataset.arg, el);
});
document.addEventListener('input', e => {
  const el = e.target.closest('[data-in]'); if (!el || el.type === 'checkbox' || el.tagName === 'SELECT') return;
  INP[el.dataset.in]?.(el.value, el.dataset.arg, el); live();
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.file && el.files?.[0]) { FILES[el.dataset.file](el.files[0]); el.value = ''; return; }
  if (el.dataset.in && (el.type === 'checkbox' || el.tagName === 'SELECT')) { INP[el.dataset.in]?.(el.value, el.dataset.arg, el); live(); }
});
document.addEventListener('submit', e => { e.preventDefault(); FORMS[e.target.dataset.form]?.(e.target); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !ui.stack.length && !ui.ob && ui.tab === 'today' && !isToday() && L.sameDay(ui.day, L.addDays(new Date(), -1))) { ui.day = L.startOfDay(new Date()); render(); }
});

(async () => {
  await L.loadAll();
  if (new URLSearchParams(location.search).has('demo') && !store.profile) await seedDemo();
  await autoUpdateGoals();
  render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();

// Sample data for testing (?demo in the URL, only when there's no profile yet).
async function seedDemo() {
  store.profile = { sex: 'male', age: 30, heightCm: 175, weightKg: 80.2, activity: 'light', goal: 'lose', rate: 0.5, targetKg: 72, metric: true,
    calorieGoal: 1890, proteinGoal: 144, carbsGoal: 190, fatGoal: 57, waterGoalMl: 2750, startKg: 80.2, created: Date.now() };
  const pick = q => L.searchLocal(q)[0];
  const menu = [['breakfast', 'roti canai', 8], ['breakfast', 'teh tarik', 8], ['lunch', 'chicken rice', 13], ['dinner', 'nasi goreng', 20], ['snack', 'banana', 16]];
  for (let i = 20; i >= 0; i--) {
    const day = L.addDays(L.startOfDay(new Date()), -i);
    for (const [meal, q, h] of menu) {
      if (i === 0 && h > new Date().getHours()) continue;
      const d = pick(q); if (!d) continue;
      store.entries.push({ ...d, id: L.uid(), meal, date: day.getTime() + h * 3600e3 });
    }
    store.water.push({ id: L.uid(), date: day.getTime() + 10 * 3600e3, ml: 1000 + Math.round(Math.random() * 6) * 250 });
    if (i % 2 === 0) store.weights.push({ id: L.uid(), date: day.getTime() + 7 * 3600e3, kg: 80.2 - (20 - i) * 0.07 + (Math.random() - 0.5) * 0.5 });
  }
  await L.save(...L.KEYS);
}

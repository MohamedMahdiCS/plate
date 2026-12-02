import * as L from './logic.js';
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
const usd = x => x < 0.01 ? `US$${x.toFixed(4)}` : `US$${x.toFixed(3)}`;

const MEALS = {
  breakfast: { label: 'Breakfast', icon: '🌅' }, lunch: { label: 'Lunch', icon: '☀️' },
  dinner: { label: 'Dinner', icon: '🌙' }, snack: { label: 'Snack', icon: '🥕' },
};
const CONF = { high: 'High', medium: 'Medium', low: 'Low' };

// ---------- UI state ----------
const ui = {
  tab: 'today',
  day: L.startOfDay(new Date()),
  stack: [],      // open sheets, last one is visible
  range: 7,
  ob: null,       // onboarding state
  toast: null,
  lastStackLen: 0,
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
function renderToast() { $('#toast').innerHTML = ui.toast ? `<div class="toast">${esc(ui.toast)}</div>` : ''; }

// ---------- small components ----------
function ring(progress, color, size, width, inner = '') {
  const r = (size - width) / 2, C = 2 * Math.PI * r, p = Math.max(0, Math.min(progress || 0, 1));
  const col = progress > 1.05 ? 'var(--over)' : color, c = size / 2;
  return `<div class="ring" style="width:${size}px;height:${size}px">
    <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
      <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${color}" stroke-opacity=".16" stroke-width="${width}"/>
      ${p > 0 ? `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${col}" stroke-width="${width}" stroke-linecap="round"
        stroke-dasharray="${C * p} ${C}" transform="rotate(-90 ${c} ${c})"/>` : ''}
    </svg><div class="ring-in">${inner}</div></div>`;
}
const confBadge = c => c ? `<span class="badge conf-${c}">${CONF[c] || c} confidence</span>` : '';
function sourceBadge(src) {
  const s = L.SOURCES[src] || L.SOURCES.manual;
  return `<span class="src ${s.estimate ? 'est' : ''}">${s.icon} ${s.label}</span>`;
}
const macroLine = t => `<span class="ml"><b class="cp">P ${gr(t.p)}</b><b class="cc">C ${gr(t.c)}</b><b class="cf">F ${gr(t.f)}</b></span>`;
function amountLabel(d) {
  if (d.unit === 'g') return `${g1(Number(d.amount))} g`;
  const a = n1(Number(d.amount));
  return `${a} serving${a === 1 ? '' : 's'}${d.gramsPerServing ? ` (~${Math.round(a * d.gramsPerServing)} g)` : ''}`;
}
function sheetHead(title, left = 'Close', right = '') {
  return `<div class="sh-head"><button class="link" data-act="${left === 'Back' ? 'back' : 'close'}">${left}</button>
    <h2>${esc(title)}</h2><div class="sh-r">${right}</div></div>`;
}
const disclaimer = `<p class="foot">ⓘ Photo and text estimates are approximate, often off by 20–30% or more, mostly because of portion size and hidden oil or sugar. Check each item's grams, ideally with a food scale, before saving.</p>`;

const svgI = d => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICONS = {
  today: svgI('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/>'),
  progress: svgI('<path d="M5 20V12M12 20V5M19 20v-9"/>'),
  foods: svgI('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
  settings: svgI('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
};

// ---------- main render ----------
function render() {
  const app = $('#app');
  if (!store.profile || ui.ob) { app.innerHTML = onboardingView(); $('#sheet').innerHTML = ''; return; }
  const view = ui.tab === 'today' ? todayView() : ui.tab === 'progress' ? progressView() : ui.tab === 'foods' ? foodsView() : settingsView();
  app.innerHTML = `<main class="page">${view}</main>
    ${ui.tab === 'today' ? `<button class="fab" data-act="openAdd" aria-label="Log food">+</button>` : ''}
    <nav class="tabs">${[['today', ICONS.today, 'Today'], ['progress', ICONS.progress, 'Progress'], ['foods', ICONS.foods, 'Foods'], ['settings', ICONS.settings, 'Settings']]
      .map(([k, i, l]) => `<button class="${ui.tab === k ? 'on' : ''}" data-act="tab" data-arg="${k}"><span>${i}</span>${l}</button>`).join('')}</nav>`;
  renderSheet();
}
function renderSheet() {
  const s = top(), el = $('#sheet');
  if (!s) { el.innerHTML = ''; ui.lastStackLen = 0; document.body.classList.remove('noscroll'); return; }
  const anim = ui.stack.length > ui.lastStackLen;
  ui.lastStackLen = ui.stack.length;
  const body = SHEETS[s.type](s);
  const old = el.querySelector('.sheet-body');
  const keepScroll = !anim && old ? old.scrollTop : 0;
  el.innerHTML = `<div class="backdrop" data-act="close"></div><div class="sheet ${anim ? 'anim' : ''}">${body}</div>`;
  const nb = el.querySelector('.sheet-body'); if (nb) nb.scrollTop = keepScroll;
  document.body.classList.add('noscroll');
  s.after?.(el); s.after = null;
}
// Regions updated while typing (so inputs keep focus)
function live() {
  document.querySelectorAll('[data-live]').forEach(el => { el.innerHTML = LIVE[el.dataset.live](el.dataset.arg); });
}

// ---------- TODAY ----------
function dayEntries(day) { return store.entries.filter(e => L.sameDay(e.date, day)).sort((a, b) => a.date - b.date); }
function todayView() {
  const p = store.profile, day = ui.day;
  const entries = dayEntries(day), t = L.sum(entries);
  const wml = store.water.filter(w => L.sameDay(w.date, day)).reduce((a, w) => a + w.ml, 0);
  const st = L.streak(store.entries), left = p.calorieGoal - t.cal;
  const today = L.startOfDay(new Date());
  const end = isToday() ? day : new Date(Math.min(L.addDays(day, 3).getTime(), today.getTime()));
  const logged = new Set(store.entries.map(e => L.dayKey(e.date)));
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;

  return `
  <header class="top"><h1>${isToday() ? 'Today' : esc(new Date(day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }))}</h1>
    <span class="streak ${st ? 'hot' : ''}" title="${st} day streak">🔥 ${st}</span></header>
  ${!standalone && !ui.hideInstall ? `<div class="card install"><b>Add Plate to your Home Screen</b>
    <p>In Safari tap <b>Share</b> <span class="shr">⬆︎</span> then <b>Add to Home Screen</b>. It then opens full-screen like an app, and Safari won't clear your data.</p>
    <button class="link" data-act="hideInstall">Hide</button></div>` : ''}
  <div class="days">
    <button class="chev" data-act="dayShift" data-arg="-1">‹</button>
    ${L.lastDays(7, end).map(d => `<button class="day ${L.sameDay(d, day) ? 'sel' : ''}" data-act="pickDay" data-arg="${d.getTime()}">
      <small>${d.toLocaleDateString('en-GB', { weekday: 'narrow' })}</small><b>${d.getDate()}</b><i class="${logged.has(L.dayKey(d)) ? 'dot' : ''}"></i></button>`).join('')}
    <button class="chev" data-act="dayShift" data-arg="1" ${isToday() ? 'disabled' : ''}>›</button>
  </div>
  <section class="card cal">
    <div>
      <div class="muted">${left >= 0 ? 'Calories left' : 'Over goal by'}</div>
      <div class="big ${left < 0 ? 'overc' : ''}">${kcal(Math.abs(left))}</div>
      <div class="pair"><div><small>Eaten</small><b>${kcal(t.cal)}</b></div><div><small>Goal</small><b>${kcal(p.calorieGoal)}</b></div></div>
      ${entries.some(e => L.SOURCES[e.source]?.estimate) ? `<div class="estflag">◉ Includes estimates</div>` : ''}
    </div>
    ${ring(p.calorieGoal ? t.cal / p.calorieGoal : 0, 'var(--warm)', 112, 14, '<span class="flame">🔥</span>')}
  </section>
  <section class="card macros">
    ${[['Protein', t.p, p.proteinGoal, 'var(--protein)'], ['Carbs', t.c, p.carbsGoal, 'var(--carbs)'], ['Fat', t.f, p.fatGoal, 'var(--fat)']]
      .map(([n, v, gl, c]) => `<div class="mr">${ring(gl ? v / gl : 0, c, 74, 8,
        `<b>${Math.round(Math.max(0, gl - v))}</b><small>${v > gl ? 'over' : 'g left'}</small>`)}
        <b>${n}</b><small class="muted">${Math.round(v)} / ${Math.round(gl)}g</small></div>`).join('')}
  </section>
  <section class="card water">
    <div class="row"><b class="wl">💧 Water</b><span class="muted">${Math.round(wml)} / ${Math.round(p.waterGoalMl)} ml</span></div>
    <div class="bar"><i style="width:${Math.min(100, wml / Math.max(1, p.waterGoalMl) * 100)}%"></i></div>
    <div class="row"><span><button class="pill w" data-act="water" data-arg="250">+250 ml</button>
      <button class="pill w" data-act="water" data-arg="500">+500 ml</button></span>
      <button class="pill" data-act="undoWater" ${wml ? '' : 'disabled'} aria-label="Undo last water">↶</button></div>
  </section>
  ${Object.entries(MEALS).map(([k, m]) => {
    const items = entries.filter(e => e.meal === k), tk = items.reduce((a, e) => a + L.totals(e).cal, 0);
    return `<section class="card meal"><div class="row mh"><b>${m.icon} ${m.label}</b>
      <span><span class="muted">${kcal(tk)} kcal</span><button class="add" data-act="openAdd" data-arg="${k}" aria-label="Add to ${m.label}">+</button></span></div>
      ${items.map(e => entryRow(e)).join('')}</section>`;
  }).join('')}
  <div style="height:90px"></div>`;
}
function entryRow(e) {
  const t = L.totals(e);
  return `<button class="entry" data-act="editEntry" data-arg="${e.id}">
    <div class="el"><div class="en">${esc(e.name)}</div>
      <div class="muted sm">${amountLabel(e)}${e.brand ? ` · ${esc(e.brand)}` : ''}</div>
      ${macroLine(t)}
      ${L.SOURCES[e.source]?.estimate ? `<div>${sourceBadge(e.source)} ${confBadge(e.confidence)}</div>` : ''}</div>
    <div class="ek"><b>${kcal(t.cal)}</b><small>kcal</small></div></button>`;
}

// ---------- ADD (log food hub) ----------
function recents(limit = 15) {
  const seen = new Set(), out = [];
  for (const e of [...store.entries].sort((a, b) => b.date - a.date)) {
    const k = (e.name + '|' + (e.brand || '')).toLowerCase();
    if (seen.has(k)) continue; seen.add(k); out.push(e);
    if (out.length >= limit) break;
  }
  return out;
}
const METHODS = [
  ['photo', '📷', 'Photo', 'AI estimate'], ['barcode', '▥', 'Barcode', 'Most accurate'],
  ['search', '🔍', 'Search', 'Food list + database'], ['describe', '✍️', 'Describe it', 'AI from text'],
  ['manual', '✎', 'Manual', 'Type the label'], ['saved', '★', 'My foods', 'Saved & frequent'],
];
const SHEETS = {
  add(s) {
    return `${sheetHead('Log food')}<div class="sheet-body">
      <div class="seg">${Object.entries(MEALS).map(([k, m]) => `<button class="${s.meal === k ? 'on' : ''}" data-act="setMeal" data-arg="${k}">${m.label}</button>`).join('')}</div>
      <p class="muted sm center">${isToday() ? 'Logging for today' : 'Logging for ' + esc(fmtDay(ui.day))}</p>
      <div class="grid">${METHODS.map(([k, i, l, d]) => `<button class="method" data-act="method" data-arg="${k}"><span>${i}</span><b>${l}</b><small>${d}</small></button>`).join('')}</div>
      ${recents().length ? `<h3>Recent</h3><div class="list">${recents().map(e => `<button class="li" data-act="logRecent" data-arg="${e.id}">
        <span><b>${esc(e.name)}</b><small class="muted">${amountLabel(e)}${e.brand ? ' · ' + esc(e.brand) : ''}</small></span><span class="k">${kcal(L.totals(e).cal)} kcal ›</span></button>`).join('')}</div>` : ''}
    </div>`;
  },

  search(s) {
    return `${sheetHead('Search', 'Back')}<div class="sheet-body">
      <form class="searchbar" data-form="search"><input id="q" type="search" placeholder="e.g. roti canai, banana, Milo" value="${esc(s.q)}" enterkeyhint="search" autocomplete="off"><button class="btn sm">Search</button></form>
      <div data-live="searchRes">${LIVE.searchRes()}</div></div>`;
  },

  barcode(s) {
    return `${sheetHead('Barcode', 'Back')}<div class="sheet-body">
      ${s.scanning ? `<div class="scan"><video id="cam" playsinline muted></video><div class="scanline"></div></div>
        <p class="muted sm center">Point the camera at the barcode and hold steady.</p>
        <button class="btn ghost" data-act="stopScan">Stop camera</button>`
        : `<button class="btn" data-act="startScan">📷 Scan with camera</button>
           <label class="btn ghost filebtn">🖼 Scan from a photo<input type="file" accept="image/*" data-file="barcodePhoto" hidden></label>`}
      <h3>Or type the numbers</h3>
      <form class="searchbar" data-form="barcode"><input id="code" inputmode="numeric" placeholder="e.g. 9556001128007" value="${esc(s.code)}"><button class="btn sm">Look up</button></form>
      ${s.loading ? `<p class="muted center">Looking up ${esc(s.code)}…</p>` : ''}
      ${s.err ? `<p class="err">${esc(s.err)}</p>${s.notFound ? `<button class="btn ghost" data-act="manualFromCode">Enter the label manually</button>` : ''}` : ''}
      <p class="foot">Product data comes from Open Food Facts, a free crowd-sourced database. Check it against the label.</p>
    </div>`;
  },

  photo(s) { return estimateSheet(s, true); },
  describe(s) { return estimateSheet(s, false); },

  saved() {
    const freq = mostLogged();
    return `${sheetHead('My foods', 'Back')}<div class="sheet-body">${foodLists(store.saved, freq, 'logSaved', 'logFreq')}</div>`;
  },

  editor(s) {
    const d = s.draft;
    const title = s.mode === 'entry' ? 'Edit food' : s.mode === 'item' ? 'Edit item' : d.source === 'manual' ? 'Manual entry' : 'Review';
    const quick = d.unit === 'g' ? (d.gramsPerServing ? [0.5, 1, 1.5, 2].map(k => Math.round(d.gramsPerServing * k)) : [50, 100, 150, 200]) : [0.5, 1, 1.5, 2];
    const isSaved = store.saved.some(x => x.name === d.name && (x.brand || '') === (d.brand || ''));
    return `${sheetHead(title, ui.stack.length > 1 ? 'Back' : 'Close')}<div class="sheet-body">
      <div class="group">
        <input class="namein" data-in="name" value="${esc(d.name)}" placeholder="Food name">
        ${d.brand ? `<div class="row sm"><span class="muted">Brand</span><span>${esc(d.brand)}</span></div>` : ''}
        <div class="row">${sourceBadge(d.source)} ${L.SOURCES[d.source]?.estimate ? confBadge(d.confidence) : ''}</div>
        ${d.portion ? `<div class="muted sm">👁 Assumed: ${esc(d.portion)}</div>` : ''}
        ${d.note ? `<div class="muted sm">💡 ${esc(d.note)}</div>` : ''}
      </div>
      <h3>How much</h3>
      <div class="group">
        <div class="row"><span>Amount</span><span class="amt"><input id="amt" data-in="amount" inputmode="decimal" value="${n1(d.amount)}">
          <span class="muted">${d.unit === 'g' ? 'g' : 'servings'}</span></span></div>
        ${d.gramsPerServing ? `<div class="seg">${[['g', 'Grams'], ['serving', 'Servings']].map(([k, l]) => `<button class="${d.unit === k ? 'on' : ''}" data-act="unit" data-arg="${k}">${l}</button>`).join('')}</div>` : ''}
        <div class="quick">${quick.map(a => `<button class="pill" data-act="quick" data-arg="${a}">${d.unit === 'g' ? a + ' g' : '×' + a}</button>`).join('')}</div>
      </div>
      <p class="foot">${d.unit === 'g' ? 'Weigh it on a food scale for the most accurate number. Calories and macros rescale automatically.' : 'Know the weight? Switch to grams for better accuracy.'}</p>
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
      </div>` : ''}
      ${s.mode !== 'item' ? `<button class="btn ghost" data-act="toggleSave">${isSaved ? '★ Saved in My foods (tap to remove)' : '☆ Save to My foods'}</button>` : ''}
      ${s.mode === 'entry' ? `<button class="btn ghost" data-act="logAgain">↻ Log again now</button>
        <button class="btn danger" data-act="deleteEntry">Delete entry</button>` : ''}
      <div style="height:80px"></div>
    </div>
    <div class="sh-foot"><button class="btn" data-act="editorDone" data-live="edBtn">${LIVE.edBtn()}</button></div>`;
  },

  profile(s) { return ''; },
};

function estimateSheet(s, isPhoto) {
  const r = s.result;
  const title = isPhoto ? 'Photo estimate' : 'Describe it';
  const hasKey = !!store.settings.apiKey;
  if (!r) {
    return `${sheetHead(title, 'Back')}<div class="sheet-body">
      ${isPhoto ? `${s.preview ? `<img class="preview" src="${s.preview}" alt="Your meal">` : `<div class="ph">📷<p>Take a photo of your food from above, with the whole plate in view.</p></div>`}
        <div class="two"><label class="btn filebtn">📷 Camera<input type="file" accept="image/*" capture="environment" data-file="photo" hidden></label>
        <label class="btn ghost filebtn">🖼 Library<input type="file" accept="image/*" data-file="photo" hidden></label></div>
        <textarea data-in="hint" rows="2" placeholder="Optional: add context, e.g. 'half the rice', 'no sugar in the tea'">${esc(s.hint || '')}</textarea>`
      : `<textarea data-in="hint" rows="4" placeholder="e.g. 'nasi lemak with fried chicken and teh tarik' or '2 roti canai with dhal'">${esc(s.hint || '')}</textarea>`}
      ${s.err ? `<p class="err">${esc(s.err)}</p>` : ''}
      ${s.loading ? `<p class="center muted">⏳ Estimating… this takes 5–20 seconds.</p>` : hasKey
        ? `<button class="btn" data-act="runEstimate" ${isPhoto && !s.b64 ? 'disabled' : ''}>Estimate calories</button>
           <p class="foot center">About ${usd(L.typicalCost(store.settings.model))} per ${isPhoto ? 'photo' : 'description'} with Claude ${esc(L.MODELS[store.settings.model]?.label || '')}, billed to your Anthropic account.</p>`
        : `<div class="card note"><b>Add your Anthropic API key to use this</b><p>Go to Settings › Photo AI. Your key stays on this iPhone.</p>
           <button class="btn ghost" data-act="goKey">Open Settings</button></div>
           <button class="btn ghost" data-act="runDemo">Try a demo (sample result, not your photo)</button>`}
      ${disclaimer}
    </div>`;
  }
  const items = s.drafts;
  return `${sheetHead(title, 'Back')}<div class="sheet-body">
    ${r.demo ? `<div class="card demo"><b>DEMO SAMPLE</b> This is a built-in example, not an analysis of your photo.</div>` : ''}
    ${s.preview ? `<img class="preview small" src="${s.preview}" alt="">` : ''}
    <div class="group"><b>${esc(r.meal_summary || 'Estimate')}</b>
      <div class="row">${confBadge(r.overall_confidence)}<span class="muted sm">${r.demo ? 'Demo, no cost' : `Cost ${usd(r.cost || 0)}`}</span></div>
      ${r.notes ? `<div class="muted sm">${esc(r.notes)}</div>` : ''}</div>
    ${items.length ? '' : `<p class="err">No food was found. Try again or log it manually.</p>`}
    <h3>Items (edit the grams to correct)</h3>
    ${items.map((d, i) => `<div class="group item">
      <div class="row"><b>${esc(d.name)}</b><button class="x" data-act="removeItem" data-arg="${i}" aria-label="Remove">✕</button></div>
      <div class="row"><span class="amt"><input data-in="itemAmt" data-arg="${i}" inputmode="decimal" value="${n1(d.amount)}"><span class="muted">${d.unit === 'g' ? 'g' : 'servings'}</span></span>
        <span data-live="itemKcal" data-arg="${i}">${LIVE.itemKcal(i)}</span></div>
      <div>${confBadge(d.confidence)}</div>
      ${d.portion ? `<div class="muted sm">👁 Assumed: ${esc(d.portion)}</div>` : ''}
      ${d.note ? `<div class="muted sm">💡 ${esc(d.note)}</div>` : ''}
      <button class="link" data-act="editItem" data-arg="${i}">Edit name & nutrition ›</button>
    </div>`).join('')}
    ${disclaimer}
    <div style="height:80px"></div></div>
    <div class="sh-foot"><button class="btn" data-act="logAll" data-live="logAllBtn" ${items.length ? '' : 'disabled'}>${LIVE.logAllBtn()}</button></div>`;
}

const LIVE = {
  searchRes() {
    const s = top();
    if (!s || s.type !== 'search') return '';
    const row = (d, i, kind) => `<button class="li" data-act="pickResult" data-arg="${kind}:${i}">
      <span><b>${esc(d.name)}</b><small class="muted">${d.brand ? esc(d.brand) + ' · ' : ''}${d.unit === 'g' ? `${kcal(d.base.cal)} kcal / 100 g` : `${kcal(d.base.cal)} kcal / serving`}</small></span><span class="k">›</span></button>`;
    let h = '';
    if (s.local.length) h += `<h3>Food list</h3><div class="list">${s.local.map((d, i) => row(d, i, 'local')).join('')}</div>`;
    if (s.loading) h += `<p class="muted center">Searching Open Food Facts…</p>`;
    if (s.off.length) h += `<h3>Open Food Facts</h3><div class="list">${s.off.map((d, i) => row(d, i, 'off')).join('')}</div>`;
    if (s.err) h += `<p class="err">${esc(s.err)}</p>`;
    if (s.done && !s.local.length && !s.off.length && !s.loading) h += `<p class="muted center">Nothing found. Try other words, or use Describe it or Manual.</p>`;
    if (!s.q) h += `<p class="foot">Search the built-in list of common foods (including Malaysian dishes) and packaged products on Open Food Facts.</p>`;
    return h;
  },
  edTotals() {
    const s = top(); if (!s?.draft) return '';
    const t = L.totals(s.draft);
    return `<div class="tot">${[['Calories', kcal(t.cal), 'var(--warm)'], ['Protein', gr(t.p), 'var(--protein)'], ['Carbs', gr(t.c), 'var(--carbs)'], ['Fat', gr(t.f), 'var(--fat)']]
      .map(([l, v, c]) => `<div><b style="color:${c}">${v}</b><small>${l}</small></div>`).join('')}</div>`;
  },
  edCheck() {
    const s = top(); if (!s?.draft) return '';
    const b = s.draft.base, fm = b.p * 4 + b.c * 4 + b.f * 9;
    return b.cal > 0 && Math.abs(fm - b.cal) / b.cal > 0.2 ? `<div class="warn">⚠︎ Macros add up to ${kcal(fm)} kcal, which doesn't match. Double-check the label.</div>` : '';
  },
  edBtn() {
    const s = top(); if (!s?.draft) return '';
    const c = kcal(L.totals(s.draft).cal);
    return s.mode === 'entry' ? `Save (${c} kcal)` : s.mode === 'item' ? 'Done' : `Log ${c} kcal`;
  },
  itemKcal(i) { const s = top(); const d = s?.drafts?.[i]; return d ? `<b>${kcal(L.totals(d).cal)} kcal</b>` : ''; },
  logAllBtn() {
    const s = top(); if (!s?.drafts) return '';
    const m = ui.stack.find(x => x.type === 'add')?.meal || L.suggestedMeal();
    return `Log ${s.drafts.length} item${s.drafts.length === 1 ? '' : 's'} · ${kcal(L.sum(s.drafts).cal)} kcal to ${MEALS[m].label}`;
  },
  goalCheck() {
    const g = ui.ob ? ui.ob.goals : store.profile;
    const mk = (g.proteinGoal * 4 + g.carbsGoal * 4 + g.fatGoal * 9);
    return `<div class="row ${Math.abs(mk - g.calorieGoal) > 50 ? 'warnc' : 'muted'}"><span>Macros add up to</span><span>${kcal(mk)} kcal</span></div>`;
  },
};

// ---------- FOODS tab ----------
function mostLogged() {
  const m = new Map();
  for (const e of store.entries) {
    const k = (e.name + '|' + (e.brand || '')).toLowerCase();
    const a = m.get(k); if (a) { a.n++; if (e.date > a.e.date) a.e = e; } else m.set(k, { n: 1, e });
  }
  return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 25);
}
function foodLists(saved, freq, actSaved, actFreq) {
  return `<h3>Saved</h3>${saved.length ? `<div class="list">${saved.map((d, i) => `<div class="li"><button class="lib" data-act="${actSaved}" data-arg="${i}">
      <span><b>${esc(d.name)}</b><small class="muted">${amountLabel(d)}${d.brand ? ' · ' + esc(d.brand) : ''}</small></span><span class="k">${kcal(L.totals(d).cal)} kcal</span></button>
      <button class="x" data-act="unsave" data-arg="${i}" aria-label="Remove">✕</button></div>`).join('')}</div>`
    : `<p class="foot">Open any food and tap <b>Save to My foods</b> to keep it here for one-tap logging.</p>`}
    <h3>Most logged</h3>${freq.length ? `<div class="list">${freq.map((x, i) => `<button class="li" data-act="${actFreq}" data-arg="${i}">
      <span><b>${esc(x.e.name)}</b><small class="muted">${x.n}× · ${amountLabel(x.e)}</small></span><span class="k">${kcal(L.totals(x.e).cal)} kcal ›</span></button>`).join('')}</div>`
    : `<p class="foot">Foods you log show up here.</p>`}`;
}
function foodsView() {
  return `<header class="top"><h1>Foods</h1></header>${foodLists(store.saved, mostLogged(), 'logSaved', 'logFreq')}<div style="height:90px"></div>`;
}

// ---------- PROGRESS ----------
function barChart(days, values, goal, color, fmt) {
  const W = 340, H = 160, top = 12, bot = 22, n = days.length;
  const max = Math.max(goal * 1.25, ...values, 1);
  const bw = (W - 8) / n, y = v => top + (H - top - bot) * (1 - v / max);
  const bars = values.map((v, i) => {
    const x = 4 + i * bw + bw * 0.18, w = bw * 0.64, h = H - bot - y(v);
    const over = goal && v > goal * 1.05;
    return v > 0 ? `<rect x="${x}" y="${y(v)}" width="${w}" height="${h}" rx="${Math.min(4, w / 2)}" fill="${over ? 'var(--over)' : color}"><title>${fmt(v)}</title></rect>` : '';
  }).join('');
  const labels = days.map((d, i) => (n <= 7 || i % 5 === (n - 1) % 5) ? `<text x="${4 + i * bw + bw / 2}" y="${H - 6}" text-anchor="middle">${n <= 7 ? d.toLocaleDateString('en-GB', { weekday: 'short' }) : d.getDate()}</text>` : '').join('');
  const gl = goal ? `<line x1="0" x2="${W}" y1="${y(goal)}" y2="${y(goal)}" class="goal"/><text x="${W - 2}" y="${y(goal) - 4}" text-anchor="end" class="gt">Goal ${fmt(goal)}</text>` : '';
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">${gl}${bars}${labels}</svg>`;
}
function lineChart(points, target) {
  const W = 340, H = 160, pl = 34, pr = 8, top = 12, bot = 22;
  if (points.length < 2) return `<p class="foot">Log your weight on at least two days to see a trend.</p>`;
  const conv = metric() ? x => x : kgToLb;
  const vals = points.map(p => conv(p.kg)).concat(target ? [conv(target)] : []);
  let mn = Math.min(...vals), mx = Math.max(...vals); if (mx - mn < 2) { mn -= 1; mx += 1; }
  const t0 = points[0].date, t1 = points[points.length - 1].date, span = Math.max(1, t1 - t0);
  const x = t => pl + (W - pl - pr) * (t - t0) / span, y = v => top + (H - top - bot) * (1 - (v - mn) / (mx - mn));
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(conv(p.kg)).toFixed(1)}`).join(' ');
  const tg = target ? `<line x1="${pl}" x2="${W - pr}" y1="${y(conv(target))}" y2="${y(conv(target))}" class="goal"/><text x="${W - pr}" y="${y(conv(target)) - 4}" text-anchor="end" class="gt">Target</text>` : '';
  const ticks = [mn, (mn + mx) / 2, mx].map(v => `<text x="${pl - 4}" y="${y(v) + 4}" text-anchor="end">${Math.round(v)}</text>`).join('');
  const fd = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">${tg}${ticks}<path d="${path}" fill="none" stroke="var(--brand)" stroke-width="2.5" stroke-linejoin="round"/>
    ${points.map(p => `<circle cx="${x(p.date)}" cy="${y(conv(p.kg))}" r="3" fill="var(--brand)"/>`).join('')}
    <text x="${pl}" y="${H - 6}">${fd(t0)}</text><text x="${W - pr}" y="${H - 6}" text-anchor="end">${fd(t1)}</text></svg>`;
}
function progressView() {
  const p = store.profile, n = ui.range, days = L.lastDays(n);
  const tm = L.dayTotalsMap(store.entries);
  const cals = days.map(d => tm.get(L.dayKey(d))?.cal || 0);
  const loggedDays = days.filter(d => tm.has(L.dayKey(d)));
  const avg = k => loggedDays.length ? loggedDays.reduce((a, d) => a + tm.get(L.dayKey(d))[k], 0) / loggedDays.length : 0;
  const waterBy = new Map(); store.water.forEach(w => waterBy.set(L.dayKey(w.date), (waterBy.get(L.dayKey(w.date)) || 0) + w.ml));
  const waters = days.map(d => waterBy.get(L.dayKey(d)) || 0);
  const since = L.addDays(L.startOfDay(new Date()), -(n === 7 ? 30 : 90)).getTime();
  const ws = [...store.weights].sort((a, b) => a.date - b.date);
  const wsIn = ws.filter(w => w.date >= since);
  const latest = ws[ws.length - 1], first = wsIn[0];
  const ch = latest && first ? latest.kg - first.kg : 0;
  const onTarget = loggedDays.filter(d => Math.abs(tm.get(L.dayKey(d)).cal - p.calorieGoal) <= p.calorieGoal * 0.1).length;
  return `<header class="top"><h1>Progress</h1></header>
  <div class="seg">${[[7, 'Week'], [30, 'Month']].map(([k, l]) => `<button class="${n === k ? 'on' : ''}" data-act="range" data-arg="${k}">${l}</button>`).join('')}</div>
  <div class="stats">
    <div class="card st"><b>🔥 ${L.streak(store.entries)}</b><small>Current streak</small></div>
    <div class="card st"><b>${L.longestStreak(store.entries)}</b><small>Best streak</small></div>
    <div class="card st"><b>${loggedDays.length}/${n}</b><small>Days logged</small></div>
  </div>
  <section class="card"><div class="row"><b>Calories</b><span class="muted sm">avg ${kcal(avg('cal'))} kcal · ${onTarget} day${onTarget === 1 ? '' : 's'} within 10% of goal</span></div>
    ${barChart(days, cals, p.calorieGoal, 'var(--warm)', v => kcal(v))}</section>
  <section class="card"><b>Average macros on logged days</b>
    ${[['Protein', avg('p'), p.proteinGoal, 'var(--protein)'], ['Carbs', avg('c'), p.carbsGoal, 'var(--carbs)'], ['Fat', avg('f'), p.fatGoal, 'var(--fat)']]
      .map(([l, v, gl, c]) => `<div class="mbar"><div class="row sm"><span>${l}</span><span class="muted">${Math.round(v)} / ${Math.round(gl)} g</span></div>
        <div class="bar"><i style="width:${Math.min(100, v / Math.max(1, gl) * 100)}%;background:${c}"></i></div></div>`).join('')}</section>
  <section class="card"><div class="row"><b>Weight</b><span class="muted sm">${latest ? `${wt(latest.kg)}${first && first !== latest ? ` · ${ch <= 0 ? '▼' : '▲'} ${wt(Math.abs(ch))} in ${n === 7 ? '30' : '90'} days` : ''}` : 'No entries yet'}</span></div>
    ${lineChart(wsIn, p.goal !== 'maintain' ? p.targetKg : null)}
    <form class="searchbar" data-form="weight"><input id="wkg" inputmode="decimal" placeholder="Today's weight (${metric() ? 'kg' : 'lb'})"><button class="btn sm">Add</button></form>
    ${p.goal !== 'maintain' && p.targetKg ? `<p class="foot">Target ${wt(p.targetKg)}${latest ? ` · ${wt(Math.abs(latest.kg - p.targetKg))} to go` : ''}</p>` : ''}</section>
  <section class="card"><div class="row"><b>Water</b><span class="muted sm">avg ${kcal(waters.filter(Boolean).reduce((a, b) => a + b, 0) / Math.max(1, waters.filter(Boolean).length))} ml on days logged</span></div>
    ${barChart(days, waters, p.waterGoalMl, 'var(--water)', v => `${kcal(v)} ml`)}</section>
  <div style="height:90px"></div>`;
}

// ---------- SETTINGS ----------
function settingsView() {
  const p = store.profile, s = store.settings;
  const goalRow = (k, l, u) => `<div class="row"><span>${l}</span><span class="amt"><input data-in="goal" data-arg="${k}" inputmode="numeric" value="${Math.round(p[k])}"><span class="muted">${u}</span></span></div>`;
  return `<header class="top"><h1>Settings</h1></header>
  <h3>Daily goals (tap to edit)</h3>
  <div class="group">${goalRow('calorieGoal', 'Calories', 'kcal')}${goalRow('proteinGoal', 'Protein', 'g')}${goalRow('carbsGoal', 'Carbs', 'g')}${goalRow('fatGoal', 'Fat', 'g')}${goalRow('waterGoalMl', 'Water', 'ml')}
    <div data-live="goalCheck">${LIVE.goalCheck()}</div></div>
  <button class="btn ghost" data-act="recalc">Recalculate from my profile</button>
  <p class="foot">${p.sex === 'male' ? 'Male' : 'Female'}, ${p.age}, ${Math.round(p.heightCm)} cm, ${wt(p.weightKg)}, ${L.ACTIVITY[p.activity].label.toLowerCase()}, ${p.goal === 'maintain' ? 'maintain' : `${p.goal} ${p.rate} kg/week`}. Mifflin-St Jeor is typically within about 10%: watch your weight trend for 2–3 weeks and adjust.</p>
  <div class="group"><div class="row"><span>Metric units (kg)</span><input type="checkbox" class="sw" data-in="metric" ${metric() ? 'checked' : ''}></div></div>

  <h3>Photo AI</h3>
  <div class="group">
    <p class="sm">Photo and text estimates use Claude with <b>your own</b> Anthropic API key. Get one at console.anthropic.com › API keys, then paste it here. It's stored only in this app on this iPhone and sent only to api.anthropic.com.</p>
    ${s.apiKey ? `<div class="row"><span>🔑 Key saved on this iPhone</span><button class="link danger" data-act="removeKey">Remove</button></div>`
      : `<form class="searchbar" data-form="key"><input id="key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste your API key"><button class="btn sm">Save</button></form>`}
    <div class="row"><span>Model</span><select data-in="model">${Object.entries(L.MODELS).map(([k, m]) => `<option value="${k}" ${s.model === k ? 'selected' : ''}>${m.label}</option>`).join('')}</select></div>
    <div class="row"><span>Cost per photo (typical)</span><b>${usd(L.typicalCost(s.model))}</b></div>
    <div class="row"><span>Spent so far</span><span>${usd(s.spend)} · ${s.count} estimate${s.count === 1 ? '' : 's'} <button class="link" data-act="resetSpend">Reset</button></span></div>
    <div class="row"><span>Where you usually eat</span><input class="txt" data-in="region" value="${esc(s.region)}" placeholder="e.g. Malaysia"></div>
  </div>
  <p class="foot">Each photo is roughly 2,500 tokens in and 1,200 out. Opus is the most accurate; Haiku costs under a tenth of a cent. You pay Anthropic directly; Plate has no servers and no subscription.</p>

  <h3>Your data</h3>
  <div class="group">
    <p class="sm">Everything is stored only in this app on this iPhone: no account, no ads, no analytics. Food searches go to Open Food Facts; photo/text estimates go to Anthropic.</p>
    <button class="btn ghost" data-act="exportData">⬇︎ Export a backup file</button>
    <label class="btn ghost filebtn">⬆︎ Restore from a backup<input type="file" accept="application/json,.json" data-file="import" hidden></label>
    <button class="btn danger" data-act="eraseAll">Erase all data</button>
  </div>
  <p class="foot">Export a backup now and then (save it to Files or iCloud Drive). If Safari's website data is ever cleared, you can restore it. The backup never includes your API key.</p>
  <p class="foot center">Plate · your private calorie tracker</p>
  <div style="height:90px"></div>`;
}

// ---------- ONBOARDING ----------
function startOnboarding(fromProfile) {
  const p = fromProfile;
  ui.ob = p ? {
    step: 1, mode: 'recalc', sex: p.sex, age: p.age, metric: p.metric !== false, heightCm: p.heightCm,
    weightKg: store.weights.length ? [...store.weights].sort((a, b) => b.date - a.date)[0].kg : p.weightKg,
    activity: p.activity, goal: p.goal, rate: p.rate, targetKg: p.targetKg,
  } : { step: 0, sex: 'male', age: 30, metric: true, heightCm: 170, weightKg: 70, activity: 'light', goal: 'lose', rate: 0.5, targetKg: 65 };
}
function onboardingView() {
  if (!ui.ob) startOnboarding(null);
  const o = ui.ob, st = o.step;
  const titles = ['Welcome to Plate', 'About you', 'Height & weight', 'Activity', 'Your goal', 'Your daily targets'];
  let body = '';
  if (st === 0) body = `<div class="welcome"><div class="logo">${logoSvg(64)}</div><h2>Track what you eat, privately.</h2>
    <p>Plate works out daily calorie and macro targets for you, then lets you log food by barcode, search, food-scale grams, or a photo estimate.</p>
    <p>🔒 Everything stays on this iPhone. No account, no ads, no analytics.</p>
    <p>⚖️ Photo estimates are approximate. Barcodes and weighed grams are the most accurate, and you can always correct an estimate.</p></div>`;
  if (st === 1) body = `<h3>Used for the Mifflin-St Jeor equation</h3><div class="group">
    <div class="seg">${['male', 'female'].map(k => `<button class="${o.sex === k ? 'on' : ''}" data-act="ob" data-arg="sex:${k}">${k === 'male' ? 'Male' : 'Female'}</button>`).join('')}</div>
    <div class="row"><span>Age</span><span class="amt"><input data-in="ob" data-arg="age" inputmode="numeric" value="${o.age}"><span class="muted">years</span></span></div></div>`;
  if (st === 2) body = `<div class="group">
    <div class="row"><span>Metric units (kg, cm)</span><input type="checkbox" class="sw" data-in="obMetric" ${o.metric ? 'checked' : ''}></div>
    ${o.metric ? `<div class="row"><span>Height</span><span class="amt"><input data-in="ob" data-arg="heightCm" inputmode="decimal" value="${n1(o.heightCm)}"><span class="muted">cm</span></span></div>
      <div class="row"><span>Weight</span><span class="amt"><input data-in="ob" data-arg="weightKg" inputmode="decimal" value="${n1(o.weightKg)}"><span class="muted">kg</span></span></div>`
    : `<div class="row"><span>Height</span><span class="amt"><input data-in="ob" data-arg="ft" inputmode="numeric" value="${Math.floor(Math.round(o.heightCm / 2.54) / 12)}"><span class="muted">ft</span>
        <input data-in="ob" data-arg="in" inputmode="numeric" value="${Math.round(o.heightCm / 2.54) % 12}"><span class="muted">in</span></span></div>
      <div class="row"><span>Weight</span><span class="amt"><input data-in="ob" data-arg="lb" inputmode="decimal" value="${Math.round(kgToLb(o.weightKg))}"><span class="muted">lb</span></span></div>`}</div>`;
  if (st === 3) body = `<h3>Typical week</h3><div class="list">${Object.entries(L.ACTIVITY).map(([k, a]) => `<button class="li" data-act="ob" data-arg="activity:${k}">
    <span><b>${a.label}</b><small class="muted">${a.detail}</small></span><span class="k">${o.activity === k ? '<span class="check">✓</span>' : ''}</span></button>`).join('')}</div>`;
  if (st === 4) {
    const rates = [0.25, 0.5, 0.75, 1.0];
    body = `<div class="seg">${[['lose', 'Lose weight'], ['maintain', 'Maintain'], ['gain', 'Gain weight']].map(([k, l]) => `<button class="${o.goal === k ? 'on' : ''}" data-act="ob" data-arg="goal:${k}">${l}</button>`).join('')}</div>
    ${o.goal !== 'maintain' ? `<h3>Rate per week</h3><div class="seg">${rates.map(r => `<button class="${o.rate === r ? 'on' : ''}" data-act="ob" data-arg="rate:${r}">${o.metric ? r + ' kg' : n1(kgToLb(r)) + ' lb'}</button>`).join('')}</div>
      <div class="group"><div class="row"><span>Target weight</span><span class="amt"><input data-in="ob" data-arg="target" inputmode="decimal" value="${o.metric ? n1(o.targetKg) : Math.round(kgToLb(o.targetKg))}"><span class="muted">${o.metric ? 'kg' : 'lb'}</span></span></div></div>
      <p class="foot">0.25–0.5 kg a week is the easiest pace to sustain. 1 kg a week is a deficit of about 1,100 kcal a day.</p>` : ''}`;
  }
  if (st === 5) {
    const r = o.res, gl = o.goals;
    const gr_ = (k, l, u) => `<div class="row"><span>${l}</span><span class="amt"><input data-in="obGoal" data-arg="${k}" inputmode="numeric" value="${Math.round(gl[k])}"><span class="muted">${u}</span></span></div>`;
    body = `<div class="group"><div class="row"><span>BMR (at rest)</span><b>${kcal(r.bmr)} kcal</b></div><div class="row"><span>Maintenance (TDEE)</span><b>${kcal(r.tdee)} kcal</b></div></div>
      <p class="foot">Mifflin-St Jeor is typically within about 10% for most people. Watch your weight trend for 2–3 weeks and adjust the calorie goal if needed.</p>
      ${r.warnings.map(w => `<div class="warn">⚠︎ ${esc(w)}</div>`).join('')}
      <h3>Daily goals (tap to edit)</h3><div class="group">${gr_('calorieGoal', 'Calories', 'kcal')}${gr_('proteinGoal', 'Protein', 'g')}${gr_('carbsGoal', 'Carbs', 'g')}${gr_('fatGoal', 'Fat', 'g')}${gr_('waterGoalMl', 'Water', 'ml')}
      <div data-live="goalCheck">${LIVE.goalCheck()}</div></div>`;
  }
  const first = o.mode === 'recalc' ? 1 : 0;
  return `<main class="page ob"><div class="obbar"><i style="width:${st / 5 * 100}%"></i></div>
    <header class="top"><h1>${titles[st]}</h1>${o.mode === 'recalc' ? `<button class="link" data-act="obCancel">Cancel</button>` : ''}</header>
    ${body}<div style="height:110px"></div></main>
    <div class="obfoot">${st > first ? `<button class="btn ghost" data-act="obBack">Back</button>` : ''}
      <button class="btn" data-act="obNext">${st === 5 ? (o.mode === 'recalc' ? 'Save goals' : 'Start tracking') : 'Continue'}</button></div>`;
}
function logoSvg(s) {
  return `<svg width="${s}" height="${s}" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="var(--brand)"/><circle cx="32" cy="32" r="20" fill="#fff"/>
    <circle cx="32" cy="32" r="13" fill="none" stroke="var(--warm)" stroke-width="4"/><path d="M38 20c6 0 9 4 9 9-6 0-9-4-9-9z" fill="var(--brand)"/></svg>`;
}

// ---------- actions ----------
async function saveEntry(draft, meal, date) {
  const e = { ...clone(draft), id: L.uid(), meal, date };
  store.entries.push(e);
  return e;
}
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
  try {
    const d = await L.offProduct(code);
    s.loading = false;
    openEditor(d, 'log');
  } catch (e) {
    s.loading = false; s.err = e.message; s.notFound = /isn't in|no calorie/.test(e.message); render();
  }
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
    if (a === 'photo') push({ type: 'photo', hint: '' });
    if (a === 'describe') push({ type: 'describe', hint: '' });
    if (a === 'manual') openEditor(L.newDraft({ source: 'manual', amount: 1, unit: 'serving' }), 'log');
    if (a === 'saved') push({ type: 'saved' });
  },
  logRecent(a) {
    const e = store.entries.find(x => x.id === a); if (!e) return;
    const d = clone(e); delete d.id; delete d.meal; delete d.date;
    openEditor(d, 'log');
  },
  pickResult(a) {
    const [kind, i] = a.split(':'); const s = top();
    openEditor(clone((kind === 'local' ? s.local : s.off)[+i]), 'log');
  },
  logSaved(a) { const d = clone(store.saved[+a]); d.source = d.source || 'saved'; openEditor(d, 'log'); },
  logFreq(a) {
    const e = mostLogged()[+a]?.e; if (!e) return;
    const d = clone(e); delete d.id; delete d.meal; delete d.date; openEditor(d, 'log');
  },
  async unsave(a) { store.saved.splice(+a, 1); await L.save('saved'); render(); },
  editEntry(a) {
    const e = store.entries.find(x => x.id === a); if (!e) return;
    push({ type: 'editor', draft: clone(e), mode: 'entry', entryId: e.id, meal: e.meal, date: e.date });
  },
  unit(a) { L.convertUnit(top().draft, a); render(); },
  quick(a) { top().draft.amount = +a; render(); },
  async toggleSave() {
    const d = top().draft;
    const i = store.saved.findIndex(x => x.name === d.name && (x.brand || '') === (d.brand || ''));
    if (i >= 0) store.saved.splice(i, 1);
    else { const c = clone(d); delete c.id; delete c.meal; delete c.date; store.saved.unshift(c); }
    await L.save('saved'); render();
  },
  async logAgain() {
    const s = top(); await saveEntry(s.draft, s.meal, Date.now()); await L.save('entries');
    closeAll(); toast('Logged again');
  },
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
  // photo / describe
  goKey() { closeAll(); ui.tab = 'settings'; render(); setTimeout(() => $('#key')?.focus(), 50); },
  async runEstimate() {
    const s = top(); s.loading = true; s.err = null; render();
    try {
      const r = await L.estimate({ imageB64: s.type === 'photo' ? s.b64 : null, text: s.hint });
      setResult(s, r);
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
  // barcode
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
        // Decode the middle band, where the barcode usually is.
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
  // progress
  range(a) { ui.range = +a; render(); },
  // settings
  recalc() { startOnboarding(store.profile); render(); window.scrollTo(0, 0); },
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
  // onboarding
  ob(a) {
    const [k, v] = a.split(':'), o = ui.ob;
    o[k] = k === 'rate' ? +v : v; render();
  },
  obBack() { ui.ob.step--; render(); },
  obCancel() { ui.ob = null; render(); },
  async obNext() {
    const o = ui.ob;
    if (o.step === 1 && !(o.age >= 14 && o.age <= 100)) { toast('Enter an age between 14 and 100'); return; }
    if (o.step === 2) {
      if (!(o.heightCm >= 120 && o.heightCm <= 230) || !(o.weightKg >= 30 && o.weightKg <= 300)) { toast('Check your height and weight'); return; }
      if (o.mode !== 'recalc' || !o.targetKg) o.targetKg = Math.round(o.weightKg * 0.93 * 2) / 2;
    }
    if (o.step === 4) {
      o.res = L.calcGoals(o);
      o.goals = { calorieGoal: o.res.calories, proteinGoal: o.res.protein, carbsGoal: o.res.carbs, fatGoal: o.res.fat, waterGoalMl: o.res.water };
    }
    if (o.step < 5) { o.step++; render(); window.scrollTo(0, 0); return; }
    const prev = store.profile;
    store.profile = {
      sex: o.sex, age: o.age, heightCm: o.heightCm, weightKg: o.weightKg, activity: o.activity, goal: o.goal, rate: o.rate,
      targetKg: o.targetKg, metric: o.metric, ...o.goals, created: prev?.created || Date.now(),
    };
    const today = store.weights.find(w => L.sameDay(w.date, new Date()));
    if (today) today.kg = o.weightKg; else store.weights.push({ id: L.uid(), date: Date.now(), kg: o.weightKg });
    await L.save('profile', 'weights');
    const recalc = o.mode === 'recalc';
    ui.ob = null; ui.tab = recalc ? 'settings' : 'today'; render();
    if (recalc) toast('Goals updated');
  },
};

function setResult(s, r) {
  s.result = r;
  s.drafts = (r.items || []).map(it => L.draftFromEstimate(it, s.type === 'photo' ? 'photo' : 'aiText'));
}
function stopCamera(s) {
  if (!s) return;
  s.scanning = false; clearTimeout(s.timer);
  s.stream?.getTracks().forEach(t => t.stop()); s.stream = null;
}

// typing handlers (no full re-render, so the keyboard stays open)
const num = v => { const x = parseFloat(String(v).replace(',', '.')); return Number.isFinite(x) ? x : 0; };
const INP = {
  name(v) { top().draft.name = v; },
  amount(v) { top().draft.amount = Math.max(0, num(v)); },
  base(v, k) { top().draft.base[k] = Math.max(0, num(v)); },
  meal(v) { top().meal = v; },
  date(v) { const t = new Date(v).getTime(); if (t) top().date = t; },
  hint(v) { top().hint = v; },
  itemAmt(v, i) { top().drafts[+i].amount = Math.max(0, num(v)); },
  async goal(v, k) { store.profile[k] = Math.max(0, num(v)); await L.save('profile'); },
  async metric(v, k, el) { store.profile.metric = el.checked; await L.save('profile'); render(); },
  async model(v) { store.settings.model = v; await L.save('settings'); render(); },
  async region(v) { store.settings.region = v.trim(); await L.save('settings'); },
  ob(v, k) {
    const o = ui.ob, x = num(v);
    if (k === 'age') o.age = Math.round(x);
    if (k === 'heightCm') o.heightCm = x;
    if (k === 'weightKg') o.weightKg = x;
    if (k === 'ft' || k === 'in') {
      const tin = Math.round(o.heightCm / 2.54), ft = k === 'ft' ? x : Math.floor(tin / 12), inch = k === 'in' ? x : tin % 12;
      o.heightCm = (ft * 12 + inch) * 2.54;
    }
    if (k === 'lb') o.weightKg = x / 2.20462;
    if (k === 'target') o.targetKg = o.metric ? x : x / 2.20462;
  },
  obMetric(v, k, el) { ui.ob.metric = el.checked; render(); },
  obGoal(v, k) { ui.ob.goals[k] = Math.max(0, num(v)); },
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
    store.profile.weightKg = kg; await L.save('weights', 'profile'); render(); toast('Weight saved');
  },
  async key(form) {
    const v = form.querySelector('#key').value.trim(); if (!v) return;
    store.settings.apiKey = v; await L.save('settings'); render(); toast('Key saved on this iPhone');
  },
};
const FILES = {
  async photo(file) {
    const s = top();
    try { const r = await L.prepareImage(file); s.b64 = r.b64; s.preview = r.preview; s.err = null; } catch (e) { s.err = e.message; }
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
// Re-render when the day changes while the app stays open.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !ui.stack.length && !ui.ob && ui.tab === 'today' && !isToday() && L.sameDay(ui.day, L.addDays(new Date(), -1))) { ui.day = L.startOfDay(new Date()); render(); }
});

(async () => {
  await L.loadAll();
  if (new URLSearchParams(location.search).has('demo') && !store.profile) await seedDemo();
  render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();

// Demo data for testing (?demo in the URL, only when there's no profile yet).
async function seedDemo() {
  store.profile = { sex: 'male', age: 30, heightCm: 175, weightKg: 77.9, activity: 'light', goal: 'lose', rate: 0.5, targetKg: 72, metric: true,
    calorieGoal: 2140, proteinGoal: 156, carbsGoal: 225, fatGoal: 64, waterGoalMl: 2750, created: Date.now() };
  const pick = q => L.searchLocal(q)[0];
  const menu = [['breakfast', 'roti canai', 8], ['breakfast', 'teh tarik', 8], ['lunch', 'chicken rice', 13], ['dinner', 'nasi goreng', 20], ['snack', 'banana', 16]];
  for (let i = 12; i >= 0; i--) {
    const day = L.addDays(L.startOfDay(new Date()), -i);
    for (const [meal, q, h] of menu) {
      if (i === 0 && h > new Date().getHours()) continue;
      const d = pick(q); if (!d) continue;
      if (Math.random() < 0.15) continue;
      store.entries.push({ ...d, id: L.uid(), meal, date: day.getTime() + h * 3600e3 });
    }
    store.water.push({ id: L.uid(), date: day.getTime() + 10 * 3600e3, ml: 500 + Math.round(Math.random() * 6) * 250 });
    if (i % 2 === 0) store.weights.push({ id: L.uid(), date: day.getTime() + 7 * 3600e3, kg: 80.2 - (12 - i) * 0.19 + (Math.random() - 0.5) * 0.3 });
  }
  await L.save(...L.KEYS);
}

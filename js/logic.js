// Plate web: data storage, goal maths, food lookups and the Claude estimate.
// Everything is stored in this browser's IndexedDB on the phone. Nothing is sent
// anywhere except: Open Food Facts (barcode / search text) and, only when you use
// a photo or text estimate, api.anthropic.com with your own key.

import { FOODS } from './fooddb.js?v=3';

// ---------- Storage (IndexedDB, one record per collection) ----------

const DB_NAME = 'plate';
const STORE = 'kv';
let dbp;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function idbGet(key) {
  const d = await db();
  return new Promise((res, rej) => {
    const r = d.transaction(STORE).objectStore(STORE).get(key);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbSet(key, val) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(STORE, 'readwrite');
    t.objectStore(STORE).put(val, key);
    t.oncomplete = () => res();
    t.onerror = () => rej(t.error);
  });
}

export const KEYS = ['profile', 'entries', 'water', 'weights', 'saved', 'settings'];

export const store = {
  profile: null,
  entries: [],   // food log
  water: [],     // {id, date, ml}
  weights: [],   // {id, date, kg}
  saved: [],     // favourite foods (drafts)
  settings: { apiKey: '', model: 'claude-opus-5-5', region: 'Malaysia', spend: 0, count: 0 },
};

export async function loadAll() {
  for (const k of KEYS) {
    const v = await idbGet(k);
    if (v !== undefined) store[k] = k === 'settings' ? { ...store.settings, ...v } : v;
  }
  // Ask Safari to keep this data (Home Screen apps are normally kept anyway).
  try { await navigator.storage?.persist?.(); } catch {}
}
export function save(...keys) {
  return Promise.all(keys.map(k => idbSet(k, JSON.parse(JSON.stringify(store[k])))));
}
export function exportJSON() {
  const o = { app: 'Plate', version: 1, exported: new Date().toISOString() };
  for (const k of KEYS) o[k] = k === 'settings' ? { ...store.settings, apiKey: '' } : store[k];
  return JSON.stringify(o, null, 1);
}
export async function importJSON(text) {
  const o = JSON.parse(text);
  if (o.app !== 'Plate') throw new Error('This is not a Plate backup file.');
  const key = store.settings.apiKey;
  for (const k of KEYS) if (o[k] !== undefined) store[k] = o[k];
  store.settings.apiKey = key; // backups never contain the key
  await save(...KEYS);
}
export async function eraseAll() {
  store.profile = null; store.entries = []; store.water = []; store.weights = []; store.saved = [];
  store.settings = { apiKey: '', model: 'claude-opus-5-5', region: 'Malaysia', spend: 0, count: 0 };
  await save(...KEYS);
}

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));

// ---------- Dates ----------

export const startOfDay = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const sameDay = (a, b) => startOfDay(a).getTime() === startOfDay(b).getTime();
export const dayKey = d => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}`; };
export function lastDays(n, end = new Date()) {
  const s = startOfDay(end);
  return Array.from({ length: n }, (_, i) => addDays(s, i - n + 1));
}

// ---------- Goal maths (Mifflin-St Jeor) ----------

export const ACTIVITY = {
  sedentary: { label: 'Sedentary', detail: 'Desk job, little exercise', m: 1.2 },
  light: { label: 'Lightly active', detail: 'Exercise 1–3 days a week', m: 1.375 },
  moderate: { label: 'Moderately active', detail: 'Exercise 3–5 days a week', m: 1.55 },
  active: { label: 'Very active', detail: 'Hard exercise 6–7 days a week', m: 1.725 },
  veryActive: { label: 'Athlete / physical job', detail: 'Training twice a day or manual labour', m: 1.9 },
};

/// Energy needs.
/// BMR: Katch-McArdle (370 + 21.6 × lean mass) when body fat % is known (more accurate),
/// otherwise Mifflin-St Jeor (10·kg + 6.25·cm − 5·age + 5 male / −161 female).
/// TDEE = BMR × activity, or your measured maintenance when Plate has learned it from your log.
/// Daily target = TDEE ± weekly kg × 7700 kcal / 7.
export function calcGoals({ sex, age, heightCm, weightKg, activity, goal, rate, bodyFat, targetKg, measuredTdee, planMode, targetDate }) {
  const lbm = bodyFat > 3 && bodyFat < 60 ? weightKg * (1 - bodyFat / 100) : null;
  const mifflin = 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
  const bmr = lbm ? 370 + 21.6 * lbm : mifflin;
  const formulaTdee = bmr * ACTIVITY[activity].m;
  const tdee = measuredTdee || formulaTdee;
  // "By date" plans derive the pace from how far the target is and how long you have,
  // so the daily calories follow the target weight. "Pace" plans use the chosen kg/week.
  let r = goal === 'maintain' ? 0 : rate;
  let dateWeeks = null;
  if (goal !== 'maintain' && planMode === 'date' && targetDate && targetKg) {
    dateWeeks = Math.max(1, (targetDate - Date.now()) / (7 * 864e5));
    const rightWay = Math.sign(targetKg - weightKg) === (goal === 'gain' ? 1 : -1);
    r = rightWay ? Math.abs(weightKg - targetKg) / dateWeeks : 0;
  }
  const delta = r * 7700 / 7;
  let target = goal === 'lose' ? tdee - delta : goal === 'gain' ? tdee + delta : tdee;
  const warnings = [];
  const floor = Math.max(sex === 'male' ? 1500 : 1200, Math.round(bmr / 10) * 10);
  if (goal === 'lose' && target < floor) {
    warnings.push(`That pace would put you under ${floor} kcal a day (your resting burn), so the goal was raised to ${floor}. A slower pace keeps more muscle.`);
    target = floor;
  }
  if (goal === 'lose' && r > weightKg * 0.01) warnings.push('Losing more than about 1% of body weight a week is aggressive: expect more hunger and muscle loss.');
  target = Math.round(target / 10) * 10;

  // Protein in grams per kg of a reference weight. When losing, use the target weight
  // (or lean mass), so heavier bodies don't get an inflated number.
  const ref = goal === 'lose' && targetKg && targetKg < weightKg ? targetKg : weightKg;
  const ppk = goal === 'lose' ? 2.0 : goal === 'gain' ? 1.8 : 1.6;
  let protein = Math.round(lbm && goal === 'lose' ? Math.max(lbm * 2.3, ref * 1.6) : ref * ppk);
  protein = Math.min(protein, Math.round(target * 0.35 / 4));
  const fat = Math.round(Math.max(ref * 0.7, target * 0.27 / 9));
  const carbs = Math.max(0, Math.round((target - protein * 4 - fat * 9) / 4));
  const water = Math.max(1500, Math.round(weightKg * 35 / 250) * 250);

  // How long it takes, using the actual daily deficit (after any floor).
  const realRate = Math.abs(tdee - target) * 7 / 7700;
  let weeks = null, eta = null;
  if (goal !== 'maintain' && targetKg && realRate > 0.01 && Math.sign(targetKg - weightKg) === (goal === 'gain' ? 1 : -1)) {
    weeks = Math.abs(weightKg - targetKg) / realRate;
    eta = addDays(new Date(), Math.round(weeks * 7)).getTime();
    // A date plan that wasn't capped by the safety floor arrives on the chosen date
    // (the tiny difference is only the rounding of calories to the nearest 10).
    if (dateWeeks && Math.abs(realRate - r) / r < 0.08) { weeks = dateWeeks; eta = targetDate; }
  }
  return {
    bmr: Math.round(bmr), tdee: Math.round(tdee), formulaTdee: Math.round(formulaTdee), measured: !!measuredTdee,
    formula: lbm ? 'Katch-McArdle (uses your body fat %)' : 'Mifflin-St Jeor',
    calories: target, protein, carbs, fat, water, warnings, weeks, eta, realRate, plannedRate: r,
  };
}

/// Learn your real maintenance from your own data: average logged intake minus the
/// energy in your weight change (trend line through your weigh-ins × 7700 kcal/kg).
export function adaptiveTDEE(entries, weights, days = 28) {
  const end = startOfDay(new Date()), start = addDays(end, -days);
  const tm = dayTotalsMap(entries);
  const intakes = [];
  for (let d = start; d < end; d = addDays(d, 1)) { const t = tm.get(dayKey(d)); if (t && t.cal > 300) intakes.push(t.cal); }
  const ws = weights.filter(w => w.date >= start.getTime()).sort((a, b) => a.date - b.date);
  const need = [];
  if (intakes.length < 10) need.push(`log food on ${10 - intakes.length} more full day${10 - intakes.length === 1 ? '' : 's'}`);
  if (ws.length < 4) need.push(`weigh in ${4 - ws.length} more time${4 - ws.length === 1 ? '' : 's'}`);
  const spanDays = ws.length > 1 ? (ws[ws.length - 1].date - ws[0].date) / 864e5 : 0;
  if (ws.length >= 4 && spanDays < 10) need.push('keep weighing in for at least 10 days');
  if (need.length) return { ok: false, need, days: intakes.length, weighIns: ws.length };
  const xs = ws.map(w => (w.date - ws[0].date) / 864e5), ys = ws.map(w => w.kg);
  const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
  const slope = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0); // kg/day
  const avgIntake = intakes.reduce((a, b) => a + b) / intakes.length;
  const tdee = Math.round((avgIntake - slope * 7700) / 10) * 10;
  return { ok: tdee > 1000 && tdee < 6000, tdee, avgIntake: Math.round(avgIntake), weeklyKg: slope * 7, days: intakes.length, weighIns: ws.length, need: tdee > 1000 && tdee < 6000 ? [] : ['log every meal on the days you log (the numbers look incomplete)'] };
}

/// Smoothed "trend" weight (exponential moving average), so daily water swings don't mislead.
export function trendWeight(weights) {
  const ws = [...weights].sort((a, b) => a.date - b.date);
  let t = null;
  for (const w of ws) t = t === null ? w.kg : t + 0.25 * (w.kg - t);
  return t;
}

// ---------- Food drafts ----------
// A draft stores nutrition per 100 g (unit 'g') or per serving (unit 'serving'),
// so changing the grams from a food scale rescales everything.

export function newDraft(over = {}) {
  return {
    name: '', brand: null, source: 'manual', unit: 'g', amount: 100,
    base: { cal: 0, p: 0, c: 0, f: 0 }, gramsPerServing: null,
    confidence: null, portion: null, note: null, barcode: null, ...over,
  };
}
export function factor(d) { return d.unit === 'g' ? (Number(d.amount) || 0) / 100 : (Number(d.amount) || 0); }
export function totals(d) {
  const k = factor(d);
  return { cal: d.base.cal * k, p: d.base.p * k, c: d.base.c * k, f: d.base.f * k };
}
export function sum(list) {
  return list.reduce((a, e) => { const t = totals(e); return { cal: a.cal + t.cal, p: a.p + t.p, c: a.c + t.c, f: a.f + t.f }; },
    { cal: 0, p: 0, c: 0, f: 0 });
}
/// Switch grams <-> servings keeping the same total.
export function convertUnit(d, unit) {
  if (unit === d.unit || !d.gramsPerServing) return d;
  const g = d.gramsPerServing;
  if (unit === 'serving') {
    d.base = scaleM(d.base, g / 100); d.amount = round1(d.amount / g);
  } else {
    d.base = scaleM(d.base, 100 / g); d.amount = Math.round(d.amount * g);
  }
  d.unit = unit;
  return d;
}
const scaleM = (m, k) => ({ cal: m.cal * k, p: m.p * k, c: m.c * k, f: m.f * k });
const round1 = x => Math.round(x * 10) / 10;

/// An AI estimate gives totals for a weight; store per 100 g so grams edits rescale.
export function draftFromEstimate(it, source) {
  const g = Math.max(1, it.estimated_grams || 0);
  const k = 100 / g;
  return newDraft({
    name: it.name, source, unit: 'g', amount: Math.round(g),
    base: { cal: it.calories * k, p: it.protein_g * k, c: it.carbs_g * k, f: it.fat_g * k },
    confidence: it.confidence, portion: it.portion_description, note: it.note || null,
  });
}

export const SOURCES = {
  manual: { label: 'Manual', icon: '✎', estimate: false },
  database: { label: 'Food list', icon: '☰', estimate: false },
  search: { label: 'Open Food Facts', icon: '⌕', estimate: false },
  barcode: { label: 'Barcode', icon: '▥', estimate: false },
  photo: { label: 'Photo estimate', icon: '◉', estimate: true },
  aiText: { label: 'Text estimate', icon: '✦', estimate: true },
  saved: { label: 'Saved food', icon: '★', estimate: false },
};

export function searchLocal(q) {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  return FOODS.filter(f => terms.every(t => f.name.toLowerCase().includes(t))).map(localDraft);
}
function localDraft(f) {
  const [cal, p, c, fat] = f.m;
  if (f.kind === '100g') {
    return newDraft({
      name: f.name, source: 'database', confidence: 'medium', unit: 'g', base: { cal, p, c, f: fat },
      gramsPerServing: f.g || null, amount: f.g || 100,
      portion: f.label && f.g ? `${f.label} ≈ ${Math.round(f.g)} g` : null,
    });
  }
  return newDraft({
    name: f.name, source: 'database', confidence: 'medium', unit: 'serving', amount: 1, base: { cal, p, c, f: fat },
    gramsPerServing: f.g || null,
    portion: f.label ? `${f.label}, ~${Math.round(f.g)} g. Typical value; varies by recipe.` : null,
  });
}

// ---------- Open Food Facts (free, no key) ----------

const OFF_FIELDS = 'code,product_name,brands,nutriments,serving_size,serving_quantity';

export async function offProduct(code) {
  code = String(code).replace(/\D/g, '');
  if (!code) throw new Error('Enter the numbers under the barcode.');
  let j;
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${OFF_FIELDS}`);
    j = await r.json();
  } catch (e) { throw new Error("Couldn't reach Open Food Facts. Check your internet."); }
  if (j.status !== 1 || !j.product) throw new Error("This barcode isn't in Open Food Facts yet. Enter the label values manually.");
  const d = offDraft(j.product);
  if (!d) throw new Error('Found the product, but it has no calorie data. Enter the label values manually.');
  d.barcode = code; d.source = 'barcode';
  return d;
}

export async function offSearch(q) {
  let products;
  try {
    // Open Food Facts' search service (allows requests from web pages).
    const u = new URL('https://search.openfoodfacts.org/search');
    Object.entries({ q, page_size: 60, fields: OFF_FIELDS }).forEach(([k, v]) => u.searchParams.set(k, v));
    const r = await fetch(u);
    if (!r.ok) throw new Error(r.status);
    products = (await r.json()).hits || [];
  } catch {
    // Fallback: the classic search (rate-limited).
    const u = new URL('https://world.openfoodfacts.org/cgi/search.pl');
    Object.entries({ search_terms: q, search_simple: 1, action: 'process', json: 1, page_size: 25, fields: OFF_FIELDS })
      .forEach(([k, v]) => u.searchParams.set(k, v));
    products = (await (await fetch(u)).json()).products || [];
  }
  return products.map(p => { const d = offDraft(p); if (d) { d.source = 'search'; d.barcode = p.code || null; } return d; })
    .filter(Boolean).slice(0, 25);
}

function offDraft(p) {
  const n = p.nutriments || {};
  const v = k => { const x = parseFloat(n[k]); return Number.isFinite(x) ? x : null; };
  let kcal = v('energy-kcal_100g');
  if (kcal == null && v('energy_100g') != null) kcal = v('energy_100g') / 4.184;
  const name = (p.product_name || '').trim();
  if (kcal == null || !name) return null;
  const b0 = Array.isArray(p.brands) ? p.brands[0] : String(p.brands || '').split(',')[0];
  const brand = (b0 || '').replace(/^[a-z]{2}:/, '').trim() || null;
  const sq = parseFloat(p.serving_quantity);
  const d = newDraft({
    name, brand, unit: 'g', confidence: 'high',
    base: { cal: kcal, p: v('proteins_100g') || 0, c: v('carbohydrates_100g') || 0, f: v('fat_100g') || 0 },
  });
  if (sq > 0) {
    d.gramsPerServing = sq; d.amount = Math.round(sq);
    if (p.serving_size) d.portion = `Label serving: ${p.serving_size}`;
  }
  return d;
}

// ---------- Claude estimate (your own key, straight from the phone) ----------

export const MODELS = {
  'claude-opus-5-5': { label: 'Opus 5.5 (most accurate)', in: 4.0, out: 20.0, fallback: true },
  'claude-sonnet-5-5': { label: 'Sonnet 5.5 (balanced)', in: 2.0, out: 10.0, fallback: true },
  'claude-haiku-5-5': { label: 'Haiku 5.5 (cheapest)', in: 0.10, out: 0.50, fallback: false },
};
/// Typical request: ~1,600 tokens per photo + ~1,400 prompt tokens in, ~2,200 out (careful reasoning + JSON).
export const typicalCost = (id, photos = 1) => {
  const m = MODELS[id] || MODELS['claude-opus-5-5'];
  return (1400 + 1600 * photos) / 1e6 * m.in + 2200 / 1e6 * m.out;
};

const SYSTEM = `You are an expert dietitian estimating the nutrition of a meal for a personal calorie tracker. The user relies on your numbers to reach a weight goal, so accuracy matters more than speed. Work like a professional doing a visual portion assessment.

Method (do this reasoning before answering):
1. Identify every distinct food, drink, sauce and garnish. Split mixed plates into components the user can correct (e.g. rice, curry chicken, fried egg, sambal, cucumber). Name each specifically, including the cooking method (fried, grilled, steamed, in coconut milk, etc.).
2. Find a size reference: a standard dinner plate is ~26 cm across, a side plate ~20 cm, a rice bowl ~11–12 cm, a dinner fork ~19 cm, a tablespoon ~4 cm bowl, an adult hand ~18 cm long, a can 330 ml. If several photos are given they show the same meal from different angles: use the side views to judge height and depth.
3. Estimate each item's dimensions and volume against that reference, then convert to edible grams with a typical density (cooked rice ~0.8 g/ml loosely packed, curries/stews ~1.0 g/ml, leafy salad ~0.1–0.2 g/ml, noodles ~0.6 g/ml). Exclude bones, shells and inedible parts.
4. Use reference nutrition per 100 g for the food as it was most likely prepared (USDA FoodData Central, Malaysian Food Composition Database, or typical restaurant recipes for the cuisine), then scale to the estimated grams.
5. Add the hidden calories explicitly: frying oil absorbed (deep-fried foods often absorb 8–15% of their weight in oil), oil used in stir-fries and gravies, coconut milk, butter, sugar and condensed milk in drinks, dressings. Put the oil/sauce assumption in \`note\`, or list a significant sauce/oil as its own item.
6. Check: calories ≈ 4×protein + 4×carbs + 9×fat (within ~10%). Fix any item that doesn't add up.

Output rules:
- \`portion_description\` states the size assumption in everyday terms, e.g. "about 1 cup cooked rice, ~180 g (mound ~10 cm wide, ~5 cm high)".
- \`confidence\`: "high" only when the food and its amount are both clear (e.g. a whole fruit, a packaged item, a weighed portion); "medium" for a clearly visible portion of a known dish; "low" when the portion is hidden, stacked, in an opaque container or the recipe is unknown.
- \`clarifying_question\`: if ONE short question would change the total by more than ~15% (e.g. "Was the chicken fried with skin on?", "Is the drink sweetened?", "Did you eat all the rice?"), ask it; otherwise use an empty string.
- If the user gives extra context or answers a question, treat it as fact and override what the image suggests.
- If there is no food, return an empty \`items\` array and explain in \`notes\`.`;

const CONF = { type: 'string', enum: ['low', 'medium', 'high'] };
const SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['items', 'meal_summary', 'overall_confidence', 'notes', 'clarifying_question'],
  properties: {
    meal_summary: { type: 'string' }, overall_confidence: CONF, notes: { type: 'string' }, clarifying_question: { type: 'string' },
    items: {
      type: 'array', items: {
        type: 'object', additionalProperties: false,
        required: ['name', 'estimated_grams', 'portion_description', 'calories', 'protein_g', 'carbs_g', 'fat_g', 'confidence', 'note'],
        properties: {
          name: { type: 'string' }, estimated_grams: { type: 'number' }, portion_description: { type: 'string' },
          calories: { type: 'number' }, protein_g: { type: 'number' }, carbs_g: { type: 'number' }, fat_g: { type: 'number' },
          confidence: CONF, note: { type: 'string' },
        },
      },
    },
  },
};

/// images: base64 JPEGs (0–3). text: description or extra context.
/// refine: { previous: <last estimate JSON>, answer: <user's answer / correction> } to improve the last estimate.
export async function estimate({ images = [], text, refine }) {
  const s = store.settings;
  if (!s.apiKey) throw new Error('Add your Anthropic API key in Settings › Photo AI to use photo and text estimates.');
  const model = MODELS[s.model] ? s.model : 'claude-opus-5-5';
  let prompt = images.length
    ? `Estimate the foods in ${images.length > 1 ? `these ${images.length} photos (the same meal from different angles)` : 'this photo'}.`
    : `Estimate the foods in this description: "${text}"`;
  if (images.length && text?.trim()) prompt += `\nContext from the user (treat as fact): ${text.trim()}`;
  if (s.region) prompt += `\nThe user usually eats in: ${s.region}.`;
  const content = images.map(b64 => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } }));
  content.push({ type: 'text', text: prompt });
  const messages = [{ role: 'user', content }];
  if (refine) {
    const { cost, modelUsed, demo, ...prev } = refine.previous;
    messages.push({ role: 'assistant', content: [{ type: 'text', text: JSON.stringify(prev) }] });
    messages.push({ role: 'user', content: [{ type: 'text', text: `More information from the user (treat as fact): ${refine.answer}\nRe-estimate the whole meal with this in mind.` }] });
  }

  const body = {
    model, max_tokens: 16000, system: SYSTEM, messages,
    output_config: { effort: model === 'claude-haiku-5-5' ? 'medium' : 'high', format: { type: 'json_schema', schema: SCHEMA } },
  };
  const headers = {
    'content-type': 'application/json',
    'x-api-key': s.apiKey,
    'anthropic-version': '2026-10-21',
    // Required for calling the API from a web page. The key only lives on this phone.
    'anthropic-dangerous-direct-browser-access': 'true',
  };
  if (MODELS[model].fallback) { body.fallbacks = 'default'; headers['anthropic-beta'] = 'server-side-fallback-2026-07-01'; }

  let r, j;
  try {
    r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers, body: JSON.stringify(body) });
    j = await r.json();
  } catch (e) { throw new Error('Network problem: ' + e.message); }
  if (!r.ok) {
    if (r.status === 401 || r.status === 403) throw new Error('The API key was rejected. Check it in Settings › Photo AI (Anthropic keys start with "sk-ant-").');
    if (r.status === 429) throw new Error('Too many requests right now. Wait a moment and try again.');
    if (r.status === 400 && /credit|billing/i.test(j?.error?.message || '')) throw new Error('Your Anthropic account is out of credit. Top up at console.anthropic.com › Billing.');
    throw new Error(`API error ${r.status}: ${j?.error?.message || 'Unknown error'}`);
  }
  if (j.stop_reason === 'refusal') throw new Error('The model declined to analyse this. Try another photo or log it manually.');
  if (j.stop_reason === 'max_tokens') throw new Error('The response was cut off. Try again.');
  const textBlock = [...(j.content || [])].reverse().find(b => b.type === 'text');
  let parsed;
  try { parsed = JSON.parse(textBlock.text); } catch { throw new Error("Couldn't read the estimate. Try again or log it manually."); }

  const price = MODELS[j.model] || MODELS[model];
  const cost = (j.usage?.input_tokens || 0) / 1e6 * price.in + (j.usage?.output_tokens || 0) / 1e6 * price.out;
  s.spend += cost; s.count += 1; await save('settings');
  return { ...parsed, cost, modelUsed: j.model || model };
}

export function demoEstimate() {
  return new Promise(res => setTimeout(() => res({
    demo: true, cost: 0, modelUsed: 'demo',
    meal_summary: 'Coconut rice plate with fried chicken, egg and sambal', overall_confidence: 'medium',
    clarifying_question: 'Was the chicken skin eaten, or removed?',
    notes: 'DEMO SAMPLE: a built-in example, not a real analysis of your photo. Add an API key in Settings for real estimates.',
    items: [
      { name: 'White rice (coconut rice)', estimated_grams: 180, portion_description: 'About 1 cup cooked, ~180 g', calories: 290, protein_g: 5, carbs_g: 50, fat_g: 7, confidence: 'medium', note: 'Cooked in coconut milk, which adds fat.' },
      { name: 'Fried chicken drumstick', estimated_grams: 110, portion_description: '1 medium drumstick with skin, ~110 g edible', calories: 290, protein_g: 24, carbs_g: 8, fat_g: 18, confidence: 'medium', note: 'Batter and frying oil are estimated.' },
      { name: 'Fried egg', estimated_grams: 50, portion_description: '1 large egg', calories: 90, protein_g: 6, carbs_g: 0, fat_g: 7, confidence: 'high', note: '' },
      { name: 'Sambal', estimated_grams: 30, portion_description: 'About 2 tablespoons', calories: 60, protein_g: 1, carbs_g: 6, fat_g: 4, confidence: 'low', note: 'Oil and sugar content vary a lot.' },
    ],
  }), 1000));
}

/// Downscale a photo to ≤1568 px on the long side and JPEG-encode it (base64, no prefix).
export function prepareImage(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1568 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const dataUrl = c.toDataURL('image/jpeg', 0.8);
      res({ b64: dataUrl.split(',')[1], preview: dataUrl });
    };
    img.onerror = () => rej(new Error("Couldn't open that photo."));
    img.src = url;
  });
}

// ---------- Stats ----------

export function dayTotalsMap(entries) {
  const m = new Map();
  for (const e of entries) {
    const k = dayKey(e.date);
    const t = totals(e), a = m.get(k) || { cal: 0, p: 0, c: 0, f: 0 };
    m.set(k, { cal: a.cal + t.cal, p: a.p + t.p, c: a.c + t.c, f: a.f + t.f });
  }
  return m;
}
export function streak(entries, today = new Date()) {
  const days = new Set(entries.map(e => dayKey(e.date)));
  let d = startOfDay(today);
  if (!days.has(dayKey(d))) d = addDays(d, -1);
  let n = 0;
  while (days.has(dayKey(d))) { n++; d = addDays(d, -1); }
  return n;
}
export function longestStreak(entries) {
  const days = [...new Set(entries.map(e => startOfDay(e.date).getTime()))].sort((a, b) => a - b);
  let best = 0, run = 0, prev = null;
  for (const t of days) {
    run = prev !== null && sameDay(addDays(prev, 1), t) ? run + 1 : 1;
    best = Math.max(best, run); prev = t;
  }
  return best;
}
export function suggestedMeal(d = new Date()) {
  const h = d.getHours();
  return h >= 4 && h < 11 ? 'breakfast' : h >= 11 && h < 15 ? 'lunch' : h >= 17 && h < 22 ? 'dinner' : 'snack';
}

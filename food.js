/* Rebuild — food diary
 * Pure functions over the plain state object, so the same code runs in the browser and under Node.
 *
 * state.food = {
 *   days:  { '2026-12-17': { entries: [Entry] } }
 *   foods: [Food]      the personal food library (everything logged before, plus favourites)
 *   meals: [Meal]      saved meals: several foods logged in one go
 * }
 * Entry: { id, t, meal, kind: 'food' | 'quick' | 'alcohol' | 'water', name, brand, amount, unit: 'g' | 'ml',
 *          servings, foodId, n: Nutrients, missing, ml, abv, units, updatedAt }
 * Food:  { id, name, brand, liquid, per100: Nutrients with nulls for unknown, serving: { size, label } | null,
 *          barcode, fav, uses, lastUsed, updatedAt }
 * Meal:  { id, name, items: [{ foodId, amount }], updatedAt }
 * Nutrients: { kcal, protein, carbs, fat, sat, fibre, sugars, salt }
 * Foods found on Open Food Facts carry source: 'off' and their barcode.
 * Targets live in state.settings.targets.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Food = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const KEYS = ['kcal', 'protein', 'carbs', 'fat', 'sat', 'fibre', 'sugars', 'salt'];
  const LABEL = { kcal: 'Calories', protein: 'Protein', carbs: 'Carbs', fat: 'Fat', sat: 'Saturated fat', fibre: 'Fibre', sugars: 'Sugars', salt: 'Salt' };
  const MEALS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snacks', 'Snacks']];
  const MEAL_NAME = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snacks: 'Snacks' };
  // The user's chosen "glucose-aware" starting targets (spec section 5).
  const DEFAULT_TARGETS = { kcal: 2870, protein: 180, carbs: 300, fat: 105, sat: 30, fibre: 30, sugars: 30, salt: 6, waterMl: 2500, unitsWeek: 14 };
  // Salt: the NHS adult maximum of 6 g a day.

  /* ------------------------------------------------------------ days */
  const pad = n => String(n).padStart(2, '0');
  function dayKey(t) { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function keyToTime(k) { const p = k.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]).getTime(); }
  function addDaysKey(k, n) { const p = k.split('-').map(Number); return dayKey(new Date(p[0], p[1] - 1, p[2] + n).getTime()); }
  // A sensible time for a new entry on day `k`: now if it's today, otherwise the same clock time that day.
  function entryTime(k, now) {
    if (dayKey(now) === k) return now;
    const p = k.split('-').map(Number), d = new Date(now);
    return new Date(p[0], p[1] - 1, p[2], d.getHours(), d.getMinutes()).getTime();
  }
  function guessMeal(t) {
    const h = new Date(t).getHours();
    return h >= 4 && h < 11 ? 'breakfast' : h >= 11 && h < 15 ? 'lunch' : h >= 17 && h < 22 ? 'dinner' : 'snacks';
  }
  // Monday-to-Sunday week containing day `k`, as day keys.
  function weekKeys(k) {
    const dow = (new Date(keyToTime(k)).getDay() + 6) % 7;
    const mon = addDaysKey(k, -dow);
    return [0, 1, 2, 3, 4, 5, 6].map(i => addDaysKey(mon, i));
  }

  /* ------------------------------------------------------------ state */
  function ensure(state) {
    if (!state.food || typeof state.food !== 'object') state.food = {};
    const f = state.food;
    if (!f.days || typeof f.days !== 'object') f.days = {};
    if (!Array.isArray(f.foods)) f.foods = [];
    if (!Array.isArray(f.meals)) f.meals = [];
    state.settings = state.settings || {};
    state.settings.targets = Object.assign({}, DEFAULT_TARGETS, state.settings.targets || {});
    return f;
  }
  function targets(state) { return Object.assign({}, DEFAULT_TARGETS, (state.settings && state.settings.targets) || {}); }
  const newId = (p, now) => p + '_' + now.toString(36) + Math.random().toString(36).slice(2, 7);
  function entriesOn(state, k) { const d = state.food && state.food.days && state.food.days[k]; return d ? d.entries.slice().sort((a, b) => a.t - b.t) : []; }
  // Entries are kept in time order, so a day compares equal however it was built.
  function addEntry(state, k, e) { const d = dayOf(state, k); d.entries.push(e); d.entries.sort((a, b) => a.t - b.t); }
  function dayOf(state, k) { const f = ensure(state); return f.days[k] || (f.days[k] = { entries: [] }); }

  /* ------------------------------------------------------------ nutrients */
  const zero = () => ({ kcal: 0, protein: 0, carbs: 0, fat: 0, sat: 0, fibre: 0, sugars: 0, salt: 0 });
  function add(a, b) { const o = zero(); KEYS.forEach(k => { o[k] = (a[k] || 0) + (b[k] || 0); }); return o; }
  function scale(n, f) { const o = {}; KEYS.forEach(k => { o[k] = n[k] == null ? null : n[k] * f; }); return o; }
  function resolved(n) { const o = zero(); KEYS.forEach(k => { o[k] = (n && n[k]) || 0; }); return o; }
  // The rings' values (calories, protein, carbs, fat) are all known. UK labels often leave out fibre.
  function complete(per100) { return !!per100 && ['kcal', 'protein', 'carbs', 'fat'].every(k => per100[k] != null && per100[k] !== ''); }
  function forAmount(food, amount) { return resolved(scale(food.per100 || {}, amount / 100)); }
  // Clean values typed in a form: blanks stay null (unknown), negatives become 0.
  function cleanNutrients(n) {
    const o = {};
    KEYS.forEach(k => {
      const v = n == null ? null : n[k];
      if (v == null || v === '' || isNaN(+String(v).replace(',', '.'))) o[k] = null;
      else o[k] = Math.max(0, +String(v).replace(',', '.'));
    });
    return o;
  }
  function totals(entries) {
    let t = zero(), water = 0, units = 0;
    entries.forEach(e => {
      if (e.kind === 'water') { water += e.ml || 0; return; }
      t = add(t, e.n || {});
      if (e.kind === 'alcohol') units += e.units || 0;
    });
    return { n: t, water, units, missing: entries.some(e => e.missing) };
  }
  function dayTotals(state, k) { return totals(entriesOn(state, k)); }

  /* ------------------------------------------------------------ alcohol */
  // Units follow the NHS formula (ABV × ml ÷ 1,000) and the NHS "Calculating alcohol units" sizes.
  // Calories come from the NHS "Calories in alcohol" page; sizes it doesn't list are scaled by volume.
  // (Same figures as Health Companion, checked Dec 2026.)
  const unitsOf = (ml, abv) => ml * abv / 1000;
  const PINT5 = 222, WINE175 = 158, DOUBLE50 = 100;
  const DRINKS = [
    { id: 'pint', name: 'Pint of beer, lager or cider', ml: 568, abv: 5, kcal: PINT5, note: 'NHS: up to 222 kcal for a pint of 5% beer.' },
    { id: 'bottle', name: 'Bottle of beer, lager or cider', ml: 330, abv: 5, kcal: Math.round(PINT5 * 330 / 568), note: 'Estimate, scaled from the NHS figure for a pint of 5% beer.' },
    { id: 'wineSmall', name: 'Small glass of wine', ml: 125, abv: 12, kcal: Math.round(WINE175 * 125 / 175), note: 'Estimate, scaled from the NHS figure for a 175 ml glass of 12% wine.' },
    { id: 'wineStandard', name: 'Standard glass of wine', ml: 175, abv: 12, kcal: WINE175, note: 'NHS: up to 158 kcal for a 175 ml glass of 12% wine.' },
    { id: 'wineLarge', name: 'Large glass of wine', ml: 250, abv: 12, kcal: Math.round(WINE175 * 250 / 175), note: 'Estimate, scaled from the NHS figure for a 175 ml glass of 12% wine.' },
    { id: 'spiritSingle', name: 'Single spirit', ml: 25, abv: 40, kcal: Math.round(DOUBLE50 * 25 / 50), note: 'Half the NHS figure for a 50 ml double. Mixer not included.' },
    { id: 'spiritLarge', name: 'Large single spirit', ml: 35, abv: 40, kcal: Math.round(DOUBLE50 * 35 / 50), note: 'Estimate, scaled from the NHS figure for a 50 ml double. Mixer not included.' }
  ];
  // Energy from the alcohol alone: ethanol is 0.789 g/ml and 7 kcal/g. Excludes sugars in the drink or mixer.
  const ethanolKcal = (ml, abv) => ml * abv / 100 * 0.789 * 7;
  function weekUnits(state, k) { return weekKeys(k).reduce((s, d) => s + dayTotals(state, d).units, 0); }

  /* ------------------------------------------------------------ logging */
  function touch(state, k, now) { dayOf(state, k).updatedAt = now; }

  function upsertFood(state, input, now) {
    const f = ensure(state);
    let food = input.id ? f.foods.find(x => x.id === input.id) : null;
    if (!food && input.barcode) food = f.foods.find(x => x.barcode && sameBarcode(x.barcode, input.barcode));
    if (!food) { food = { id: newId('f', now), uses: 0, fav: false, lastUsed: 0 }; if (input.hidden) food.hidden = true; f.foods.push(food); }
    ['name', 'brand', 'liquid', 'barcode', 'source'].forEach(k => { if (input[k] !== undefined) food[k] = input[k]; });
    if (input.per100) food.per100 = cleanNutrients(input.per100);
    if (input.serving !== undefined) food.serving = input.serving && +input.serving.size > 0 ? { size: +input.serving.size, label: String(input.serving.label || '').trim() } : null;
    food.name = String(food.name || 'Food').trim() || 'Food';
    food.brand = String(food.brand || '').trim();
    food.updatedAt = now;
    return food;
  }
  // Open Food Facts drops leading zeros from some codes, so compare without them.
  const sameBarcode = (a, b) => String(a).replace(/^0+/, '') === String(b).replace(/^0+/, '');

  function logFood(state, food, amount, meal, t, now) {
    amount = Math.max(0, +amount || 0);
    const k = dayKey(t), e = {
      id: newId('e', now), t, meal, kind: 'food', name: food.name, brand: food.brand || '', amount, unit: food.liquid ? 'ml' : 'g',
      servings: food.serving && food.serving.size ? amount / food.serving.size : null,
      foodId: food.id, n: forAmount(food, amount), missing: !complete(food.per100), updatedAt: now
    };
    addEntry(state, k, e); touch(state, k, now);
    food.uses = (food.uses || 0) + 1; food.lastUsed = now; food.updatedAt = now; delete food.hidden;
    return e;
  }
  function logQuick(state, input, meal, t, now) {
    const k = dayKey(t), n = cleanNutrients(input);
    const e = { id: newId('e', now), t, meal, kind: 'quick', name: String(input.name || '').trim() || 'Quick add', brand: '', amount: null, unit: null, n: resolved(n), missing: n.kcal == null, updatedAt: now };
    addEntry(state, k, e); touch(state, k, now); return e;
  }
  function logDrink(state, d, count, meal, t, now) {
    const k = dayKey(t), c = Math.max(0.25, +count || 1), ml = d.ml * c;
    const kcal = d.kcal != null ? d.kcal * c : ethanolKcal(ml, d.abv);
    const e = { id: newId('e', now), t, meal, kind: 'alcohol', name: (c === 1 ? '' : fmtNum(c) + ' × ') + d.name, brand: '', amount: ml, unit: 'ml', ml, abv: d.abv, units: unitsOf(ml, d.abv),
      n: Object.assign(zero(), { kcal, carbs: d.carbs != null ? d.carbs * c : 0, sugars: d.sugars != null ? d.sugars * c : 0 }), missing: false, updatedAt: now };
    addEntry(state, k, e); touch(state, k, now); return e;
  }
  function logWater(state, ml, t, now) {
    const k = dayKey(t);
    const e = { id: newId('e', now), t, meal: 'snacks', kind: 'water', name: 'Water', ml: +ml, n: zero(), updatedAt: now };
    addEntry(state, k, e); touch(state, k, now); return e;
  }
  function findEntry(state, id) {
    const days = (state.food && state.food.days) || {};
    for (const k of Object.keys(days)) { const e = days[k].entries.find(x => x.id === id); if (e) return { k, e }; }
    return null;
  }
  // Change amount (food entries are rescaled from their food, or from the logged values), meal or time.
  function updateEntry(state, id, changes, now) {
    const hit = findEntry(state, id); if (!hit) return null;
    const e = hit.e;
    if (changes.amount != null && e.kind === 'food' && +changes.amount >= 0) {
      const food = (state.food.foods || []).find(x => x.id === e.foodId);
      const amt = +changes.amount;
      e.n = food && food.per100 ? forAmount(food, amt) : (e.amount ? resolved(scale(e.n, amt / e.amount)) : e.n);
      e.servings = food && food.serving ? amt / food.serving.size : null;
      e.amount = amt;
    }
    if (changes.n && e.kind === 'quick') e.n = resolved(cleanNutrients(changes.n));
    if (changes.name != null && e.kind === 'quick') e.name = String(changes.name).trim() || 'Quick add';
    if (changes.meal) e.meal = changes.meal;
    e.updatedAt = now;
    if (changes.t != null && dayKey(changes.t) !== hit.k) {
      state.food.days[hit.k].entries = state.food.days[hit.k].entries.filter(x => x.id !== id); touch(state, hit.k, now);
      e.t = changes.t; addEntry(state, dayKey(e.t), e); touch(state, dayKey(e.t), now);
    } else { if (changes.t != null) { e.t = changes.t; state.food.days[hit.k].entries.sort((a, b) => a.t - b.t); } touch(state, hit.k, now); }
    return e;
  }
  function removeEntry(state, id, now) {
    const hit = findEntry(state, id); if (!hit) return false;
    state.food.days[hit.k].entries = state.food.days[hit.k].entries.filter(x => x.id !== id);
    touch(state, hit.k, now);
    state.deleted = (state.deleted || []).concat([{ id, t: now }]);
    return true;
  }
  // Copies entries (e.g. yesterday's breakfast) to `meal` on day `k`, keeping their values and times of day.
  function copyEntries(state, entries, k, meal, now) {
    const made = entries.filter(e => e.kind !== 'water').map((src, i) => {
      const d = new Date(src.t), p = k.split('-').map(Number);
      const e = Object.assign(JSON.parse(JSON.stringify(src)), { id: newId('e', now + i), t: new Date(p[0], p[1] - 1, p[2], d.getHours(), d.getMinutes()).getTime(), meal, updatedAt: now });
      addEntry(state, k, e);
      const food = src.foodId && (state.food.foods || []).find(x => x.id === src.foodId);
      if (food) { food.uses = (food.uses || 0) + 1; food.lastUsed = now; food.updatedAt = now; }
      return e;
    });
    if (made.length) touch(state, k, now);
    return made.length;
  }
  // The most recent earlier day (within two weeks) that has this meal: for "repeat yesterday's breakfast".
  function previousMeal(state, k, meal) {
    for (let i = 1; i <= 14; i++) {
      const d = addDaysKey(k, -i), es = entriesOn(state, d).filter(e => e.meal === meal && e.kind !== 'water');
      if (es.length) return { k: d, entries: es };
    }
    return null;
  }

  /* ------------------------------------------------------------ saved meals */
  // Entries become a meal; entries with no food in the library (quick adds, drinks) get one made from their values.
  function saveMeal(state, name, entries, now) {
    const f = ensure(state);
    const items = entries.filter(e => e.kind !== 'water').map(e => {
      let food = e.foodId && f.foods.find(x => x.id === e.foodId);
      if (!food) {
        const amt = e.amount || 100;
        food = upsertFood(state, { name: e.name, brand: e.brand || '', liquid: e.unit === 'ml', per100: scale(e.n, 100 / amt), serving: null, source: 'meal' }, now);
        if (e.kind === 'alcohol') { food.alcohol = { abv: e.abv }; }
      }
      return { foodId: food.id, amount: e.amount || 100 };
    });
    const meal = { id: newId('m', now), name: String(name || '').trim() || 'Meal', items, updatedAt: now };
    f.meals.push(meal);
    return meal;
  }
  function mealNutrients(state, meal) {
    return meal.items.reduce((t, it) => { const food = state.food.foods.find(x => x.id === it.foodId); return food ? add(t, forAmount(food, it.amount)) : t; }, zero());
  }
  function logMeal(state, meal, mealSlot, t, now) {
    let n = 0;
    meal.items.forEach((it, i) => { const food = state.food.foods.find(x => x.id === it.foodId); if (food) { logFood(state, food, it.amount, mealSlot, t, now + i); n++; } });
    meal.updatedAt = now;
    return n;
  }

  /* ------------------------------------------------------------ library and search */
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  // Favourites, then most used and most recent. With a query, every word must match the name or brand.
  function search(state, q, limit) {
    const foods = (state.food && state.food.foods) || [];
    const words = norm(q).split(' ').filter(Boolean);
    const score = f => (f.fav ? 1e6 : 0) + (f.uses || 0) * 50 + (f.lastUsed || 0) / 1e9;
    return foods.filter(f => !f.hidden && words.every(w => norm(f.name + ' ' + (f.brand || '')).includes(w)))
      .map(f => ({ f, s: score(f) + (words.length && norm(f.name).startsWith(words[0]) ? 5e5 : 0) }))
      .sort((a, b) => b.s - a.s).slice(0, limit || 60).map(x => x.f);
  }
  function recentEntries(state, k, limit) {
    // Distinct foods logged in the last 30 days, newest first.
    const seen = {}, out = [];
    for (let i = 0; i <= 30 && out.length < (limit || 12); i++) {
      entriesOn(state, addDaysKey(k, -i)).reverse().forEach(e => { if (e.kind === 'food' && e.foodId && !seen[e.foodId]) { seen[e.foodId] = 1; out.push(e); } });
    }
    return out.slice(0, limit || 12);
  }

  /* ------------------------------------------------------------ trends */
  // Days ending at `k` (inclusive) that have anything logged other than water.
  function series(state, k, days) {
    const out = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = addDaysKey(k, -i), es = entriesOn(state, d), t = totals(es);
      out.push({ k: d, t: keyToTime(d), logged: es.some(e => e.kind !== 'water'), n: t.n, water: t.water, units: t.units });
    }
    return out;
  }
  function averages(state, k, days) {
    const s = series(state, k, days).filter(d => d.logged);
    if (!s.length) return null;
    const a = zero(); s.forEach(d => KEYS.forEach(x => { a[x] += d.n[x]; }));
    KEYS.forEach(x => { a[x] /= s.length; });
    return { n: a, days: s.length, water: s.reduce((t, d) => t + d.water, 0) / s.length };
  }

  /* ------------------------------------------------------------ calculator */
  // Mifflin-St Jeor, or Katch-McArdle from lean mass when body fat is given; × activity; ± goal.
  const ACTIVITY = [
    { id: 'sedentary', f: 1.2, name: 'Sedentary', note: 'Desk job, little or no exercise' },
    { id: 'light', f: 1.375, name: 'Lightly active', note: 'Light exercise 1–3 days a week' },
    { id: 'moderate', f: 1.55, name: 'Moderately active', note: 'Exercise 3–5 days a week' },
    { id: 'active', f: 1.725, name: 'Very active', note: 'Hard exercise 6–7 days a week' },
    { id: 'veryActive', f: 1.9, name: 'Extremely active', note: 'Physical job plus hard training' }
  ];
  const PRESETS = {
    standard: { name: 'Standard', proteinPerKg: 1.8, fatPercent: 28, note: 'Protein 1.8 g/kg, fat 28% of calories, carbs the rest.' },
    glucose: { name: 'Glucose-aware', proteinPerKg: 1.95, fatPercent: 33, note: 'Protein about 1.95 g/kg, fat about 33% of calories (keep saturated fat under its cap), carbs the rest.' }
  };
  const round = (v, step) => Math.round(v / step) * step;
  function calculate(i) {
    const warnings = [];
    const msj = 10 * i.weight + 6.25 * i.height - 5 * i.age + (i.sex === 'female' ? -161 : 5);
    const bf = +i.bodyFat;
    const katch = bf >= 3 && bf < 70 ? 370 + 21.6 * i.weight * (1 - bf / 100) : null;
    let method = i.method || 'msj';
    if (method !== 'msj' && katch == null) { method = 'msj'; warnings.push('No usable body fat %, so Mifflin-St Jeor was used.'); }
    const resting = method === 'katch' ? katch : method === 'average' ? (msj + katch) / 2 : msj;
    const act = ACTIVITY.find(a => a.id === i.activity) || ACTIVITY[2];
    const maintenance = resting * act.f;
    const adj = i.goal === 'build' ? (i.surplus != null ? +i.surplus : 250) : i.goal === 'lose' ? -(i.deficit != null ? +i.deficit : 400) : 0;
    const kcal = round(maintenance + adj, 10);
    const protein = round(i.weight * i.proteinPerKg, 5);
    const fat = round(kcal * i.fatPercent / 100 / 9, 5);
    const carbsExact = (kcal - protein * 4 - fat * 9) / 4;
    const carbs = Math.max(0, round(carbsExact, 5));
    if (i.proteinPerKg < 1.6 || i.proteinPerKg > 2.2) warnings.push('Protein is outside the usual 1.6–2.2 g/kg range.');
    if (carbsExact < 100) warnings.push('Carbs come out very low. Check the inputs, or lower protein or fat.');
    return { msj, katch, method, resting, factor: act.f, maintenance, adj, kcal, protein, fat, carbs, warnings };
  }

  /* ------------------------------------------------------------ Open Food Facts */
  const OFF_FIELDS = 'code,product_name,product_name_en,generic_name,brands,quantity,serving_size,serving_quantity,nutriments,nutrition_data_per,product_quantity_unit';
  const num = v => (v === '' || v == null || isNaN(+v)) ? null : +v;
  const r1 = v => v == null ? null : Math.round(v * 10) / 10;
  function cleanBrand(b) {
    const first = (Array.isArray(b) ? b[0] : String(b || '').split(',')[0]) || '';
    const t = String(first).replace(/^[a-z]{2}:/, '').replace(/-/g, ' ').trim();
    return t && t === t.toLowerCase() ? t.replace(/\b\w/g, c => c.toUpperCase()) : t;
  }
  // "1 pot (150 g)" -> "pot"; "30 g" -> "serving".
  function servingLabel(text) {
    let t = String(text || '').replace(/\([^)]*\)/g, '').replace(/^\s*(1|one|a)\s+/i, '').trim();
    if (!t || /^[\d.,\s]*(g|gr|grams?|ml|cl|l|oz)?$/i.test(t) || t.length > 20) return 'serving';
    return t.toLowerCase();
  }
  // Turns an Open Food Facts product into a food for the library. Returns null without calories.
  function fromOFF(p) {
    if (!p) return null;
    const n = p.nutriments || {};
    let kcal = num(n['energy-kcal_100g']);
    if (kcal == null && num(n['energy-kj_100g']) != null) kcal = n['energy-kj_100g'] / 4.184;
    if (kcal == null && num(n.energy_100g) != null) kcal = n.energy_100g / 4.184;
    const salt = num(n.salt_100g) != null ? +n.salt_100g : num(n.sodium_100g) != null ? n.sodium_100g * 2.5 : null;
    const per100 = { kcal: kcal == null ? null : Math.round(kcal), protein: r1(num(n.proteins_100g)), carbs: r1(num(n.carbohydrates_100g)), fat: r1(num(n.fat_100g)),
      sat: r1(num(n['saturated-fat_100g'])), fibre: r1(num(n.fiber_100g)), sugars: r1(num(n.sugars_100g)), salt: salt == null ? null : Math.round(salt * 100) / 100 };
    const name = String(p.product_name_en || p.product_name || p.generic_name || '').trim();
    const liquid = p.nutrition_data_per === '100ml' || /^(ml|cl|l)$/i.test(p.product_quantity_unit || '') || /\d\s*(ml|cl|l)\b/i.test(p.quantity || '');
    const sq = num(p.serving_quantity);
    return { name: name || 'Unnamed product', brand: cleanBrand(p.brands), liquid, per100, barcode: String(p.code || ''), source: 'off',
      serving: sq && sq > 0 && sq < 5000 ? { size: Math.round(sq * 10) / 10, label: servingLabel(p.serving_size) } : null,
      quantity: String(p.quantity || '').trim(), hasNutrition: kcal != null };
  }
  // Calories should roughly match 4 kcal per g of protein and carbs, 9 per g of fat (plus a little for fibre
  // and alcohol). Returns the expected kcal when the label's figure is well off, else null.
  function oddCalories(per100) {
    const p = per100 || {};
    if (p.kcal == null || p.protein == null || p.carbs == null || p.fat == null) return null;
    const est = 4 * p.protein + 4 * p.carbs + 9 * p.fat + 2 * (p.fibre || 0);
    if (p.kcal > 900) return Math.round(est);
    return Math.abs(p.kcal - est) > Math.max(30, 0.3 * Math.max(p.kcal, est)) ? Math.round(est) : null;
  }
  // A barcode typed by hand: digits only, a valid EAN-8, UPC-A, EAN-13 or GTIN-14 check digit.
  function checkBarcode(s) {
    const d = String(s || '').replace(/\D/g, '');
    if (![8, 12, 13, 14].includes(d.length)) return null;
    let sum = 0;
    for (let i = d.length - 2, w = 3; i >= 0; i--, w = 4 - w) sum += +d[i] * w;
    return (10 - sum % 10) % 10 === +d[d.length - 1] ? d : null;
  }

  /* ------------------------------------------------------------ for Claude */
  // Plain-text picture of the day for meal suggestions: targets, what's eaten, what's left, usual foods.
  function aiContext(state, k, meal, now) {
    const tg = targets(state), t = dayTotals(state, k), es = entriesOn(state, k).filter(e => e.kind !== 'water');
    const left = x => Math.round(tg[x] - t.n[x]);
    const time = new Date(now).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    const trained = (state.sessions || []).some(s => s && (s.end || s.start) && dayKey(s.end || s.start) === k);
    const usual = ((state.food && state.food.foods) || []).filter(f => !f.hidden && f.per100 && f.per100.kcal != null)
      .sort((a, b) => (b.fav ? 1e6 : 0) + (b.uses || 0) - ((a.fav ? 1e6 : 0) + (a.uses || 0))).slice(0, 30)
      .map(f => { const sv = f.serving, amt = sv ? sv.size : 100, n = forAmount(f, amt), u = f.liquid ? 'ml' : 'g';
        return `- ${f.name}${f.brand ? ' (' + f.brand + ')' : ''}: ${sv ? `1 ${sv.label || 'serving'} = ${fmtNum(amt)} ${u}` : `100 ${u}`}, ${Math.round(n.kcal)} kcal, P ${g(n.protein)} g, C ${g(n.carbs)} g, F ${g(n.fat)} g`; });
    const notes = String((state.settings && state.settings.foodNotes) || '').trim();
    return `It is ${time} on ${new Date(keyToTime(k)).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}. The next meal is ${MEAL_NAME[meal] ? MEAL_NAME[meal].toLowerCase() : 'a snack'}.${trained ? ' They did a gym session today.' : ''}
Daily targets: ${tg.kcal} kcal, protein at least ${tg.protein} g, carbs ${tg.carbs} g, fat ${tg.fat} g, saturated fat at most ${tg.sat} g, fibre at least ${tg.fibre} g, sugars at most ${tg.sugars} g, salt at most ${tg.salt} g.
Eaten so far today: ${Math.round(t.n.kcal)} kcal, protein ${g(t.n.protein)} g, carbs ${g(t.n.carbs)} g, fat ${g(t.n.fat)} g, saturated fat ${g(t.n.sat)} g, fibre ${g(t.n.fibre)} g, sugars ${g(t.n.sugars)} g, salt ${g(t.n.salt)} g.
Left today: ${left('kcal')} kcal, protein ${left('protein')} g, carbs ${left('carbs')} g, fat ${left('fat')} g, saturated fat ${left('sat')} g, sugars ${left('sugars')} g, salt ${fmtNum(tg.salt - t.n.salt)} g.
${es.length ? 'Logged today:\n' + es.map(e => `- ${MEAL_NAME[e.meal] || ''}: ${e.name}${e.amount ? ', ' + g(e.amount) + ' ' + (e.unit || '') : ''} (${Math.round(e.n.kcal)} kcal)`).join('\n') : 'Nothing logged yet today.'}
${usual.length ? 'Foods they often eat:\n' + usual.join('\n') : ''}${notes ? '\nAbout them: ' + notes : ''}`;
  }

  /* ------------------------------------------------------------ text */
  function fmtNum(v) { return (Math.round(v * 10) / 10).toString(); }
  function g(v) { v = v || 0; return v < 10 ? (Math.round(v * 10) / 10).toString() : Math.round(v).toString(); }
  function summaryText(state, days, now) {
    const k = dayKey(now), s = series(state, k, days).filter(d => d.logged || d.water);
    if (!s.length) return '';
    const tg = targets(state);
    return `\n\nFood (last ${days} days; targets ${tg.kcal} kcal, protein ${tg.protein} g, carbs ${tg.carbs} g, fat ${tg.fat} g, saturated fat under ${tg.sat} g, fibre ${tg.fibre} g+, sugars under ${tg.sugars} g, salt under ${tg.salt} g):\n` +
      s.map(d => `${new Date(d.t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}: ${Math.round(d.n.kcal)} kcal, P ${g(d.n.protein)} g, C ${g(d.n.carbs)} g, F ${g(d.n.fat)} g, sat ${g(d.n.sat)} g, fibre ${g(d.n.fibre)} g, sugars ${g(d.n.sugars)} g, salt ${g(d.n.salt)} g, water ${fmtNum(d.water / 1000)} L${d.units ? ', alcohol ' + fmtNum(d.units) + ' units' : ''}`).join('\n');
  }
  function csv(state) {
    const head = ['Date', 'Time', 'Meal', 'Food', 'Brand', 'Amount', 'Unit', 'kcal', 'Protein g', 'Carbs g', 'Fat g', 'Saturated fat g', 'Fibre g', 'Sugars g', 'Salt g', 'Water ml', 'Alcohol units'];
    const q = s => { s = String(s == null ? '' : s); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const r1 = v => v == null ? '' : Math.round(v * 100) / 100;
    const rows = [];
    Object.keys((state.food && state.food.days) || {}).sort().forEach(k => entriesOn(state, k).forEach(e => {
      const d = new Date(e.t);
      rows.push([d.toLocaleDateString('en-GB'), d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), MEAL_NAME[e.meal] || '', e.name, e.brand || '',
        e.kind === 'water' ? e.ml : r1(e.amount), e.kind === 'water' ? 'ml' : (e.unit || ''), r1(e.n.kcal), r1(e.n.protein), r1(e.n.carbs), r1(e.n.fat), r1(e.n.sat), r1(e.n.fibre), r1(e.n.sugars), r1(e.n.salt),
        e.kind === 'water' ? e.ml : '', e.kind === 'alcohol' ? r1(e.units) : '']);
    }));
    return [head].concat(rows).map(r => r.map(q).join(',')).join('\r\n') + '\r\n';
  }

  return {
    KEYS, LABEL, MEALS, MEAL_NAME, DEFAULT_TARGETS, DRINKS, ACTIVITY, PRESETS,
    dayKey, keyToTime, addDaysKey, entryTime, guessMeal, weekKeys,
    ensure, targets, entriesOn, zero, add, scale, resolved, complete, forAmount, cleanNutrients, totals, dayTotals,
    unitsOf, ethanolKcal, weekUnits,
    upsertFood, sameBarcode, logFood, logQuick, logDrink, logWater, findEntry, updateEntry, removeEntry, copyEntries, previousMeal,
    saveMeal, mealNutrients, logMeal, norm, search, recentEntries, series, averages, calculate, fmtNum, g, summaryText, csv,
    OFF_FIELDS, fromOFF, servingLabel, cleanBrand, checkBarcode, oddCalories, aiContext
  };
});

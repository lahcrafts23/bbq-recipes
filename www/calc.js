// Sums only: scaling and the rub container calculator. No screen code in here.
(function (root) {
  'use strict';
  const FRACTIONS = [[0, ''], [.125, '⅛'], [.25, '¼'], [1 / 3, '⅓'], [.5, '½'], [2 / 3, '⅔'], [.75, '¾'], [1, '']];
  const SPOON = {tsp: 5, teaspoon: 5, teaspoons: 5, tbsp: 15, tablespoon: 15, tablespoons: 15, tbs: 15};
  const unitOf = u => String(u || '').trim().toLowerCase().replace(/\.$/, '');

  // 1.52 -> "1½". Tiny amounts never round away to nothing.
  function fraction(n) {
    if (n >= 10) return String(Math.round(n));
    let whole = Math.floor(n), rest = n - whole;
    const best = FRACTIONS.reduce((a, b) => Math.abs(b[0] - rest) < Math.abs(a[0] - rest) ? b : a);
    if (best[0] === 1) whole++;
    const s = (whole || '') + best[1];
    return s || '⅛';
  }
  function grams(g) {
    if (g >= 1000) return +(g / 1000).toFixed(2) + ' kg';
    if (g < 10) return +Math.max(.1, g).toFixed(1) + ' g';
    return Math.round(g) + ' g';
  }
  function millilitres(ml) {
    if (ml >= 1000) return +(ml / 1000).toFixed(2) + ' L';
    return Math.round(ml) + ' ml';
  }
  // A volume in the biggest spoon that suits it.
  function spoons(ml) {
    if (ml < .5) return 'a pinch';
    if (ml >= 14) return fraction(ml / 15) + ' tbsp';
    return fraction(ml / 5) + ' tsp';
  }
  // Text for one ingredient's amount, scaled by k.
  function amount(i, k) {
    const u = unitOf(i.unit), a = i.amount ? i.amount * k : null, g = i.grams ? i.grams * k : null;
    if (a == null) return g ? grams(g) : '';
    if (u === 'g') return grams(a);
    if (u === 'kg') return grams(a * 1000);
    if (u === 'ml' || u === 'l') {
      const ml = u === 'l' ? a * 1000 : a;
      if (ml < 10) return g ? `${grams(g)} (${spoons(ml)})` : spoons(ml);
      return ml <= 90 ? `${millilitres(ml)} (${spoons(ml)})` : millilitres(ml);
    }
    const text = SPOON[u] ? spoons(a * SPOON[u]) : fraction(a) + (u && u !== 'whole' ? ' ' + i.unit : '');
    return g ? `${grams(g)} (${text})` : text;
  }

  const CUP = 250;
  function volumeMl(i) {
    const u = unitOf(i.unit);
    if (!i.amount) return null;
    if (SPOON[u]) return i.amount * SPOON[u];
    if (u === 'cup' || u === 'cups') return i.amount * CUP;
    if (u === 'ml') return i.amount;
    if (u === 'l') return i.amount * 1000;
    return null;
  }
  // The dry mix in a recipe: each part's weight and the room it takes up.
  function rubParts(r) {
    const all = (r.ingredients || []).filter(i => !i.main);
    const isRub = i => /rub|season|spice|dry/i.test(i.group || '');
    const pool = r.type === 'Rubs' ? all : all.filter(isRub);
    const parts = [], left = [];
    for (const i of pool) {
      const vol = volumeMl(i), u = unitOf(i.unit);
      let g = i.grams || (u === 'g' ? i.amount : u === 'kg' ? i.amount * 1000 : null), d = i.gPerMl;
      if (!d && g && vol) d = g / vol;
      if (!g && d && vol) g = d * vol;
      if (g && d) parts.push({item: i.item, grams: g, density: d}); else left.push(i.item);
    }
    return parts.length > 1 ? {parts, left, ml: parts.reduce((s, p) => s + p.grams / p.density, 0)} : null;
  }
  // How much of each part fills a container of `ml`.
  function fill(rub, ml) {
    const k = ml / rub.ml;
    return {k, total: rub.parts.reduce((s, p) => s + p.grams, 0) * k, parts: rub.parts.map(p => ({item: p.item, grams: p.grams * k, ml: p.grams / p.density * k}))};
  }
  // Start time (ms) of every step. `gaps` is minutes from starting each step to starting the next;
  // the last one runs to eating. Normally counted back from `eat`, with `spare` minutes up the sleeve.
  // Once the cook says a step has started, everything is counted from that instead.
  function schedule(gaps, eat, spare, began) {
    const before = []; let total = 0;
    for (const g of gaps) { before.push(total); total += g; }
    const first = began ? began.at - before[began.step] * 60000 : eat - (spare + total) * 60000;
    return {starts: before.map(b => first + b * 60000), ready: first + total * 60000, total};
  }
  const api = {schedule, fraction, grams, millilitres, spoons, amount, rubParts, fill};
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Calc = api;
})(typeof self !== 'undefined' ? self : this);

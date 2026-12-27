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
  // Spices, salt and sugar are weighed, even where the recipe measured them in ml. Liquids stay in ml.
  const LIQUID = /\b(syrup|honey|water|oil|vinegar|juice|sauce|milk|cream|stock|broth|beer|lager|wine|bourbon|whisky|rum|molasses|treacle|butter|ghee|yoghurt|extract|essence|mayonnaise|ketchup|paste)\b/i;
  const dry = i => !!i.gPerMl && !LIQUID.test(i.item.replace(/\(.*?\)|,.*/g, ''));
  // Text for one ingredient's amount, scaled by k.
  function amount(i, k) {
    const u = unitOf(i.unit), a = i.amount ? i.amount * k : null, g = i.grams ? i.grams * k : null;
    if (a == null) return g ? grams(g) : '';
    if (u === 'g') return grams(a);
    if (u === 'kg') return grams(a * 1000);
    if (u === 'ml' || u === 'l') {
      const ml = u === 'l' ? a * 1000 : a;
      if (dry(i)) return grams(g || ml * i.gPerMl) + (ml <= 90 ? ` (${spoons(ml)})` : '');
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
  // Claude's answer about a change, out of whatever was copied: the whole reply or just the block at the end.
  function readAnswer(text) {
    const t = String(text || ''), tries = [...t.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)].map(m => m[1]).reverse();
    const at = t.search(/\{\s*["“]bbq["”]/); if (at >= 0) tries.push(t.slice(at, t.lastIndexOf('}') + 1));
    for (const s of tries) for (const v of [s, s.replace(/[“”]/g, '"')]) {
      try { const d = JSON.parse(v); if (d && d.bbq === 1 && ['yes', 'partly', 'no'].includes(d.works)) return d; } catch {}
    }
    return null;
  }
  const pos = v => typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;
  const words = v => typeof v === 'string' ? v.trim() : '';
  // Works a change into a copy of the ingredients. The answer's amounts are for the size asked about (k times the
  // recipe), so they are divided back. Also lists what is different, with the before and after.
  function change(ingredients, answer, k) {
    const list = ingredients.map(i => ({...i})), diff = [], gone = new Set(), added = [];
    for (const c of Array.isArray(answer.changes) ? answer.changes : []) {
      if (!c || typeof c !== 'object') continue;
      const old = Number.isInteger(c.n) ? ingredients[c.n - 1] : null, why = words(c.why), item = words(c.item);
      if (c.do === 'remove' && old) { gone.add(c.n - 1); diff.push({kind: 'remove', item: old.item, before: old, why}); continue; }
      if (c.do === 'add' && item) {
        const i = {item, amount: pos(c.amount) && c.amount / k, unit: words(c.unit), original: '', grams: pos(c.grams) && c.grams / k, gPerMl: pos(c.gPerMl), group: words(c.group), main: false};
        added.push(i); diff.push({kind: 'add', item, after: i, why}); continue;
      }
      if (c.do !== 'change' || !old) continue;
      const amt = pos(c.amount), unit = amt ? words(c.unit) : old.unit, swap = item && item !== old.item;
      const same = unitOf(unit) === unitOf(old.unit), amount = amt ? amt / k : old.amount;
      const grams = pos(c.grams) ? c.grams / k : !swap && same && old.grams && old.amount && amount ? old.grams * amount / old.amount : null;
      const i = {...old, item: item || old.item, amount, unit, grams, gPerMl: pos(c.gPerMl) || (swap ? null : old.gPerMl), original: ''};
      const by = !swap && same && old.amount && amount ? amount - old.amount : 0;
      list[c.n - 1] = i;
      diff.push({kind: 'change', item: i.item, was: swap ? old.item : '', before: old, after: i, why,
        by: Math.abs(by) > 1e-6 ? {more: by > 0, amount: Math.abs(by), unit, grams: grams && old.grams ? Math.abs(grams - old.grams) : null} : null});
    }
    const out = list.filter((_, n) => !gone.has(n));
    for (const i of added) {       // next to the others in its group, so the list does not repeat a heading
      const last = out.findLastIndex(x => (x.group || '').toLowerCase() === i.group.toLowerCase());
      if (last >= 0) { i.group = out[last].group; out.splice(last + 1, 0, i); } else out.push(i);
    }
    return {ingredients: out, diff};
  }
  // Which section a recipe belongs in, from its name, type and method. Only a first guess: people can move it.
  const SECTIONS = [['charcoal', 'Charcoal BBQ'], ['gas', 'Normal BBQ'], ['oven', 'Oven'], ['dinner', 'Everyday dinners'], ['slow', 'Slow cooker'], ['baking', 'Baking and sweets'], ['drinks', 'Drinks and preserves']];
  function section(r) {
    const name = r.name.toLowerCase(), t = (name + ' ' + (r.steps || []).join(' ').toLowerCase())
      .replace(/smoked (paprika|salmon|fish|chicken|bacon|ham|salt|cheese|garlic)|smok(e|ing) (point|hot)|(until( it)?( is)?|just|starts?|begins?)( to)? smok(es?|ing)\b(?! (for|until|at|the|it)\b)/g, ' ')
      .replace(/(bbq|barbecue) (sauce|rub|seasoning)|leftover \w+|bak(ing|ed) (powder|soda|tray|paper|sheet|dish|beans)/g, ' ').replace(/(under|oven) (the |a )?(hot )?grill/g, ' oven ');
    if (/\b(wine|beer|cider|punch|cordial|lemonade|drinks?|smoothie|cocktail|liqueur|kombucha|jam|jelly|chutney|pickles?|pickled|relish|preserves?|marmalade)\b/.test(name) && r.type === 'Other') return 'drinks';
    if (r.type === 'Bread and sweets') return 'baking';
    if (/\b(slow cooker|crock ?pot|pressure cooker|instant pot)\b/.test(t)) return 'slow';
    if (r.type === 'Rubs' || r.type === 'Sauces and marinades' || /\b(charcoal|coals|smok(er|e|ed|ing)|kamado|rotisserie|briquettes?|indirect|low and slow|(in|to) the cooker)\b/.test(t)) return 'charcoal';
    if (/\b(oven|bak(e|ed|ing))\b/.test(t)) return 'oven';
    if (/\b(barbecue|bbq|grill(ed|ing)?|hot ?plate)\b/.test(t)) return 'gas';
    return 'dinner';
  }
  const api = {SECTIONS, section, readAnswer, change, schedule, fraction, grams, millilitres, spoons, amount, rubParts, fill};
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Calc = api;
})(typeof self !== 'undefined' ? self : this);

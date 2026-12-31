// The sums behind the shopping list, "what can I make", the whole-meal plan, the charcoal guide and the
// temperature chart. No screen code in here.
(function (root) {
  'use strict';
  const Calc = root.Calc || require('./calc.js');
  const SPOON = {tsp: 5, tbsp: 15, cup: 250, cups: 250};

  /* ---------- names ---------- */
  // "salt (Himalayan pink preferred), to taste" -> "salt"
  function plainName(item) {
    let t = String(item || '').replace(/\([^)]*\)?/g, ' ').split(/[,;]| - /)[0].replace(/\s+/g, ' ').trim();
    t = t.replace(/^(your )?favourite /i, '').replace(/ of your choice$/i, '').replace(/^(good quality|real|pure) /i, '');
    if (/^((himalayan|pink|sea|kosher|fine|coarse|table|flaky|rock) )*salt( flakes)?$/i.test(t)) return 'salt';
    if (/^((coarse|coarsely|finely|fine|freshly|cracked|ground|black) )*pepper$/i.test(t)) return 'black pepper';
    if (/^(msg|monosodium glutamate)$/i.test(t)) return 'MSG';
    return t.replace(/\bbbq sauce\b/i, 'barbecue sauce');
  }
  // The same thing however it was written: "Fresh lemons" and "lemon" match, "lemon juice" does not.
  function keyOf(item) {
    let t = plainName(item).toLowerCase().replace(/^((fresh|large|medium|small|whole) )+(?=\w)/, '').replace(/[^a-z0-9 #&/-]/g, '');
    if (/^garlic( cloves?)?$/.test(t)) return 'garlic';
    return t.replace(/oes$/, 'o').replace(/([^su])s$/, '$1');
  }
  const NOTHING_TO_BUY = /^((hot|cold|ice cold|plain|boiling|lukewarm|warm) )*(water|ice)\b|^dry rub$|^mushroom liquid|^liquid strained/i;
  const GEAR = /\b(wood|charcoal|briquettes?|foil|tray|skewers?|toothpicks?|string|twine|spray bottle|chunks?)\b/i;
  const AISLES = ['Meat and fish', 'Fruit and veg', 'Fridge and freezer', 'Herbs, spices and rubs', 'Pantry', 'BBQ gear', 'Other things'];
  function aisle(name, main) {
    const t = name.toLowerCase();
    if (GEAR.test(t)) return 'BBQ gear';
    if (/\b(stock|broth|soup|sauce|oil|vinegar|syrup|honey|sugar|flour|yeast|glaze)\b/.test(t)) return 'Pantry';
    if (/\b(rubs?|powder|paprika|cumin|cinnamon|nutmeg|cardamom|cloves|masala|five spice|five-spice|spice|dried|ground|seeds?|salt|pepper|peppercorns|msg|glutamate|chilli flakes|bay lea(f|ves)|seasoning|allspice|marjoram|oregano)\b/.test(t) && !/^garlic cloves?$|baking powder|cocoa/.test(t)) return 'Herbs, spices and rubs';
    if (/\b(milk|cream|butter|cheese|cheddar|mozzarella|feta|halloumi|parmesan|yoghurt|yogurt|eggs?|egg white|pastry|ghee|margarine)\b/.test(t) && !/peanut|coconut/.test(t)) return 'Fridge and freezer';
    if (main || /\b(beef|pork|lamb|chicken|bacon|ham|mince|steak|brisket|ribs?|sausages?|prawns?|fish|salmon|fat|tallow|turkey)\b/.test(t)) return 'Meat and fish';
    if (/\b(onions?|garlic|ginger|lemons?|limes?|oranges?|lettuce|tomato(es)?|cucumber|carrots?|mushrooms?|capsicums?|chill(i|ies)|peppers|parsley|coriander|mint|thyme|rosemary|basil|shallots?|herbs?|potato(es)?|cherries|strawberries|plums?|pineapple|apples?|avocados?|celery|bananas?|salad|cabbage|corn|peas|beans|broccoli|spinach|kumara|pumpkin|zucchini|courgettes?)\b/.test(t) && !/juice|canned|crushed|glac/.test(t)) return 'Fruit and veg';
    return null;
  }

  /* ---------- shopping list ---------- */
  const unitName = u => u.replace(/\(.*?\)/g, '').replace(/\b(whole|small|medium|large|decent)s?\b/g, '').replace(/\s+/g, ' ').trim().replace(/leaves$/, 'leaf').replace(/(ch|sh)es$/, '$1').replace(/([^s])s$/, '$1');
  const plural = u => /leaf$/.test(u) ? u.replace(/leaf$/, 'leaves') : /(ch|sh)$/.test(u) ? u + 'es' : /^[a-z ]*[a-rt-z]$/.test(u) ? u + 's' : u;
  // One ingredient, at the size being made, as something to buy. Null for water and the like.
  function toBuy(i, k) {
    const name = plainName(i.item); if (!name || NOTHING_TO_BUY.test(name)) return null;
    const u = String(i.unit || '').toLowerCase().replace(/\.$/, ''), a = i.amount ? i.amount * k : 0, g = i.grams ? i.grams * k : 0, out = {name, key: keyOf(i.item), aisle: aisle(name, i.main) || 'Pantry'};
    if (u === 'g' || u === 'kg') out.g = a * (u === 'kg' ? 1000 : 1);
    else if (u === 'ml' || u === 'l' || SPOON[u]) { const ml = a * (u === 'l' ? 1000 : u === 'ml' ? 1 : SPOON[u]); if (g && Calc.dry(i)) out.g = g; else if (ml) out.ml = ml; }
    else if (g && i.main) out.g = g;
    else if (a) { out.n = a; out.unit = unitName(u);
      const fruit = /^(lemon|lime|orange)$/.exec(out.unit); if (fruit && out.key !== out.unit) { out.name = out.key = fruit[1]; out.aisle = 'Fruit and veg'; }      // the juice of 1 lemon: buy a lemon
      if (out.unit && keyOf(name).split(' ').includes(out.unit)) out.unit = '';
      if (out.key === 'garlic') { out.unit = 'clove'; out.name = 'garlic'; } }
    else if (g) out.g = g;
    return out;
  }
  // Adds things to a list, joining any that are already there. Ticked-off and hand-written lines are left alone.
  function addTo(list, things, from, newId) {
    const out = list.map(x => ({...x}));
    for (const t of things.filter(Boolean)) {
      const same = out.find(x => !x.done && !x.text && x.key === t.key && (!t.n || !x.n || x.unit === t.unit));
      const own = from ? {name: from, g: t.g || 0, ml: t.ml || 0, n: t.n || 0, unit: t.unit || ''} : null;
      if (!same) { out.push({id: newId(), ...t, from: from ? [from] : [], parts: own ? [own] : [], done: false}); continue; }
      if (own) { const l = (same.parts || []).map(p => ({...p})), was = l.find(p => p.name === from); if (was) { for (const f of ['g', 'ml', 'n']) was[f] += own[f]; was.unit ||= own.unit; } else if (l.length || !same.from.length) l.push(own); same.parts = l; }
      for (const f of ['g', 'ml', 'n']) if (t[f]) same[f] = (same[f] || 0) + t[f];
      if (t.n) same.unit = t.unit;
      if (from && !same.from.includes(from)) same.from = [...same.from, from];
    }
    return out;
  }
  // 3 onion -> 3 onions, only for things that are counted
  const many = x => x.n > 1 && !x.unit && !x.g && !x.ml && x.aisle === 'Fruit and veg' && /[a-rt-z]$/i.test(x.name) ? x.name.replace(/(tomat|potat)o$/i, '$1oe').replace(/chilli$/i, 'chillie') + 's' : x.name;
  function line(x) {
    if (x.text) return x.text;
    const n = x.n && (x.unit ? Calc.fraction(x.n) + ' ' + (x.n > 1 ? plural(x.unit) : x.unit) : String(Math.ceil(x.n - .01)));
    return [[x.g && Calc.grams(x.g), x.ml && (x.ml < 60 ? Calc.spoons(x.ml) : Calc.millilitres(x.ml)), n].filter(Boolean).join(' + '), many(x)].filter(Boolean).join(' ');
  }

  /* ---------- what can I make ---------- */
  const words = s => keyOf(s).split(/[ /-]+/).filter(w => w && !/^(and|or|the|of|with|in)$/.test(w)), one = w => w.replace(/oes$/, 'o').replace(/ies$/, 'y').replace(/([^su])s$/, '$1');
  const PART = /^(juice|zest|clove|leave|leaf|sprig|fillet|slice)$/;      // lemon juice can come from a lemon
  function covers(have, i) {
    const h = words(have).map(one), w = words(i.item).map(one); if (!h.length || !w.length) return false;
    while (w.length > 1 && PART.test(w[w.length - 1])) w.pop();
    return h.every(x => w.includes(x)) && (!!i.main || h.includes(w[w.length - 1]));
  }
  const BASIC = /^(salt|black pepper|white pepper|.*\boil|.*\bsugar)$/;
  function match(r, have, basics) {
    const seen = new Set(), missing = []; let got = 0, meat = true;
    for (const i of r.ingredients) {
      const name = plainName(i.item), key = keyOf(i.item);
      if (!name || seen.has(key) || NOTHING_TO_BUY.test(name) || GEAR.test(name) || /\boptional\b/i.test(i.item) || /^MSG \(added/.test(i.item)) continue;
      seen.add(key);
      if (have.some(x => covers(x, i))) got++;
      else if (!(basics && BASIC.test(name.toLowerCase()))) { missing.push(i); if (i.main) meat = false; }
    }
    return {got, missing, meat};
  }

  /* ---------- what a step uses ---------- */
  // The ingredients named in a step, so their amounts can be shown beside it. When two share a last word (garlic powder and
  // onion powder), that word alone is not enough. The meat is left out, as it is in nearly every step. "Mix the rub" means everything under Rub.
  const bare = t => String(t || '').toLowerCase().replace(/[^a-z\u00c0-\u024f' -]/g, ' ').split(/[ -]+/).filter(Boolean).map(one);
  const ENDS = /^(powder|flake|seed|leave|leaf|clove|juice|zest|sprig|fillet|slice|chunk|piece|ground|dried|fresh|extra|optional|each|more|taste)$/, MIXES = /\b(?:mix|combine|whisk|stir|blend|make|add all|put all|shake(?! off| the))\b([^.;:\d]{0,45})/gi;
  function uses(list, step, earlier = []) {
    step = String(step || '').replace(/\bbaking (?=dish|tray|paper|sheet|tin|pan)|\bginger beer\b|\b(?:in)?to the [a-z]+ mixture\b/gi, '').replace(/\b(lets?|so|helps?) (that )?(the )?(rub|marinade|sauce|flavours?)\b[^.]*/gi, ' ');
    const w = bare(step), has = x => w.includes(x), names = list.map(i => { const t = plainName(i.item).split(/ (?:to|for|from|or|plus|with|in|at|cut|such) /)[0]; return bare(t); });
    const ending = names.map(n => n.at(-1)), out = [];
    list.forEach((i, n) => {
      const x = names[n], last = ending[n]; if (!last || i.main || NOTHING_TO_BUY.test(plainName(i.item))) return;
      const shared = ending.some((e, m) => e === last && names[m].join(' ') !== x.join(' ')), before = x.at(-2);
      if (ENDS.test(last) ? before && has(before) && (has(last) || !names.some((y, m) => m !== n && y.includes(before))) : has(last) && (!shared || before && has(before))) out.push(i);
    });
    for (const g of new Set(list.map(i => i.group).filter(Boolean))) {
      const word = bare(g).filter(x => !/^(the|for|and|dry|wet|homemade|optional|bbq|to|serve)$/.test(x)).at(-1);
      if (word && (new Set(out.map(i => names[list.indexOf(i)].join(' '))).size < 2 || new RegExp(`\\ball (?:of )?the ${word}\\w* ingredients`, 'i').test(step)) && [...step.matchAll(MIXES)].some(([, after]) => bare(after.split(/ (?:to|into|with|in|over|on) /)[0]).includes(word))) for (const i of list) if (i.group === g && !i.main && !out.includes(i)) out.push(i);
    }
    // "milk chocolate" is not also the milk
    const at = i => list.indexOf(i), SIZE = /\b(?:large|small|medium|big) /g, full = i => names[at(i)].join(' ').replace(SIZE, ''), text = ` ${w.join(' ')} `;
    let kept = out.filter(i => !out.some(o => o !== i && full(o) !== full(i) && ` ${full(o)} `.includes(` ${full(i)} `) && w.filter(x => x === ending[at(i)]).length <= 1 && text.includes(` ${full(o)} `)));
    // The same thing can be in the recipe twice, such as sugar in the batter and in the sauce. Work out which one this step means:
    // by the amount written in it, then by what else is in the step, then by the part it names.
    const amounts = [...step.replace(/[½¼¾⅓⅔]/g, (c, p, all) => (/\d/.test(all[p - 1] || '') ? '' : '0') + ({'½': '.5', '¼': '.25', '¾': '.75', '⅓': '.333', '⅔': '.667'})[c]).matchAll(/(\d+(?:\.\d+)?)\s*([a-z]*)/gi)].map(m => [+m[1], one(m[2].toLowerCase()).replace(/^tablespoon$/, 'tbsp').replace(/^teaspoon$/, 'tsp').replace(/^gram$/, 'g')]);
    const said = i => i.amount && amounts.some(([a, u]) => Math.abs(a - i.amount) < .01 && u === String(i.unit || '').toLowerCase() || u === 'g' && i.grams && Math.abs(a - i.grams) < .5);
    const part = (i, words) => bare(i.group).some(x => x.length > 2 && !/^(the|for|and|dry|wet|hot|cold)$/.test(x) && !names[at(i)].includes(x) && words.includes(x));
    for (const name of [...new Set(kept.map(full)), ...new Set(kept.map(full))]) {
      const same = kept.filter(i => full(i) === name); if (same.length < 2) continue;
      const rest = kept.filter(i => full(i) !== name && kept.filter(x => full(x) === full(i)).length === 1), votes = i => rest.filter(x => x.group === i.group).length, most = Math.max(...same.map(votes));
      const pick = [said, i => most > 0 && votes(i) === most, i => part(i, w)].map(f => same.filter(f)).find(l => l.length && l.length < same.length);
      if (pick) { kept = kept.filter(i => !same.includes(i) || pick.includes(i)); continue; }
      // The same amount in both places: go by the steps just before.
      if (same.every(said)) for (const s of earlier.slice(-8).reverse()) {
        const b = bare(s), near = uses(list, s).filter((i, _, all) => all.filter(x => full(x) === full(i)).length === 1), l = [i => part(i, b), i => near.some(x => x.group === i.group)].map(f => same.filter(f)).find(l => l.length && l.length < same.length);
        if (l) { kept = kept.filter(i => !same.includes(i) || l.includes(i)); break; }
      }
    }
    return list.filter(i => kept.includes(i));
  }
  const sameName = (a, b) => { const f = i => bare(plainName(i.item)).join(' ').replace(/\b(?:large|small|medium|big) /g, ''); return f(a) === f(b); };

  /* ---------- charcoal, for a 57 cm kettle ---------- */
  // Amounts are Weber's for its own briquettes: a basket on each side for indirect, one layer in the middle for direct.
  const FIRES = {
    snake: {name: 'Low and slow', heat: '110 to 135 °C', use: 'Brisket, pulled pork, ribs, lamb shoulder'},
    low: {name: 'Low roast', side: [8, 10], heat: 'about 130 to 150 °C', use: 'Gentle roasting, fish, keeping food warm'},
    midlow: {name: 'Medium-low roast', side: [14, 16], heat: 'about 150 to 175 °C', use: 'Hot and fast brisket or ribs, thick sausages'},
    mid: {name: 'Medium roast', side: [18, 20], heat: 'about 175 to 200 °C', use: 'Whole chicken, lamb leg, roasts, vegetables'},
    high: {name: 'Hot roast', side: [22, 24], heat: 'about 200 to 230 °C', use: 'Wings, crackling, pizza'},
    direct: {name: 'Medium grill', all: [30, 35], heat: 'direct', use: 'Sausages, burgers, chicken pieces'},
    directhigh: {name: 'Hot grill', all: [45, 50], heat: 'direct', use: 'Steaks, chops, searing at the end'},
  };
  const TOP_UP = 7;      // a side, for each hour after the first
  function charcoal(kind, hours) {
    const f = FIRES[kind];
    if (kind === 'snake') { const part = hours / 11; return {part, circle: part <= .27 ? 'a quarter' : part <= .36 ? 'a third' : part <= .52 ? 'half' : part <= .69 ? 'two thirds' : part <= .8 ? 'three quarters' : 'almost all', refill: part > .9}; }
    const extra = f.side ? Math.max(0, Math.ceil(hours - 1)) : 0;
    return f.side ? {side: f.side, extra, total: [f.side[0] * 2 + extra * TOP_UP * 2, f.side[1] * 2 + extra * TOP_UP * 2]} : {all: f.all, relight: hours > .75};
  }

  /* ---------- temperatures ---------- */
  // [what, best range in the middle, note]
  const TEMPS = [
    ['Beef and lamb steaks, chops and roasts', [['Rare', '50 to 52 °C', 'Below the official safe temperature'], ['Medium rare', '54 to 57 °C', 'Below the official safe temperature'], ['Medium', '60 to 63 °C', 'Safe from 63 °C with a 3 minute rest'], ['Medium well', '65 to 69 °C', ''], ['Well done', '71 °C and up', '']]],
    ['Low and slow', [['Brisket and beef cheek', '93 to 96 °C', 'Ready when a probe slides in like butter'], ['Beef short ribs', '93 to 96 °C', ''], ['Pulled pork shoulder', '93 to 96 °C', 'Ready when the bone wiggles free'], ['Pulled lamb shoulder', '90 to 95 °C', ''], ['Pork ribs', '88 to 95 °C', 'Ready when they bend and start to crack']]],
    ['Pork', [['Chops, fillet and loin', '63 to 68 °C', 'Rest at least 3 minutes. A little pink is fine'], ['Pork belly', '85 to 93 °C', '']]],
    ['Chicken and turkey', [['Breast', '75 °C', ''], ['Thighs, legs and wings', '80 to 85 °C', 'Safe at 75 °C, but nicer hotter'], ['Whole bird', '75 °C', 'Check the thickest part of the thigh, away from bone']]],
    ['Mince, sausages and burgers', [['Any meat', '75 °C', 'All the way through']]],
    ['Fish and seafood', [['Fish', '63 °C', 'Or when it flakes easily'], ['Prawns', '63 °C', 'Pink and firm'], ['Mussels and clams', 'When the shells open', 'Throw out any that stay shut']]],
    ['Leftovers', [['Anything reheated', '75 °C', 'Steaming hot all the way through']]],
  ];
  // Which recipes a thing on the list is for, and how much each one needs. Things added before this was kept only have the names.
  const shares = x => (x.from || []).map(name => { const p = (x.parts || []).find(p => p.name === name); return {name, much: p && !x.text && (x.parts || []).length === x.from.length ? line({...p, name: '', key: '', text: ''}).trim() : ''}; });
  const api = {shares, plainName, keyOf, aisle, AISLES, toBuy, addTo, line, covers, match, uses, sameName, FIRES, TOP_UP, charcoal, TEMPS};
  if (typeof module !== 'undefined') module.exports = api; else root.Kitchen = api;
})(typeof window === 'undefined' ? globalThis : window);

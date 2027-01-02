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
    const text = SPOON[u] ? spoons(a * SPOON[u]) : fraction(a) + (u && u !== 'whole' ? ' ' + (u === 'cup' && a > 1 ? 'cups' : a <= 1 && /^cloves$/i.test(i.unit) ? 'clove' : i.unit) : '');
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
  const inRub = (r, i) => !i.main && (r.type === 'Rubs' || /rub|season|spice|dry/i.test(i.group || ''));
  // Mixed together, fine powders settle into the gaps between coarse ones, so a rub takes up about three quarters of its spices' separate volumes.
  // PACK is the usual share; pack is the real one, once someone has measured a batch.
  const PACK = .75;
  function rubParts(r, pack) {
    const pool = (r.ingredients || []).filter(i => inRub(r, i));
    const parts = [], left = [];
    for (const i of pool) {
      const vol = volumeMl(i), u = unitOf(i.unit);
      let g = i.grams || (u === 'g' ? i.amount : u === 'kg' ? i.amount * 1000 : null), d = i.gPerMl;
      if (!d && g && vol) d = g / vol;
      if (!g && d && vol) g = d * vol;
      if (g && d) parts.push({item: i.item, grams: g, density: d}); else left.push(i.item);
    }
    return parts.length > 1 ? {parts, left, ml: parts.reduce((s, p) => s + p.grams / p.density, 0) * (pack || PACK), grams: parts.reduce((s, p) => s + p.grams, 0)} : null;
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
  const readRecipes = text => readAnswer(text, d => Array.isArray(d.recipes) && d.recipes.length > 0);
  function readAnswer(text, fits = d => ['yes', 'partly', 'no'].includes(d.works)) {
    const t = String(text || ''), tries = [...t.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)].map(m => m[1]).reverse();
    const at = t.search(/\{\s*["“]bbq["”]/); if (at >= 0) tries.push(t.slice(at, t.lastIndexOf('}') + 1));
    // "bbq" only marks the answer as one for this app. The AI sometimes puts 0 or false there for food that is not barbecued.
    for (const s of tries) for (const v of [s, s.replace(/[“”]/g, '"')]) {
      try { const d = JSON.parse(v); if (typeof d?.works === 'string') d.works = d.works.toLowerCase().match(/^\s*(yes|partly|no)\b/)?.[1] || d.works; if (d && typeof d === 'object' && 'bbq' in d && fits(d)) return d; } catch {}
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
        const i = {item, amount: pos(c.amount) && c.amount / k, unit: words(c.unit), original: '', grams: pos(c.grams) && c.grams / k, gPerMl: pos(c.gPerMl), group: words(c.group).replace(/^\[(.*)\]$/, '$1'), main: false};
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
    if (r.type === 'Rubs' || r.type === 'Sauces and marinades' && !r.typed || /\b(charcoal|coals|smok(er|e|ed|ing)|kamado|rotisserie|briquettes?|indirect|low and slow|(in|to) the cooker)\b/.test(t)) return 'charcoal';
    const grill = /\b(barbecue|bbq|grill(ed|ing)?|hot ?plate)\b/.test(t);
    if (/\b(oven|bak(e|ed|ing))\b/.test(t)) {
      // Buns toasted in the oven do not make fried chicken an oven recipe: what counts is where most of the cooking is done.
      const OVEN = /\b(oven|bak(?:e|ed|ing)|roast(?:ed|ing)?)\b/i, HOB = /\b(stove\w*|hob|wok|saucepan|skillet|(?:frying|fry) ?pan|fry|fries|fried|frying|simmer\w*|(?:hot|heat|preheat|to|into) (?:the )?oil|boil\w*)\b/i, SMALL = /\b(buns?|rolls|toast\w*|tortillas?|nuts|seeds|plates?|keep\w* (?:\w+ )?warm)\b/i;
      let oven = 0, hob = 0; for (const s of r.steps || []) { const l = s.replace(/bak(ing|ed) (powder|soda|tray|paper|sheet|dish|beans)/gi, ' '), m = stepTime(s) || 3; if (OVEN.test(l)) { if (!SMALL.test(l)) oven += m; } else if (HOB.test(l)) hob += m; }
      if (oven || !hob) return 'oven'; if (!grill) return 'dinner';
    }
    return grill ? 'gas' : 'dinner';
  }
  // Written for a pan or pot already, with no oven or BBQ in it
  // What a recipe is cooked on as it was written, in the words used for the other versions. Empty if it is not clear.
  const cookedOn = r => onStove(r) ? 'stove' : {charcoal: 'kettle', gas: 'gas', oven: 'oven', baking: 'oven'}[section(r)] || '';
  const onStove = r => section(r) === 'dinner' && /\b(?:stove\w*|hob|wok|saucepan|skillet|(?:frying|fry|cast.iron) ?pan|stock ?pot|pot|pan|simmer\w*|fry|fried|boil\w*)\b/i.test((r.steps || []).join(' ')) && !/\bair ?fryer\b/i.test((r.steps || []).join(' '));
  // Typical weights in grams per ml, for typed recipes. The first match wins, so the exact ones come first.
  const WEIGHTS = [[/\b(celery|garlic|onion) salt\b|\bmsg\b|monosodium/, 1.1], [/\bsalt flakes|flaky|flaked salt/, .6], [/\bsalt\b/, 1.2], [/\bbrown sugar\b/, .8], [/\bicing sugar\b/, .5], [/\bsugar\b(?! snap)|\bstevia\b/, .85],
    [/\b(black|white|ground|cracked|coarse) pepper\b(?!s)|^pepper\b|peppercorns?/, .47], [/garlic (powder|granules)/, .6], [/onion (powder|granules)/, .48], [/mustard seeds?/, .65], [/mustard powder|dry mustard/, .47], [/chill?i flakes/, .33],
    [/paprika|cayenne|chill?i powder|five.spice|garam masala|curry powder|cinnamon|nutmeg|ground (cardamom|cloves|allspice|turmeric)|turmeric/, .48], [/(ground|powdered) (cumin|coriander|ginger|fennel)|cumin|ginger powder|coriander powder/, .42], [/(coriander|fennel|celery) seeds?/, .4],
    [/dried parsley/, .1], [/dried (basil|marjoram)/, .14], [/italian (seasoning|herbs)|dried (oregano|thyme|rosemary|sage|mint|herbs|mixed herbs)|mixed herbs/, .23], [/cornflour|corn starch/, .55], [/\bflour\b/, .56], [/baking (powder|soda)/, .9], [/\bcocoa\b/, .4], [/\b(rub|seasoning)\b/, .7], [/\b(rolled )?oats\b/, .4], [/\brice\b(?! (vinegar|wine))/, .85]];
  const density = item => /\bfresh\b/i.test(item) || LIQUID.test(item) ? null : (WEIGHTS.find(([re]) => re.test(item.toLowerCase())) || [])[1] || null;
  const UNIT = {g: 'g', gm: 'g', gms: 'g', gram: 'g', grams: 'g', kg: 'kg', kgs: 'kg', kilo: 'kg', kilos: 'kg', ml: 'ml', mls: 'ml', l: 'l', litre: 'l', litres: 'l', liter: 'l', liters: 'l', tsp: 'tsp', tsps: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp', tbsp: 'tbsp', tbsps: 'tbsp', tbs: 'tbsp', tblsp: 'tbsp', tblspn: 'tbsp', tblspns: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp',
    cup: 'cup', cups: 'cup', oz: 'oz', ounce: 'oz', ounces: 'oz', lb: 'lb', lbs: 'lb', pound: 'lb', pounds: 'lb', clove: 'cloves', cloves: 'cloves', can: 'can', cans: 'can', tin: 'tin', tins: 'tin', pinch: 'pinch', pinches: 'pinch', handful: 'handful', handfuls: 'handful', bunch: 'bunch', sprig: 'sprigs', sprigs: 'sprigs', slice: 'slices', slices: 'slices', rack: 'rack', racks: 'racks', packet: 'packet', packets: 'packets', stick: 'stick', sticks: 'sticks'};
  const VULGAR = {'½': .5, '¼': .25, '¾': .75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': .125, '⅜': .375, '⅝': .625, '⅞': .875}, V = Object.keys(VULGAR).join('');
  const N = `(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?\\s?[${V}]|\\d+(?:[.,]\\d+)?|[${V}])`;
  function number(s) {
    let t = s.trim(), n = 0; const v = t.slice(-1); if (VULGAR[v]) { n = VULGAR[v]; t = t.slice(0, -1).trim(); }
    for (const p of t.split(/\s+/).filter(Boolean)) { const [a, b] = p.replace(',', '.').split('/'); n += b ? (+b ? a / b : 0) : +a; }
    return n;
  }
  // Short forms written out, and American names for things a New Zealand shop calls something else.
  const SHORT = [[/\b(?:EVOO|evoo|Evoo)\b|\bEVO (?:olive )?oil\b/g, 'extra virgin olive oil'], [/\bAP flour\b|\ball[- ]purpose (?:plain )?flour\b|\bAPF\b/gi, 'plain flour'], [/\bACV\b/g, 'apple cider vinegar'], [/\bOJ\b/g, 'orange juice'], [/\bPB\b/g, 'peanut butter'], [/\bSPG\b(?! rub)/g, 'salt, pepper and garlic powder'], [/\bS\s?(?:&|\+|and|n)\s?P\b/g, 'salt and pepper'], [/\bw\/o\s?/gi, 'without '], [/\bw\/\s?(?=\p{L})/giu, 'with '],
    [/\bcilantro\b/gi, 'coriander'], [/\b(?:scallions|green onions)\b/gi, 'spring onions'], [/\b(?:scallion|green onion)\b/gi, 'spring onion'], [/\bcorn ?starch\b/gi, 'cornflour'], [/\b(?:confectioners?['\u2019]?s?|powdered) sugar\b/gi, 'icing sugar'], [/\bbell pepper(s?)\b/gi, 'capsicum$1'], [/\barugula\b/gi, 'rocket'], [/\bheavy (?:whipping )?cream\b/gi, 'cream'], [/\bground (beef|pork|chicken|turkey|lamb)\b/gi, '$1 mince'], [/\bgarbanzo beans?\b/gi, 'chickpeas']];
  function spell(text) {
    let t = String(text ?? ''); for (const [re, to] of SHORT) t = t.replace(re, (m, ...x) => { const o = to.replace('$1', typeof x[0] === 'string' ? x[0] : ''), at = x.find(y => typeof y === 'number'); return /^\p{Lu}\p{Ll}/u.test(m) && /(?:^|[.\n]\s*)$/.test(t.slice(0, at)) ? o.charAt(0).toUpperCase() + o.slice(1) : o; });
    // an American stick of butter is 113 g
    return t.replace(new RegExp(`(${N})\\s?sticks?\\s(?:of\\s)?((?:un)?salted\\s)?butter\\b`, 'gi'), (_, n, s) => `${Math.round(number(n) * 113)} g ${s || ''}butter`);
  }
  // Capital letters that are still short for something nobody has explained.
  const shorts = text => [...new Set(String(text ?? '').split('\n').filter(l => /\p{Ll}/u.test(l) || l.trim().split(/\s+/).length < 4).flatMap(l => l.match(/\b[A-Z]{2,5}\b/g) || []))].filter(w => !/^(?:MSG|BBQ|NZ|US|USA|UK|AU|AI|NB|KFC|TV|OR|AND|OK|ML|KG|TSP|TBSP|TBS|OZ|LB|LBS|CM|MM|II|III|IV|IPA|HP)$/.test(w));
  const FRONT = new RegExp(`^(${N})(?:\\s*(?:-|\u2013|to|or)\\s*(${N}))?(?:\\s*[x\u00d7]\\s*(${N}))?\\s*([a-z]+)?\\b\\.?\\s*(.*)$`, 'i'), BACK = new RegExp(`^(.*?\\D)[\\s,:\u2013-]+(${N})\\s*([a-z]+)$`, 'i');
  // One typed line, such as "2 tbsp brown sugar", "1.5kg pork shoulder", "salt 1 tsp" or just "salt".
  function ingredient(line, group = '') {
    let t = line.trim().replace(/^[-\u2022*\u00b7]\s*/, '').replace(/\s+/g, ' '), amount = null, unit = '', item = t;
    const back = BACK.exec(t), m = back && UNIT[back[3].toLowerCase()] && !/^\d/.test(t) ? [0, back[2], , , back[3], back[1].replace(/[\s,:\u2013-]+$/, '')] : FRONT.exec(t);
    if (m) {
      amount = number(m[1]); const u = UNIT[(m[4] || '').toLowerCase()]; unit = u || ''; item = (u ? m[5] : [m[4], m[5]].filter(Boolean).join(' ')).replace(/^of\s+/i, '');
      if (m[3]) { if (/^(g|kg|ml|l)$/.test(unit)) amount *= number(m[3]); else { amount = null; unit = ''; item = t; } }
      if (m[2] && amount) item += ` (up to ${fraction(number(m[2]))})`;
      if (unit === 'oz' || unit === 'lb') { amount = Math.round(amount * (unit === 'oz' ? 28.35 : 453.6)); unit = 'g'; }
      if (!item || !amount) { amount = null; unit = ''; item = t; }
    }
    const gPerMl = density(item), vol = volumeMl({amount, unit}), grams = unit === 'g' ? amount : unit === 'kg' ? amount * 1000 : gPerMl && vol ? +(gPerMl * vol).toFixed(1) : null;
    return {item, amount, unit, original: '', grams, gPerMl, group, main: false};
  }
  // The whole box: one ingredient a line, with a line ending in ":" as a heading. The biggest piece of meat sets the meat weight.
  // "Sauce" on a line of its own is a heading, even without a colon. Only plain part names count, so "soy sauce" stays an ingredient.
  const PARTS = /^(?:for (?:the )?|the )?(?:(?:wet|dry|hot|cold|main|chocolate|cake|sponge|pudding|crumble|cheesecake) )?(?:puddings?|cakes?|sponge|batter|sauce|syrup|(?:hot |cold )?liquids?|ingredients|mix|mixture|rub|marinade|glaze|topping|icing|frosting|ganache|filling|base|crust|dough|pastry|crumble|dressing|brine|salsa|slaw|salad|patty|patties|garnish|braise|to serve|to finish|serving)$/i;
  const isPart = t => PARTS.test(String(t || '').trim().replace(/\s*:$/, ''));
  // Puts the headings back in a list where they were read as ingredients.
  function regroup(list) {
    const head = list.map((i, n) => !i.group && !i.amount && !i.grams && isPart(i.item) && !!list[n + 1] && !(isPart(list[n + 1].item) && !list[n + 1].amount));
    if (!head.includes(true)) return list;
    let g = ''; const out = [];
    list.forEach((i, n) => { if (head[n]) { const t = i.item.trim().replace(/\s*:$/, '').replace(/^for (?:the )?/i, ''); g = t.charAt(0).toUpperCase() + t.slice(1); } else { if (i.group) g = ''; out.push(i.group || !g ? i : {...i, group: g}); } });
    return out;
  }
  // "2 chicken breasts (about 600 g total)" has its weight in the words.
  const inTotal = i => { const m = i.grams == null && /(\d+(?:[.,]\d+)?)\s?(kg|g)(?:rams)?\s+(?:in )?total/i.exec(i.item); return m ? {...i, grams: +m[1].replace(',', '.') * (m[2].toLowerCase() === 'kg' ? 1000 : 1)} : i; };
  // Some sites print what each thing costs: "2 tbsp olive oil* $0.32".
  const noPrice = t => String(t || '').replace(/\s*\*?\s*\(?\s*(?:NZ|AU|US)?\$\s?\d+(?:[.,]\d{1,2})?\s*\)?\s*\**\s*$/i, '').trim();
  function ingredients(text) {
    let group = ''; const out = [], lines = String(text || '').split('\n').map(noPrice).filter(Boolean);
    lines.forEach((t, n) => { if (/:$/.test(t)) { group = t.slice(0, -1).trim(); return; } if (isPart(t) && lines[n + 1] && !isPart(lines[n + 1])) { const h = t.replace(/^for (?:the )?/i, ''); group = h.charAt(0).toUpperCase() + h.slice(1); return; } out.push(inTotal(ingredient(t, group))); });
    const meat = out.filter(i => i.grams >= 200 && /\b(beef|steaks?|brisket|chuck|cheeks?|mince|pork|ribs?|ham|lamb|mutton|hogget|venison|chicken|thighs?|drumsticks?|wings|nibbles|turkey|duck|fish|salmon|shoulder|leg|shanks?|roast|prawns?)\b/i.test(i.item) && !/\b(stock|broth|rub|sauce|fat|tallow)\b/i.test(i.item)).sort((a, b) => b.grams - a.grams)[0];
    if (meat) meat.main = true;
    return out;
  }
  const lines = t => String(t || '').split('\n').map(l => l.trim().replace(/^(?:step\s*)?\d{1,2}\s*[.):]\s+|^[-\u2022*\u00b7]\s*/i, '')).filter(Boolean);
  // "45", "45 min", "2 h 30", "1.5 hours" -> minutes. Null if it is not a time.
  function duration(t) {
    const s = String(t || '').trim().toLowerCase().replace(',', '.'); if (!s) return null;
    if (/^\d+(\.\d+)?$/.test(s)) return Math.round(+s);
    const m = /^(?:(\d+(?:\.\d+)?)\s*d(?:ays?)?)?\s*(?:(\d+(?:\.\d+)?)\s*h(?:(?:ou)?rs?)?)?\s*(?:(\d+)\s*(?:m(?:in(?:ute)?s?)?)?)?$/.exec(s);
    return m && (m[1] || m[2] || m[3]) ? Math.round((m[1] || 0) * 1440 + (m[2] || 0) * 60 + +(m[3] || 0)) : null;
  }
  // The time written inside a step, as a starting point: "simmer for 20 to 30 minutes" -> 30.
  function stepTime(step) {
    let n = 0; const re = /(?:\d+(?:\.\d+)?\s*(?:-|\u2013|to)\s*)?(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|min)\b/gi;
    for (const m of step.matchAll(re)) n += m[1] * (/^h/i.test(m[2]) ? 60 : 1);
    return Math.round(n) || null;
  }
  // "Set up the kettle" -> "Set up the charcoal BBQ". A kettle of boiling water stays a kettle.
  const noKettle = t => String(t || '').replace(/\b(charcoal )?kettle( (bbq|barbecue|grill))?\b(?! (of|kone)\b)/gi, m => (/^[A-Z]/.test(m) ? 'C' : 'c') + 'harcoal BBQ');
  // Takes the brand name out of a recipe's name or wording: "Pastrami by Meat Mafia" -> "Pastrami",
  // "Meat Mafia beef rub" -> "your favourite beef rub". Anything without it comes back untouched.
  // A recipe's own name just loses the brand: "Meat Mafia Beef Rub" -> "Beef Rub".
  function noBrand(text, isName) {
    const t = isName === true ? String(text || '').replace(/\b(?:the\s+)?meat\s?mafia(?:\s+collective)?(?:['\u2019]s)?\s+(?=[\w-])/gi, (m, at, all) => /\b(by|from)\s+$/i.test(all.slice(0, at)) ? m : '') : String(text || ''); if (!/mafia|^MM\s*[\u2013-]/i.test(t)) return t;
    const out = t.replace(/^MM\s*[\u2013-]\s*Pork Rub\b/i, 'Pork Rub (mild)').replace(/^MM\s*[\u2013-]\s*/i, '')       // the one without cayenne; there is another Pork Rub
      .replace(/\b((?:\w+ )?rub) \((?:[^()]*\bor |[^()]*in place of )[^()]*mafia[^()]*\)/gi, (_, rub) => 'your favourite ' + rub.toLowerCase())
      .replace(/\s*\b(?:by|from)\s+(?:the\s+)?meat\s?mafia(?:\s+collective)?\b/gi, '')
      .replace(/\b(?:the\s+)?meat\s?mafia(?:\s+collective)?(?:['\u2019]s)?\s+((?:[\w-]+ ){0,2}(?:rub|seasoning))\b/gi, (_, rub) => 'your favourite ' + rub.toLowerCase())
      .replace(/\b(?:the\s+)?(?:meat\s?)?mafia(?:\s+collective)?(?:['\u2019]s)?\b\s*/gi, '')
      .replace(/(your favourite [\w -]*?rub)\b(?:, alternatively,?(?: use)?|,? or(?: use)?) \1/gi, '$1').replace(/(your favourite [\w -]*?rub), please refer to the recipe/gi, '$1')
      .replace(/\b(your|a|my|the) your\b/gi, 'your').replace(/\(\s*\)/g, '').replace(/\s+([,.;:)])/g, '$1').replace(/ {2,}/g, ' ').trim();
    return /^[A-Z]/.test(t) && !/^your favourite/.test(out) ? out.charAt(0).toUpperCase() + out.slice(1) : out;
  }
  // Every rub made from scratch gets MSG: 5% of the rub's weight, to the nearest 1/4 tsp. Left alone if the recipe
  // already has some, if the rub uses a bought or separate rub, or if it is really a flour coating.
  // `msg` marks a recipe as done, so taking the MSG out again sticks.
  function withMsg(r) {
    if (r.msg || r.typed) return r;
    r.msg = true;
    const list = r.ingredients || [], rub = rubParts(r), mix = i => !i.main && (r.type === 'Rubs' ? !/serv|lemon/i.test(i.group) : /\brub\b/i.test(i.group || ''));
    const own = list.filter(mix), isMsg = i => /\bmsg\b|monosodium|glutamate/i.test(i.item);
    const dose = parts => Math.max(.25, Math.round(parts.reduce((s, p) => s + p.grams, 0) * .05 / 5 * 4) / 4);
    // A rub recipe that only has a token pinch (under 2%) is brought up to the same strength, but not someone's own version.
    const pinch = r.type === 'Rubs' && !r.from && rub && list.filter(isMsg).length === 1 && list.find(isMsg);
    if (pinch && pinch.grams) {
      const rest = rub.parts.filter(p => !isMsg(p));
      if (pinch.grams < .02 * rest.reduce((s, p) => s + p.grams, 0)) { const tsp = dose(rest); Object.assign(pinch, {amount: tsp, unit: 'tsp', grams: tsp * 5, gPerMl: 1}); }
      return r;
    }
    if (!rub || !own.length || list.some(isMsg) || own.some(i => /\brub\b|flour/i.test(i.item))) return r;
    const tsp = dose(rub.parts), last = list.lastIndexOf(own[own.length - 1]);
    list.splice(last + 1, 0, {item: 'MSG (added, mix in with the rub)', amount: tsp, unit: 'tsp', original: '', grams: tsp * 5, gPerMl: 1, group: own[own.length - 1].group || '', main: false});
    return r;
  }
  // A rub recipe is just the rub: takes out the meat, anything to serve with it, and how to cook it.
  // Recipes someone typed in, or changed and saved as their own, are left alone.
  function justRub(r) {
    if (r.type !== 'Rubs' || r.typed || r.from || !(r.ingredients || []).some(i => i.main)) return r;
    r.ingredients = r.ingredients.filter(i => !i.main && !/\bserv/i.test(i.group || ''));
    const keep = r.steps.map(s => !/^(cook|roast|grill|smoke|once cooked|when cooked|serve)\b/i.test(s)), g = r.gaps?.photo;
    r.steps = r.steps.filter((_, n) => keep[n]);
    r.gaps = g?.length === keep.length ? {photo: g.filter((_, n) => keep[n])} : {};
    r.versions = {kettle: null, oven: null, gas: null, stove: null};
    r.serves = r.meatGrams = r.cookMin = r.cookTempC = r.coreTempC = null;
    return r;
  }
  // Raw meat for one person, in grams, by the cut: bones, and big joints that shrink over a long cook, need more.
  function rawEach(r) {
    const n = (r.name + ' ' + (r.ingredients || []).filter(i => i.main).map(i => i.item).join(' ')).toLowerCase();
    if (/leftover|bacon/.test(n)) return 150;
    if (/bone.?in|\bribs?\b|\bwings?\b|nibbles|drumstick|\bshin\b|\brack|shank/.test(n)) return 450;
    if (/whole (?:\w+ )?(?:chicken|bird|duck)|brisket|chuck|cheek|shoulder|\bbutt\b/.test(n)) return 400;
    return /mince|breast|steak|bavette|fillet|prawn|fish|salmon|burger|kebab/.test(n) ? 225 : 300;
  }
  // Every recipe that makes something to eat or drink says how many it serves. If nobody said, it is worked out from the
  // amounts and marked as a guess. Not for a rub, or for a fat or stock made to cook with.
  // Roughly what an ingredient weighs when the recipe does not say: cups by what is in them, and whole things by what one weighs.
  const ONE = [[/\bcloves?\b|\bleaves\b|\bsprigs?\b|\bbay\b/, 4], [/\bwhole (?:chicken|duck)|^chickens?\b/, 1800], [/\bbreasts?\b|\bsteaks?\b|\bfillets?\b/, 200], [/\bthighs?\b|\bdrumsticks?\b|\bchops?\b/, 130], [/\bsausages?\b|\bburger|\bpatt(?:y|ies)\b/, 110], [/\beggs?\b/, 55], [/\b(?:cans?|tins?|jars?)\b/, 400], [/\b(?:pumpkin|squash|cauliflower|cabbage|butternut)\b/, 1000],
    [/\b(?:beets?|beetroots?|potato(?:es)?|kumara|onions?|apples?|oranges?|capsicums?|peppers?|eggplants?|courgettes?|zucchinis?|tomato(?:es)?|corn|cobs?|avocados?|bananas?|pears?|parsnips?|leeks?)\b/, 150], [/\b(?:carrots?|lemons?|limes?|buns?|rolls?|wraps?|tortillas?)\b/, 80]];
  function weighs(i) {
    const t = String(i.item || '').toLowerCase(), u = unitOf(i.unit), ml = volumeMl(i); if (i.grams) return i.grams; if (!i.amount) return 0;
    if (ml) return ml * (u !== 'cup' || /\b(?:oil|water|milk|cream|juice|sauce|vinegar|wine|stock|broth|syrup|honey|yogh?urt|mayo|pur[e\u00e9]e|passata|beer|cola)\b/.test(t) ? 1 : /\b(?:lettuce|rocket|spinach|kale|herbs?|parsley|coriander|mint|basil|arugula|greens)\b/.test(t) ? .12 : .55);
    if (/^(?:cans?|tins?|jars?)$/.test(u)) return i.amount * 400; if (/^(?:cloves?|sprigs?|leaves|pinch(?:es)?)$/.test(u)) return i.amount * 4;
    return i.amount * (ONE.find(([re]) => re.test(t))?.[1] || 0);
  }
  function withServes(r) { return withTimes(feeds(r)); }
  // The meat a marinade is for, as its note says: "This marinade is for 500 g of chicken".
  const forMeat = r => { const m = /(\d+(?:[.,]\d+)?)\s?(k?g)\b[^.\n]{0,40}?\b(?:chicken|beef|pork|lamb|steaks?|ribs|wings|thighs?|breasts?|fish|salmon|prawns?|meat|venison)\b/i.exec(r.tips || ''); return m ? parseFloat(m[1].replace(',', '.')) * (/k/i.test(m[2]) ? 1000 : 1) : 0; };
  function feeds(r) {
    if (r.serves && !r.servesGuess || r.type === 'Rubs' || /\b(rub|seasoning|tallow|lard|dripping|stock|broth|brine)\b/i.test(r.name)) return r;
    const list = r.ingredients || [], main = list.filter(i => i.main).reduce((s, i) => s + (i.grams || 0), 0), known = list.reduce((s, i) => s + (i.grams || 0), 0), all = list.reduce((s, i) => s + weighs(i), 0), {dish} = kindOf(r);
    const n = dish === 'Main meals' && (r.meatGrams || main) ? Math.max((r.meatGrams || main) / rawEach(r), all / 400) : !all ? 0 : dish === 'Drinks and preserves' ? list.filter(i => unitOf(i.unit) === 'ml' || unitOf(i.unit) === 'l').reduce((s, i) => s + i.amount * (unitOf(i.unit) === 'l' ? 1000 : 1), 0) / (/wine/i.test(r.name) ? 150 : 250)
      : r.type === 'Sauces and marinades' ? forMeat(r) / 180 || (known || all) / 60 : r.type === 'Bread and sweets' ? (known || all) / 100 : r.type === 'Sides and salads' ? all / 200 : all / 350;
    if (list.length) { r.serves = Math.min(500, Math.max(1, Math.round(n > 0 && all >= 100 ? n : 4))); r.servesGuess = true; }      // nothing to go by: most recipes feed four
    return r;
  }
  /* ---------- prep and cook times that were left out ---------- */
  const OVENS = /\b(?:bak(?:e|es|ing)|roast\w*|smok(?:e|ing)|check\w*|slow cook\w*|oven)\b/i, PANS = /\b(?:fry\w*|saut\w*|sear\w*|grill\w*|simmer\w*|steam\w*|boil\w*|cook(?!ie|book|ed|ing spray)\w*|brown(?! sugar)|melt(?! together)|skillet|frying pan)\b/i;
  const IDLE = /\b(?:rest|cool|chill\w*|fridge|refrigerat\w*|marinat\w*|overnight|prove|proof|rise|soak|brine|room temperature|freez\w*|leave)\b/i;
  const timesIn = step => { const t = String(step).replace(/(\d+)?\s*(?:(\d)\s*[\/\u2044]\s*(\d)(?!\d)|([\u00bd\u00bc\u00be]))/g, (_, n, a, b, u) => ' ' + (+(n || 0) + (u ? {'\u00bd': .5, '\u00bc': .25, '\u00be': .75}[u] : a / b)));
    return [...t.matchAll(/(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|min)\b/gi)].map(m => m[1] * (/^h/i.test(m[2]) ? 60 : 1) * (/\b(?:each|per|both) sides?\b|\ba side\b/i.test(t) ? 2 : 1)); };
  // The cooking time the steps add up to: the longest time in the oven or smoker, plus each time in a pan. 0 means it cooks but does not say how long, and null that nothing is cooked.
  // Goes back in after something was done to it, so the times add up.
  const AGAIN = /\bback (?:on|in|into|onto|to|under)(?: the)? (?:smoker|oven|grill|bbq|barbecue|cooker|heat|coals)\b/i;
  function cookIn(r) {
    if (['Rubs', 'Sauces and marinades'].includes(r.type) || kindOf(r).dish === 'Drinks and preserves') return null;
    let oven = 0, pan = 0, kind = '', quick = false; for (const s of r.steps) {
      if (IDLE.test(s) && !/\b(?:bake|roast|fry|simmer|cook) (?:for|it|at|@|the|until)\b/i.test(s)) continue; const long = Math.max(0, ...timesIn(s)), hot = OVENS.test(s) && (long > 0 || !/^\W*(?:pre)?heat\b/i.test(s));
      if (oven && long && AGAIN.test(s)) oven += long; else if (hot) { kind = 'oven'; oven = Math.max(oven, long); } else if (PANS.test(s)) { if (kind !== 'oven') kind = 'pan'; pan += long; quick = true; } else if (/\bat \d+(?:-\d+)? ?\u00b0/i.test(s)) oven = Math.max(oven, long);
    }
    const all = oven + pan; return all && !(r.meatGrams > 1500 && all < 45) ? Math.round(all) : r.meatGrams > 1500 && all ? 0 : kind === 'pan' && quick && !(r.meatGrams > 1500) ? 15 : kind ? 0 : null;
  }
  // Fills in a prep or cook time nobody gave, and notes which were worked out: p, c or both.
  function withTimes(r) {
    const g = String(r.timesGuess || ''), noP = !r.prepMin || g.includes('p'), noC = !r.cookMin || g.includes('c'); let out = '';
    if (!r.steps?.length || !r.ingredients?.length || !noP && !noC) { r.timesGuess = ''; return r; }
    const cook = noC ? cookIn(r) : null, first = r.steps.findIndex(s => (OVENS.test(s) || PANS.test(s)) && !IDLE.test(s)), wait = (cook == null ? [] : r.steps.slice(0, Math.max(0, first))).filter(s => IDLE.test(s)).reduce((n, s) => n + Math.max(/overnight/i.test(s) ? 480 : 0, ...timesIn(s)), 0);
    if (noC) { if (cook) r.cookMin = cook; if (r.cookMin) out += 'c'; }
    if (noP) { if (!(r.prepMin && cook === 0)) r.prepMin = Math.min(60, Math.max(5, Math.round((r.ingredients.length * 1.5 + 3) / 5) * 5)) + Math.round(wait / 5) * 5; out += 'p'; }
    r.timesGuess = out; return r;
  }
  // What a recipe can be filtered by. A rub or sauce counts for the meat in its name.
  const MEATS = ['Beef', 'Pork', 'Lamb', 'Chicken', 'Wild game', 'Other meat', 'Seafood'];
  const GAME = /\b(?:venison|deer|tahr|chamois|elk|rabbit|hare|ducks?|goose|pheasant|quail|partridge|swan|goat(?!'?s? ?(?:cheese|milk|curd|feta))|wild (?:pork|pig|boar|turkey|game)|boar)\b/i;
  function kindOf(r) {
    const n = r.name.toLowerCase(), named = [['Wild game', GAME], ['Beef', /\b(beef|steak|brisket)\b/], ['Pork', /\b(pork|bacon|ham)\b/], ['Lamb', /\blamb\b/], ['Chicken', /\b(chicken|wings)\b/], ['Seafood', /\b(fish|seafood|prawns?|salmon)\b/]].find(([, re]) => re.test(n));
    return {meat: MEATS.includes(r.type) ? r.type : named ? named[0] : 'No meat',
      dish: MEATS.includes(r.type) ? 'Main meals' : r.type === 'Other' && section(r) === 'drinks' ? 'Drinks and preserves' : r.type === 'Bread and sweets' ? 'Baking and sweets' : r.type};
  }
  // How much a meal asks of the cook: quick is an hour or less in all, and the last one is over three hours or has a lot to it.
  const LEVELS = ['Quick meals', 'Easy meals', 'More time or steps'];
  function levelOf(r) {
    const d = kindOf(r).dish; if (!['Main meals', 'Sides and salads', 'Other'].includes(d) || !r.ingredients.length || !r.steps.length || /\btallow\b/i.test(r.name)) return '';
    const t = totalMin(r); return t > 180 || needsFirst(r) || r.steps.length >= 18 || r.ingredients.length >= 18 ? LEVELS[2] : t && t <= 60 ? LEVELS[0] : LEVELS[1];
  }
  // Food that has to be cooked before this recipe can start, such as "pulled pork" or "brisket". '' when there is none.
  const READY = /\b(left.?over|pre.?cooked|already cooked|cooked|smoked|roasted|roast|shredded|pulled)((?: (?!and\b|or\b)[a-z]+){0,2}?) (pork|beef|brisket|lamb|mutton|chicken|turkey|duck|venison|hogget|meat|burnt ends)\b(?! (?:stock|broth|rub|spice|seasoning|gravy|flavour|salt|powder|sausages?|ham|bacon))/i;
  function needsFirst(r) {
    if (['Rubs', 'Sauces and marinades'].includes(r.type)) return '';
    for (const i of r.ingredients || []) {
      const m = READY.exec(String(i.item || '').replace(/\([^)]*\)/g, ' ').replace(/,.*\b(?:to be|for)\b.*/, '').replace(/\b(chicken|beef|pork|lamb|turkey|brisket|venison),? (?:already )?(cooked|shredded)\b/i, '$2 $1').replace(/\s+/g, ' ')); if (!m || /\b(?:un|to be )cooked\b|\boptional\b/i.test(i.item)) continue;
      const how = m[1].toLowerCase(), food = (m[2] + ' ' + m[3]).trim().toLowerCase(); return /^(left|pre|already)/.test(how) ? food.includes('pulled') || food === 'brisket' || food === 'burnt ends' ? food : 'cooked ' + food : food === 'brisket' ? food : how + ' ' + food;
    }
    return '';
  }
  // Marinating and chilling the steps insist on, in minutes, when the recipe's own times leave it out.
  function waitOf(r) {
    let t = 0, all = 0; if (['Rubs', 'Sauces and marinades'].includes(r.type)) return 0;
    for (const s of (r.steps || []).filter(s => !/^\W*optional\b/i.test(s))) for (const q of String(s).replace(/\([^)]*\)/g, ' ').replace(/,? or (?:for )?up to [^.,;]*/gi, '').split(/(?<=[.;])\s+/)) {
      if (!/\b(?:marinat|refrigerat|fridge|chill\b|brine|cure\b|dry out)/i.test(q) || /\b(?:optional|if (?:possible|you have|you like|preferred)|up to|keeps?|stor(?:e|age)|leftovers?|before serving|best results?|decorat|freez|can be|you can|suggestion|within|use by|after \d)/i.test(q)) continue;
      const m = /(\d+(?:\.\d+)?)(?: ?(?:-|\u2013|to) ?\d+(?:\.\d+)?)?\+? ?(hours?|hrs?|days?)\b/i.exec(q); if (m && /\bin total\b/i.test(q)) all = m[1] * 60; else if (m) t += m[1] * (/^d/i.test(m[2]) ? 1440 : 60); else if (/\bovernight\b/i.test(q)) t += 480;
    }
    t = Math.max(t, all); return t > (r.prepMin || 0) ? t : 0;
  }
  // From starting to eating. 0 when the recipe has no times at all.
  // A prep time of half the wait or more is taken to have most of it in already.
  const totalMin = r => { const p = r.prepMin || 0, t = p + (r.cookMin || 0), w = waitOf(r); return t && t + (p >= w / 2 ? Math.max(0, w - p) : w); };
  // The two things people choose by: how long it takes from start to finish, and what sort of food it is.
  const SPANS = ['Under 15 min', '15\u201330 min', '30\u201360 min', '1\u20133 hours', 'Slow, over 3 hours'];
  function spanOf(r) {
    const t = totalMin(r); if (!t || ['Rubs', 'Sauces and marinades'].includes(r.type) || kindOf(r).dish === 'Drinks and preserves') return '';
    return SPANS[t < 15 ? 0 : t <= 30 ? 1 : t <= 60 ? 2 : t <= 180 ? 3 : 4];
  }
  const FOODS = ['Beef', 'Pork', 'Chicken', 'Lamb', 'Seafood', 'Mince', 'Wild game', 'Vegetarian', 'Sides', 'Marinades', 'Sauces', 'Rubs', 'Baking', 'Drinks'];
  const MINCE = /\b(?:beef|pork|lamb|chicken|venison|turkey|veal|wagyu|lean|premium) minced?\b|\bminced? (?:beef|pork|lamb|chicken|venison|turkey|veal|meat)\b|\bground (?:beef|pork|lamb|chicken|venison|turkey|veal|chuck|meat)\b|^\W*mince\b|^\W*(?:\d+\s*k?g )?mince\b(?! pie)/i;
  const MEATY = /\b(?:beef|steaks?|scotch fillet|bavette|sirloin|rump|ribs|brisket|veal|pork|ham|bacon|lardons?|pancetta|prosciutto|salami|pepperoni|chorizo|sausages?|lamb|mutton|chicken|turkey|ducks?|goose|venison|rabbit|meat|mince|fish|salmon|tuna|snapper|prawns?|shrimps?|crabs?|mussels?|oysters?|squid|scallops?|crayfish|anchov\w*|seafood|worcester\w*|oyster sauce|gelatine?|lard|tallow|dripping|suet|bone broth|(?:beef|chicken|fish) (?:stock|broth))\b/i;
  function foodsOf(r) {
    const {meat, dish} = kindOf(r), items = (r.ingredients || []).map(i => i.item), out = [];
    if (dish === 'Main meals' && FOODS.includes(meat)) out.push(meat);
    if (dish === 'Sauces and marinades') out.push(/\bmarinades?\b/i.test(r.name) ? 'Marinades' : 'Sauces'); if (dish === 'Drinks and preserves') out.push('Drinks');
    if (!['Rubs', 'Sauces and marinades'].includes(r.type) && (items.some(i => MINCE.test(i)) || /\bmince\b/i.test(r.name))) out.push('Mince');
    if (['Sides and salads', 'Other'].includes(dish) && items.length && !items.concat(r.name).some(i => MEATY.test(i.replace(/\b(?:vegetarian|vegan|plant.based|meat.free|mock|coconut|nut|jack)\W+\w+/gi, '')))) out.push('Vegetarian');
    return [...out, ...({'Sides and salads': ['Sides'], 'Baking and sweets': ['Baking'], Rubs: ['Rubs']}[dish] || [])];
  }
  // The cooking times written in a step, for a joint that takes `by` times as long. Resting, venting, marinating, searing and
  // sauces take as long as ever, and a time that is given for a certain weight is left as it is written.
  const STAYS = /\b(?:rest(?:s|ing|ed)?|bench|sweat|room temperature|vent\w*|steam|fridge|refrigerat\w*|marinat\w*|brin\w*|overnight|sear\w*|sides?|simmer\w*|fry|saucepan|sauce|soak|stand|kg|every|chilly|adds|prep|pieces|boil\w*|before|flavour|preferred|untouched|towels?)\b/i;
  const COOKS = /\b(?:cook\w*|smok\w*|roast\w*|marks?|point|after|at|bark|lid|allow|expect\w*|takes?|guide|wrapped|unwrapped)\b/i;
  function retime(text, by) {
    if (!text || !by || Math.abs(by - 1) < .03) return text;
    return text.split(/(?<=[.!?:])(\s+)/).map(s => !COOKS.test(s) || STAYS.test(s) ? s : s.replace(/(\d+(?:\.\d+)?)(?:(\s*(?:to|-|\u2013|and)\s*)(\d+(?:\.\d+)?))?([ -])(hours?|hrs?|minutes?|mins?)\b(?:( )(\d+)( minutes?| mins?)\b)?/gi, (all, a, to, b, gap, unit, _, extra, __, at, whole) => {
      const hours = /^h/i.test(unit), each = x => x * (hours ? 60 : 1); if (each(b || a) < 45) return all;
      if (hours && extra && !b) { const t = Math.round((a * 60 + +extra) * by / 5) * 5; return `${Math.floor(t / 60)} hour${t >= 120 ? 's' : ''}${t % 60 ? ` ${t % 60} minutes` : ''}`; }
      const n = x => hours ? Math.max(.5, Math.round(each(x) * by / 30) / 2) : Math.round(each(x) * by / 5) * 5, lo = n(a), hi = b ? n(b) : lo;
      const plural = /s$/i.test(unit) ? hi !== 1 : hi !== 1 && !/^[ -]?(?:and|or|marks?|points?|stage)\b/i.test(whole.slice(at + all.length).trim());
      return `${lo}${b && hi !== lo ? to + hi : ''}${gap}${hours ? 'hour' : 'minute'}${plural ? 's' : ''}`;
    })).join('');
  }
  const api = {volumeMl, spell, shorts, cookedOn, needsFirst, waitOf, totalMin, SPANS, spanOf, FOODS, foodsOf, cookIn, withTimes, LEVELS, levelOf, onStove, retime, GAME, inTotal, noPrice, isPart, regroup, MEATS, kindOf, dry, justRub, inRub, withMsg, withServes, rawEach, noBrand, noKettle, ingredient, ingredients, lines, duration, stepTime, SECTIONS, section, readAnswer, readRecipes, change, schedule, fraction, grams, millilitres, spoons, amount, rubParts, fill};
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Calc = api;
})(typeof self !== 'undefined' ? self : this);

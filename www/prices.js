// What a shopping list costs at each supermarket, and where to get what they do not sell. The sums first, then the pages.
(function (root) {
  'use strict';
  const K = root.Kitchen || require('./kitchen.js');
  // Consumer NZ, June 2026: a basket was $84.38 at Pak'nSave, and about $5 more on average at the other two with a loyalty card.
  const SHOPS = [['pns', 'Pak\u2019nSave', 1], ['ww', 'Woolworths', 1.06], ['nw', 'New World', 1.06]], SHOP = Object.fromEntries(SHOPS.map(([id, name]) => [id, name]));
  const LIQUOR = 'A liquor store', BUTCHER = 'A butcher', WOOD = 'Bunnings or Mitre 10', BBQ = 'A BBQ shop or online', BREW = 'A home brew shop', ASIAN = 'An Asian supermarket', SEW = 'Spotlight or a kitchen shop', CURE = 'A butchers\u2019 supply shop or online';
  // The app's own rough guesses in NZ dollars, only used until somebody adds a real price. [name, what it looks like, price, size, unit, more]
  // kg: sold by weight, so you pay for what you need. each: what one weighs or how many ml it is, for things counted in the recipe. at: not usually at a supermarket.
  const kg = 1, GOODS = [
    ['skewers', /skewer/, 3, 1, 'n', {one: 1}], ['Maggi seasoning', /maggi season/, 6, 200, 'ml', {}], ['feta', /feta/, 6, 200, 'g', {}], ['yoghurt', /yogh?urt/, 6, 1000, 'g', {}],
    ['prague powder', /prague|curing salt|pink salt #/, 15, 250, 'g', {at: CURE}], ['butcher or peach paper', /(butcher|peach)\b.*paper/, 30, 1, 'n', {at: BBQ, one: 1}], ['muslin cloth', /muslin/, 6, 1, 'n', {at: SEW, one: 1}],
    ['smoking wood', /\bwood\b.*(chunk|split|chip)|smoking wood|(cherry|oak|apple|manuka|hickory) (wood|chunk|chip)|^wood( |$)/, 20, 1, 'n', {at: WOOD, one: 1}], ['lump charcoal', /lump/, 25, 1, 'n', {at: WOOD, one: 1}],
    ['charcoal briquettes', /charcoal|briquette|heat bead/, 12, 4000, 'g', {}], ['firelighters', /fire ?(lighter|starter)/, 4, 1, 'n', {one: 1}], ['foil trays', /(foil|alumin\w+) tray/, 5, 3, 'n', {}], ['foil', /\bfoil\b/, 5, 1, 'n', {one: 1}],
    ['toothpicks', /toothpick/, 2, 1, 'n', {one: 1}], ['string', /string|twine/, 5, 1, 'n', {one: 1}], ['baking paper', /baking paper/, 3.5, 1, 'n', {one: 1}], ['plastic wrap', /plastic wrap|cling/, 3.5, 1, 'n', {one: 1}], ['zip-lock bags', /zip-?lock/, 4, 1, 'n', {one: 1}],
    ['pectic enzyme', /pectic/, 8, 1, 'n', {at: BREW, one: 1}], ['wine yeast', /wine yeast/, 5, 1, 'n', {at: BREW, one: 1}], ['yeast nutrient', /yeast nutrient/, 7, 1, 'n', {at: BREW, one: 1}], ['Chinese black vinegar', /black vinegar/, 6, 500, 'ml', {at: ASIAN}], ['rice wine', /rice wine(?! vin)|shaoxing/, 7, 600, 'ml', {at: ASIAN}], ['smoked honey', /smoked honey/, 15, 350, 'ml', {at: BBQ}],
    ['beef short ribs', /short rib/, 26, 1000, 'g', {kg, at: BUTCHER}], ['beef cheeks', /cheek/, 25, 1000, 'g', {kg, at: BUTCHER}], ['caul fat', /caul/, 12, 1000, 'g', {kg, at: BUTCHER}], ['beef fat', /beef (fat|tallow)|suet/, 7, 1000, 'g', {kg, at: BUTCHER}], ['lamb ribs', /lamb rib/, 17, 1000, 'g', {kg, at: BUTCHER}], ['skirt, bavette or flank steak', /skirt|bavette|flank/, 34, 1000, 'g', {kg, at: BUTCHER}],
    ['beef brisket', /brisket/, 23, 1000, 'g', {kg}], ['beef shin', /\bshin\b/, 21, 1000, 'g', {kg}], ['beef chuck', /chuck|blade steak|gravy beef|cross.?cut/, 22, 1000, 'g', {kg}], ['lamb mince', /lamb mince|minced lamb/, 25, 1000, 'g', {kg}], ['pork mince', /pork mince|minced pork/, 17, 1000, 'g', {kg}], ['beef mince', /mince(?!d shrimp)/, 23, 1000, 'g', {kg}],
    ['scotch fillet', /scotch fillet|rib ?eye/, 48, 1000, 'g', {kg}], ['lamb rack', /lamb rack/, 48, 1000, 'g', {kg}], ['lamb leg', /lamb leg|leg of lamb/, 24, 1000, 'g', {kg}], ['lamb chops', /(shoulder|lamb|loin) chop/, 24, 1000, 'g', {kg}], ['lamb shoulder', /lamb shoulder/, 20, 1000, 'g', {kg}],
    ['pork belly', /pork belly|belly pork/, 24, 1000, 'g', {kg}], ['pork ribs', /pork rib|st louis/, 21, 1000, 'g', {kg, each: 1200}], ['pork shoulder', /pork (butt|shoulder)|boneless pork/, 14, 1000, 'g', {kg}], ['pork loin', /pork (loin|fillet)|rolled pork/, 20, 1000, 'g', {kg}], ['bacon', /bacon/, 7.5, 250, 'g', {}], ['sausages', /sausage/, 15, 1000, 'g', {kg, each: 80}], ['chorizo', /chorizo/, 9, 250, 'g', {each: 125}], ['ham', /\bham\b/, 20, 1000, 'g', {kg}],
    ['chicken breast', /chicken breast/, 17, 1000, 'g', {kg, each: 250}], ['chicken thighs', /chicken thigh/, 19, 1000, 'g', {kg, each: 130}], ['chicken wings', /chicken (wing|nibble)/, 10, 1000, 'g', {kg, each: 90}], ['chicken drumsticks', /drumstick/, 9, 1000, 'g', {kg, each: 130}], ['prawns', /prawn|shrimp/, 25, 1000, 'g', {kg}], ['mussels', /mussel/, 6, 1000, 'g', {kg}], ['fish', /\b(fish|salmon|snapper|tarakihi)\b(?! sauce)/, 40, 1000, 'g', {kg}], ['turkey', /turkey(?! ?ish)\b/, 16, 1000, 'g', {kg}],
    ['chicken stock', /chicken (stock|broth)/, 3, 1000, 'ml', {}], ['beef stock', /beef (stock|broth)/, 3, 1000, 'ml', {}], ['stock', /stock|broth/, 3, 1000, 'ml', {}], ['whole chicken', /^(whole )?chicken$|whole chicken|roast chicken/, 11, 1000, 'g', {kg, each: 1500}], ['steak', /steak/, 33, 1000, 'g', {kg, each: 250}],
    ['Turkish delight', /turkish delight/, 2.5, 1, 'n', {}], ['dark chocolate', /dark chocolate/, 6, 180, 'g', {}], ['milk chocolate', /milk chocolate|chocolate/, 6, 180, 'g', {}], ['evaporated milk', /evaporated/, 3, 375, 'ml', {}], ['condensed milk', /condensed/, 4, 395, 'g', {}], ['coconut milk', /coconut (milk|cream)/, 2.5, 400, 'ml', {}], ['peanut butter', /peanut butter/, 5, 380, 'g', {}],
    ['ghee', /ghee/, 12, 400, 'ml', {}], ['butter', /butter(?!nut|milk| bean)/, 9, 500, 'g', {}], ['cream cheese', /cream cheese/, 5, 250, 'g', {}], ['sour cream', /sour cream/, 3.5, 250, 'g', {}], ['horseradish cream', /horseradish/, 5, 180, 'ml', {}], ['cream', /\bcream\b/, 5, 300, 'ml', {}], ['milk', /\bmilk\b/, 5, 2000, 'ml', {}],
    ['parmesan', /parmesan/, 8, 150, 'g', {}], ['halloumi', /halloumi/, 8, 200, 'g', {}], ['mozzarella', /mozzarella/, 8, 250, 'g', {}], ['cheese', /cheese|cheddar|provolone/, 14, 1000, 'g', {}], ['eggs', /\beggs?\b(?!plant)/, 9, 12, 'n', {}], ['puff pastry', /pastry/, 6, 1, 'n', {}],
    ['garlic powder', /garlic (powder|granule)/, 3, 50, 'g', {}], ['onion powder', /onion (powder|granule)/, 3, 50, 'g', {}], ['onion soup mix', /onion soup/, 1.8, 32, 'g', {}], ['celery salt', /celery salt/, 4, 70, 'g', {}], ['celery seeds', /celery seed/, 4, 35, 'g', {}], ['smoked paprika', /smoked paprika/, 4, 45, 'g', {}], ['paprika', /paprika/, 3, 45, 'g', {}], ['cayenne', /cayenne/, 3, 35, 'g', {}], ['chilli flakes', /chill?i.? flake/, 3, 30, 'g', {}], ['chilli powder', /chill?i powder/, 3, 35, 'g', {}],
    ['MSG', /\bmsg\b|glutamate/, 4, 100, 'g', {}], ['white pepper', /white pepper/, 4, 40, 'g', {}], ['black pepper', /black pepper(?!corn)|^pepper$/, 4.5, 50, 'g', {}], ['peppercorns', /peppercorn/, 5, 50, 'g', {}], ['salt', /\bsalt\b(?!ed)/, 2, 500, 'g', {}], ['mustard powder', /mustard powder/, 5, 50, 'g', {}], ['mustard seeds', /mustard seed/, 3, 45, 'g', {}], ['five spice', /five.spice/, 3, 30, 'g', {}], ['garam masala', /garam/, 3, 30, 'g', {}], ['cumin', /cumin/, 3, 30, 'g', {}],
    ['coriander powder', /coriander (powder|seed)|ground coriander/, 3, 30, 'g', {}], ['ginger powder', /ginger powder|ground ginger/, 3, 30, 'g', {}], ['cinnamon', /cinnamon/, 3, 30, 'g', {}], ['cardamom', /cardamom/, 5, 25, 'g', {}], ['nutmeg', /nutmeg/, 4, 30, 'g', {}], ['cloves', /ground clove|^cloves?$/, 4, 30, 'g', {}], ['allspice', /allspice/, 4, 30, 'g', {}], ['bay leaves', /bay lea/, 2.5, 20, 'n', {}], ['dried herbs', /dried (oregano|parsley|rosemary|thyme|mint|basil|sage|herb)|marjoram|oregano|italian (herb|seasoning)|(rosemary|thyme) powder|mixed herb/, 2.5, 12, 'g', {}], ['sesame seeds', /sesame seed/, 3, 100, 'g', {}], ['a jar of rub', /\brub\b|seasoning/, 9, 200, 'g', {}],
    ['lemon juice', /lemon juice/, 3, 250, 'ml', {}], ['fruit juice', /juice/, 4, 1000, 'ml', {}], ['lemons', /lemons?\b(?!ade| z)/, 5.5, 1000, 'g', {kg, each: 120}], ['limes', /\blimes?\b/, 12, 1000, 'g', {kg, each: 70}], ['oranges', /\boranges?\b/, 5, 1000, 'g', {kg, each: 200}], ['spring onions', /spring onion/, 3, 1, 'n', {bunch: 6}], ['red onions', /red onion|shallot/, 4.5, 1000, 'g', {kg, each: 150}], ['onions', /\bonions?\b/, 4, 1000, 'g', {kg, each: 160}], ['garlic', /garlic/, 2, 10, 'n', {}],
    ['ginger beer or ale', /ginger (ale|beer)/, 3, 1, 'n', {}], ['ginger', /ginger/, 15, 1000, 'g', {kg, each: 30}], ['tomato sauce', /tomato (sauce|ketchup)|ketchup/, 4, 560, 'ml', {}], ['tomato paste', /tomato paste/, 2, 130, 'g', {}], ['canned tomatoes', /(can|canned|chopped|crushed) tomato/, 1.5, 400, 'g', {}], ['tomatoes', /tomato/, 7, 1000, 'g', {kg, each: 120}], ['cucumber', /cucumber/, 3, 1, 'n', {}], ['carrots', /carrot/, 3, 1000, 'g', {kg, each: 120}], ['mushrooms', /mushroom/, 5, 250, 'g', {each: 20}], ['capsicums', /capsicum/, 2.5, 1, 'n', {}],
    ['sweet chilli sauce', /sweet chill?i/, 4, 300, 'ml', {}], ['chilli oil', /chill?i (oil|crisp)/, 6, 200, 'ml', {}], ['fresh chillies', /chill?i|scotch bonnet|jalap/, 2, 4, 'n', {}], ['fresh herbs', /parsley|coriander|\bmint\b|thyme|rosemary|basil|dill|chives/, 3.5, 1, 'n', {one: 1}], ['lettuce', /lettuce/, 4, 1, 'n', {one: 1}], ['potatoes', /potato/, 3, 1000, 'g', {kg, each: 170}], ['plums', /plum/, 6, 1000, 'g', {kg, each: 70}], ['cranberries', /cranberr/, 4, 170, 'g', {}], ['glac\u00e9 cherries', /glac/, 5, 200, 'g', {}], ['cherries or berries', /cherr|strawberr|berr/, 6, 250, 'g', {}],
    ['beetroot', /\bbeet(root)?s?\b/, 5, 1000, 'g', {kg, each: 150}], ['butternut', /butternut|pumpkin|squash/, 4.5, 1, 'n', {one: 1}], ['brussels sprouts', /brussels/, 9, 1000, 'g', {kg}], ['cabbage', /cabbage/, 4, 1, 'n', {}], ['corn', /corn (cob|perce)|sweetcorn|^corn$/, 2, 1, 'n', {}], ['pineapple', /pineapple/, 2.5, 1, 'n', {}], ['apples', /\bapples?\b(?! cider)/, 4, 1000, 'g', {kg, each: 150}], ['avocado', /avocado/, 2, 1, 'n', {}], ['pomegranate', /pomegran/, 5, 1, 'n', {one: 1}],
    ['sesame oil', /sesame oil/, 5, 150, 'ml', {}], ['spray oil', /(spray|oil) (oil|spray)/, 6, 1, 'n', {one: 1}], ['olive oil', /olive oil/, 14, 1000, 'ml', {}], ['cooking oil', /\boil\b/, 6, 1000, 'ml', {}], ['soy sauce', /soy sauce/, 4, 500, 'ml', {}], ['oyster sauce', /oyster sauce/, 4, 250, 'ml', {}], ['hoisin sauce', /hoisin/, 4, 250, 'ml', {}], ['Worcestershire sauce', /worcester/, 3.5, 250, 'ml', {}], ['barbecue sauce', /(barbecue|bbq) sauce/, 4.5, 500, 'ml', {}], ['mayonnaise', /mayo|aioli/, 5, 400, 'ml', {}], ['mustard', /mustard/, 4, 200, 'ml', {}],
    ['balsamic vinegar', /balsamic/, 5, 250, 'ml', {}], ['cider vinegar', /cider vinegar/, 4, 500, 'ml', {}], ['rice vinegar', /rice (wine )?vinegar/, 4, 250, 'ml', {}], ['wine vinegar', /wine vinegar/, 4.5, 500, 'ml', {}], ['white vinegar', /vinegar/, 2, 1000, 'ml', {}], ['honey', /honey/, 9, 375, 'ml', {}], ['maple syrup', /maple/, 9, 250, 'ml', {}], ['molasses', /molasse|treacle/, 6, 375, 'ml', {}], ['stevia', /stevia/, 7, 200, 'g', {}], ['icing sugar', /icing sugar/, 3, 500, 'g', {}], ['brown sugar', /brown sugar/, 3, 500, 'g', {}], ['caster sugar', /caster sugar/, 3, 500, 'g', {}], ['sugar', /sugar/, 3, 1500, 'g', {}],
    ['almond meal', /almond meal|ground almond/, 7, 200, 'g', {}], ['nuts', /walnut|pecan|almond|cashew|peanut/, 6, 150, 'g', {}], ['cornflour', /corn ?flour|corn ?starch/, 2.5, 300, 'g', {}], ['flour', /flour/, 2.5, 1500, 'g', {}], ['baking powder', /baking powder/, 3, 200, 'g', {}], ['baking soda', /baking soda/, 2.5, 500, 'g', {}], ['yeast', /yeast/, 6, 130, 'g', {}], ['cocoa', /cocoa/, 6, 200, 'g', {}], ['vanilla', /vanilla/, 5, 50, 'ml', {}], ['food colouring', /food colou?r/, 3, 50, 'ml', {one: 1}], ['rosewater', /rose ?water/, 6, 250, 'ml', {}],
    ['coffee', /coffee/, 7, 100, 'g', {one: 1}], ['tea', /\btea\b/, 4, 1, 'n', {one: 1}], ['beer', /beer|lager/, 3, 330, 'ml', {}], ['cider', /\bcider\b/, 3.5, 330, 'ml', {}], ['bourbon', /bourbon|whisk(e?y)|\b(rum|vodka|gin)\b/, 45, 1000, 'ml', {at: LIQUOR}], ['wine', /\bwine\b/, 12, 750, 'ml', {}], ['tacos', /taco|tortilla/, 5, 10, 'n', {}], ['dumpling wrappers', /wrapper/, 4, 1, 'n', {one: 1}], ['roti', /\brotis?\b/, 5, 5, 'n', {}], ['flat breads', /flat ?bread|pita|naan/, 4, 1, 'n', {one: 1}], ['buns', /\bbuns?\b|slider/, 4, 6, 'n', {}], ['bread', /bread(?! ?crumb)/, 3, 1, 'n', {one: 1}], ['macaroni', /macaroni|pasta|spaghetti/, 2, 500, 'g', {}], ['couscous', /couscous/, 4, 500, 'g', {}], ['rice', /\brice\b/, 3.5, 1000, 'g', {}], ['breadcrumbs', /crumb/, 3, 250, 'g', {}], ['pickles', /pickle|gherkin/, 5, 400, 'g', {}],
  ];
  const SUPER = 'A supermarket', PLACES = [SUPER, BUTCHER, WOOD, LIQUOR, ASIAN, BREW, BBQ, 'Somewhere else'];
  const HAVE = /leftover|^(sauce|pudding|hot liquid|boneless|glaze|no extra salt|green herb stock|yeast water|pork glaze|chicken glaze)$/i;      // made from other things on the list, or already in the fridge
  const ROW = Object.fromEntries(GOODS.map(g => [g[0], g]));
  // The one name a thing goes by here, so "Pams plain flour 1.5kg" on a receipt is the flour on the list.
  function nameOf(t) { const k = K.keyOf(String(t || '').replace(/^[\d.\/\u00bc-\u00be\u2150-\u215e]+\s*(?:x\b|g\b|kg\b|ml\b|l\b|tsps?\b|tbsps?\b|cups?\b|cans?\b|bunch(?:es)?\b(?: of)?|packs?\b(?: of)?)?\s*/i, '')), g = k && GOODS.find(g => g[1].test(k)); return g ? g[0] : k; }
  // "1.5 kg", "500g", "2 L", "12 pack" or just "1"
  function sizeOf(t) {
    const m = /(\d+(?:[.,]\d+)?)\s*(kg|kilos?|g|gm|grams?|ml|l|litres?|ltr|pk|packs?|each|ea)?\b/i.exec(String(t || '')); if (!m) return null; const q = Number(m[1].replace(',', '.')), u = (m[2] || '').toLowerCase(); if (!(q > 0)) return null;
    return /^k/.test(u) ? {q: q * 1000, u: 'g'} : /^g/.test(u) ? {q, u: 'g'} : u === 'ml' ? {q, u: 'ml'} : /^l/.test(u) ? {q: q * 1000, u: 'ml'} : {q, u: 'n'};
  }
  const sizeText = ({q, u}) => u === 'n' ? q === 1 ? 'each' : `${+q.toFixed(1)} pack` : q >= 1000 ? `${+(q / 1000).toFixed(2)} ${u === 'g' ? 'kg' : 'L'}` : `${Math.round(q)} ${u}`;
  const money = n => n < 10 ? '$' + n.toFixed(2) : '$' + Math.round(n);
  // What you would pay for enough of one thing: whole packs, or by weight where it is sold that way.
  function cost(x, c, {p, q, u}) {
    const g = ROW[c], o = g?.[5] || {}; if (o.one) return p; let need = 0;
    if (x.n && u !== 'n' && o.each) need = (x.unit && !/rack|whole/.test(x.unit) ? 1 : x.n) * o.each; else if (x.n && u === 'n') need = o.bunch ? x.n / o.bunch : x.unit && !/^(clove|leaf|can|bottle|bar|bulb)$/.test(x.unit) ? 1 : c === 'garlic' && x.unit !== 'clove' ? x.n * 10 : x.n;
    if (u === 'n' && !x.n) need = o.each && (x.g || x.ml) ? (x.g || x.ml) / o.each : q;      // a price for one, and an amount by weight
    else if (u !== 'n') need = Math.max(need, x.g || 0, x.ml || 0);
    if (!need) need = o.kg ? Math.min(q, 500) : q;
    return o.kg ? p * need / q : p * Math.max(1, Math.ceil(need / q - .05));
  }
  // book: {[name]: {[shop]: {p, q, u, at}}}. no: {[name]: {[shop]: true}}. place: {[name]: where}.
  function compare(list, {book = {}, no = {}, place = {}} = {}) {
    const rows = [], unknown = [], away = [], shops = SHOPS.map(([id, name]) => ({id, name, total: 0, items: 0, real: 0, missing: []}));
    for (const x of list.filter(x => !x.done)) {
      const label = x.text || x.name, parsed = x.text ? {...x, ...(s => s ? {[s.u]: s.q} : {})(/^\d/.test(x.text) ? sizeOf(x.text) : null)} : x, c = nameOf(x.text || x.name); if (HAVE.test(x.text || x.name) || HAVE.test(c)) continue;
      const g = ROW[c], at = {}, mine = book[c] || {}, off = no[c] || {}, where = place[c] === SUPER ? '' : place[c] || g?.[5].at || '';
      for (const [id] of SHOPS) if (mine[id] && !off[id]) at[id] = {cost: cost(parsed, c, mine[id]), real: true, at: mine[id].at};
      const seen = SHOPS.filter(([id]) => at[id]), typical = seen.length ? seen.reduce((n, [id, , by]) => n + at[id].cost / by, 0) / seen.length : g && !where ? cost(parsed, c, {p: g[2], q: g[3], u: g[4]}) : null;      // a real price at one shop makes a better guess for the others
      if (typical != null) for (const [id, , by] of SHOPS) if (!at[id] && !off[id]) at[id] = {cost: typical * by, real: false};
      const row = {x, c, label, at, where: ''}; rows.push(row);
      if (!Object.keys(at).length) { if (where || SHOPS.every(([id]) => off[id])) { row.where = where || 'Somewhere else'; const e = mine.else || (g && {p: g[2], q: g[3], u: g[4]}); row.cost = e ? cost(parsed, c, e) : 0; row.real = !!mine.else; away.push(row); } else unknown.push(row); continue; }
      const real = SHOPS.filter(([id]) => at[id]?.real); if (real.length > 1) { const low = Math.min(...real.map(([id]) => at[id].cost)), l = real.filter(([id]) => at[id].cost < low + .005); if (l.length < real.length) row.best = l[0][0]; }
      for (const s of shops) if (at[s.id]) { s.total += at[s.id].cost; s.items++; if (at[s.id].real) s.real++; } else s.missing.push(row);
    }
    // Only name a cheapest shop when most of the list has real prices at two or more of them.
    const sure = shops.filter(s => s.items && s.real >= s.items / 2 && !s.missing.length).sort((a, b) => a.total - b.total), cheapest = sure.length > 1 && sure[1].total - sure[0].total >= 1 ? sure[0].id : '';
    return {rows, unknown, away, shops, cheapest, real: rows.some(r => SHOPS.some(([id]) => r.at[id]?.real))};
  }
  // The AI's copy of a receipt: the shop, then "plain flour | 2.49 | 1.5 kg | 1" on each line.
  function receipt(text) {
    const l = String(text || '').split('\n').map(x => x.trim()).filter(Boolean), head = l[0] || '', shop = /pak.?n.?save/i.test(head) ? 'pns' : /woolworths|countdown/i.test(head) ? 'ww' : /new world/i.test(head) ? 'nw' : '';
    return {shop, items: l.slice(head.includes('|') ? 0 : 1).map(t => {
      const [name, paid, size, n] = t.replace(/^[-*|]\s*/, '').split('|').map(x => x.trim()), p = Number(String(paid || '').replace(/[^\d.]/g, '')), many = Math.max(1, Math.round(Number(n) || 1)); if (!name || !(p > 0)) return null;
      const c = nameOf(name), g = ROW[c]; let s = sizeOf(size); if (!s || s.u === 'n' && g && g[4] !== 'n' && !g[5].each) s = g ? {q: g[3], u: g[4]} : {q: 1, u: 'n'}; else if (g?.[5].one) s = {q: 1, u: 'n'};
      return {name, c, known: !!g, p: +(p / many).toFixed(2), ...s};
    }).filter(Boolean)};
  }
  // A shared price that is nothing like the usual one is a slip or a prank.
  function sane(c, {p, q, u}) { const g = ROW[c]; if (!(p > 0 && p < 1000 && q > 0 && q < 1e5 && /^(g|ml|n)$/.test(u))) return false; if (!g || g[4] !== u) return true; const x = p / q / (g[2] / g[3]); return x > 1 / 8 && x < 8; }
  // The newest price for each thing at each shop, from this phone or from anyone.
  function merge(own, theirs) {
    const out = {}; for (const [c, l] of Object.entries(own || {})) out[c] = {...l};
    for (const x of theirs || []) if (ROW[x.name] && (SHOP[x.shop] || x.shop === 'else') && sane(x.name, x)) { const l = out[x.name] ||= {}; if (!l[x.shop] || l[x.shop].at < x.at) l[x.shop] = {p: x.p, q: x.q, u: x.u, at: x.at}; }
    return out;
  }
  // From a backup file: only what fits is kept. Null when there is nothing.
  function tidy(kind, d) {
    if (!d || typeof d !== 'object' || Array.isArray(d)) return null; const out = {}, ok = s => SHOP[s] || s === 'else';
    for (const [c, v] of Object.entries(d).slice(0, 2000)) {
      if (c.length > 80 || c === '__proto__') continue; if (kind === 'places') { if (PLACES.includes(v)) out[c] = v; continue; } if (!v || typeof v !== 'object') continue;
      const l = Object.entries(v).filter(([s, x]) => ok(s) && (kind === 'notsold' ? typeof x === 'boolean' : x && sane(c, x) && x.at > 0)).map(([s, x]) => [s, kind === 'notsold' ? x : {p: +x.p, q: +x.q, u: x.u, at: +x.at}]); if (l.length) out[c] = Object.fromEntries(l);
    }
    return Object.keys(out).length ? out : null;
  }
  const api = {tidy, PLACES, SUPER, sane, merge, SHOPS, SHOP, nameOf, sizeOf, sizeText, money, cost, compare, receipt, known: c => !!ROW[c], pack: c => ROW[c] && {q: ROW[c][3], u: ROW[c][4]}, whereOf: c => ROW[c]?.[5].at || ''};
  if (typeof module !== 'undefined') { module.exports = api; return; }
  root.PriceSums = api;

  /* ---------- the pages ---------- */
  root.Prices = a => {
    const {h, say, draw, arr} = a, app = a.app, obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
    const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn(e.message); } };
    let theirs = arr(load('prices', [])), looked = 0, edit = null, rec = null, busy = false, turn = 0;
    const on = () => /^#(shop|prices)$/.test(location.hash);
    async function sync() {
      const share = a.share(); if (!share || Date.now() - looked < 600000) return; looked = Date.now();
      try { await send(); const d = await share.prices(); theirs = arr(d.prices); store('prices', theirs); if (on() && !edit && document.activeElement?.tagName !== 'SELECT') draw(); } catch (e) { looked = Date.now() - 540000; if (e.code !== 'not found') console.warn('prices', e.message); }
    }
    // Only the shop, the item, its price and size are sent, and only for things the app knows. They wait here when there is no internet.
    async function send() { const share = a.share(), l = arr(load('pricewait', [])); if (!share || !l.length) return; await share.sendPrices(l.slice(0, 100)); store('pricewait', arr(load('pricewait', [])).slice(Math.min(100, l.length))); }
    async function keep(list) {      // [{c, shop, p, q, u}]
      const at = Date.now(), own = {...obj(app().prices)}; for (const {c, shop, p, q, u} of list) own[c] = {...own[c], [shop]: {p, q, u, at}};
      const no = {...obj(app().notsold)}; for (const {c, shop} of list) if (no[c]?.[shop]) { no[c] = {...no[c]}; delete no[c][shop]; }
      if (!await a.setApp({prices: own, notsold: no}, false)) return false;
      if (a.share()) { store('pricewait', [...arr(load('pricewait', [])), ...list.filter(x => api.known(x.c)).map(x => ({name: x.c, shop: x.shop, p: x.p, q: x.q, u: x.u}))].slice(-400)); send().catch(e => console.warn('prices wait', e.message)); }
      return true;
    }
    const sums = () => compare(arr(app().shop), {book: merge(obj(app().prices), theirs), no: obj(app().notsold), place: obj(app().places)});
    const total = n => '$' + (n < 20 ? n.toFixed(2) : Math.round(n)), day = at => new Date(at).toLocaleDateString('en-NZ', {day: 'numeric', month: 'short'});
    const table = s => h('ul', {class: 'list shops'}, s.shops.map(x => h('li', {'data-shop': x.id}, h('span', {}, x.name, h('span', {class: 'sub'}, [x.id === s.cheapest ? 'Cheapest for this list' : '', x.real ? `${x.real} of ${x.items} prices are real` : x.items ? 'Rough guess' : '', x.missing.length ? `Without ${x.missing.map(r => r.c).join(', ')}` : ''].filter(Boolean).join('. '))), h('b', {}, total(x.total)))));
    const howSure = s => s.real ? 'Anything without a real price yet is a rough guess.' : 'These are rough guesses, not today\u2019s prices, and the difference between shops is only the usual one. Add a receipt to make it real.';
    // The short version on the shopping list.
    function card() {
      sync(); const s = sums(); if (!s.rows.length) return null;
      return h('button', {class: 'opt1', id: 'compare', onclick: () => { edit = null; location.hash = 'prices'; }}, 'Compare prices and where to go', s.shops.some(x => x.items) ? h('span', {class: 'sub'}, `${s.real ? 'About' : 'Rough guess:'} ${s.shops.map(x => `${total(x.total)} at ${x.name}`).join(', ')}`) : null);
    }
    // Where to get one thing, for the small writing under it.
    function whereFor() { const by = new Map(sums().rows.map(r => [r.x.id, r.where ? `Get it from: ${r.where}` : r.best ? `Cheapest at ${SHOP[r.best]}` : ''])); return x => by.get(x.id) || ''; }
    function editor(r) {
      const e = edit, set = k => ev => { e[k] = ev.target.value; }, no = obj(app().notsold)[r.c]?.[e.shop];
      const fill = () => { const was = merge(obj(app().prices), theirs)[r.c]?.[e.shop], k = was || api.pack(r.c) || {q: 1, u: 'n'}; e.p = was ? String(was.p) : ''; e.size = k.u === 'n' ? String(k.q) : sizeText(k); };
      if (e.p === undefined) fill();
      const done = async () => {
        const p = Number(String(e.p).replace(/[^\d.]/g, '')), s = sizeOf(e.size); if (!(p > 0 && p < 1000)) { say('Type the price, such as 4.50.', true); return; } if (!s) { say('Type the size, such as 500 g, 1 L or 6.', true); return; }
        if (!sane(r.c, {p, ...s})) { say('That price and size do not look right together. Check the size, such as 500 g or 1.5 kg.', true); return; }
        if (await keep([{c: r.c, shop: e.shop, p, ...s}])) { const where = e.shop === 'else' ? 'somewhere else' : SHOP[e.shop]; edit = null; draw(); say(`Saved the price of ${r.c} at ${where}.`); } };
      return h('div', {class: 'priceedit'},
        h('label', {for: 'pr-shop'}, 'Shop'), h('select', {id: 'pr-shop', onchange: ev => { e.shop = ev.target.value; fill(); draw(); }}, [...SHOPS.map(([id, name]) => [id, name]), ['else', 'Somewhere else']].map(([id, name]) => h('option', {value: id, selected: e.shop === id}, name))),
        h('div', {class: 'pair'}, h('div', {}, h('label', {for: 'pr-p'}, 'Price ($)'), h('input', {id: 'pr-p', inputmode: 'decimal', autocomplete: 'off', value: e.p, oninput: set('p')})), h('div', {}, h('label', {for: 'pr-size'}, 'For how much'), h('input', {id: 'pr-size', autocomplete: 'off', value: e.size, oninput: set('size')}))),
        h('div', {class: 'row', style: 'margin-top:12px'}, h('button', {class: 'main', id: 'pr-save', onclick: done}, 'Save price'), h('button', {onclick: () => { edit = null; draw(); }}, 'Cancel')),
        e.shop === 'else' ? null : h('button', {class: 'link', id: 'pr-no', onclick: () => { const n = {...obj(app().notsold)}; n[r.c] = {...n[r.c], [e.shop]: !no}; a.setApp({notsold: n}); }}, no ? `${SHOP[e.shop]} does sell it` : `${SHOP[e.shop]} does not sell it`),
        h('label', {for: 'pr-place'}, 'Where you get it'), h('select', {id: 'pr-place', onchange: ev => { a.setApp({places: {...obj(app().places), [r.c]: ev.target.value}}); }}, PLACES.map(p => h('option', {value: p, selected: (r.where || SUPER) === p}, p))));
    }
    function view() {
      sync(); const s = sums(), places = [...new Set(s.away.map(r => r.where))];
      const change = r => h('button', {class: 'link', 'aria-label': `Change the price of ${r.label}`, onclick: () => { edit = {id: r.x.id, shop: SHOPS.find(([id]) => !r.at[id]?.real)?.[0] || 'pns'}; if (r.where) edit.shop = 'else'; draw(); }}, 'Change');
      const row = r => h('li', {class: 'pricerow'}, h('div', {class: 'headrow'}, h('span', {}, K.line(r.x)), edit?.id === r.x.id ? null : change(r)),
        r.where ? h('span', {class: 'sub'}, r.cost ? `${r.real ? '' : 'Roughly '}${money(r.cost)}` : 'No price yet') : SHOPS.some(([id]) => r.at[id]) ? h('span', {class: 'sub three'}, SHOPS.map(([id, name]) => h('span', {class: r.best === id ? 'best' : ''}, name, h('br'), r.at[id] ? (r.at[id].real ? money(r.at[id].cost) : '~' + money(r.at[id].cost)) : 'Not sold', r.at[id]?.real ? h('span', {class: 'when'}, day(r.at[id].at)) : null))) : h('span', {class: 'sub'}, 'No price yet, so it is not in the totals'),
        edit?.id === r.x.id ? editor(r) : null);
      if (!s.rows.length) return [h('h2', {}, 'Where to shop'), h('p', {class: 'late'}, 'Your shopping list is empty. Add a recipe to it first.'), h('button', {class: 'main', onclick: () => { location.hash = 'shop'; }}, 'Open the shopping list')];
      const supers = s.rows.filter(r => !r.where && !s.unknown.includes(r));
      return [h('h2', {}, 'Where to shop'), s.shops.some(x => x.items) ? [table(s), h('p', {class: 'sub', id: 'howsure'}, howSure(s))] : null,
        a.share() ? h('button', {class: 'main', id: 'addreceipt', style: 'width:100%', onclick: () => { location.hash = 'receipt'; }}, 'Add prices from a receipt') : null,
        places.length ? [h('h3', {}, 'Get these somewhere else'), h('p', {class: 'sub'}, 'Supermarkets do not always have these, so they are not in the totals above.'), places.map(p => [h('h4', {}, p), h('ul', {class: 'list'}, s.away.filter(r => r.where === p).map(row))])] : null,
        supers.length ? [h('h3', {}, 'At the supermarket'), h('p', {class: 'sub'}, 'What you would pay for enough of each thing. ~ means a rough guess.'), h('ul', {class: 'list'}, supers.map(row))] : null,
        s.unknown.length ? [h('h3', {}, 'No price yet'), h('ul', {class: 'list'}, s.unknown.map(row))] : null,
        h('details', {id: 'aboutprices'}, h('summary', {}, 'How this works'), h('p', {}, 'The app cannot see the shops\u2019 own prices. It starts with rough guesses, then uses prices from receipts and ones typed in.'), h('p', {}, 'You pay for whole packs, so a spoon of paprika counts as a jar. Tick off anything you already have on your shopping list and it drops out of the totals.'), a.share() ? h('p', {}, 'Prices you add are shared with everyone who uses the app: the shop, the item, its price and size. Your name and the receipt are never shared.') : null, h('p', {}, 'Specials and prices change, so check before you go out of your way. For today\u2019s prices there is a free app called Grocer: copy your list and look things up there.'), h('button', {id: 'copylist', onclick: () => a.copy(s.rows.map(r => K.line(r.x)).join('\n'))}, a.WEB ? 'Copy my list' : 'Send my list')),
        h('p', {class: 'sub'}, 'The usual gap between shops is from Consumer NZ, June 2026.')];
    }
    /* ---------- a receipt ---------- */
    const box = h('input', {type: 'file', accept: 'image/*', id: 'receiptfiles', multiple: true, style: 'display:none'});
    box.addEventListener('change', async () => {
      const files = [...box.files].slice(0, 4), me = ++turn; box.value = ''; if (!files.length || busy) return; busy = true; rec = null; draw();
      try {
        const t = await a.share().receipt((await a.shrink(files)).join('\n')); if (me !== turn) return; const r = receipt(t), want = new Set(arr(app().shop).map(x => nameOf(x.text || x.name)));
        const use = r.items.filter(x => (x.known || want.has(x.c)) && sane(x.c, x)).filter((x, i, l) => l.findIndex(y => y.c === x.c) === i).map(x => ({...x, on: true, p: x.p.toFixed(2), size: x.u === 'n' ? String(x.q) : sizeText(x)}));
        busy = false; if (!use.length) { draw(); say('No food prices could be read. Lay the receipt flat in good light and take a closer photo.', true); return; }
        rec = {shop: r.shop, items: use, left: r.items.length - use.length}; draw(true); say('');
      } catch (e) { if (me !== turn) return; console.error(e); busy = false; draw(); say(a.why(e.code) || 'That could not be read. Check your internet, then try again.', true); }
    });
    function viewReceipt() {
      if (busy) return [h('h2', {}, 'Add a receipt'), h('p', {class: 'late', role: 'status'}, 'Reading your receipt\u2026 This can take up to a minute.'), h('button', {onclick: () => { turn++; busy = false; draw(); say('Cancelled. Nothing was added.'); }}, 'Cancel')];
      if (!rec) return [h('h2', {}, 'Add a receipt'), h('p', {}, 'Take a photo of a receipt from Pak\u2019nSave, Woolworths or New World. For a long one, take up to 4 photos.'), h('button', {class: 'main', id: 'pickreceipt', style: 'width:100%', onclick: () => box.click()}, 'Choose photos'), box, h('p', {class: 'sub', style: 'margin-top:14px'}, 'A free AI reads it, then you check the prices. The photo is not kept. Fold over anything private, such as your name or card number. Only the shop, items, prices and sizes are shared.')];
      const save = async () => {
        if (!rec.shop) { say('Choose which shop it is from.', true); return; } const l = [];
        for (const x of rec.items.filter(x => x.on)) { const p = Number(String(x.p).replace(/[^\d.]/g, '')), s = sizeOf(x.size); if (!(p > 0) || !s || !sane(x.c, {p, ...s})) { say(`Check the price and size of ${x.c}, or untick it.`, true); return; } l.push({c: x.c, shop: rec.shop, p, ...s}); }
        if (!l.length) { say('Tick at least one price to save.', true); return; }
        if (await keep(l)) { const n = l.length, name = SHOP[rec.shop]; rec = null; edit = null; history.back(); setTimeout(() => say(`Saved ${n} ${n === 1 ? 'price' : 'prices'} from ${name}.`), 150); } };
      return [h('h2', {}, 'Check the prices'), h('p', {class: 'label'}, 'Which shop?'), h('div', {class: 'even shopseg'}, SHOPS.map(([id, name]) => h('button', {'aria-pressed': String(rec.shop === id), onclick: () => { rec.shop = id; draw(); }}, name))),
        h('p', {class: 'sub'}, 'The size is often a guess, as receipts do not always say. Fix any that are wrong and untick any you do not want.'),
        h('ul', {class: 'list', id: 'readprices'}, rec.items.map(x => h('li', {class: 'pricerow'}, h('button', {class: 'tick', role: 'checkbox', 'aria-checked': String(x.on), onclick: () => { x.on = !x.on; draw(); }}, h('span', {class: 'box', 'aria-hidden': 'true'}, x.on ? '\u2713' : ''), h('span', {}, x.c, h('span', {class: 'sub'}, x.name))),
          x.on ? h('div', {class: 'pair'}, h('input', {'aria-label': `Price of ${x.c} in dollars`, inputmode: 'decimal', autocomplete: 'off', value: x.p, oninput: e => { x.p = e.target.value; }}), h('input', {'aria-label': `Size of ${x.c}`, autocomplete: 'off', value: x.size, oninput: e => { x.size = e.target.value; }})) : null))),
        rec.left ? h('p', {class: 'sub'}, `${rec.left} other ${rec.left === 1 ? 'thing was' : 'things were'} left out, as no recipe uses them.`) : null,
        h('div', {class: 'row', style: 'margin-top:18px'}, h('button', {class: 'main', id: 'savereceipt', onclick: save}, 'Save prices'), h('button', {onclick: () => { rec = null; draw(true); }}, 'Start again'))];
    }
    return {card, whereFor, view, viewReceipt, sync};
  };
})(typeof window === 'undefined' ? globalThis : window);

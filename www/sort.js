/* Sorts a whole pasted recipe into its name, ingredients, steps, times and heat. Works on the phone, without internet.
   Anything it cannot place is handed back in `left`, so nothing disappears without being seen. */
(function (root) {
  'use strict';
  const Calc = typeof module === 'object' && module.exports ? require('./calc.js') : root.Calc;
  const V = '½¼¾⅓⅔⅛⅜⅝⅞', Q = `(?:\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d+(?:[.,]\\d+)?\\s?[${V}]|\\d+(?:[.,]\\d+)?|[${V}])`;
  const UNITS = 'g|gms?|grams?|kgs?|kilos?|mls?|l|lit(?:re|er)s?|tsps?|teaspoons?|tbsps?|tbs|tblsp|tablespoons?|cups?|oz|ounces?|lbs?|pounds?|cloves?|cans?|tins?|pinch(?:es)?|handfuls?|bunch(?:es)?|sprigs?|slices?|racks?|packets?|packs?|sticks?|bottles?|jars?|sheets?|knobs?|dash(?:es)?';
  const HEAD = {
    ing: /^(?:(?:the )?ingredients?(?: list)?|ingredients? (?:you(?:'ll| will)? need|needed|for\b.{1,40})|what you(?:'ll| will)? need|you(?:'ll| will) need|shopping list)$/i,
    steps: /^(?:(?:the |cooking )?(?:method|directions?|instructions?|steps|procedure|process|preparation|cooking)|(?:cooking|preparation|step.by.step) (?:instructions|method|directions|steps)|how to (?:make|cook|prepare|do)\b.{0,40}|to (?:make|cook)|what to do|method \([^)]*\))$/i,
    notes: /^(?:(?:recipe |cook'?s? |chef'?s? )?(?:notes?|tips?)(?: (?:and|&) (?:notes?|tips?|tricks))?|equipment(?: needed)?|storage|to store|serving suggestions?|substitutions?|variations?|faqs?|did you make this recipe\b.*|video|comments?|reviews?|related recipes|you (?:may|might) also (?:like|enjoy)\b.*|more recipes\b.*)$/i,
    junk: /^(?:nutrition(?:al)?(?: (?:facts|information|info))?(?: .*)?)$/i};
  const JUNK = /^(?:jump to (?:recipe|video)|print(?: recipe)?|pin(?: recipe| it)?|save(?: recipe)?|share(?: (?:this|recipe).*)?|rate(?: (?:this|recipe).*)?|(?:leave a )?(?:comment|review)|advertisement|ad|cook mode.*|prevent your screen.*|(?:[123]\/?[24]?x\s*)+|us customary.*|metric|copy to clipboard|see more|\.{0,3}\s*more|follow (?:me|us|for|@).*|like and (?:follow|share).*|subscribe.*|https?:\/\/\S+|www\.\S+|(?:#[\w-]+\s*)+|[★☆⭐\s]+|\d(?:\.\d+)? (?:from|stars?).*(?:votes?|reviews?|ratings?)?|[-_=*~.\s]+)$/i;
  // Words a step starts with. Used when there are no headings to go by.
  const VERB = /^(?:(?:first(?:ly)?|then|next|now|finally|once|when|while|after|meanwhile|carefully|gently|in a|in the|in another|using|on a|to (?:make|serve|cook|assemble)|for the)\b|(?:add|allow|finely|roughly|thinly|get|open|grind|strip|quarter|halve|thaw|sterilise|wrap|crumble|inject|dilute|rub|apply|arrange|assemble|bake|baste|beat|blend|boil|bring|brown|brush|build|carve|chill|chop|coat|combine|cook|cool|cover|cream|crush|cut|dice|dip|discard|divide|drain|drizzle|dry|enjoy|fill|flip|fold|fry|garnish|grate|grease|grill|heat|insert|keep|knead|ladle|lay|layer|leave|let|light|line|lower|make|marinate|mash|massage|measure|melt|mix|move|pat|peel|place|poke|position|pour|preheat|prepare|press|pull|put|reduce|refrigerate|reheat|remove|repeat|rest|return|rinse|roast|roll|rub|sauté|saute|score|sear|season|separate|serve|set|shape|shred|sift|simmer|skewer|slice|smoke|soak|spoon|spread|sprinkle|spritz|start|steam|stir|store|strain|stuff|take|taste|tenderise|tie|tip|toast|top|toss|transfer|trim|turn|unwrap|use|wait|warm|wash|whisk|wipe|wrap)\b(?!-))/i;
  const PART = /\b(?:rub|sauce|marinade|glaze|topping|dressing|filling|base|dough|icing|frosting|slaw|brine|crust|batter|salad|garnish|mixture|patties|burgers?|spritz|mop|to serve|serving)$/i;
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const strip = t => t.replace(/^[^\w\s"'“‘(#½¼¾⅓⅔⅛⅜⅝⅞À-ɏ]+\s*/u, '').replace(/^o\s+(?=\d)/, '');
  const bare = t => strip(t).replace(/[\s:.\-–—]+$/, '').replace(/[’]/g, "'").trim();

  // ---- one line at a time
  function tidy(l) {
    return l.replace(/[\u200b-\u200d\ufeff\ufe0f\u2060]/g, '').replace(/[\u00a0\u2009\u202f\t]/g, ' ').replace(/^\s*#{1,6}\s+/, '').replace(/\*\*|__/g, '').replace(/^\s*\[[ x]?\]\s*/i, '- ').replace(/[\u2044\u2215]/g, '/').replace(/\\([-.*#_])/g, '$1').replace(/ {2,}/g, ' ').trim();
  }
  const bullet = l => /^(?:[-–•*·▢□☐◦‣●○▪✔✅☑]|o(?= \d))\s*/u.test(l);
  // "500g/1.1lb brisket" and "1.1 lb (500 g) brisket" keep the metric amount.
  function metric(t) {
    const I = '(?:lbs?|pounds?|oz|ounces?)', M = '(?:g|gms?|grams?|kgs?|ml|mls|l)';
    return t.replace(new RegExp(`^(${Q}\\s?${M})\\s*(?:/|\\||\\(|\\bor\\b)\\s*(?:about |approx\\.? )?${Q}(?:\\s?[-–]\\s?${Q})?\\s?${I}\\b\\.?\\s*\\)?\\s*`, 'i'), '$1 ')
      .replace(new RegExp(`^${Q}\\s?${I}\\b\\.?\\s*(?:/|\\||\\(|\\bor\\b)\\s*(?:about |approx\\.? )?(${Q}\\s?${M})\\b\\s*\\)?\\s*`, 'i'), '$1 ');
  }
  const amountFirst = new RegExp(`^(?:about |approx\\.? )?${Q}\\s*(?:(?:-|–|to|x|×)\\s*${Q}\\s*)?(?:${UNITS})?\\b`, 'i'), amountOnly = new RegExp(`^${Q}\\s*(?:(?:-|–|to)\\s*${Q}\\s*)?(?:${UNITS})?\\.?$`, 'i'), amountLast = new RegExp(`[\\s:–-]${Q}\\s*(?:${UNITS})$`, 'i');
  const numbered = t => /^(?:step\s*)?\d{1,2}\s*(?:[.):]\s+|[.)](?=[A-Z]))\S/i.test(t) || /^step\s*\d{1,2}\b/i.test(t);
  const isAmount = t => (new RegExp(`^${Q}`).test(t) && !numbered(t) && !/^\d+\s*(?:hours?|hrs?|minutes?|mins?|°)/i.test(t)) || /^(?:a |an |one |two |three |half )(?:\w+ )?(?:pinch|handful|splash|drizzle|dash|knob|bunch|few|couple|squeeze|sprinkle|cup|clove)/i.test(t) || amountLast.test(t);
  const sentence = t => t.length > 90 || (/[.!]$/.test(t) && t.split(' ').length > 4);
  function looks(raw) {
    const t = strip(raw);
    if (numbered(t)) return 'step';
    if (isAmount(t)) return t.length > 130 ? 'step' : 'ing';
    if (VERB.test(t) && t.split(' ').length > 2) return 'step';
    if (/\b(?:to taste|for (?:serving|garnish|frying|greasing|dusting)|to serve|optional\)?)$/i.test(t) && t.length < 80) return 'ing';
    return sentence(t) ? 'prose' : bullet(raw) && t.length < 60 ? 'ing' : '';
  }

  // ---- people, times and heat
  const NUM = {one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12};
  function minutes(t) {
    let s = String(t).toLowerCase().replace(/[½¼¾]/g, (c, at, all) => ({'½': '.5', '¼': '.25', '¾': '.75'})[c]).replace(/(\d) \./g, '$1.').replace(/(^|[^\d])\./g, '$10.').replace(/\b(?:about|approx\.?|around|roughly|and|plus)\b|[,~+]/g, ' ').replace(/\([^)]*\)/g, ' ');
    s = s.replace(/\d+(?:\.\d+)?\s*(?:hours?|hrs?|h|minutes?|mins?)?\s*(?:-|–|to)\s*(?=\d)/g, '').replace(/\s+/g, ' ').trim(); if (!/[a-z]/.test(s)) return null;      // the longer end of a range
    return Calc.duration(s.replace(/[. ]+$/, ''));
  }
  const LABEL = /\b((?:prep(?:aration)?|cook(?:ing)?|bak(?:e|ing)|smok(?:e|ing)|grill(?:ing)?|roast(?:ing)?|total|rest(?:ing)?|marinat(?:e|ing)|chill(?:ing)?|active|additional|ready in|hands.on)(?: ?time)?|servings?|serves|yields?|makes|feeds|portions|(?:oven |bbq |grill |smoker |cooking |pit )?temp(?:erature)?|course|cuisine|category|keywords?|author|calories|difficulty|skill level)\b\s*[:\-–]?\s*/gi;
  const PEOPLE = /^(?:about |approx\.? |up to )?(\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve)(?:\s*(?:-|–|to)\s*(\d+))?\b/i;
  // Reads a line such as "Prep: 20 mins | Cook: 5 hours | Serves 6". False if the line is anything else.
  // Among the steps, "Rest: 20 min" or "Bake 1 hour" is a step, so only a line that says it is a time counts.
  function facts(line, next, out, inSteps) {
    const t = strip(line); if (t.length > 140 || numbered(t)) return 0;
    const m = [...t.matchAll(LABEL)]; if (!m.length || m[0].index) return 0;
    if (/^(?:cook|bak|smok|grill|roast|rest|marinat|chill|total|active|additional)\w*$/i.test(m[0][1]) && (inSteps || !/[:\-–]\s*$/.test(m[0][0])) && !(m[0][0].trim() === t && !inSteps)) return 0;
    let used = 0, borrowed = false;
    for (let i = 0; i < m.length; i++) {
      const k = m[i][1].toLowerCase(), end = m[i + 1]?.index ?? t.length; let v = t.slice(m[i].index + m[i][0].length, end).replace(/[\s|,;•·/]+$/, '').trim(); const was = used;
      if (!v && m.length === 1 && next && next.length < 40 && (/\d/.test(next) || /^(course|cuisine|category|keyword|author|difficulty|skill)/.test(k))) { v = strip(next); borrowed = true; }
      if (/^(course|cuisine|category|keyword|author|calories|difficulty|skill)/.test(k)) { if (/[:\-–]\s*$/.test(m[i][0]) || borrowed) used++; continue; }
      if (/temp/.test(k)) { const h = heat(v); if (h) { out.heat ||= h; used++; } continue; }
      if (/^(serv|yield|makes|feeds|portion)/.test(k)) { const n = PEOPLE.exec(v); if (n && v.length < 45) { const x = +(n[2] || NUM[n[1].toLowerCase()] || n[1]); if (!/^(yield|makes)/.test(k) || /serv|people|portion/i.test(v) || /^[\d\s–-]+$/.test(v)) out.serves ||= x; else out.left.push(t); used++; } continue; }
      const n = minutes(v); if (n == null) continue; used++;
      if (/^prep|^active|^hands/.test(k)) out.prep ??= n; else if (/^(cook|bak|smok|grill|roast)/.test(k)) out.cook ??= n; else if (/^(total|ready)/.test(k)) out.total ??= n; else out.left.push(t.slice(m[i].index, end).trim());
    }
    if (used && used < m.length) out.left.push(t);
    return used ? borrowed ? 2 : 1 : 0;
  }
  const C = f => Math.round((f - 32) * 5 / 9 / 5) * 5;
  const temps = t => [...String(t).matchAll(/(\d{2,3})(?:\s*(?:-|–|to)\s*(\d{2,3}))?\s*(?:°|º|˚|degrees?|deg)?\s*(c|f|celsius|fahrenheit)\b/gi)].map(m => ({at: m.index, end: m.index + m[0].length, c: /^c/i.test(m[3]) ? +m[1] : C(+m[1]), f: /^f/i.test(m[3])}));
  const heat = t => { const l = temps(t).filter(x => x.c >= 60 && x.c <= 350); return (l.find(x => !x.f) || l[0])?.c || null; };
  const CORE = /\b(?:internal|core|probe|thermometer|middle|cent(?:re|er)|thickest)\b/i, FIRE = /\b(?:oven|preheat|pre-heat|bbq|barbecue|barbeque|smoker|grill|kettle|charcoal|pit|cooker|indirect|bake|roast|smoke|heat)\b/i;
  function readHeat(steps, out) {
    for (const s of steps.flatMap(x => x.split(/(?<=[.;!])\s+/))) {
      const l = temps(s); if (!l.length) continue;
      const best = l.filter(x => !x.f).length ? l.filter(x => !x.f) : l, near = x => s.slice(Math.max(0, x.at - 60), x.end + 45);
      for (const x of best) if (x.c >= 45 && x.c <= 100 && CORE.test(near(x)) && !/\boil\b/i.test(near(x))) out.core = x.c;       // the last one is where it ends up
      for (const x of best) if (x.c >= 90 && x.c <= 350 && x.c !== out.core && FIRE.test(s) && !/\boil\b/i.test(near(x))) out.heat ||= x.c;
    }
  }

  // What sort of recipe it is, from its name first and its main ingredient second.
  function type(name, ing) {
    const n = name.toLowerCase().replace(/\s+(?:with|in|–|-)\s.*$|\s*\(.*$/, ''), first = (Calc.ingredients(ing).find(i => i.main)?.item || '').toLowerCase();
    if (/\b(?:rub|seasoning|spice mix)$/.test(n)) return 'Rubs';
    if (/\b(?:sauce|marinade|glaze|gravy|dressing|mayo|aioli|salsa|brine|chimichurri|mop|spritz)$/.test(n)) return 'Sauces and marinades';
    if (/\b(?:cakes?|brownies?|cookies?|biscuits?|muffins?|buns?|(?:flat|garlic )?bread|focaccia|naan|loaf|scones?|slice|pudding|pavlova|crumble|cheesecake|pancakes?|doughnuts?|tart|fudge)\b/.test(n) && !/\b(?:meat|fish|crab|burger|steak|chicken|pork|beef|lamb|potato)\b/.test(n)) return 'Bread and sweets';
    if (/\b(?:salad|slaw|coleslaw|fries|wedges|mash|carrots?|vegetables|veges|kumara|potato(?:es)?|asparagus|corn|beans|mac and cheese|mac & cheese)\b/.test(n) && !/\b(?:chicken|beef|pork|lamb|steak|prawn)\b/.test(n)) return 'Sides and salads';
    const MEAT = [['Chicken', /\b(?:chicken|chook|drumsticks?|wings)\b/], ['Lamb', /\b(?:lamb|mutton|hogget)\b/], ['Pork', /\b(?:pork|bacon|ham|spare ?ribs|baby back)\b/], ['Seafood', /\b(?:fish|salmon|prawns?|shrimp|snapper|mussels?|scallops?|crayfish|paua|squid|tuna|seafood|kahawai)\b/], ['Beef', /\b(?:beef|brisket|steaks?|short ribs?|chuck|burgers?|scotch fillet|sirloin|rump|mince)\b/], ['Other meat', /\b(?:venison|turkey|duck|goat|rabbit|sausages?)\b/]];
    for (const t of [n, first]) { const f = t && MEAT.map(([k, re]) => [k, re.exec(t)?.index ?? -1]).filter(x => x[1] >= 0); if (f?.length) return f[0][0]; }
    return 'Other';
  }

  const split = t => t.split(/(?<=[a-zCF\d)°%][.!])\s+(?=[A-Z“"])/).map(s => s.trim()).filter(Boolean);
  // "1. Rub it. 2. Smoke it." on one line. Only split where the numbers count up, so "serves 4. Adjust the rub" stays whole.
  function inline(t) {
    const out = []; let want = +(/^(?:step\s*)?(\d{1,2})[.):]/i.exec(strip(t)) || [])[1] + 1, from = 0; if (!want) return [t];
    for (const m of t.matchAll(/\s+(?=(?:step\s*)?(\d{1,2})[.):]\s*[A-Z])/gi)) if (+m[1] === want) { out.push(t.slice(from, m.index)); from = m.index + m[0].length; want++; }
    return [...out, t.slice(from)];
  }
  // A paste that lost its line breaks: put them back before the headings, bullets and step numbers.
  function relax(text) {
    let t = text.replace(/\r\n?/g, '\n');
    t = t.replace(/([^\n])[ \t]+(?=(?:Ingredients|INGREDIENTS|Method|METHOD|Directions|DIRECTIONS|Instructions|INSTRUCTIONS)\s*:)/g, '$1\n');
    if (t.split('\n').filter(l => l.trim()).length < 6) t = t.replace(/([^\n])[ \t]+(?=(?:Ingredients|INGREDIENTS|Method|METHOD|Directions|DIRECTIONS|Instructions|INSTRUCTIONS)\s+(?:[\d•\-▢A-Z]))/g, '$1\n').replace(/\s+(?=[•▢□●▪✅☐]\s*\S)/g, '\n');
    return t;
  }

  const join = (a, b) => /[.!?:;,]$/.test(a) || /^[a-z(]/.test(b) || (a.length > 30 && !/^[A-Z]/.test(b)) ? a + ' ' + b : a + '. ' + b;
  // Fewer, longer steps with every word kept: short jobs that follow each other go together. A long wait, lighting
  // the fire, and cooking to a temperature stay on their own, because the plan, the timers and cooking mode need them.
  function group(steps) {
    const LONG = /\b(?:overnight|days?|hours?|hrs?)\b/i, own = s => LONG.test(s) || (Calc.stepTime(s) || 0) >= 15 || (root.Flow?.isLight(s)) || (CORE.test(s) && temps(s).length > 0) || /^(?:rest|leave it to rest|let it rest)\b/i.test(s), section = s => /^[^.:]{3,45}: /.test(s);
    // bits of one sentence first
    const whole = []; for (const s of steps) { const l = whole.length - 1; if (l >= 0 && /^[a-z]/.test(s) && !/[.!?]$/.test(whole[l].t)) { whole[l].t += ' ' + s; whole[l].from.push(s); } else whole.push({t: s, from: [s]}); }
    let out = whole;
    for (const most of [180, 260, 340, 420]) {
      out = []; let last = null, shut = true;
      for (const s of whole) {
        const o = own(s.t); if (last && s.t.length <= 25 && !o) { last.t = join(last.t, s.t); last.from.push(...s.from); continue; }
        if (last && !shut && !o && !section(s.t) && last.t.length + s.t.length <= most) { last.t = join(last.t, s.t); last.from.push(...s.from); } else out.push(last = {t: s.t, from: [...s.from]});
        shut = o;
      }
      if (out.length <= 14) break;
    }
    return out;
  }

  // ---- the parts of a method. "Make the batter" on a line of its own is a title, and "40g cocoa powder" alone belongs to the step above.
  const TITLE = /^(?:prepare|prep|make|bak(?:e|ing)|cook(?:ing)?|rest(?:ing)?|serv(?:e|ing)|cool(?:ing)?|assembl(?:e|y|ing)|divide|decorat(?:e|ing)|finish(?:ing)?|final tips|tips|notes|to serve|to finish|for the|add the)\b/i, DOES = /^(?:mix|fold|whisk|stir|sift|pour|put|place|melt|beat|combine|spread|heat|preheat|brush|bring)\b/i;
  const isTitle = t => t.length > 2 && t.length < 46 && !/[\d.!?:;,]/.test(t) && !DOES.test(t) && (TITLE.test(t) || Calc.isPart(t) || /\b(?:batter|sauce|frosting|icing|ganache|glaze|topping|filling|marinade|dressing|dough|brine|rub)$/i.test(t));
  const bit = t => t.length < 60 && !/[.!:]$/.test(t) && (isAmount(t) || /^(?:pinch|dash|splash|handful|squeeze) of\b/i.test(t) || /^\d{2,3}\s*°/.test(t));
  function parts(steps) {
    const out = [];
    const head = steps.map((s, n) => isTitle(s) && !!steps[n + 1] && !isTitle(steps[n + 1]));
    // Only when the ordinary steps end in full stops, as otherwise a short step looks just like a title.
    const plain = steps.filter((s, n) => !head[n] && !bit(s) && !bit(s.split(': ').pop())), titled = head.filter(Boolean).length > 1 && plain.filter(s => /[.!?:)]$/.test(s)).length > plain.length * .6;
    let title = null;
    steps.forEach((s, n) => {
      if (titled && head[n]) { title = {t: s, n}; return; }
      const prev = out[out.length - 1], tail = prev && !title && /:\s([^:]*)$/.exec(prev.t);
      if (tail && bit(s) && bit(tail[1].split(', ').pop())) { prev.t += ', ' + s; prev.at.push(n); return; }
      out.push(title ? {t: `${title.t}: ${s}`, at: [title.n, n]} : {t: s, at: [n]}); title = null;
    });
    return out;
  }
  // How to show a step: its title, the words that lead in, and a list if it is one.
  function show(step) {
    let t = String(step), title = '', lead = '', list = null; const m = /^([^:]{3,45}): (?=\S)/.exec(t);
    if (m && isTitle(m[1])) { title = m[1]; t = t.slice(m[0].length); }
    const l = /^([^:.]{3,60}): (\S[^]*)$/.exec(t);
    if (l) {
      const bits = l[2].split(new RegExp(`,\\s+(?=${Q}|pinch)|(?<=[a-z)])\\s+(?=${Q}\\s?(?:${UNITS})\\b)`, 'i')).map(x => x.trim());
      if (bits.length > 1 && bits.every(bit)) return {title, lead: l[1], text: '', list: bits};
      return {title, lead: l[1], text: l[2], list: null};
    }
    return {title, lead, text: cap(t), list};
  }

  function sort(text) {
    const out = {name: '', ing: '', steps: '', serves: null, prep: null, cook: null, total: null, heat: null, core: null, type: 'Other', left: []};
    const rows = []; let gap = false;
    for (const raw of relax(String(text || '')).split('\n')) {
      const l = tidy(raw); if (!l) { gap = true; continue; }
      if (JUNK.test(strip(l)) || JUNK.test(l)) continue;
      // "Ingredients: 2 onions, salt" has its first line stuck to the heading
      const m = /^([^:]{3,45}?)\s*(?::|\s[-–])\s+(\S.*)$/.exec(strip(l)), k = m && ['ing', 'steps'].find(h => HEAD[h].test(bare(m[1])));
      if (k && !(k === 'steps' && minutes(m[2]) != null)) { rows.push({l: m[1] + ':', gap, head: k}, {l: m[2], gap: false, stuck: true}); gap = false; continue; }
      const h = l.length < 60 && Object.keys(HEAD).find(h => HEAD[h].test(bare(l))) || (/^ingredients\s*\([^)]*\)\s*:?$/i.test(l) ? 'ing' : null);
      rows.push({l, gap, head: h || null}); gap = false;
    }
    // Some copies put a gap after every line, which then says nothing about where a step ends.
    if (rows.length > 8 && rows.filter(r => r.gap).length > rows.length * .8) for (const r of rows) r.gap = false;
    for (const r of rows) if (r.head === 'ing') { const s = /\((?:serves|for)?\s*(\d+)(?:\s*(?:people|servings?))?\)/i.exec(r.l); if (s) out.serves = +s[1]; }
    // facts, wherever they are
    let part = ''; for (let i = 0; i < rows.length; i++) { const r = rows[i]; if (r.head) { part = r.head; continue; } if (part === 'junk') continue; const f = facts(r.l, rows[i + 1] && !rows[i + 1].head ? rows[i + 1].l : '', out, part === 'steps'); if (f) { r.fact = true; if (f === 2) rows[++i].fact = true; } }
    const live = rows.filter(r => !r.fact), first = live.findIndex(r => r.head === 'ing' || r.head === 'steps'), top = first < 0 ? live : live.slice(0, first), hasIng = live.some(r => r.head === 'ing'), hasSteps = live.some(r => r.head === 'steps');
    // the name: the first short line that is not something else
    const nameless = t => t.length > 120 || (/[.!]$/.test(t) && t.split(' ').length > 6) || isAmount(strip(t)) || numbered(strip(t));
    let at = top.findIndex(r => /^(?:recipe(?: name)?|title|name)\s*[:\-–]\s*\S/i.test(r.l)); if (at < 0) at = top.findIndex((r, i) => i < 6 && !r.head && !nameless(r.l) && !bullet(r.l) && !(/:$/.test(r.l) && PART.test(bare(r.l))));
    if (at >= 0) { const r = top[at]; let n = bare(r.l.replace(/^(?:recipe(?: name)?|title|name)\s*[:\-–]\s*(?=\S)/i, '')).replace(/[^\p{L}\p{N})!?'"%]+$/u, ''); if (n === n.toUpperCase() && /[A-Z]{3}/.test(n)) n = cap(n.toLowerCase()); if (n) { out.name = n.slice(0, 120); r.used = true; } }

    const ing = [], steps = []; let where = '', style = false, open = false, alone = false;
    const addIng = r => {
      let t = metric(strip(r.l)), prev = ing[ing.length - 1];
      const parts = r.stuck ? t.split(/,\s*(?![^(]*\))/) : [], sized = parts.filter(isAmount).length;
      if (parts.length > 2 && sized !== 1) { for (const p of parts) if (p.trim()) ing.push(p.trim().replace(/\.$/, '')); return; }
      if (prev && prev.wait) { ing[ing.length - 1] = metric(prev.t + ' ' + t); return; }
      if (amountOnly.test(t)) { ing.push({wait: true, t}); return; }
      ing.push(t);
    };
    const addStep = (r, i) => {
      let t = strip(r.l);
      if (/^(?:step\s*)?\d{1,2}\s*[.):]?$/i.test(t)) { style = true; open = false; alone = true; return; }       // the number sits on its own line
      const n = numbered(t) || alone; alone = false; if (numbered(t)) { style = true; t = t.replace(/^step\s*\d{1,2}\s*[.):\-–]?\s*|^\d{1,2}\s*[.):]\s*/i, ''); if (!t) { open = false; return; } }
      const prev = steps[steps.length - 1];
      if (prev && prev.title) { steps[steps.length - 1] = {t: `${prev.t}: ${t}`, n: prev.n || n, list: isAmount(t) && t.length < 60}; open = true; return; }
      if (prev && prev.list && !n && t.length < 60 && isAmount(t) && !/[.!]$/.test(t)) { prev.t += ', ' + t; return; }       // "Add:" and then one thing on each line
      if (/:$/.test(t) && t.length < 50) { steps.push({t: t.slice(0, -1).trim(), title: true, n}); return; }
      if (prev && prev.n && open && !n && !bullet(r.l)) { prev.t = join(prev.t, t); return; }       // the steps have numbers and this line does not, so it belongs to the one above
      if (prev && open && !n && !bullet(r.l) && (!r.gap || /^[a-z]/.test(t)) && (/^[a-z(]/.test(t) || (!/[.!?:)]$/.test(prev.t) && prev.t.length > 30 && !VERB.test(t)))) { prev.t += ' ' + t; return; }       // one step wrapped over two lines
      steps.push({t, n}); open = true;
    };
    live.forEach((r, i) => {
      if (r.used) return;
      if (r.head) { where = r.head; open = false; return; }
      const t = strip(r.l), next = live[i + 1], look = looks(r.l);
      const title = (Calc.isPart(t) && where !== 'steps' && next && !next.head && looks(next.l) === 'ing') || !isAmount(t) && t.length < 45 && t.split(' ').length <= 6 && !/[.!,]$/.test(t) && (/:$/.test(t) || (/^for (?:the |a )?\w/i.test(t) || PART.test(t)) && (r.gap || /^for the/i.test(t)) && !bullet(r.l) && next && !next.head && looks(next.l) === 'ing' && !next.gap);
      let to = where; const lone = where === 'ing' && r.gap && !bullet(r.l) && next && !next.head && bullet(next.l) && !isAmount(t) && t.length < 60;       // a plain line above a bulleted list
      if (where === 'ing' && !hasSteps && (look === 'step' || look === 'prose')) { to = where = 'steps'; }
      else if (where === 'steps' && !hasIng && look === 'ing' && !steps.length) to = 'ing';
      else if (!where) to = title ? 'ing' : hasIng && hasSteps ? 'left' : hasIng ? 'left' : look === 'ing' ? 'ing' : hasSteps ? 'left' : look === 'step' ? 'steps' : look === 'prose' ? (steps.length || ing.length ? 'steps' : 'left') : ing.length && !steps.length ? 'ing' : steps.length ? 'steps' : 'left';
      if (to === 'junk') { if (t.length > 70) out.left.push(t); return; }
      if (to === 'ing') { if (title || lone) ing.push({group: bare(t).replace(/^for (?:the |a )?/i, '')}); else addIng(r); }
      else if (to === 'steps') { if (title && !where && looks(next?.l || '') === 'ing') ing.push({group: bare(t)}); else inline(r.l).forEach(x => addStep({...r, l: x}, i)); }
      else out.left.push(t);
    });
    const list = ing.map(i => i.wait ? i.t : i.group ? cap(i.group) + ':' : i).filter((x, i, all) => !(/:$/.test(x) && (i === all.length - 1 || /:$/.test(all[i + 1]))));
    let done = steps.map(s => s.t);
    if (done.length < 3 && !style) done = done.flatMap(s => s.length > 120 ? split(s) : [s]);      // one long paragraph
    out.ing = list.join('\n'); out.steps = done.map(cap).join('\n');
    if (out.cook == null && out.total != null) { if (out.prep != null && out.total > out.prep) out.cook = out.total - out.prep; else out.left.push(`Total time: ${out.total} min`); }
    readHeat(done, out); out.type = type(out.name, out.ing);
    return out;
  }
  // ---- taking suggestions back out of a recipe that was read from photos. They were marked as they went in.
  const SAID = /\b(?:text|author|cook|recipe|original|copy)(?:'s)? (?:also )?suggest(?:s|ed|ion)?\b/gi, SUGG = /\bsuggest(?:ion|ions|ed)\b/i, has = t => SUGG.test(t.replace(SAID, ' '));
  const SAFE = /\b(?:6[0-9]|7[0-9])(?:\.\d)?\s*°\s*C|\bsafe(?:ty|r)?\b|\braw (?:meat|pork|chicken|garlic)\b|\bfridge\b|\brefrigerate|\bpressure\b|\bburns?\b|\bsteril|\bsanitis/i;
  function sentences(t) { let d = 0, from = 0; const out = []; for (let i = 0; i < t.length; i++) { if (t[i] === '(') d++; else if (t[i] === ')') d = Math.max(0, d - 1); else if (!d && /\s/.test(t[i]) && /[.!?)]/.test(t[i - 1] || '') && /[A-Z(]/.test(t[i + 1] || '') && !(t[i - 1] === ')' && !/[.!?]\)$/.test(t.slice(0, i)))) { out.push(t.slice(from, i)); from = i + 1; } } return [...out, t.slice(from)]; }
  const said = p => { const m = /\b(?:the )?(?:text|original|list)(?: only)? (?:says?|lists|gives) (.+)$/i.exec(p.split(/;(?! *the)/).find(x => /\b(?:text|original|list)(?: only)? (?:says?|lists|gives)\b/i.test(x)) || ''); return m ? ` (the original says ${m[1].split(/[;,] (?:which|treated|so)\b/)[0].trim()})` : ''; };
  // One sentence without its suggestion. Empty if the whole sentence was one.
  function without(t) {
    if (!has(t)) return t;
    if (/^this is (?:only )?a suggestion[;,]/i.test(t) && said(t)) return said(t).trim().replace(/\.\)$/, ').');
    if (/^\(?(?:as a |timing |serving |storage |weight |one )?suggest(?:ion|ed)\b/i.test(t) || /^[^(.:]{0,60}\((?:a |this is a )?suggest(?:ion|ed)[^)]*\)\s*:/i.test(t)) return '';
    const cut = t.replace(/\s*\(([^()]*)\)/g, (m, p) => { if (!has(p)) return m; return /^(?:this is )?(?:a )?suggest(?:ion|ed)(?:[ ,;]+(?:only|not (?:from|in|part of) the (?:original|copied)(?: text)?))?$/i.test(p.trim()) ? '\u0000' : said(p); });
    if (cut.includes('\u0000')) return '';       // "Chill for 2 hours (suggestion)": all of it was added
    if (has(cut)) return /^[^:]{0,50}\bsuggest(?:ion|ed)[^:]{0,40}:/i.test(cut) || /\bis (?:only )?(?:a|this) suggest|\bas a suggestion\b/i.test(cut) ? '' : cut.replace(/[,;]? ?\bas a suggestion(?: only)?,?/gi, '').replace(/ {2,}/g, ' ');
    return cut.replace(/\s+([,.;:])/g, '$1').trim();
  }
  function cleanStep(t) {
    if (!has(t)) return t; const l = sentences(t); if (has(l[0]) && !without(l[0]) && /^(?:[^(.:]{0,60}\()?(?:a |this is a )?(?:timing |serving |storage |weight )?suggest/i.test(l[0])) return '';      // the step opens as a suggestion, so the rest of it explains it
    return l.map(without).filter(Boolean).join(' ').trim();
  }
  // What would change to put a recipe back to its original: one entry for each step and ingredient a suggestion touched.
  function suggestions(r) {
    const out = [];
    r.ingredients.forEach((i, n) => {
      const o = Calc.noBrand(String(i.original || '')); if (!has(i.item) && !has(o)) return;
      const bare = o.replace(/\s*\([^()]*\)/g, m => has(m) || /not (?:in|from) the original/i.test(m) ? '' : m).replace(/\s*[-–,;]\s*suggest(?:ion|ed)\b.*$/i, '').replace(/^1\s+(?=\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?\s*(?:g|grams?|kg|mls?|l|tsp|tbsp|cups?)\b)/i, '').trim();
      const was = [i.amount ? +i.amount.toFixed(2) : '', i.unit === 'whole' ? '' : i.unit, i.item].filter(Boolean).join(' '), gone = !o || !bare || /not (?:in|from) the original/i.test(o) || /not (?:in|from) the original/i.test(i.item);
      const next = gone && (o || /not (?:in|from) the original/i.test(i.item)) ? null : bare ? {...Calc.ingredient(bare, i.group), original: o, main: i.main} : {...i, item: i.item.replace(/\s*\([^()]*\)/g, m => has(m) ? '' : m).replace(/\s*[-–,;]\s*suggest(?:ion|ed)\b.*$/i, '')};
      if (next && !next.grams && i.grams && next.amount === i.amount) Object.assign(next, {grams: i.grams, gPerMl: i.gPerMl});      // the same amount, so what it weighs still holds
      out.push({kind: 'ing', n, before: was, after: next, text: next ? [next.amount ? +next.amount.toFixed(2) : '', next.unit === 'whole' ? '' : next.unit, next.item].filter(Boolean).join(' ') : '', safe: false, unclear: !!next && /unreadable|not given/i.test(next.item)});
    });
    r.steps.forEach((s, n) => { const t = cleanStep(s); if (t !== s) { const lost = sentences(s).filter(x => !t.includes(x)).join(' '); out.push({kind: 'step', n, before: s, after: t || null, text: t, safe: SAFE.test(lost)}); } });
    return out;
  }
  // The other way round: a suggestion as a plain part of the recipe. "Suggestion: use a big bowl." becomes "Use a big bowl."
  const TALK = /\b(?:(?:copied|original|source|cook'?s?) (?:text|recipe|list|ingredient)|the (?:text|original|source|copy|list|method|recipe) (?:only |just )?(?:says?|gives?|stops|lists|is|does|left)|not (?:from|in|part of) the|read from|on the photo|not stated|usda)\b/i, big = t => t.replace(/^(\W*)([a-z])/, (m, a, b) => a + b.toUpperCase());
  const MARK = /\b(?:(?:this|which|the time|this amount|this size) is (?:only |just )?an? suggest(?:ion|ed amount)|(?:is|are|as) (?:only |just )?(?:an? )?suggest(?:ions?|ed)(?: only)?|(?:an? )?suggest(?:ions?|ed)(?: only)?)\b[:,]?\s*/gi;
  function accept(t) {
    if (!has(t)) return t;
    let s = t.replace(/\s*\(([^()]*)\)/g, (m, p) => {
      if (!has(p)) return m; const left = p.replace(/, as the (?:text|original|list|recipe)\b.*$/i, '').split(/;\s*|, (?=not )/).filter(x => !(TALK.test(x) && !/^\s*suggest/i.test(x)) && !(TALK.test(x) && /^\s*suggestion:/i.test(x))).map(x => x.replace(MARK, '').replace(/^[\s,:]+|[\s,:]+$/g, '')).filter(x => x && !/^(?:amount|size|setting|time|storage time|portion count|serving|for order of serving|total)$/i.test(x) && !TALK.test(x)).join('; ');
      return left ? ` (${left})` : '';
    });
    s = sentences(s).map(x => {
      if (!has(x)) return x; if (/^\(?this is (?:only )?a suggest(?:ion|ed amount)(?:[;,.]|$)/i.test(x) && !/:/.test(x)) return '';
      return big(x.replace(/^(\(?)(\w+ )?suggestion for (?:the )?([^:]{2,40}):/i, '$1$3:').replace(/^(\(?)(timing|storage|serving|weight) suggestion:/i, '$1$2:').replace(/^this is a suggested amount:\s*/i, '').replace(/^(\(?)(?:one |a )?suggestion\b(?:,? not (?:from|in) the original(?: text)?| \([^()]*\))?:\s*/i, '$1').replace(/^(\(?)suggested (?!instead)([^:]{2,40}?)(?: \((?:not|from)[^()]*\))?:/i, '$1$2:').replace(/^suggested instead:\s*/i, '').replace(/^as a suggest(?:ed|ion)(?: only)?,?\s*/i, '')
        .replace(/,? ?\bas a suggestion(?: only)?\b,?/gi, '').replace(/^this is a suggestion(?:, as [^:]*)?: /i, '').replace(/^the amounts? (?:is|are) (?:a )?suggestions?\.$/i, '').replace(/ (is|are) suggestions?:/i, ':').replace(/^suggested: /i, '').replace(/, suggestion: /i, ', ').replace(/\b(?:a |an )?suggested (?=\w)/gi, m => /^an? /i.test(m) ? 'a ' : ''));
    }).filter(Boolean).join(' ');
    return big(s.replace(/\s+([,.;:])/g, '$1').replace(/ {2,}/g, ' ').trim()) || t;
  }
  const acceptItem = t => { const s = has(t) ? accept(t.replace(/\s*[-–]\s*suggest(?:ion|ed)$/i, '')) : t; return /^[a-z]/.test(t) ? s.charAt(0).toLowerCase() + s.slice(1) : s; };
  const api = {parts, show, isTitle, sort, group, suggestions, accept, acceptItem};
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Sorter = api;
})(typeof self !== 'undefined' ? self : this);

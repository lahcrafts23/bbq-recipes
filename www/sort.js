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
  const JUNK = /^(?:jump to (?:recipe|video)|print(?: recipe)?|(?:go )?back|menu|search|home|skip to .{3,30}|see how we calculate.{0,40}|(?:total |recipe )?costs?:? *\$.*|\$ ?\d+(?:\.\d+)?(?: *(?:recipe|serving|\/|per).{0,30})?|pin(?: recipe| it)?|save(?: recipe)?|share(?: (?:this|recipe).*)?|rate(?: (?:this|recipe).*)?|(?:leave a )?(?:comment|review)|advertisement|ad|cook mode.*|prevent your screen.*|(?:[123]\/?[24]?x\s*)+|us customary.*|metric|copy to clipboard|see more|\.{0,3}\s*more|follow (?:me|us|for|@).*|like and (?:follow|share).*|subscribe.*|https?:\/\/\S+|www\.\S+|(?:#[\w-]+\s*)+|[★☆⭐\s]+|\d(?:\.\d+)? (?:from|stars?).*(?:votes?|reviews?|ratings?)?|[-_=*~.\s]+)$/i;
  // Words a step starts with. Used when there are no headings to go by.
  const VERB = /^(?:(?:first(?:ly)?|then|next|now|finally|once|when|while|after|meanwhile|carefully|gently|in a|in the|in another|using|on a|to (?:make|serve|cook|assemble)|for the)\b|(?:add|allow|finely|roughly|thinly|get|open|grind|strip|quarter|halve|thaw|sterilise|wrap|crumble|inject|dilute|rub|apply|arrange|assemble|bake|baste|beat|blend|boil|bring|brown|brush|build|carve|chill|chop|coat|combine|cook|cool|cover|cream|crush|cut|dice|dip|discard|divide|drain|drizzle|dry|enjoy|fill|flip|fold|fry|garnish|grate|grease|grill|heat|insert|keep|knead|ladle|lay|layer|leave|let|light|line|lower|make|marinate|mash|massage|measure|melt|mix|move|pat|peel|place|poke|position|pour|preheat|prepare|press|pull|put|reduce|refrigerate|reheat|remove|repeat|rest|return|rinse|roast|roll|rub|sauté|saute|score|sear|season|separate|serve|set|shape|shred|sift|simmer|skewer|slice|smoke|soak|spoon|spread|sprinkle|spritz|start|steam|stir|store|strain|stuff|take|taste|tenderise|tie|tip|toast|top|toss|transfer|trim|turn|unwrap|use|wait|warm|wash|whisk|wipe|wrap)\b(?!-))/i;
  const PART = /\b(?:rub|sauce|marinade|glaze|topping|dressing|filling|base|dough|icing|frosting|slaw|brine|crust|batter|salad|garnish|mixture|patties|burgers?|spritz|mop|to serve|serving)$/i;
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const strip = t => t.replace(/^[^\w\s"'“‘(#½¼¾⅓⅔⅛⅜⅝⅞À-ɏ]+\s*/u, '').replace(/^o\s+(?=\d)/, '');
  const bare = t => strip(t).replace(/[\s:.\-–—]+$/, '').replace(/[’]/g, "'").trim();

  // ---- one line at a time
  function tidy(l) {
    return l.replace(/(\d)\ufe0f?\u20e3\s*/g, '$1. ').replace(/[\u200b-\u200d\ufeff\ufe0f\u2060]/g, '').replace(/[\u00a0\u2009\u202f\t]/g, ' ').replace(/^\s*#{1,6}\s+/, '').replace(/\*\*|__/g, '').replace(/^\s*\[[ x]?\]\s*/i, '- ').replace(/[\u2044\u2215]/g, '/').replace(/\\([-.*#_])/g, '$1').replace(/ {2,}/g, ' ').trim();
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
  // "Brown sugar substitute", "Top sirloin steak" and "Sprinkle of salt" name a food, though they start with a cooking word. "Chop onion" is something to do.
  const NAMED = 'beef|pork|lamb|chicken|turkey|duck|ham|salmon|fish|veges?|vegetables|potato(?:es)?|kumara|peanuts|almonds|garlic|capsicums?|peppers';
  const NAMES = new RegExp('^(?:' + ['brown\\s+(?:sugar|rice|onions?|lentils|butter|bread|mustard|vinegar|mushrooms|flour|eggs?|gravy|sauce|basmati)', 'top\\s*(?:sirloin|side|round|rump|loin)', `roast\\s+(?:${NAMED})`, `smoke\\s+powder`, `stir[- ]fry\\s+(?:sauce|mix|noodles|kit|strips|${NAMED})`, 'cool\\s*whip', 'warm\\s+(?:water|milk)', 'cold\\s+water', 'set\\s+yogh?urt', 'freeze[- ]dried', '(?:cut|slice|sliced)\\s+(?:green\\s+beans|beans|corn|bread|cheese|ham)', '(?:season|grill|dip|rub|mash|toast|wrap|coat|spread|marinade|bake)\\s+(?:all|salt|seasoning|mix|bread)',
    '(?:drizzle|sprinkle|blend|mix|dash|pinch|squeeze|splash|knob|handful|spread|drop|grind|layer|slice)s?\\s+of', '(?:(?:nut|cheese|sandwich|chocolate)\\s+)?(?:spread|mash|toast|wraps?|rolls?|sprinkles|stuffing|filling|garnish|dressing|glaze|(?:dry\\s+)?rub)$', '(?:boiling|cooking|frying|baking|melting|whipping|coating|dipping|dressing|seasoning|stuffing|stewing|roasting|smoking|finishing|pickling|grilling)(?=\\s|$)', '(?:roasted|smoked|toasted|sliced|diced|chopped|crushed|cooked|whipped|chilled|drained|beaten|boiled|baked|fried|grilled|mashed|glazed|steamed|peeled|blended|melted|mixed|seasoned|shredded|pulled|dried|rolled|creamed|stuffed|rubbed|cured|poached|scrambled|pressed|marinated|wrapped)(?=\\s)'].join('|') + ')', 'i');
  const foodName = t => { const l = bare(t); return l.split(/\s+/).length < 10 && !/[.!]\s*$/.test(t) && !/\d/.test(l) && NAMES.test(l) && !/\b(?:the|it|them|until|in|on|into|onto|over|with|to|for|and|then|minutes?|well|both|sides|together|gently|aside|off|up)\b/i.test(l); };
  function looks(raw) {
    const t = strip(raw);
    if (numbered(t)) return 'step';
    if (isAmount(t)) return t.length > 130 ? 'step' : 'ing';
    if (VERB.test(t) && t.split(' ').length > 2 && !foodName(t)) return 'step';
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
  const LABEL = /\b((?:prep(?:aration)?|cook(?:ing)?|bak(?:e|ing)|smok(?:e|ing)|grill(?:ing)?|roast(?:ing)?|total|rest(?:ing)?|marinat(?:e|ing)|chill(?:ing)?|active|additional|ready in|hands.on)(?: ?time)?|servings?|serves|yields?|makes|feeds|portions|(?:oven |bbq |grill |smoker |cooking |pit )?temp(?:erature)?|course|cuisine|category|keywords?|author|calories|kcals?|energy|protein|carbs?|nutrition|difficulty|skill level)\b\s*[:\-–]?\s*/gi;
  const PEOPLE = /^(?:about |approx\.? |up to )?(\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve)(?:\s*(?:-|–|to)\s*(\d+))?\b/i;
  // Reads a line such as "Prep: 20 mins | Cook: 5 hours | Serves 6". False if the line is anything else.
  // Among the steps, "Rest: 20 min" or "Bake 1 hour" is a step, so only a line that says it is a time counts.
  function facts(line, next, out, inSteps) {
    const t = strip(line); if (t.length > 140 || numbered(t)) return 0;      // in "Servings: 6 servings" the second one is not a label
    const m = [...t.matchAll(LABEL)].filter(x => !(x.index && !/[:\-–]\s*$/.test(x[0]) && /\d\s*$/.test(t.slice(0, x.index)) && /^(?:serv|portion|kcal|calor|energy|protein|carb)/i.test(x[1]))); if (!m.length || m[0].index) return 0;
    if (/^(?:cook|bak|smok|grill|roast|rest|marinat|chill|total|active|additional)\w*$/i.test(m[0][1]) && (inSteps || !/[:\-–]\s*$/.test(m[0][0])) && !(m[0][0].trim() === t && !inSteps)) return 0;
    let used = 0, borrowed = false;
    for (let i = 0; i < m.length; i++) {
      const k = m[i][1].toLowerCase(), end = m[i + 1]?.index ?? t.length; let v = t.slice(m[i].index + m[i][0].length, end).replace(/[\s|,;•·/]+$/, '').trim(); const was = used;
      if (!v && m.length === 1 && next && next.length < 40 && (/\d/.test(next) || /^(course|cuisine|category|keyword|author|difficulty|skill)/.test(k))) { v = strip(next); borrowed = true; }
      if (/^(course|cuisine|category|keyword|author|calories|kcal|energy|protein|carb|nutrition|difficulty|skill)/.test(k)) { if (/[:\-–]\s*$/.test(m[i][0]) || borrowed) used++; continue; }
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
    const MEAT = [['Wild game', Calc.GAME], ['Chicken', /\b(?:chicken|chook|drumsticks?|wings)\b/], ['Lamb', /\b(?:lamb|mutton|hogget)\b/], ['Pork', /\b(?:pork|bacon|ham|spare ?ribs|baby back)\b/], ['Seafood', /\b(?:fish|salmon|prawns?|shrimp|snapper|mussels?|scallops?|crayfish|paua|squid|tuna|seafood|kahawai)\b/], ['Beef', /\b(?:beef|brisket|steaks?|short ribs?|chuck|burgers?|scotch fillet|sirloin|rump|mince)\b/], ['Other meat', /\b(?:turkey|sausages?)\b/]];
    if (/\b(?:rub|seasoning|spice mix)$/.test(n)) return 'Rubs';
    if (/\b(?:sauce|marinade|glaze|gravy|dressing|mayo|aioli|salsa|brine|chimichurri|mop|spritz)$/.test(n)) return 'Sauces and marinades';
    // Something served on bread is not baking: meat or fish in it, and no flour.
    const topped = Calc.ingredients(ing).some(i => MEAT.some(([, re]) => re.test(i.item.toLowerCase())) && !/stock|broth|sauce|powder|fat/i.test(i.item)) && !/\bflour\b/i.test(ing);
    if (!topped && /\b(?:cakes?|brownies?|cookies?|biscuits?|muffins?|buns?|(?:flat|garlic )?bread|focaccia|naan|loaf|scones?|slice|pudding|pavlova|crumble|cheesecake|pancakes?|doughnuts?|tarts?|fudge|cupcakes?|sourdough|bagels?|shortbread|meringues?|lamingtons?|waffles?|cr[e\u00ea]pes?|trifle|ice cream|sponge|(?:bread|dinner|cinnamon) rolls?|scrolls?|pizza (?:dough|bases?)|pastry|(?:apple|cherry|berry|blueberry|lemon|pecan|pumpkin|custard|peach) (?:meringue )?pies?)\b/.test(n) && !/\b(?:meat|fish|crab|burger|steak|chicken|pork|beef|lamb|potato)\b/.test(n)) return 'Bread and sweets';
    if (/\b(?:salad|slaw|coleslaw|fries|wedges|mash|carrots?|vegetables|veges|kumara|potato(?:es)?|asparagus|corn|beans|mac and cheese|mac & cheese)\b/.test(n) && !/\b(?:chicken|beef|pork|lamb|steak|prawn)\b/.test(n)) return 'Sides and salads';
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
  // Some apps lose the line breaks in a list: "400g minced pork300g minced shrimpHandful of coriander (minced)1 large knob". One pair could be
  // anything, so a line only counts as stuck together when it has two or more places where a new amount starts straight after a word.
  const ONES = /^(\s*[-*•]?\s*)[Il|]\s?[x×]\s+(?=[A-Za-z])/, TIMES = /^(\s*[-*•]?\s*\d+)\s?[x×]\s+(?=[A-Za-z])/;      // "8x baby potatoes", and "Ix" where a phone misread "1x"
  const STUCK = /([a-z)])(?=(?:\d+\s\d+\/\d+|\d+(?:[.,\/]\d+)?|[\u00bc-\u00be\u2150-\u215e])\s*(?:[a-z(]))/g;
  function unstick(l) {
    if ((l.match(STUCK) || []).length < 2) return l;
    return l.replace(/:\s*(?=[\d\u00bc-\u00be\u2150-\u215e])/g, ':\n').replace(STUCK, '$1\n').replace(/([a-z]{2}|\))(?=[A-Z][a-z]+ )/g, '$1\n');
  }
  function relax(text) {
    let t = text.replace(/\r\n?|[\u2028\u2029\u0085\v\f]/g, '\n').split('\n').map(l => l.replace(ONES, '$11 ').replace(TIMES, '$1 ')).map(unstick).join('\n').replace(/\s+(?:\.{3}|\u2026)?\s*(?:see )?less\s*$/i, '');      // "less" is the button that folds a caption away
    t = t.replace(/^([^\S\n]*)ingredients for (?:the |a )?([^:\n]{3,30}):[^\S\n]*$/gim, '$1Ingredients:\n$2:');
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
  // Titles for a method that has none of its own, worked out from what each step is doing. A step that does not say stays with the one before.
  // Returns one title for each step, the same title for steps that belong together, or null when titles would not help.
  const NOTE = /^(?:suggest(?:ion|ed)|note\b|optional (?:note|variation)|timing|storage|to store|to use from|serving size|aside from|amount to use|how much|leave the bottled|any leftover|this rub suits|alternative method|if cooking the)/i;
  const DO = 'put|place|lay|move|wrap|rest|sear|take|remove|spritz|transfer|seal|make|trim|cook|set|open|light|add|slice|pull|cut|carve|unwrap|lift|dip|preheat|insert|cover|season';
  const LEAD = new RegExp(`^(?:(?:when|once|after|while|as soon as|at|during) [^.]{3,120}?,\\s+(?=(?:${DO})\\b)|(?!(?:${DO})\\b)[^:.]{5,120}: (?=(?:${DO})\\b)|(?:suggestion|optional)\\b[^:]{0,45}: )`, 'i'), LEAD2 = /^(?:(?:suggestion|suggested|optional|optionally|preferred option|other option)\b[^:,]{0,40}[:,]\s*|(?:then|now|next|finally|meanwhile|while [^,]{3,50}|after [^,]{3,50}|once [^,]{3,60}|when [^,]{3,70}|as soon as [^,]{3,50}|at (?:the |about )[^,]{3,50}|in a [^,]{3,40}|using [^,]{3,30}|for the [^,]{3,30}|with the [^,]{3,40}),\s*)/i;
  const FOOD = /\b(brisket|ribs?|steaks?|chicken|chops|cheeks?|shanks?|shoulder|wings|nibbles|burgers?|kebabs|carrots|prawns|lamb|pork|beef|fish|salmon|venison)\b/i, MEATY = 'brisket|ribs?|racks?|steaks?|chicken|chops|cheeks?|shin|leg|shoulder|butt|belly|wings|nibbles|patties|kebabs?|cylinders|lamb|pork|beef|meat|birds?|fillets?|breasts?|pieces|skewers?|sheftalia|souvla|rotisserie|cherries|carrots|tray|dish|pies?|skillet|loaf|batter|fat|it|them';
  const re = t => new RegExp(t, 'i');
  const IS = {
    wrap: re(`^(?:re-?)?wrap\\b|^(?:tightly )?seal\\b|\\bwrap (?:it|them|the (?:${MEATY})) (?:tightly|completely|in)\\b|^(?:cover|seal) the (?:tray|dish|oven dish|pan)\\b[^.]*\\bfoil\\b|\\blay out (?:the |some )?foil\\b|\\b(?:put|move|transfer|place) the [a-z ]{3,20} (?:in|into|to|onto) (?:an? |the |some )?(?:large )?(?:foil|aluminium)\\b`),
    rest: re(`^(?:rest|let (?:it|them|the (?:${MEATY})) rest|slice\\b[^.]*\\bserve|serve|carve|pull|unwrap, slice|after resting|crack the foil,|finish with|transfer to a serving|to serve|garnish)\\b|\\brest (?:the |it |them |for |uncovered)[^.]*\\b(?:minutes|hours?)\\b|\\b(?:chilly bin)\\b|\\b(?:then |and )(?:slice and )?serve\\b|^(?:slice|cut) (?:each piece |it |them |the [a-z]+ )?(?:very )?(?:thinly|into (?:pieces|portions|\\d+))`),
    cook: re(`^(?:cook|smoke|smoke-roast|grill|sear|roast|bake|air fry|fry|spritz|flip|turn (?:them|it)|baste|braise|simmer|hang|let the meat spin|hold it at|return|keep (?:cooking|smoking)|close the lid|put the lid on|lift the lid|do not (?:keep )?(?:open|lift)|check (?:the (?:thickest|internal|colour|temperature)|that|there)|probe|push (?:a|the) temperature|insert)\\b|^(?:put|place|lay|move|lower|put) (?:the |your )?(?:[a-z-]+ ){0,3}?(?:${MEATY})\\b[^.]*\\b(?:on|in|over|into|onto|back)\\b[^.]*\\b(?:cooker|smoker|pit|barbecue|bbq|grill|oven|indirect|coals|rotisserie|heat|weber|air fryer|channel)\\b|^put the (?:${MEATY}) on\\b|\\binternal temperature\\b`),
    prep: re(`^(?:trim|remove (?:any|all|the (?:wing|outer|membrane|hard|thin|silver)|excess|as much)|cut|score|spatchcock|separate|pat|wash|thaw|dice|open up|quarter|flip the [a-z]+ and trim|take the [a-z ]+ out of its|slice the|expect to trim|spread out|skewer|thread|line|wipe|rinse|strain|roughly chop|finely chop|peel|divide|form|soak|prepare)\\b`),
    season: re(`^(?:rub|season|salt the|marinate|coat|sprinkle|spray|moisten|lightly moisten|give the|massage|refrigerate|cover (?:and refrigerate|the bowl)|leave (?:the|it|on)|let the|set the [a-z]+ aside to|apply|spritz the (?:trimmed|lamb ribs)|re-roll|squeeze the)\\b|\\bto sweat\\b|\\brub (?:the|it|them|over) `),
    mix: re(`^(?:mix|combine|whisk|blend|puree|stir|beat|grind|toast|melt|dissolve|add|put (?:all|the [a-z, ]+ (?:in|into) (?:a|the) (?:large |medium |small )?(?:bowl|food|saucepan|jug|pan|pot|blender))|pour|tip|knead|gently)\\b`)};
  const get = n => root[n] || (typeof module === 'object' && module.exports ? require(`./${n.toLowerCase()}.js`) : null);
  const bareStep = s => s.replace(LEAD, '').replace(LEAD2, ''), MEAT = MEATY.replace(/\|(?:tray|dish|skillet|loaf|batter|fat|it|them)(?=\||$)/g, ''), COALS = /^(?:put|place|add|pour|light|line)\b[^.]{0,45}\b(?:charcoal|briquettes|chimney|wood chunks?|smoking wood)\b/i;
  const TYPE = {Beef: 'beef', Pork: 'pork', Lamb: 'lamb', Chicken: 'chicken', Seafood: 'seafood'};
  // On the heat for the first time. Until then, flipping or spritzing the meat is still getting it ready.
  const HOT = re(`^(?:cook|smoke|smoke-roast|grill|sear|roast|bake|air fry|fry|simmer|braise|hang|reheat)\\b|^(?:put|place|lay|move|lower|return)\\b[^.]*\\b(?:on|in|over|into|onto|inside)\\b[^.]*\\b(?:cooker|smoker|pit|barbecue|bbq|grill|oven(?! dish| tray)|(?:cooking )?grate|indirect|coals|rotisserie|heat|weber|air fryer|channel)\\b|^put the (?:${MEATY})(?: \\w+)? (?:on|in)\\b(?=[.,]| and| uncovered| once)|\\bsmoke-roast\\b|^let the meat spin|^cover and (?:bake|cook|simmer)|\\b(?:and|then) (?:place|put|lay) (?:it|them|the \\w+) (?:directly )?(?:on|in|over) the (?:grill|bbq|barbecue|cooker|smoker|pit|oven)\\b`);
  function titles(r, steps) {
    const own = steps.map(s => r.typed ? show(s).title : ''); if (new Set(own.filter(Boolean)).size > 1) { let t = ''; return own.map(x => t = x || t); }
    if (steps.length < 5) return null;
    const groups = [...new Set((r.ingredients || []).map(i => i.group).filter(Boolean))].filter(g => !/^(?:to |the |for )?(?:meat|serve|finish|smoke|smoking|fuel|fire|tacos|garnish|optional|topping|serving|coating|frying|lamb|wrap|brais\w*(?: liquid)?|tray liquid|spritz|pastry|skewers|patty)$/i.test(g.trim()));
    const tidy = g => g.replace(/\s*\([^)]*\)| and meat$/gi, '').trim().toLowerCase(), oven = !FIRES.test(steps.join(' ')), only = /^(?:Rubs|Sauces and marinades)$/.test(r.type || '');
    const food = !/\b(?:pies?|rotis?|toast|mac and cheese|burgers?)\b/i.test(r.name || '') && (FOOD.exec(r.name || '') || FOOD.exec((r.ingredients || []).find(i => i.main)?.item || '') || ['', TYPE[r.type]])[1]?.toLowerCase(), sweet = /^(?:Bread and sweets|Other)$/.test(r.type || ''), Flow = get('Flow'), Kitchen = get('Kitchen');
    const NAME = {fire: oven ? 'Heat the oven' : 'Get the BBQ ready', prep: food && !sweet ? `Prepare the ${food}` : 'Get it ready', cook: r.type === 'Bread and sweets' && oven && /\b(?:bak(?:e|ed|ing)|oven)\b/i.test(steps.join(' ')) ? 'Bake' : 'Cook', wrap: 'Wrap', rest: sweet ? 'Finish and serve' : 'Rest and serve', note: 'Good to know'};
    const making = (s, now) => {
      const made = /\bto make (?:the|a|your) (marinade|sauce|glaze|dressing|batter|dough|filling|brine|rub)\b/i.exec(s); if (made && !cooked) return `Make the ${made[1].toLowerCase()}`;
      const named = /\b(?:make|prepare) the ([a-z ]{3,30}?)(?=[.:,]| while| and|$)/i.exec(s.slice(0, 90)); if (named && (Calc.isPart(named[1]) || groups.some(g => tidy(g).includes(named[1].toLowerCase())) || /\b(?:brine|rub|raita|salsa|sauce|marinade|yoghurt|couscous|glaze|dressing|slaw|filling|dough)$/i.test(named[1]))) return `Make the ${named[1].toLowerCase()}`;
      const label = /^([A-Za-z ]{3,24}): (?:mix|combine|put|whisk)\b/i.exec(s); if (label && Calc.isPart(label[1])) return `Make the ${label[1].toLowerCase()}`;
      const said = groups.find(g => re(`^(?:put|mix|combine|add|blend|simmer|start simmering)\\b[^.]{0,40}\\b(?:all |rest of )?(?:the |your )?(?:dry )?${tidy(g).split(' ').pop()}\\b[^.]{0,25}\\b(?:ingredients|herbs|spices)\\b`).test(s)); if (said) return `Make the ${tidy(said)}`;
      // Once it is cooking, only a proper mix starts something new: adding or stirring something in does not. Vegetables charred for a sauce are the sauce.
      const v = bareStep(s), veg = /^(?:grill|roast|char|toast)\b/i.test(v) && !re(`\\b(?:${MEAT})\\b`).test(v.slice(0, 70));
      if (cooked ? !/^(?:mix|combine|whisk|blend|puree|melt)\b/i.test(v) : !veg && !IS.mix.test(v) && !IS.mix.test(s)) return '';
      const used = Kitchen ? Kitchen.uses(r.ingredients, s) : [], n = {}; for (const i of used) if (i.group) n[i.group] = (n[i.group] || 0) + 1;
      const [g, c] = Object.entries(n).sort((a, b) => b[1] - a[1])[0] || []; return c > 1 && groups.includes(g) && c >= used.length / 2 ? `Make the ${tidy(g)}` : '';
    };
    let last = only ? 'Make it' : '', cooked = false; const out = [];
    const tail = steps.length - [...steps].reverse().findIndex(s => !NOTE.test(s));
    steps.forEach((raw, n) => {
      const s = bareStep(raw), t = cap(s), hot = HOT.test(t) && !/^(?:cook over high|put (?:the |your )?(?:cooking )?(?:grill|grate|lid)\b)|switched-off/i.test(t) && !COALS.test(t), sauce = /^make the/i.test(last); let now = '';
      if (n >= tail) now = NAME.note;
      else if (only) now = /^(?:transfer|store|keep|serve|drizzle|brush|to (?:serve|store)|rub the|rub generously|for best|if (?:using|you are|the rub)|the rub (?:is|has)|because|you can|take the jar|pour out|grill|rest the|for the best result)\b/i.test(t) || last === 'Use and store it' ? 'Use and store it' : 'Make it';
      else if (NOTE.test(t) && !n) now = '';
      else if (now = making(raw, last) || making(s, last)) ;
      else if ((Flow?.isLight(raw) || Flow?.isLight(t) || last === NAME.fire && /^(?:if the smoke|wait (?:for|until)|pour (?:the|half)|add (?:a |the |some |one |three |[\w ]{1,12})?(?:chunk|wood|cherry)|put the (?:grill|lid|cooking grill)|open all the vents|light)\b/i.test(t) || COALS.test(t) && !cooked) && !hot) now = cooked && !/chimney|direct grill/i.test(t) ? '' : /\bair fryer\b/i.test(t) ? 'Heat the air fryer' : /\boven\b/i.test(t) && !FIRES.test(t) ? 'Heat the oven' : /\bfrying pan\b/i.test(t) && !FIRES.test(t) ? '' : NAME.fire;
      else if (cooked && IS.wrap.test(t) && last !== NAME.rest) now = NAME.wrap;
      else if (IS.rest.test(t) && (cooked || n > steps.length * .7) && !IS.cook.test(t) && !(sauce && !/^(?:serve|slice|carve|pull|rest)\b/i.test(t))) now = NAME.rest;
      else if (/^optional/i.test(raw) && hot) ;
      else if (cooked ? hot || IS.cook.test(t) && !sauce || sauce && /^at (?:the|about) /i.test(raw) : hot) { now = last === NAME.wrap ? NAME.wrap : last === NAME.rest && !hot ? '' : NAME.cook; cooked = true; }
      else if (sauce && !re(`\\b(?:${MEAT})\\b`).test(t.slice(0, 60)) && !/^(?:trim|line|score|cut)\b/i.test(t) && !hot) ;
      else if (!cooked && (IS.prep.test(t) || IS.season.test(t) || /^(?:flip|give|leave|place|lay|put|open|take|spike|dab|remove)\b/i.test(t) && re(`\\b(?:${MEAT})\\b`).test(t.slice(0, 60)) && last !== NAME.fire || last === NAME.fire && !COALS.test(t) && (IS.mix.test(t) || /^(?:half-fill|boil|drain|grate|grease|in a)\b/i.test(raw))) && !(/^make the/i.test(last) && /^(?:cover|refrigerate|leave|let)\b/i.test(t))) now = NAME.prep;
      out.push(last = now || last);
    });
    // the first few may not say anything: they go with what comes next
    const f = out.find(Boolean); if (f === NAME.rest && !out[0] && !out.some(t => t && t !== NAME.rest && t !== NAME.note)) return null;      // nothing was named before the end, so the end is no title for all of it
    const lit = /^(?:Heat the|Get the BBQ)/.test(f);      // mixing that comes before the oven goes on is not heating the oven
    for (let i = 0; i < out.length && !out[i]; i++) out[i] = lit && !/\b(?:oven|air fryer|bbq|barbecue|coals|charcoal|chimney|briquettes?|vents?|grill)\b/i.test(steps[i]) ? NAME.prep : f || '';
    const kinds = new Set(out); if (kinds.size === 2 && out.filter(t => t === 'Get it ready').length > steps.length * .7) return null;
    return kinds.size > 1 ? out : null;
  }
  const FIRES = /\b(?:bbq|barbecue|smoker|pit|cooker|kettle|charcoal|coals|chimney|weber|hibachi|rotisserie)\b/i;

  // Which steps need a clean bowl or pan of their own, next to something already mixed. Returns the thing to use, or ''.
  const VESSEL = '(?:mixing bowl|bowl|saucepan|frying pan|pan|pot|jug|food processor|basin)', START = /(?:^|\bmake the [a-z ]+[.:] )(?:put|place|chop|add|crack|break|pour|in an?)\b/i, MIXING = /\b(?:mix|combine|whisk|sift|stir|beat|melt|blend|puree|grind)\b/i;
  function separate(r, steps, heads) {
    let busy = false, was = '', used = false;
    return steps.map((s, n) => {
      const x = show(s), t = [x.lead && x.lead + ':', x.text || (x.list || []).join(', ')].filter(Boolean).join(' '), head = heads ? heads[n] : x.title || was, fresh = head !== was; was = head; if (fresh) used = false; let need = '';
      const said = !/^(?:serve|grill)\b/i.test(t) && new RegExp(`\\b(?<!the )(?:separate|another|second|different)\\b (?:[a-z]+ ){0,2}?${VESSEL}\\b`, 'i').exec(t), own = !said && !/^(?:tip|transfer|strain|pass|drain|move|scrape|once|remove|pour the|serve)\b/i.test(t) && new RegExp(`\\bin(?:to)? (?:a|an|your) (?:[a-z-]+ ){0,3}?(${VESSEL})\\b`, 'i').exec(t);
      const what = m => { const v = new RegExp(VESSEL, 'i').exec(m)[0].toLowerCase(); return v === 'mixing bowl' ? 'bowl' : v; };
      const start = /^(?:mix|combine|whisk|sift|stir|beat|melt|blend)(?: together| all)?\b/i.test(t) && !/\b(?:in|into|to|with|through) (?:the|this|it)\b|\b(?:mixture|batter|until)\b/i.test(t.slice(0, 70)) && ((x.list || []).length > 1 || (t.match(new RegExp(Q, 'g')) || []).length > 1);
      if (said) need = what(said[0]); else if (own && busy && (MIXING.test(t) || START.test(t) && (fresh || !used))) need = what(own[1]); else if (busy && /^(?:bring|heat) (?:the )?\d[^.]{0,40}\b(?:water|milk|cream|stock)\b/i.test(t)) need = 'pan'; else if (start && busy && fresh || busy && /^(?:melt|warm|heat)\b[^.]{0,60}\bin the microwave\b/i.test(t)) need = 'bowl';
      if (said || own || start) used = true; if (said || own && (MIXING.test(t) || START.test(t)) || start) busy = true;
      return need;
    });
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
    for (const raw of relax(noChat(text || '')).split('\n')) {
      let l = tidy(raw); if (!l) { gap = true; continue; } if (/\$/.test(l) && !/^\$/.test(l)) l = Calc.noPrice(l) || l;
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
    const nameless = t => t.length > 120 || /\b(?:tips?|notes?)\s*:?$/i.test(t) || (/[.!]$/.test(t) && t.split(' ').length > 6) || isAmount(strip(t)) || numbered(strip(t));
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
      // A short line with more food listed after it is still part of the list, whatever word it starts with.
      const among = look === 'step' && !numbered(t) && t.split(/\s+/).length < 6 && !/[.!,:]$|\d|\b(?:the|it|them|until|in|on|into|over|with|to|for)\b/i.test(t) && live.slice(i + 1).some((x, k, rest) => !rest.slice(0, k + 1).some(y => y.head) && !looks(x.l) && !VERB.test(strip(x.l)) && !/[.!:]$/.test(x.l) && strip(x.l).split(/\s+/).length < 5 && EDIBLE.test(x.l));
      if (where === 'ing' && !hasSteps && !among && (look === 'step' || look === 'prose')) { to = where = 'steps'; }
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
    // Printed in capitals, as on a picture: EVAPORATED MILK. Short ones such as MSG and BBQ stay as they are.
    const quiet = t => t === t.toUpperCase() && /[A-Z]{3}/.test(t) ? t.replace(/[A-Z]{2,}/g, w => /^(?:MSG|BBQ|EVOO|AP|NZ|ACV)$/.test(w) ? w : w.toLowerCase()) : t, low = list.map(quiet); list.splice(0, list.length, ...low.map((x, i) => x !== list[i] && /:$/.test(x) ? cap(x) : x));
    // A dish is not called after one of the things in its own list. It gets a proper name later.
    if (list.length > 3 && list.some(x => x.toLowerCase() === out.name.toLowerCase())) out.name = '';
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
  // A line such as "Kcal: 350 | Servings: 6" that was saved as a step. Says what it holds, or null when it is a real step.
  const label = t => { const out = {serves: null, prep: null, cook: null, total: null, heat: null, left: []}; return /^(?:kcals?|calories|energy|nutrition|servings?|serves|yields?|portions?)\b/i.test(strip(t)) && facts(t, '', out, true) && !out.left.length ? out : null; };
  /* ---- did any ingredients go missing, or end up in the steps? Asked about every recipe that is added, however it came in. */
  const items = t => strip(t).replace(/[.!]+$/, '').replace(/^[^,:]{2,40}:\s*/, '').split(/\s*(?:,|;|\u2022|\s\+\s|\s&\s|\band\b|\bwith\b)\s*/i).map(x => x.trim()).filter(x => /[a-z]{3}/i.test(x));
  const EDIBLE = /\b(?:salt|pepper|sugar|flour|butter|buttermilk|milk|cream|yogh?urt|cheese|cheddar|parmesan|mozzarella|feta|eggs?|oil|vinegar|garlic|onions?|shallots?|ginger|chill?i(?:es)?|lemons?|limes?|oranges?|juice|zest|honey|syrup|mustard|mayo(?:nnaise)?|ketchup|sauce|paste|stock|broth|wine|beer|paprika|cumin|coriander|cilantro|turmeric|cinnamon|nutmeg|oregano|thyme|rosemary|basil|parsley|dill|chives?|mint|sage|bay|cayenne|msg|powder|seasoning|spices?|herbs?|rub|tomato(?:es)?|potato(?:es)?|kumara|carrots?|celery|cucumber|lettuce|cabbage|spinach|corn|peas|beans?|capsicums?|mushrooms?|avocados?|rice|pasta|noodles?|bread(?:crumbs)?|buns?|rolls?|tortillas?|shells|beef|mince|steak|brisket|pork|bacon|ham|chorizo|sausages?|chicken|thighs?|drumsticks?|wings|lamb|venison|fish|salmon|prawns?|shrimps?|mussels?|crab|squid|nuts?|almonds?|walnuts?|sesame|cocoa|chocolate|vanilla|yeast|baking|cornflour|cornstarch|oats|coconut|bananas?|apples?|berries|pickles?|capers|olives?|water)\b/i;
  const SERVING = /\b(?:serve|serving|enjoy|garnish|such as|like|optional|favou?rite|leftovers?|instead|substitute|swap)\b/i;
  function lost(ing, steps, whole = '', left = []) {
    const list = Calc.ingredients(ing), n = list.length, said = Calc.lines(steps).filter(s => !/^(?:notes?|tips?)\b/i.test(s)), lines = [...said, ...left], have = String(ing).toLowerCase();
    if (!n) return said.length > 0 || (String(whole).match(/\p{L}/gu) || []).length > 30;
    if (n > 2 && said.length && !said.some(acts) && said.some(s => s.split(/\s+/).length > 5 && EDIBLE.test(s))) return true;      // steps that only name food, run together
    if (n === 1 && said.length && whole && !/^\W*ingredients\b/im.test(whole)) return true;
    const known = t => (t.toLowerCase().match(/[a-z]{3,}/g) || []).some(w => have.includes(w.length > 4 ? w.replace(/(?:es|s)$/, '') : w));
    const loose = lines.map(strip).filter(s => s.length < 70 && !VERB.test(s) && !/[.!]$/.test(s) && !known(s));
    if (loose.filter(s => isAmount(s) && EDIBLE.test(s)).length > 1 || loose.filter(s => EDIBLE.test(s) && s.split(' ').length < 4).length > 1) return true;
    for (const s of lines.flatMap(sentences)) { if (SERVING.test(s)) continue; const l = items(s).slice(VERB.test(strip(s)) ? 1 : 0).filter(x => x.split(' ').length < 4 && !VERB.test(x)), miss = l.filter(x => EDIBLE.test(x) && !known(x)).length; if (miss > 3 || miss > 2 && n < 3) return true; }
    const doing = Calc.lines(ing).map(strip).filter(t => VERB.test(t) && t.split(' ').length > 2 && !isAmount(t) && !foodName(t)).length;
    return doing > 1 || !said.length && String(whole).length > String(ing).length + 60;
  }
  // The best that can be done without internet: things named in a row, or with an amount, are ingredients.
  function listed(text) {
    const ing = [], steps = [];
    for (const row of String(text || '').split('\n').map(tidy).filter(Boolean).slice(0, 200)) for (const s of sentences(row)) {
      const t = strip(s).replace(/#\w+/g, '').trim(), l = items(t), many = l.length > 2 && l.filter(x => x.split(' ').length < 6).length === l.length && !VERB.test(t), one = isAmount(t) && t.length < 70;
      if (many) ing.push(...l); else if (one) ing.push(t.replace(/\.$/, '')); else if (t.split(' ').length > 1) steps.push(t);
    }
    return {ing: ing.join('\n'), steps: steps.join('\n')};
  }
  // Is this line something to do, or only a scrap: "Serves: [unclear]", "Prep time:", "Method", a page number?
  const HEADED = /^\W*(?:serves|servings?|yields?|makes|feeds|prep(?:aration)?(?: time)?|cook(?:ing)?(?: time)|total(?: time)?|time|difficulty|calories|kcal|name|title|recipe|ingredients?|method|directions|instructions|steps?|notes?|tips?)\b\s*(?:[:\-\u2013=]|(?=\d)|$)/i;
  const scrap = t => { const l = String(t).replace(/[\[(]\s*(?:unclear|unknown|not (?:given|stated|shown|visible)|none|n\/?a)\s*[\])]/gi, ' ').trim(), rest = l.replace(HEADED, '').replace(/\b(?:unclear|unknown|not (?:given|stated|shown|visible)|none|n\/?a|about|approx|people|persons?|servings?|min(?:ute)?s?|h(?:ou)?rs?|kcal|easy|medium|hard)\b/gi, ' '); return !/\p{L}{2}/u.test(HEADED.test(l) || l !== String(t).trim() ? rest : l); };
  // A step tells you to do something. "Salt + pepper." names food and nothing else, so it is an ingredient; "Delicious!" is neither.
  const DOING = /\b(?:brine|butterfly|cure|ferment|pickle|slather|smear|fire up|get the|chuck|bung|whack|throw|add|arrange|decorat\w*|assemble|bake|bast\w+|baste|beat|blanch|blend|blitz|boil|braise|break|bring|broil|brown|brush|bury|carve|char|check|chill|chop|clean|close|coat|combine|cook|cool|core|cover|crack|crisp|crush|cube|cut|debone|deglaze|dice|dip|discard|dissolve|divide|drain|dredge|drizzle|drop|dry|dust|fill|finish|flatten|flip|fold|freeze|fry|garnish|glaze|grate|grease|grill|grind|half|halve|hang|heat|increase|infuse|inject|insert|juice|keep|knead|ladle|lay|layer|leave|let|lift|light|line|load|lower|make|marinate|mash|massage|measure|melt|microwave|mince|mix|mould|move|open|pan-?fry|pat|peel|pick|pierce|pinch|pipe|place|poach|poke|pop|pound|pour|preheat|pre-heat|prepare|press|prick|prove|pull|pulse|pur[e\u00e9]e|put|quarter|reduce|refrigerate|reheat|remove|render|repeat|reserve|rest|return|rinse|rise|roast|roll|rub|saut[e\u00e9]|scatter|scoop|score|scrape|scrub|seal|sear|season|separate|serve|set|shake|shape|shred|shuck|sieve|sift|simmer|sit|skewer|skim|slice|slow[- ]cook|smash|smear|smoke|smother|soak|soften|spatchcock|spike|split|spoon|spray|spread|sprinkle|spritz|squash|squeeze|stack|stand|start|steam|steep|stir|stir-?fry|store|strain|stretch|stuff|swirl|switch|take|taste|tear|tenderise|tent|test|thaw|thicken|thread|tie|tip|toast|top|toss|transfer|trim|truss|turn|uncover|unwrap|use|wait|warm|wash|whip|whisk|whizz|wilt|wipe|work|wrap|zest)(?:s|es|ed|d|ing)?\b/i;
  const LINKS = /\b(?:the|it|them|your|this|in|into|on|onto|over|until|till|for|while|when|then|both|all over)\b/i;
  // Words that describe a food are not something to do: "minced garlic", "toasted sesame oil", "chopped parsley", "salt to taste", "juice of 1 lemon".
  const SPAM = /\b(?:subscribe|follow (?:me|for|us)|link in|bio|dm me|website|www\.|full recipe|recipe by|save this|like and|comment (?:below|recipe|"|\u201c)|comment [A-Z]{3,})/i;
  const spam = t => SPAM.test(t) || /^\W*[#@]\w/.test(t);
  // What a post says to its followers: hashtags, and sentences such as "Save this one for your next pasta night!". Each sentence is looked at by itself,
  // so "Serve hot. Follow for more!" keeps its first half. Nothing that holds an amount, a time or a heat is taken out.
  const CHAT = new RegExp('^(?:so |and |now |then |but |please |ps:? |(?:do not|don.?t) forget to |make sure (?:to|you) |be sure to |remember to )*(?:' + [
    'save this(?: (?:one|recipe|post|video|reel|dish|meal|idea))(?: (?:for|to|now|so|and)\\b.*)?$', 'save this(?: (?:for|to) your\\b.*)?$', 'save (?:and|&|,) ?(?:share|follow|try|like).*', '(?:like|hit like|double tap)(?:,|,? and| &| this (?:one|recipe|post|video|reel)| for more| if you)\\b.*', 'share (?:this|it) (?:with (?:a|your|someone|anyone)|to your|recipe|post|video|reel)\\b.*', 'share with (?:a friend|friends|someone|your (?:friends|mates|family))\\b.*',
    'follow$', 'follow (?:(?:me|us|for|along|my|our|and|if)\\b|@|&).*', 'subscribe\\b.*', 'tag (?:a|an|me|us|your|someone|somebody|the (?:person|friend))\\b.*', '(?:leave (?:a|me a) )?comments?\\b(?! on).*', 'drop (?:a|me a|your) (?:comment|like|heart|follow|emoji)\\b.*', 'dm (?:me|us|for)\\b.*', 'let (?:me|us) know\\b.*', 'tell (?:me|us) (?:in|what|if|how|below)\\b.*', 'turn on (?:post )?notifications\\b.*', 'check out (?:my|our|the (?:link|full|video|recipe))\\b.*', 'click (?:the )?link\\b.*', '(?:the )?link (?:is )?in\\b.*', '(?:the )?(?:full |whole |written )?recipe (?:is )?(?:below|down below|in (?:the |my |our )?(?:caption|comments?|bio|description|link)|on (?:the|my|our) (?:website|blog|page|channel))\\b.*', '(?:the )?full recipe\\b.*', 'see how we calculate\\b.*',
    'would you (?:try|eat|make|smash|cook|like)\\b.*\\?', 'who(?:.s|se| is| else| wants| would| loves)\\b.*\\?', 'have you (?:ever |tried ).*\\?', 'what (?:are|do|would|should) (?:you|i|we)\\b.*(?:think|make|making|cook|cooking|next|try|eat|eating|rate).*\\?', 'which (?:one )?(?:would|do|are|is) you.*\\?', 'you(?:.ll| will|.re going to| are going to) (?:love|thank|want to save)\\b.*', 'you (?:need|have|got) to (?:try|make) this\\b.*', 'thank me later\\b.*', '(?:try|make) this (?:one )?(?:tonight|this week(?:end)?|and (?:let|tell|tag|thank))\\b.*', 'this (?:one|recipe) is (?:a (?:must|keeper|winner|banger)|so good|unreal|insane|next level)\\b.*', '(?:paid )?(?:ad|advert|partnership|sponsored|gifted)(?: with\\b.*)?$', '(?:credit|via|\ud83d\udcf8|\ud83c\udfa5)\\W*@.*', '(?:@[\\w.]+\\s*(?:and|&|,)?\\s*)+$'].join('|') + ')', 'iu');
  const PICT = '[\\p{Extended_Pictographic}\\p{Emoji_Modifier}\\u{1F1E6}-\\u{1F1FF}\\uFE0F\\u200D\\u20E3]';
  const noChat = t => String(t ?? '').split('\n').map(line => {
    if (!/[#@!?]|\p{Extended_Pictographic}|\b(?:save|follow|subscribe|comment|tag|share|link|recipe|like|love|know|calculate|ad|sponsored|gifted|thank|dm|try)\b/iu.test(line)) return line;
    const l = line.replace(/(?:(?:^|(?<=[\s\p{P}\p{S}])|(?<=#[\p{L}\d_]{2,40}))#(?=[\p{L}\d_]*\p{L}{2})[\p{L}\d_]+[\s,.]*)+$/u, '').replace(/(^|[\s(])#(?=\p{L}{2})/gu, '$1'), parts = l.split(new RegExp(`(?<=[.!?\u2026]["\u201d)]?|${PICT})\\s+(?=\\S)`, 'u'));
    const ends = new RegExp(`^(?:${PICT}|\\s|[-*\u2022\u00b7>]|\\d{1,2}[.)]\\s)+|(?:${PICT}|\\s)+$`, 'gu'), talk = s => { const c = s.replace(ends, '').replace(/[.!\u2026\s]+$/, '').replace(new RegExp(`(?:${PICT}|\\s)+$`, 'u'), ''); return !c || CHAT.test(c) && !/\d\s?(?:\u00b0|[cf]\b|g\b|kg\b|ml\b|l\b|min|hour|tsp|tbsp|cups?\b)/i.test(c); };
    const keep = parts.filter(s => !talk(s)); if (keep.length === parts.length && l === line) return line;
    return keep.join(' ').replace(new RegExp(`(?:${PICT}|\\s)+$`, 'u'), '');
  }).filter((x, n, all) => x.trim() || all.length === 1 || !String(t).split('\n')[n].trim()).join('\n');
  // Is this a set of recipes, such as "6 incredible steak dinners", and not one? Either the title says so, or three or more parts each have meat of their own.
  const SET = /^\W*(?:my |our |the |top |these |here are )*(?:[2-9]|[1-9]\d|two|three|four|five|six|seven|eight|nine|ten|twelve)\s+(?!(?:min|minutes?|hours?|hrs?|days?|people|servings?|serves|ingredients?|ingredient|steps?|g|kg|ml|cups?|tbsp|tsp|lbs?|oz|x)\b)(?:[\p{L}'\u2019&+-]+\s+){0,6}?(?:recipes|dinners|suppers|lunches|breakfasts|brunches|meals|dishes|ideas|ways|sauces|rubs|marinades|glazes|dips|dressings|salads|sides|soups|desserts|drinks|snacks|bakes|cocktails|smoothies|curries|stir[- ]fries)\b(?!\s+(?:cubed|sliced|diced))/iu;
  const isSet = t => { const l = String(t || '').trim(); return l.length < 90 && SET.test(l) && !/[,;]/.test(l); };
  function several(text, x) {
    const l = String(text || '').split('\n').map(strip).filter(Boolean); if (l.length < 4) return false; if (l.slice(0, 3).some(isSet) || x && isSet(x.name)) return true;
    const meat = new Set(); for (const i of Calc.ingredients((x || sort(text)).ing)) if (i.group && i.amount && FLESH.test(i.item) && !/\b(?:stock|broth|seasoning|sauce)\b/i.test(i.item)) meat.add(i.group); return meat.size > 2;
  }
  const plain = t => strip(t).replace(/[.!]+$/, '').replace(/\([^)]*\)/g, ' ').replace(/^((?:\S+\s*){1,6}),\s*(?:(?:very |finely|thinly|roughly|coarsely|lightly|freshly) ?)*(?:cut|torn|\w+ed|skin(?:less)?|bone(?:less)?|at room)\b.*$/i, '$1').replace(/\b(?:a |one )?(?:big |small |good |generous )?(?:pinch(?:es)?|dash|splash|drizzle|squeeze|sprinkle|knob|handful) of\b|\b(?:on|for the) top\b|\bto season\b|^(?:cooking|frying|baking|rolling|whipping|serving)(?= \p{L})|^(?:low|medium|high|medium[- ]high|medium[- ]low) heat$/giu, ' ').replace(/\b(?:to taste|for (?:serving|garnish|frying)|to (?:serve|garnish)|juice of|zest of|half an?|a pinch of)\b/gi, ' ').replace(/\b(?:\w+ed|ground|fresh|dry|minced|dried|rub|zest|juice|mince|half|stock)\b(?=\s+\p{L})/giu, ' ').replace(/\b(?:rub|zest|juice|mince|glaze|seasoning)\s*$/i, 'sauce');
  const acts = t => { const l = plain(t); return !scrap(t) && !spam(t) && !foodName(t) && (DOING.test(l) || /^(?:zest|glaze|(?:dry )?rub|juice|mince|butter|salt|oil|flour|pepper)\s+(?:the|it|your|both|all|each)\b/i.test(strip(t)) || /^(?:(?:dry )?rub|juice)\s+(?!(?:of|and|or|from|mix|ingredients)\b)\p{L}/iu.test(strip(t)) || /\d\s?\u00b0?\s?[cf]?\b.*\d\s?(?:min|h(?:ou)?r)/i.test(t) || LINKS.test(l) && l.split(/\s+/).length > 4 || /^(?:bbq|barbecue|air ?fry|slow cooker|oven|fridge)\b.*\d|^(?:in(?:to)?|on(?:to)?) the \w+/i.test(l)); };
  const amounts = t => (String(t).replace(/\([^)]*\)/g, '').match(/(?:^|\s)\d[\d.,\/]*(?:\s\d\/\d)?\s?\p{L}/gu) || []).length;
  function onlyFood(t) {
    const s = strip(t); if (spam(t) || /\b(?:marinade|recipe|ingredients?)\W*$/i.test(s)) return false; if (/^(?:notes?|tips?|optional)\b/i.test(s) || acts(t) || LINKS.test(plain(t)) || /^(?:salt|butter|flour|oil|pepper|water)\s+(?!(?:and|or|&)\b)\w+/i.test(s) && FLESH.test(s)) return false;
    const l = items(s); if (amounts(t) > 1) return false;      // two things run together need sorting out, not moving
    return l.length > 0 && l.every(x => x.split(' ').length < 7 && EDIBLE.test(x));
  }
  // Food sitting among the steps goes to the ingredients, unless it is there already. Nothing typed is thrown away.
  function settle(ing, steps) {
    const all = Calc.lines(steps), has = new Set(Calc.ingredients(ing).map(i => i.item.toLowerCase())), method = all.some(acts);
    // In a real method, food on a line of its own may be part of it: a list under "Whisk together:", or a title. Only something the ingredients do not have is moved.
    const stray = (t, n) => onlyFood(t) && !(method && foodName(t)) && (!method || !/[:,]$/.test(all[n - 1] || '') && !onlyFood(all[n - 1] || '') && !(/^(?:\p{Lu}[\p{L}'-]*\s*){2,}$/u.test(t)) && !Calc.ingredients(t).some(i => has.has(i.item.toLowerCase())));
    // Several in a row are sorted into headings by the AI when a lot is missing. Otherwise each goes on its own line.
    const gone = lost(ing, steps), food = all.filter(stray).filter(t => !gone || items(t).length < 3); if (!food.length) return {ing, steps, moved: 0};
    const add = food.flatMap(t => items(t).length > 2 ? items(t) : [strip(t).replace(/[.!]+$/, '').trim()]).filter(t => !Calc.ingredients(t).every(i => has.has(i.item.toLowerCase())));
    return {ing: [String(ing || '').trim(), ...add].filter(Boolean).join('\n'), steps: all.filter(t => !food.includes(t)).join('\n'), moved: food.length, add};
  }
  // "Korean Chicken Marinade" is the marinade, also when the chicken is in the list. Returns what it is, or '' for a whole dish such as "Meatballs and tomato sauce".
  const FLESH = /\b(?:chicken|beef|pork|lamb|steaks?|ribs|brisket|wings|thighs?|drumsticks?|breasts?|fish|salmon|prawns?|meat|venison|turkey|kebabs?|skewers?)\b(?! (?:stock|broth|powder|bouillon|fat|salt))/i;
  function makes(name) {
    const n = String(name).toLowerCase().replace(/\s+(?:with|for|in|\u2013|-)\s.*$|\s*\(.*$/, '').replace(/\s+recipe$/, '').trim();
    const what = /\b(marinade|sauce|glaze|gravy|dressing|mayo|aioli|salsa|brine|chimichurri|mop|spritz|rub|seasoning|dip|relish|pesto)$/.exec(n)?.[1] || '';
    if (/\bfrench dip$/.test(n) || !/^(?:marinade|rub|brine|seasoning)$/.test(what) && (FLESH.test(n.split(/ (?:and|&) /).slice(0, -1).join(' ')) || /\b(?:meatballs?|pasta|burgers?|noodles?|rice|dumplings?|nuggets?|schnitzels?|sausages?|chips|fries)\b.* (?:and|&) /.test(n))) return '';
    return what;
  }
  const meatIn = ing => Calc.ingredients(ing).filter(i => FLESH.test(i.item));
  // Only the steps that make it. Cooking the meat it goes on is left out, apart from how long that soaks. Only for steps the AI wrote, never anyone's own.
  function onlyMaking(name, ing, steps) {
    const what = makes(name), all = Calc.ingredients(ing), soaks = /^(?:marinade|brine|rub|seasoning)$/.test(what);
    if (!what || !steps.some(s => FLESH.test(s))) return steps;
    // in a meat sauce or a gravy, the meat is part of it
    if (!soaks && (what === 'gravy' || all.some(i => /\b(?:mince|ground|bacon|sausages?|chorizo|bones?|pulled)\b/i.test(i.item)))) return steps;
    const words = all.filter(i => !FLESH.test(i.item)).flatMap(i => i.item.toLowerCase().match(/[a-z]{4,}/g) || []), named = s => words.some(w => s.toLowerCase().includes(w.replace(/(?:es|s)$/, '')));
    const MIX = /\b(?:sauce|marinade|glaze|dressing|mixture|rub|brine|simmer|whisk|stir|blend|strain|thicken\w*|jar|bottle|store|keeps?)\b/i;
    const keep = steps.filter(s => !FLESH.test(s) && (named(s) || MIX.test(s)) && !/^(?:roast|grill|bake|preheat|heat the (?:oven|grill|bbq)|serve|drizzle|transfer to a (?:serving )?(?:plate|platter))\b/i.test(s) && !(/^(?:cook|flip|turn)\b/i.test(s) && !MIX.test(s)));
    if (!keep.length || keep.length === steps.length) return steps;
    const soak = /^(?:marinade|brine|rub)$/.test(what) && steps.find(s => FLESH.test(s) && /\b(?:refrigerat\w*|fridge|chill|marinat\w*|soak)\b/i.test(s) && Calc.stepTime(s)), m = soak && Calc.stepTime(soak);
    return m ? [...keep, `Coat the meat in it, cover, and leave in the fridge for at least ${m % 60 || m < 60 ? m + ' minutes' : m / 60 + (m === 60 ? ' hour' : ' hours')}.`] : keep;
  }
  // How much meat a marinade is for: what the words say, or worked out from how much of it there is. Gives {grams, text, guess}, or null.
  function meatFor(name, ing, words = '') {
    const what = makes(name); if (!/^(?:marinade|rub|brine)$/.test(what)) return null;
    const kind = (/\b(?:chicken|beef|pork|lamb|steak|ribs|brisket|wings|fish|salmon|prawns?|venison|turkey|kebabs?)\b/i.exec(String(name)) || ['meat'])[0].toLowerCase(), found = new Map();
    const re = /(\d+(?:[.,]\d+)?)\s?(kgs?|kilos?|g|gms?|grams?|lbs?|pounds?)\b\s*(?:of\s+)?((?:[a-z-]+\s+){0,3}?(?:chicken|beef|pork|lamb|steaks?|ribs|brisket|wings|thighs?|drumsticks?|breasts?|fish|salmon|prawns?|meat|venison|turkey)(?:\s+(?:thighs?|breasts?|wings|drumsticks?|shoulder|chops|leg|ribs|mince))?)\b(?! (?:stock|broth|powder|salt))/gi;
    for (const m of [String(words), String(ing)].join('\n').matchAll(re)) { const n = +m[1].replace(',', '.'), g = /^k/i.test(m[2]) ? n * 1000 : /^(?:l|p)/i.test(m[2]) ? Math.round(n * 454 / 50) * 50 : n; if (g >= 100 && g <= 20000) found.set(g, m[3].toLowerCase().replace(/^(?:of|the|a)\s+/, '')); }
    const size = g => g >= 1000 ? +(g / 1000).toFixed(2) + ' kg' : g + ' g';
    if (found.size === 1) { const [g, t] = [...found][0]; return {grams: g, text: `${size(g)} of ${t}`, guess: false}; }
    if (found.size || what !== 'marinade') return null;
    // About 125 ml coats 500 g. Yoghurt goes on thicker, so it counts for half.
    let ml = 0; for (const i of Calc.ingredients(ing)) { const t = i.item.toLowerCase(), v = Calc.volumeMl(i) || 0; ml += v ? v * (/yogh?urt|buttermilk/.test(t) ? .5 : 1) : /\bgarlic\b/.test(t) && i.amount < 40 && !/head|bulb/.test(`${i.unit} ${t}`) ? i.amount * 5 : /^(?:\w+ )?(?:lemon|orange)s?\b/.test(t) && i.amount < 10 ? i.amount * 45 : /^limes?\b/.test(t) && i.amount < 10 ? i.amount * 30 : 0; }
    if (ml < 30) return null; const raw = ml * 4, step = raw < 1250 ? 250 : 500, g = raw >= 280 && raw < 625 ? 500 : Math.max(250, Math.round(raw / step) * step);
    return {grams: g, text: `${size(g)} of ${kind}`, guess: true};
  }
  // A plain name made from what is in it, for when nobody gave one and the AI is used up or there is no internet: "Korean chicken marinade", "Beef mince with mushrooms and cream".
  const COMMON = /^(?:(?:sea |table |kosher |flaky )?salt|(?:black |white |ground )*pepper|salt (?:and|&|\+) (?:\w+ )?pepper|.*\boil|water|(?:\w+ )?sugar|(?:plain |self.raising )?flour|cornflour|butter|msg|baking (?:powder|soda)|cooking spray|ice|stock|baking|.*\bvinegar|.*\bskewers.*|.*\brub|(?:\w+ )?(?:stock|broth))$/;
  function nameFor(ing, words = '') {
    const list = Calc.ingredients(Calc.spell(ing)), K = get('Kitchen'); if (!list.length) return '';
    const heads = [...new Set(list.map(i => i.group).filter(Boolean))], all = list.map(i => i.item.toLowerCase()).join('\n'), has = (...w) => w.every(x => new RegExp(`\\b(?:${x})`).test(all));
    const line = String(words).split('\n').map(l => strip(l).toLowerCase()).filter(l => l.length < 60), KIND = /\b(marinade|dressing|glaze|brine|sauce|(?:dry )?rub|salsa|dip)\b/;
    const kind = heads.length < 2 ? (KIND.exec(heads[0]?.toLowerCase() || '') || KIND.exec(line.find(l => KIND.test(l) && !isAmount(l) && !acts(l)) || '') || [])[1] || '' : '';
    const clean = i => (K?.plainName ? K.plainName(i.item) : i.item).toLowerCase().replace(/\(.*?\)|,.*$/g, '').replace(/^[\W\d]+/, '').replace(/\s+(?:or|and|plus|with)\s.*$/, '').replace(/ (?=['\u2019]s\b)/g, '').replace(/\b(?:whole|handful|pieces?|rind|lightly|beaten|unsalted|salted|natural|leftover|optional|fresh|dried|ground|minced|grated|chopped|sliced|diced|crushed|toasted|large|small|medium|boneless|skinless|skin.on|bone.in|extra virgin|plain|cloves?|powder|flakes|juice|zest|of)\b/g, ' ').replace(/\s+/g, ' ').trim();
    const meat = (/\b(?:chicken|beef|pork|lamb|steaks?|ribs|brisket|salmon|fish|prawns?|venison|turkey)\b/.exec([line.filter(l => !acts(l)).join('\n'), list.filter(i => FLESH.test(i.item)).map(i => i.item.toLowerCase()).join('\n')].join('\n')) || [''])[0].replace(/^steaks$/, 'steak');
    const style = has('gochujang') ? 'Korean' : has('garam masala|tandoori', 'yogh?urt|turmeric') ? 'Tandoori' : has('cajun') ? 'Cajun' : has('jerk') ? 'Jerk' : has('peri') ? 'Peri peri' : has('teriyaki') ? 'Teriyaki' : has('satay') ? 'Satay' : '';
    const cap1 = t => t.charAt(0).toUpperCase() + t.slice(1), join = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l.at(-1) : l[0] || '';
    const body = list.find(i => i.main) || list.find(i => FLESH.test(i.item)), rest = [...new Set(list.filter(i => i !== body && !(kind && FLESH.test(i.item))).map(clean).filter(x => x && x.length < 24 && !/\d/.test(x) && !COMMON.test(x)))].sort((x, y) => /^(?:garlic|onion|egg|milk|paprika|oregano)s?$/.test(x) - /^(?:garlic|onion|egg|milk|paprika|oregano)s?$/.test(y));
    if (kind) return cap1([style || join(rest.slice(0, 2)), meat, kind].filter(Boolean).join(' '));
    if (body) return cap1([style && style + ' ', clean(body) || meat].join('')) + (!style && rest.length ? ' with ' + join(rest.slice(0, 2)) : '');
    return cap1(join((rest.length ? rest : list.map(clean).filter(Boolean)).slice(0, 3)));
  }
  // The same for how to make something that is only mixed. Anything that gets cooked is left for the AI or whoever added it.
  const mixOnly = name => ({marinade: ['Mix everything together in a bowl.', 'Coat the meat in it, cover, and leave in the fridge for at least 2 hours.'], rub: ['Mix everything together well.', 'Rub it all over the meat before cooking.'], dressing: ['Put everything in a jar, put the lid on and shake until it comes together.']}[makes(name)] || []);
  const forLine = (name, m, text) => `This ${makes(name) || 'marinade'} is for ${m.guess && text === m.text ? 'about ' : ''}${text}.`;
  // "Written for 500 g chicken thighs", for a marinade or a sauce with the meat in its list.
  function enoughFor(name, ing) {
    const l = makes(name) ? meatIn(ing).filter(i => i.amount) : []; return l.length === 1 ? `Written for ${Calc.amount(l[0], 1)} ${l[0].item}.` : '';
  }
  // A plain line from what is in it, for a recipe nobody has described yet: "With capsicum, red chilli and lemon."
  function plainLine(r) {
    const K = get('Kitchen'), name = str1(r.name), out = [];
    for (const i of r.ingredients || []) { const t = (K?.plainName ? K.plainName(i.item) : i.item).toLowerCase().replace(/\(.*?\)|[,:;].*$/g, '').replace(/^(?:your )?favourite /, '').replace(/\s+(?:or|and|plus|with|for)\s.*$/, '').replace(/\s+/g, ' ').trim(); if (t.length < 3 || t.length > 26 || /\d|unclear|suggested|\b(?:water|charcoal|briquettes|wood|bottle|foil|spray|roll of|nutrient|enzyme|skewers|paper|optional)\b|^(?:red|green|fresh|white|black|small|large)$/.test(t) || COMMON.test(t) || t.split(' ').some(w => name.includes(w.replace(/s$/, ''))) || out.some(o => o.includes(t) || t.includes(o))) continue; out.push(t); if (out.length === 3) break; }
    return out.length > 1 ? `With ${out.slice(0, -1).join(', ')} and ${out.at(-1)}.`.replace(/\b(?:italian|chinese|greek|worcestershire|turkish|cajun|dijon|korean|thai|japanese|kiwi|french|english)\b/g, w => w[0].toUpperCase() + w.slice(1)) : '';
  }
  const str1 = t => String(t || '').toLowerCase();
  const api = {plainLine, several, isSet, noChat, nameFor, mixOnly, meatFor, forLine, FLESH, spam, amounts, acts, onlyFood, settle, makes, onlyMaking, enoughFor, scrap, lost, listed, label, type, sentences, titles, separate, parts, show, isTitle, sort, group, suggestions, accept, acceptItem};
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Sorter = api;
})(typeof self !== 'undefined' ? self : this);

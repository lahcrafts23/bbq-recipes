// When to do what, with jobs overlapping: the fire is lit while the food is being prepared, small jobs go inside
// long hands-off ones, and a whole meal is fitted together so two dishes do not need you at once. No screen code in here.
(function (root) {
  'use strict';
  const M = 60000;
  const COOKER = '(?:cooker|smoker|pit|bbq|barbecue|kettle|oven(?! dish| tray)|weber|grill|hibachi|air fryer)';
  const LIGHT = new RegExp(`\\blight\\b[^.]*\\b(?:charcoal|coals?|chimney|briquettes|${COOKER})\\b|\\b(?:pre-?heat|heat|fire up|set up|stabilise|bring|run|get|make sure)\\b[^.]*\\b${COOKER}\\b|^set (?:your|the) ${COOKER}\\b|^wait for any white smoke|^check the temperature settles|^fit the lid|^light (?:it|up)\\b`, 'i');
  // Still part of getting the fire ready, when it comes straight after lighting it.
  const SETTLE = /^(pour the coals|open all the vents|put the lid on and (adjust|let)|wait (for|until)\b.*\bsmoke|if the smoke is white|close the lid and wait|put the grill back|add (the |some |[\w ]{1,12})?wood chunks?)\b(?!.*\bthen (put|place)\b)/i;
  const NOT_LIGHT = /^(meanwhile|once|when|after|at (the|\d|about)|optional|cook over|return|take|pieces|the key|remove|place|put (the|it)|hold|bake)\b|\bchilly bin\b|\bswitched-off\b|\btake the lid off\b|\bbake (the|for)\b/i;
  const isLight = t => LIGHT.test(t) && !NOT_LIGHT.test(t);
  const ONTO = new RegExp(`\\b(?:put|place|hang|return|move|lay|cook|smoke|roast|bake|grill|sear)\\b[^.]*\\b(?:on|in|into|over|onto|to|directly)\\b[^.]*\\b(?:${COOKER}|grate|coals|charcoal|indirect|drip tray|rotisserie)\\b|\\bput the (?:\\w+ ){1,2}(?:in|on)\\b(?=[.,]| and| uncovered| once)|^(?:cook|smoke|roast|grill|bake|sear|reheat|air fry)\\b`, 'i');
  const PREP = /\b(refrigerate|fridge|marinate|chopping board|on the bench|zip-lock|food processor|oven dish|bowl|saucepan|casserole dish)\b/i;
  const WAIT = /\b(cook|smoke|roast|bake|braise|simmer|rest|leave|sit|sweat|marinate|refrigerate|chill|cool|cure|brine|ferment|rise|program|until|lid|cooker|return|hold)\b/i;
  const BUSY = /^(trim|cut|slice|chop|dice|knead|pull|separate|skewer|thread|wrap a|quarter|assemble|form)\b/i;
  const HEAT = /\b(cook|cooking|cooker|smoke|bake|roast|return|grill|sear|lid|oven|pit|probe|probing|hold)\b/i;
  const OFF = /^(remove|take|rest|cool|slice|carve|serve|season|transfer|vent|rewrap|seal the foil|once rested|after rest|pull|reseal|cover loosely|unwrap, slice)|\bchilly bin\b|\brest (it|for|the|them)\b/i;
  const THEN = /^(?:rub|season|trim|sweat)\b.*?\bthen ((?:place|put) it\b.*)$/i;
  const PLACE = /\b(?:place|put|fit) (?:them|it|the (?!wood|chunks?|coals|charcoal|lid|grill|grate)[^.]{1,50}?)\b(?:on|in|over|to|directly)\b[^.]*\b(?:side|coals|grate|central|cooker|smoker|pit|burners)\b|\b(?:place|put) [^.]*\bunlit (?:side|burners)\b/i;
  const NOTE = /^(optional note|note\b|timing (note|guide|suggestion)|storage)/i;
  const MAIN = /\bas (above|in the (main|original) (method|recipe|steps))\b/i;
  const COLD = ['Bread and sweets', 'Sauces and marinades', 'Rubs', 'Drinks'];
  // The longest time written in a step: "Cook for 4 hours, spritzing at 1.5 and 3 hours" -> 240.
  function longest(t) {
    let n = 0; for (const m of String(t).matchAll(/(\d+(?:\.\d+)?)[\s-]*(hours?|hrs?|h|minutes?|mins?|min)\b/gi)) n = Math.max(n, m[1] * (/^h/i.test(m[2]) ? 60 : 1)); return n;
  }
  // Minutes after the food goes on when a step says to spritz it: "at the 1.5 hour and 3 hour marks", "every 1.5 hours".
  function spritzes(t, upTo) {
    if (!/spritz/i.test(t)) return [];
    const every = t.match(/every (\d+(?:\.\d+)?) hours?/i), out = [];
    if (every) { for (let x = every[1] * 60; x < upTo - 20 && out.length < 8; x += every[1] * 60) out.push(x); return out; }
    const m = t.match(/\bat (?:about )?(?:the )?(\d+(?:\.\d+)?)[ -]?(?:hours?)?(?: and (\d+(?:\.\d+)?)[ -]?hours?| hours?)/i);
    return m ? [m[1], m[2]].filter(Boolean).map(x => x * 60) : [];
  }
  // Worked out by reading these recipes (step numbers from 0): g = a better time, d = "this step can be done while that one is going",
  // f = the first and last step of lighting the fire, o = "this step really belongs before that one".
  // t = the step that puts the food on.
  const KNOWN = {
    'rmy5r2hk1emizv8': {n: 13, t: 3},
    'rmy5qcxsweo3i45': {n:17,g:{1:35}},
    'rmy5r2hk09gte94': {n:13,g:{2:30}},
    'rmy5r2hk0q7pc6p': {n:14,g:{2:25}},
    'rmy5r2hk1rs2z7c': {n:16,g:{3:20}},
    'rmy5r2hk0mszq5g': {n:16,f:[5,8]},
    'rmy5r2hk09zj4as': {n:12,g:{11:10},o:{11:1}},
    'rmy5r2hk1sqqg7c': {n:14,g:{2:25},f:[3,6]},
    'rmy5r2hk1myl5s8': {n:17,f:[8,10]},
    'rmy5r2hk1suga9r': {n:23,g:{2:25}},
    'rmy5r2hk1rj0o4v': {n:26,g:{16:60},d:{6:5,7:5,11:9,12:9,13:9,14:9,15:9}},
    'rmy5r2hk0i0u4ic': {n:18,g:{5:180},d:{6:5,7:5}},
    'rmy5r2hk0grrotn': {n:17,g:{7:480}},
    'rmy5r2hk1iqs1zf': {n:11,g:{4:180}},
    'rmy5r2hk1jb47jj': {n:11,g:{2:120}},
    'rmy5r2hk0dzl983': {n:13,d:{6:7}},
    'rmy5r2hk1xzsnjq': {n:20,d:{0:11,1:11,2:11,3:11}},
    'rmy5r2hk1vztyio': {n:19,g:{10:30},f:[11,11]},
    'rmy5r2hk1b1zvqz': {n:17,d:{0:7,1:7,2:7,3:7}}
  };
  const known = r => { const k = KNOWN[r.id] || KNOWN[r.from]; return k && k.n === r.steps.length ? k : null; };
  const fix = (r, gaps) => { const k = known(r); return k?.g ? gaps.map((g, i) => k.g[i] ?? g) : gaps; };

  // Which steps light the fire (a to b, or -1), which one puts the food on, and the rest in the order to do them.
  function shape(steps, gaps, heat, k, must) {
    const has = i => i >= 0 && i < steps.length;
    let [a, b] = k?.f || [-1, -1];
    if (a < 0 && heat) { a = b = steps.findIndex(isLight); if (a >= 0) while (has(b + 1) && (isLight(steps[b + 1]) || SETTLE.test(steps[b + 1]))) b++; }
    const fire = i => a >= 0 && i >= a && i <= b, note = i => (!gaps[i] && !/^serve\b/i.test(steps[i])) || NOTE.test(steps[i]);
    let rest = steps.map((_, i) => i).filter(i => !fire(i) && !note(i));
    for (const [x, y] of Object.entries(k?.o || {})) if (rest.includes(+x)) { rest = rest.filter(i => i !== +x); rest.splice(Math.max(0, rest.indexOf(y)), 0, +x); }
    const onto = i => i > b && !/^(put|close) the (\w+ )?lid\b/i.test(steps[i]) && !MAIN.test(steps[i]) && (THEN.test(steps[i]) || must && gaps[i] >= 20 && /^(put|place|lay|form|cook|roast|bake|smoke|grill)\b/i.test(steps[i]) && !/fridge|refrigerat/i.test(steps[i]) || PLACE.test(steps[i]) || ONTO.test(steps[i]) && !PREP.test(steps[i]) && !BUSY.test(steps[i]));
    let target = has(k?.t) ? k.t : rest.find(onto);
    // A long stretch on the heat straight after the fire is the cook itself, even if the step forgets to say the food goes on.
    if (a >= 0 && !has(k?.t)) target = rest.find(i => i > b && (i === target || gaps[i] >= 60 && /\b(temperature|spritz|cook|lid)\b/i.test(steps[i]) && !PREP.test(steps[i])));
    if (target === undefined && a >= 0) target = rest.find(i => i > b);
    if (target === undefined && heat && steps.length === 2) target = rest.at(-1);
    if (target === undefined && must) target = rest.find(i => !MAIN.test(steps[i])) ?? rest[0];
    return {fire: steps.map((_, i) => i).filter(fire), notes: steps.map((_, i) => i).filter(i => note(i) && !fire(i)), rest, target, before: target === undefined ? [] : rest.slice(0, rest.indexOf(target))};
  }
  // The end of a method, once the food is off the heat.
  function finish(steps, gaps, s) {
    let last = -1; s.rest.forEach((i, n) => { if (n >= s.rest.indexOf(s.target) && gaps[i] >= 40 && HEAT.test(steps[i]) && !OFF.test(steps[i])) last = n; });
    return last < 0 ? [] : s.rest.slice(last + 1).filter(i => !/^optional/i.test(steps[i]));
  }
  const LIT = {charcoal: 'Light the BBQ. Start the charcoal in a chimney, tip it in when it is grey, then let the heat settle.', gas: 'Turn on the BBQ and let it heat up with the lid down.', oven: 'Turn on the oven to heat up.'};

  // One dish. cooker is 'charcoal', 'gas', 'oven' or '' when nothing needs heating. main is the method as written, for a version
  // that leaves some of it out. usual is the times before the cook changed any. Every job gets its start in minutes from the first one.
  function plan({steps, gaps, usual = gaps, cooker = '', setup = '', k = null, main = null}) {
    const heat = {charcoal: 40, gas: 15, oven: 15}[cooker], s = shape(steps, gaps, heat, k, heat && !!main), items = [], at = {}, sum = l => l.reduce((n, x) => n + x, 0);
    // the list of jobs, one after another, before any overlapping
    let line = s.rest.map(i => ({key: i, text: steps[i], mins: gaps[i], on: i === s.target}));
    if (main && line.length) {
      const m = shape(main.steps, main.gaps, true, main.k), pre = m.before.map(i => ({key: 'p' + i, text: main.steps[i], mins: main.gaps[i]})), x = line[0], w = longest(x.text), then = x.text.match(THEN), P = sum(pre.map(y => y.mins));
      const same = i => line.some(y => y.text === main.steps[i]);
      if (pre.length && !pre.some((_, n) => same(m.before[n])) && !(P >= 300 && line.some(y => y.mins >= P * .7 && /marinat|refrigerat|fridge|overnight|brine|cure/i.test(y.text)))) {
        if (P >= 300 && x.mins >= P * .7) x.mins = 5;
        if (x.on && then && x.mins >= 60) { x.mins = w >= 60 && w < x.mins ? w : Math.max(15, x.mins - P); x.text = then[1][0].toUpperCase() + then[1].slice(1); line.unshift(...pre); }
        else if (x.on && !/^(rub|season|trim|prepare|mix|assemble|shake(?! off))\b/i.test(x.text)) { x.mins = w >= 20 && x.mins - w >= 15 ? w : w < 20 && x.mins >= 25 && (/^(place|put|lay|fan)\b/i.test(x.text) && !/\b(cook|roast|bake|smoke|hold)\b/i.test(x.text) || P >= 30 && x.mins > P && x.mins <= P + 45) ? 5 : P >= 30 && x.mins > P + 45 && !w ? x.mins - P : x.mins; line.unshift(...pre); }
        else if (!x.on && line[1]?.on && MAIN.test(x.text)) line.splice(0, 1, ...pre);
        else if (!x.on && !MAIN.test(x.text) && !/\b(trim|rub|assemble|skewer the|prepare|make|soak|form|char|mix|toss|shape|filling)\b/i.test(x.text)) line.unshift(...pre);
      }
      // Its time was the wait for the charcoal, which has its own job now.
      if (cooker === 'charcoal' && !s.fire.length && !x.on && line.includes(x) && x.mins >= 30 && x.mins <= 60 && !/\b(rest|sweat|rub|filling)\b/i.test(x.text)) x.mins = 15;
      const end = line.at(-1), tail = finish(main.steps, main.gaps, m).map(i => ({key: 'm' + i, text: main.steps[i], mins: main.gaps[i]})), t = sum(tail.map(y => y.mins));
      if (tail.length && MAIN.test(end.text) && /\b(rest|resting)\b/i.test(end.text)) {
        if (/^(vent|rest|wrap and rest)\b/i.test(end.text)) { while (tail.length > 1 && sum(tail.map(y => y.mins)) > end.mins + 15) tail.shift(); line.splice(-1, 1, ...tail); } else if (end.mins - t >= 15) { end.mins -= t; line.push(...tail); }
      }
      for (const y of line) if (MAIN.test(y.text) && !line.some(z => /^m/.test(z.key))) y.how = main.steps.filter((_, i) => main.gaps[i] > 0);
    }
    // jobs that fit inside a hands-off one
    const inside = {}; for (const [f, d] of Object.entries(k?.d || {})) if (line.some(x => x.key === +f) && line.some(x => x.key === +d) && k.d[d] === undefined) (inside[d] ||= []).push(+f);
    for (const d of Object.keys(inside)) if (sum(inside[d].map(f => gaps[f])) + 5 > gaps[d]) delete inside[d];
    const tucked = new Set(Object.values(inside).flat()), target = line.find(x => x.on), goes = target ? line.indexOf(target) : Infinity, kind = (x, n) => (x.on ? x.mins >= 15 : x.mins >= 20 && (n > goes || WAIT.test(x.text)) && !BUSY.test(x.text)) ? 'wait' : '';
    let now = 0, fireAt = Infinity, shift = 0;
    for (const [n, x] of line.entries()) { if (tucked.has(x.key)) continue; items.push({...x, off: now, kind: kind(x, n)}); at[x.key] = now; now += x.mins; }
    if (target && heat) {
      const block = s.fire.length ? s.fire : ['fire'], own = sum(s.fire.map(i => gaps[i])), changed = s.fire.some(i => gaps[i] !== usual[i]);
      const lit = s.fire.some(i => /\blight\b|\bchimney\b/i.test(steps[i])); let t = fireAt = at[target.key] - (changed ? own : Math.max(own, heat));
      block.forEach((i, n) => {
        const min = n === block.length - 1 ? at[target.key] - t : Math.min(gaps[i], at[target.key] - t);
        items.push({key: i, text: i === 'fire' ? setup || LIT[cooker] : (cooker === 'charcoal' && !lit && !n ? 'Light the charcoal and wait for it to go grey. ' : '') + steps[i], how: i !== 'fire' && !n && setup ? [setup] : undefined, off: t, mins: min, kind: 'fire'}); t += min;
      });
      shift = Math.max(0, -fireAt);
    }
    for (const [d, list] of Object.entries(inside)) {
      const start = at[d], stop = fireAt > start + 5 && fireAt < start + gaps[d] ? fireAt : start + gaps[d];
      let t = Math.max(start + 5, stop - 5 - sum(list.map(f => gaps[f])));
      for (const f of list) { items.push({key: f, text: steps[f], mins: gaps[f], off: t, kind: 'inside'}); t += gaps[f]; }
    }
    const on = target ? at[target.key] + shift : null; let off = on;
    items.forEach((x, n) => { x.off += shift; x.n = n; });
    for (const x of items) {
      if (on === null || x.off < on || x.kind === 'inside' || x.kind === 'fire') continue;
      if (HEAT.test(x.text) && !OFF.test(x.text) || x.on) off = Math.max(off, x.off + x.mins);
      const c = spritzes(x.text, x.off - on + x.mins).filter(c => on + c >= x.off && on + c > x.off + 5 && on + c <= x.off + x.mins); if (c.length) x.checks = c.map(c => on + c);
    }
    return {items: sort(items), total: now + shift, on, off, notes: s.notes.map(i => steps[i])};
  }
  const sum = l => l.reduce((x, y) => x + y, 0);
  // The hands-off cooking in a plan, which is the part that a bigger joint or a slower BBQ makes longer.
  const cooks = p => p.on === null ? [] : p.items.filter(x => x.kind === 'wait' && x.off >= p.on && x.off < p.off);
  const heat = p => ({span: p.on === null ? 0 : p.off - p.on, waits: sum(cooks(p).map(x => x.mins))});
  // The same plan with that cooking made longer or shorter. Everything after it moves, and trimming, resting and lighting take as long as they did.
  function stretch(p, by) {
    const list = cooks(p); if (!list.length || Math.abs(by - 1) < .01) return p;
    const grow = new Map(list.map(x => [x, Math.max(5, Math.round(x.mins * by / 5) * 5) - x.mins])), all = sum([...grow.values()]);
    const moved = t => sum(list.map(x => t >= x.off + x.mins ? grow.get(x) : 0));
    const items = p.items.map(y => {
      const more = grow.get(y) || 0, during = list.find(x => x !== y && y.off > x.off && y.off < x.off + x.mins); let off = y.off + moved(y.off);
      if (during) { const g = grow.get(during); off += y.kind === 'fire' ? g : Math.min(0, Math.round(g * (y.off - during.off) / during.mins)); }      // a fire lit for the next step keeps its distance from that step
      return {...y, off, mins: y.mins + more, ...(y.checks ? {checks: y.checks.map(c => c + off - y.off).filter(c => c < off + y.mins + more - 5)} : {})};
    });
    const early = Math.max(0, -Math.min(...items.map(x => x.off)));
    if (early) items.forEach(x => { x.off += early; if (x.checks) x.checks = x.checks.map(c => c + early); });
    return {...p, items: sort(items), total: p.total + all + early, on: p.on + early, off: p.off + all + early};
  }
  /* ---------- what can be done the day before ---------- */
  const MEAT = ['Beef', 'Pork', 'Lamb', 'Chicken', 'Wild game', 'Game'];
  const SAFE = /^(?:suggestion: |optional: |rub: )?(?:trim|remove|cut|slice|separate|score|flip|open up|expose|spatchcock|lay|mix|combine|put all the|rub|coat|season|sprinkle|spray|spritz|lightly moisten|prepare the|take the \w+ ?\w* out of its|make the|cover the bowl)\b/i;
  const NOT_SAFE = /\b(mince|patt(?:y|ies)|egg|prawns?|fish|skewers?|rotisserie|lemon juice|lime|vinegar|yoghurt|brine|pan|caul|from the fridge)\b/i;
  const RUBBED = /^(?:rub|season|coat)\b/i, SERVE = /^(?:to serve|serve|spoon|drizzle|pour the chilled|add the ginger ale|float|take the jar|pour out)\b/i;
  // Steps in a rub or marinade that tell you to put it on some meat. In a meal the meat has its own steps for that.
  const USE = /^(?:rub (?:the meat|generously)|for best results, rub|amount to use|optional: once the meat|use as a|brush the marinade|take the jar|pour out the portion|grill the|rest the steak)\b/i;
  // Made before the meat is touched, as it goes on the meat.
  const goesOn = d => d.type === 'Rubs' || d.type === 'Sauces and marinades' && /\b(marinade|glaze|baste|mop)\b/i.test(d.name);
  function without(p, gone) {
    const left = p.items.filter(x => !gone.has(x)), z = left.length ? Math.min(...left.map(x => x.off)) : 0, end = Math.max(0, ...left.map(x => x.off + x.mins)), cut = p.on === null ? end : p.total;
    return {...p, items: left.map(x => ({...x, off: x.off - z, ...(x.checks ? {checks: x.checks.map(c => c - z)} : {})})), total: left.length ? cut - z : 0, on: p.on === null ? null : p.on - z, off: p.off === null ? null : p.off - z};
  }
  const forMeal = (p, d) => { if (!goesOn(d)) return p; const gone = new Set(p.items.filter(x => USE.test(x.text))); return gone.size && gone.size < p.items.length ? {...without(p, gone), notes: [...p.notes, ...[...gone].map(x => x.text)]} : p; };
  // "Rub it all over, then leave it on the bench for 30 minutes": the second half belongs to the day itself.
  const rubOnly = t => t.replace(/(?:^| )[^.]*\bovernight\b[^.]*\bnot part\b[^.]*\./i, '').replace(/ about \d+ to \d+ minutes before [^.,]*/i, '').replace(/(?:,? and|,? then|\.)? ?\b(?:leave|let|set|place|put) (?:it|them|the [\w ]+?)\b(?=[^.]*\b(?:bench|sweat|board|minutes)\b)[^.]*\./gi, '.').replace(/\.{2,}/g, '.').trim();
  // Takes the jobs that keep overnight out of a plan and puts them in eve. null when there is nothing worth doing early.
  function split(p, d) {
    const head = p.items.filter(x => x.kind !== 'fire' && (p.on === null || x.off < p.on)).sort((x, y) => x.off - y.off), all = p.items.map(x => x.text).join(' ');
    let early = [], store = 'Then cover it and keep it in the fridge.', meat = false;
    if (d.type === 'Rubs') { early = p.items.filter(x => !USE.test(x.text)); store = 'Then keep it in a sealed jar.'; }
    else if (d.type === 'Sauces and marinades' || /\b(punch|lemon drink|lemonade|cordial)\b/i.test(d.name)) {
      if (d.type === 'Sauces and marinades' && /\bwarm\b/i.test(all)) return null;
      const n = head.findIndex(x => SERVE.test(x.text) || USE.test(x.text)); early = n < 0 ? head : head.slice(0, n);
    } else if (d.type === 'Bread and sweets') {
      if (/bread|bun|roti|focaccia|scone|pizza/i.test(d.name) || d.cooker && d.cooker !== 'oven') return null;
      early = p.items.filter(x => !SERVE.test(x.text)); store = 'Once it is cool, cover it.';
    } else if (MEAT.includes(d.type) && p.on !== null) {
      const night = head.findLastIndex(x => x.kind === 'wait' && /\bovernight\b/i.test(x.text) && (x.mins >= 100 || /marinat/i.test(x.text) && !/\bbench\b/i.test(x.text)));
      if (night >= 0) { early = head.slice(0, night + 1); store = ''; }
      else if (!head.some(x => x.kind === 'wait' && x.mins >= 100)) { for (const x of head) { if (!SAFE.test(x.text) || NOT_SAFE.test(x.text) || x.kind === 'wait' && !RUBBED.test(x.text)) break; early.push(x); if (x.kind === 'wait') break; } meat = true; }
    }
    if (!early.length || early.reduce((n, x) => n + x.mins, 0) < 5) return null;
    const last = early.at(-1), z = Math.min(...early.map(x => x.off)), bench = meat && last.kind === 'wait'; if (/refrigerat|fridge|airtight/i.test(meat ? rubOnly(last.text) : last.text)) store = '';
    const eve = early.map(x => ({...x, key: x.key + 'e', off: x.off - z, on: false, eve: true, checks: [], ...(x === last && store ? {store} : {}), ...(x === last && meat ? {text: rubOnly(x.text)} : {}), ...(x === last && bench ? {mins: 10, kind: ''} : {})}));
    const rest = without(bench ? {...p, items: p.items.map(x => x === last ? {...x, text: 'Take the meat out of the fridge and leave it on the bench while the heat settles.'} : x)} : p, new Set(bench ? early.slice(0, -1) : early));
    if (meat && !bench && early.some(x => !/^(?:make|mix|cover|combine)\b/i.test(x.text))) {
      const next = rest.items.filter(x => x.kind !== 'fire' && (x.off < rest.on || rest.on < 5)).sort((x, y) => x.off - y.off)[0], m = Math.min(20, rest.on);
      if (next) next.text = 'Take the meat out of the fridge. ' + next.text; else if (m >= 5) rest.items.push({key: 'out', text: 'Take the meat out of the fridge.', off: rest.on - m, mins: m, kind: '', n: -1, checks: []});
      sort(rest.items);
    }
    return {...rest, eve};
  }
  // The last time the clock says `mod` (minutes after midnight) on a day before eating that leaves room for it all.
  function eveAt(first, need, mod, eat) {
    const d = new Date(first), day = new Date(eat).setHours(0, 0, 0, 0); d.setHours(0, mod, 0, 0);
    while (d.getTime() >= day || d.getTime() > first - need * M) d.setDate(d.getDate() - 1);
    return d.getTime();
  }
  const sort = l => l.sort((x, y) => (x.at ?? x.off) - (y.at ?? y.off) || (y.kind === 'fire') - (x.kind === 'fire') || (x.dish || 0) - (y.dish || 0) || x.n - y.n);
  // How long you are free for once a hands-off job is going: until the next job of any kind.
  function free(items, ready) { items.forEach((y, n) => { const next = items.slice(n + 1).find(z => z.at > y.at)?.at ?? ready; y.free = y.kind === 'wait' && next - y.at >= 15 * M ? next : 0; }); return items; }
  // Puts clock times on one dish. Once a job has been started, whatever comes after it moves with it; a job tucked inside another moves on its own.
  function times(p, eat, spare, began, mod = 1080) {
    const zero = eat - (spare + p.total) * M, items = p.items.map(x => ({...x, at: zero + x.off * M, checks: (x.checks || []).map(c => zero + c * M)})); let ready = zero + p.total * M;
    const x = began && items.find(y => String(y.key) === String(began.step));
    if (x) { const by = began.at - x.at, move = y => { y.at += by; y.checks = y.checks.map(c => c + by); }; if (x.kind === 'inside') move(x); else { items.filter(y => y.off > x.off || y === x || y.off === x.off && y.n > x.n).forEach(move); ready += by; } }
    if (p.eve) { const first = items.length ? Math.min(...items.map(x => x.at)) : zero, at = eveAt(first, Math.max(...p.eve.map(x => x.off + x.mins)), mod, eat); items.push(...p.eve.map(x => ({...x, at: at + x.off * M}))); }
    return {items: free(sort(items), ready), ready, total: p.total, notes: p.notes};
  }

  /* ---------- a whole meal ---------- */
  // dishes: {plan, before, cooker, tempC, type, name}. The cooking itself is counted back from eating. Preparation moves earlier when
  // something else needs you, and food that keeps (sweets, sauces, drinks) is made in a quiet spell.
  function meal(dishes, eat, spare, mod = 1080) {
    const busy = [], ovens = [], all = [], hands = x => x.kind === 'wait' || x.kind === 'fire' ? Math.min(5, x.mins) : x.mins;
    const clash = (list, by) => list.reduce((n, x) => n + busy.reduce((m, [s, e]) => m + Math.max(0, Math.min(e, x.t - by + hands(x)) - Math.max(s, x.t - by)), 0), 0);
    const take = list => list.forEach(x => { if (hands(x)) busy.push([x.t, x.t + hands(x)]); });
    const fight = (o, by) => ovens.reduce((n, p) => n + (p.cooker === o.cooker && Math.abs(p.tempC - o.tempC) > 15 ? Math.max(0, Math.min(p.to, o.to - by) - Math.max(p.from, o.from - by)) : 0), 0);
    const best = (from, to, score) => { let b = from, s = Infinity; for (let by = from; by <= to; by += 5) { const v = score(by); if (v < s - .001) { s = v; b = by; } } return b; };
    const list = dishes.map((d, n) => {
      const end = -(d.before || 0) - spare, warm = /bread|bun|roti|focaccia/i.test(d.name) || d.plan.items.some(x => /\bwarm\b/i.test(x.text) && x.off > d.plan.total - 15);
      return {...d, n, rub: goesOn(d) && dishes.some(y => !goesOn(y)), keeps: COLD.includes(d.type), least: !COLD.includes(d.type) || d.before || warm ? 0 : 60, items: d.plan.items.map(x => ({...x, dish: n, t: end - d.plan.total + x.off, checks: (x.checks || []).map(c => end - d.plan.total + c)})),
        use: d.cooker && d.plan.on !== null && d.tempC ? {n, cooker: d.cooker, tempC: d.tempC, from: end - d.plan.total + d.plan.on, to: end - d.plan.total + d.plan.off} : null};
    }).sort((x, y) => x.keeps - y.keeps || y.plan.total - x.plan.total);
    const move = (items, by) => items.forEach(x => { x.t -= by; x.checks = x.checks.map(c => c - by); });
    // 1. the cooking and serving of everything eaten hot
    for (const d of list) if (!d.keeps && d.items.length) {
      const cook = d.items.filter(x => x.kind === 'fire' || d.plan.on === null || x.off >= d.plan.on), by = best(0, 15, by => clash(cook, by) * 3 + by * .4 + (d.use ? fight(d.use, by) * .5 : 0));
      move(d.items, by); if (d.use) { d.use.from -= by; d.use.to -= by; ovens.push(d.use); } take(cook); d.head = d.items.filter(x => !cook.includes(x));
    }
    // 2. their preparation, which can be done early and kept in the fridge
    for (const d of list) if (d.head?.length) { const by = best(0, 150, by => clash(d.head, by) * 3 + by * .1); move(d.head, by); d.early = by; take(d.head); }
    // 3. what keeps goes in a quiet spell, but not before everything else starts if that can be helped
    const start = Math.min(...busy.map(b => b[0]));
    for (const d of list) if (d.keeps && !d.rub && d.items.length) {
      const first = Math.min(...d.items.map(x => x.t)), by = best(d.least, 720, by => clash(d.items, by) * 3 + by * .02 + (d.use ? fight(d.use, by) * 2 : 0) + (isFinite(start) ? Math.max(0, start - first + by) * .5 : 0));
      move(d.items, by); if (d.use) { d.use.from -= by; d.use.to -= by; ovens.push(d.use); } take(d.items);
    }
    // 4. a rub or marinade is made before anything else, as the meat needs it
    let top = Math.min(...list.filter(d => !d.rub).flatMap(d => d.items.map(x => x.t))); if (!isFinite(top)) top = -spare;
    for (const d of list) if (d.rub && d.items.length) { const end = Math.max(...d.items.map(x => x.t + x.mins)); move(d.items, end - top); top = Math.min(...d.items.map(x => x.t)); }
    // one fire or oven for several dishes: only the first one lights it
    const notices = [], name = o => dishes[o.n].name; ovens.sort((x, y) => x.from - y.from);
    ovens.forEach((o, i) => {
      const d = list.find(x => x.n === o.n), fire = d.items.filter(x => x.kind === 'fire'), first = fire[0], last = ovens.slice(0, i).filter(p => p.cooker === o.cooker).sort((x, y) => y.to - x.to)[0];
      if (!last || !first || last.to < first.t - {charcoal: 100, gas: 10, oven: 20}[o.cooker]) return;
      const by = o.tempC - last.tempC, what = {charcoal: 'BBQ', gas: 'BBQ', oven: 'oven'}[o.cooker], long = o.from - first.t;
      d.items = d.items.filter(x => x.kind !== 'fire');
      if (last.to > o.from + 5 && Math.abs(by) > 15) notices.push({a: name(last), b: name(o), x: last.tempC, y: o.tempC, what, from: eat + o.from * M, to: eat + Math.min(last.to, o.to) * M});
      if (Math.abs(by) <= 5 && o.cooker !== 'charcoal') return;
      const text = o.cooker !== 'charcoal' ? `Change the ${what} to ${o.tempC} °C. It is still on from the ${name(last)}.`
        : `The BBQ is still going from the ${name(last)}, so do not light it again. ` + (by > 15 ? `Light a fresh chimney of charcoal, tip it in when it is grey, and open the vents to bring it up to ${o.tempC} °C.` : by < -15 ? `Close the vents down a bit at a time to bring it to ${o.tempC} °C.` : `Top up the charcoal if it is getting low and hold it at ${o.tempC} °C.`);
      d.items.push({...first, text, how: fire.map(x => x.text), t: o.cooker === 'charcoal' ? first.t : o.from - Math.min(long, 10), mins: Math.min(long, 40)});
    });
    for (const d of list) all.push(...d.items.map(x => ({...x, at: eat + x.t * M, checks: x.checks.map(c => eat + c * M), step: x.key, keep: d.early > 20 && x === d.head.at(-1)})));
    // The day before, one dish after another: rubs first, then the meat, then the rest.
    const eves = list.filter(d => d.plan.eve).sort((x, y) => (y.rub - x.rub) || (x.keeps - y.keeps)); let from = 0, need = 0; const early = [];
    for (const d of eves) {
      const l = d.plan.eve, end = Math.max(...l.map(x => x.off + x.mins)); need = Math.max(need, from + end); early.push(...l.map(x => ({...x, t: from + x.off, dish: d.n, step: x.key})));
      from += Math.max(...l.map(x => x.off + hands(x)));
    }
    if (early.length) { const at = eveAt(all.length ? Math.min(...all.map(x => x.at)) : eat, need, mod, eat); all.push(...early.map(x => ({...x, at: at + x.t * M}))); }
    return {items: free(sort(all), eat), notices, notes: dishes.map(d => d.plan.notes)};
  }
  // Short jobs for one dish, straight after each other, read better as one. Hands-off jobs and the fire stay on their own.
  function bundle(items) {
    const out = [];
    for (const x of items) {
      const g = out.at(-1), short = y => (y.kind === '' || y.kind === 'inside') && y.mins < 20;
      if (g && g.dish === x.dish && short(x) && short(g.items.at(-1)) && x.at - (g.items.at(-1).at + g.items.at(-1).mins * M) < 5 * M && g.items.length < 8) g.items.push(x);
      else out.push({dish: x.dish, at: x.at, items: [x]});
    }
    return out;
  }
  const api = {plan, stretch, heat, split, forMeal, times, meal, bundle, known, fix, isLight, longest, spritzes};
  if (typeof module !== 'undefined') module.exports = api; else root.Flow = api;
})(typeof window === 'undefined' ? globalThis : window);

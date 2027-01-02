// Everything beyond the recipes themselves: cooking mode, shopping list, cook log, whole meals, what can I make,
// the charcoal guide, the temperature chart and the backup reminder. app.js hands over the tools it needs in `a`.
window.More = a => {
  'use strict';
  const {h, $, jot, jotted, str, num, arr, count, say, mins, clock, when, local, day, MIN, recipes, my, setMine, draw, plug, WEB, COOKERS} = a, K = window.Kitchen;
  const app = () => a.app(), id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const go = to => { location.hash = to; }, here = () => location.hash.slice(1);
  const load = (k, v) => { try { return JSON.parse(localStorage[k]) ?? v; } catch { return v; } }, store = (k, v) => { try { localStorage[k] = JSON.stringify(v); } catch {} };
  const panel = (title, ...kids) => h('section', {class: 'panel'}, title && h('h3', {}, title), ...kids);

  /* ---------- timers ---------- */
  // Kept outside the page, so a timer survives closing the app. The phone's own notification goes off even when the app is shut.
  let timers = load('timers', []), sound;
  const keepTimers = () => store('timers', timers);
  const left = t => { const s = Math.max(0, Math.ceil((t.end - Date.now()) / 1000)), p = n => String(n).padStart(2, '0'); return s >= 3600 ? `${Math.floor(s / 3600)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}` : `${Math.floor(s / 60)}:${p(s % 60)}`; };
  function beep() {
    try { navigator.vibrate?.([400, 200, 400, 200, 400]); } catch {}
    try { for (let i = 0; i < 6; i++) { const o = sound.createOscillator(), g = sound.createGain(), t = sound.currentTime + i * .45; o.frequency.value = 880; g.gain.setValueAtTime(.35, t); g.gain.exponentialRampToValueAtTime(.001, t + .35); o.connect(g).connect(sound.destination); o.start(t); o.stop(t + .36); } } catch {}
  }
  const cancel = t => plug()?.LocalNotifications?.cancel({notifications: [{id: t.nid}]}).catch(e => console.error(e));
  async function arm(t) {
    const N = plug()?.LocalNotifications; if (!N || a.quiet('timers')) return;
    try {
      if (!await a.allowed(N)) { say('The timer is running, but your phone is blocking notifications, so it only sounds while the app is open.', true); return; }
      if (timers.includes(t)) await N.schedule({notifications: [{id: t.nid, title: 'Timer finished', body: `${t.name}: ${t.label}`, channelId: 'timers', actionTypeId: 'timer', smallIcon: 'ic_stat_bbq', schedule: {at: new Date(t.end), allowWhileIdle: true}, extra: {timer: t.id, to: t.recipe ? 'cook-' + t.recipe : 'timers'}}]});
    } catch (e) { console.error(e); say('The timer is running, but it only sounds while the app is open.', true); }
  }
  function startTimer(r, key, label, m) {
    try { sound ||= new AudioContext(); sound.resume?.(); } catch {}
    const t = {id: id(), nid: 1500000000 + Math.floor(Date.now() / 100) % 500000000, recipe: r.id, key, name: r.name, label, end: Date.now() + m * MIN};
    timers.push(t); keepTimers(); draw(); arm(t);
  }
  function stopTimer(t) { timers = timers.filter(x => x !== t); keepTimers(); cancel(t); draw(); }
  function longer(t, m) { cancel(t); const n = {...t, end: Math.max(Date.now(), t.end) + m * MIN, rang: false, nid: t.nid + 1}; timers = timers.map(x => x === t ? n : x); keepTimers(); draw(); arm(n); }
  // From the buttons on the phone's alert.
  function timerTap(tid, what) { const t = timers.find(x => x.id === tid); if (!t) return; if (what === 'stop') stopTimer(t); else { longer(t, 5); say(`Added 5 minutes to ${t.name}.`); } }
  const rearm = async () => { for (const t of timers) if (!t.rang) { await cancel(t); await arm(t); } };
  setInterval(() => {
    if (!timers.length) return; let rang = false;
    for (const t of timers) {
      if (!t.rang && t.end <= Date.now()) { t.rang = rang = true; if (Date.now() - t.end < MIN) { beep(); say(`Timer finished. ${t.name}: ${t.label}`, true); } }
      const el = document.querySelector(`[data-timer="${t.id}"]`); if (el) el.textContent = t.rang ? 'Done' : left(t);
    }
    if (rang) { keepTimers(); if (!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) draw(); }
  }, 500);
  const timerBox = (t, where) => h('div', {class: 'timer' + (t.rang ? ' rang' : '')}, h('div', {}, where ? h('div', {class: 'sub'}, `${t.name}: ${t.label}`) : null, h('div', {class: 'count', 'data-timer': t.id, role: 'timer'}, t.rang ? 'Done' : left(t))),
    h('div', {class: 'row'}, h('button', {onclick: () => longer(t, 5)}, '+5 min'), h('button', {class: t.rang ? 'main' : null, onclick: () => stopTimer(t)}, t.rang ? 'OK' : 'Stop')));

  const running = () => timers.length ? panel('Timers', timers.map(t => timerBox(t, true))) : null;

  /* ---------- timers that are not for a recipe ---------- */
  let timerName = '', timerLong = '';
  function viewTimers() {
    const name = h('input', {id: 'timer-name', placeholder: 'Such as: potatoes', autocomplete: 'off', value: timerName, oninput: e => { timerName = e.target.value; }});
    const go = m => { const label = mins(m); startTimer({id: '', name: timerName.trim() || 'Timer'}, '', label, m); timerName = timerLong = ''; draw(); };
    const box = h('input', {id: 'timer-long', placeholder: 'Such as: 1 h 20', 'aria-label': 'Another length', autocomplete: 'off', value: timerLong, oninput: e => { timerLong = e.target.value; }, onkeydown: e => { if (e.key === 'Enter') other(); }});
    const other = () => { const m = Calc.duration(box.value); if (!m || m > 7 * 1440) { say('Type a time such as 45 min or 2 h 30.'); box.focus(); return; } go(m); };
    return [h('h2', {}, 'Timers'), timers.length ? timers.map(t => timerBox(t, true)) : null, h('label', {class: 'field'}, h('span', {}, 'What is it for? (optional)'), name),
      h('p', {style: 'margin:16px 0 0;font-weight:600'}, 'Tap a time to start'), h('div', {class: 'quick', role: 'group', 'aria-label': 'Start a timer'}, [5, 10, 15, 20, 30, 45, 60, 90, 120].map(m => h('button', {onclick: () => go(m)}, mins(m)))),
      h('div', {class: 'adder'}, a.hint(box, v => v.trim() && !Calc.duration(v) ? 'Type a time such as 45 min or 2 h 30.' : ''), h('button', {class: 'main', onclick: other}, 'Start')), h('p', {class: 'sub'}, WEB ? 'You can run several at once. Keep this page open, or they will not make a sound.' : 'You can run several at once. They still go off when your phone is locked.')];
  }

  /* ---------- what is going on today, for the front screen ---------- */
  // The step someone is up to, for the row of a recipe they are part way through
  const upTo = id => { const s = cooking[id]; return s?.n > 0 && Date.now() - Math.max(s.at, ...Object.values(s.seen || {})) < DAY ? s.n + 1 : 0; };
  function today() {
    const now = Date.now(), card = (name, sub, to, label) => h('div', {class: 'card'}, h('div', {}, h('b', {}, name), h('span', {class: 'sub'}, sub)), h('button', {'aria-label': `${label}: ${name}`, onclick: to}, label));
    const next = plans().filter(x => x.end > now && (x.start || x.eat) - now < 2 * DAY && !cooking[x.id]?.n).sort((x, y) => x.eat - y.eat).slice(0, 2).map(x => card(x.name, x.began ? `Cooking now, ready about ${when(x.ready, now)}` : `${x.start > now ? 'Start' : 'Start time was'} ${when(x.start || x.eat, now)}, eat ${when(x.eat, now)}`, x.open, 'Open'));
    const tonight = weekDay(keyOf(now)).map(x => recipes.get(x)); if (tonight.length) next.unshift(card(tonight.map(r => r.name).join(', '), 'In your planner for today', () => go(tonight.length > 1 ? 'week' : tonight[0].id), 'Open'));
    return next.length ? h('section', {id: 'today', 'aria-label': 'Coming up'}, next) : null;
  }

  /* ---------- 1. cooking mode ---------- */
  let cooking = load('cooking', {}), timerText = {};
  const keepCooking = () => store('cooking', cooking);
  function startCook(r) { const c = a.chosen(r); if (cooking[r.id]?.c !== c) cooking[r.id] = {at: Date.now(), n: 0, c}; keepCooking(); go('cook-' + r.id); }
  // From putting it on to taking it off, if cooking mode was followed in real time and not just read through.
  function onFor(r, s, plan) {
    const f = a.flowOf(r, s.c, plan?.meat), on = f?.items.find(x => x.on), want = f ? f.off - f.on : 0; if (!on || want < 20) return 0;
    const off = f.items.find(x => x.off >= f.off && x.kind !== 'fire'), start = s.seen?.[on.key], end = off ? s.seen?.[off.key] : Date.now(), m = start && end ? Math.round((end - start) / MIN) : 0;
    return m >= want * .4 && m <= want * 2.5 ? m : 0;
  }
  // A step that takes only some of an ingredient, or one that is used again in another step.
  const partOf = (step, steps, uses, r) => /\b(half|quarter|third|some|rest of|remaining|remainder|reserved?|set aside|leftover|little|splash|sprinkle|tablespoons?|teaspoons?|tbsp|tsp|\d+ ?(g|ml|kg|l|litres?))\b/i.test(step) || steps.filter(t => t !== step).some(t => K.uses(r.ingredients, t).some(i => uses.includes(i)));
  function viewCook(r) {
    const s = cooking[r.id] ||= {at: Date.now(), n: 0, c: a.chosen(r)};
    if (s.c !== 'photo' && !r.versions[s.c]) s.c = 'photo';
    const v = r.versions[s.c], own = a.stepsOf(r, s.c).map(x => Calc.retime(x, a.sizeBy(r, a.meatNow(r)))), plan = a.planOf(r), timed = plan?.full && plan.cooker === s.c ? plan.items : null, pre = v?.setup && !timed ? 1 : 0, steps = timed ? timed.map(x => x.text) : pre ? [v.setup, ...own] : own;
    // With a plan the jobs come in the order of the plan. The place is kept by which job it is, as making or clearing a plan changes the order.
    const keys = timed ? timed.map(x => x.key) : steps.map((_, i) => pre && !i ? 'fire' : i - pre), found = s.key === undefined ? -1 : keys.findIndex(k => String(k) === String(s.key));
    const n = s.n = found >= 0 ? found : Math.min(s.n, steps.length - 1), last = n === steps.length - 1; s.key = keys[n];
    // When each job was reached, so the log can fill in how long it was on for. Going back takes it off again.
    const aloud = i => a.voice.read(`${pre && !i ? 'Set up' : `Step ${i - pre + 1}`}. ${steps[i]}${(l => l.length ? `. You need: ${l.map(x => `${Calc.amount(x, Calc.inRub(r, x) ? rk : k)} ${x.item}`).join('. ')}` : '')(K.uses(r.ingredients, steps[i], steps.slice(0, i)).filter(x => Calc.amount(x, 1)))}`);
    const move = d => { s.n = n + d; s.key = keys[n + d]; s.seen ||= {}; if (d > 0) s.seen[s.key] ||= Date.now(); else delete s.seen[keys[n]]; keepCooking(); draw(true); scrollTo(0, 0); if (a.voice.on()) aloud(n + d); };
    if (!s.told) { s.told = true; if (a.voice.on()) setTimeout(() => { if (location.hash === '#cook-' + r.id) aloud(n); }); }
    const j = a.jobs(r, s.c), at = n - pre, job = timed?.[n], key = s.c + (timed ? keys[n] : n), label = pre && !n ? 'set up' : `step ${at + 1}`, {k, rk} = a.scaleOf(r);
    const guess = Calc.stepTime(steps[n]) || (job ? job.mins : j?.full && at >= 0 && j.gaps[at]) || 10, running = timers.find(t => t.recipe === r.id && t.key === key), others = timers.filter(t => t !== running);
    // Only the ones with an amount worth showing.
    const uses = K.uses(r.ingredients, steps[n], steps.slice(0, n)).filter(i => Calc.amount(i, 1));
    // When the step is only a list, and all of it is found, one list is enough: the one at your size.
    const head = a.planHeads(r, s.c, timed || steps.map((text, i) => ({text, key: keys[i]})))[n];
    const look = Sorter.show(steps[n]), twice = !!look.list && look.list.length === uses.length && uses.every(i => { const w = K.plainName(i.item).toLowerCase().split(' ').pop(); return look.list.some(b => b.toLowerCase().includes(w)); });
    const box = h('input', {id: 'mins', 'aria-label': 'Timer length', autocomplete: 'off', value: timerText[r.id + key] ?? mins(guess), onfocus: e => e.target.select(), oninput: e => { timerText[r.id + key] = e.target.value; }});
    return h('div', {class: 'cook'}, a.temps(r), h('p', {class: 'sub'}, r.name + (s.c === 'photo' ? '' : `, ${COOKERS[s.c]}`)),
      h('div', {class: 'found'}, h('h2', {}, pre && !n ? 'Set up' : `Step ${at + 1} of ${steps.length - pre}`), job ? h('span', {class: 'time'}, when(job.at, Date.now())) : null),
      h('progress', {max: steps.length, value: n + 1, 'aria-label': 'How far through'}),
      (t => t.length ? h('p', {class: 'sub', id: 'heats'}, t.join(', ')) : null)([[v ? v.tempC : r.cookTempC, 'Heat'], [r.coreTempC, 'Meat temp']].filter(x => x[0]).map(x => `${x[1]} ${x[0]} \u00b0C`)),
      head.t ? h('p', {class: 'partname'}, head.t) : null, a.apart(head.b), twice ? h('p', {class: 'huge'}, look.lead) : a.underTitle(steps[n], head.t, true), uses.length ? h('div', {class: 'need', id: 'need'}, h('ul', {class: 'ing two'}, a.ingredientRows(r, k, rk, {only: uses})), !twice && partOf(steps[n], steps, uses, r) ? h('p', {class: 'sub', id: 'partof'}, 'This is the full amount for the recipe. Check the step for how much goes in now.') : null) : null, job ? [a.jobNotes(job), a.jobHow(job)] : null,
      running ? timerBox(running) : h('div', {class: 'timer'}, box, h('button', {onclick: () => { const m = Calc.duration(box.value); if (!m || m > 7 * 1440) { say('Type a time such as 45 min or 2 h 30.'); box.focus(); return; } startTimer(r, key, label, m); }}, 'Start timer')),
      photoRow(r, pre && !n ? 'Set up' : `Step ${at + 1}`),
      a.voice.can() ? h('div', {class: 'row', id: 'aloud'}, h('button', {onclick: () => { const x = !a.voice.on(); a.voice.turn(x); draw(true); if (x) aloud(n); }}, a.voice.on() ? 'Stop reading out loud' : 'Read the steps out loud'), a.voice.on() ? h('button', {onclick: () => aloud(n)}, 'Say it again') : null) : null,
      last ? null : h('p', {class: 'sub upnext'}, `Next: ${steps[n + 1]}`),
      others.length ? [h('h3', {}, 'Other timers'), others.map(t => timerBox(t, true))] : null,
      r.ingredients.length ? h('details', {id: 'allings'}, h('summary', {}, 'All the ingredients'), h('ul', {class: 'ing two'}, a.ingredientRows(r, k, rk, {tick: true})), Math.abs(k - 1) > .005 || Math.abs(rk - 1) > .005 ? h('p', {class: 'note'}, 'These are for your size. Any amounts written in the steps are for the original size.') : null) : null,
      h('button', {class: 'link', onclick: () => { delete cooking[r.id]; keepCooking(); history.back(); }}, 'Stop cooking'),
      h('div', {class: 'cookbar'}, h('button', {disabled: !n, onclick: () => move(-1)}, 'Back'),
        h('button', {class: 'main', id: 'next', onclick: () => {
          if (!last) return move(1);
          const m = onFor(r, s, plan); delete draft(r).filled; if (m && !draft(r).time) Object.assign(draft(r), {time: mins(m), filled: true}); draft(r).on = s.c; if (plan?.meat?.one !== undefined) draft(r).one = plan.meat.one; delete cooking[r.id]; keepCooking(); location.replace('#log-' + r.id);
        }}, last ? 'Finished' : 'Next')));
  }

  /* ---------- 2. shopping list ---------- */
  let shopText = '', editing = '', editText = '';
  const shop = () => arr(app().shop), setShop = list => a.setApp({shop: list});
  // The food at the size being made, then the charcoal, wood, foil and so on for the way it is being cooked.
  const things = (r, c, size) => { const {k, rk} = size ? {k: size, rk: size} : a.scaleOf(r), v = r.versions[c]; return [...r.ingredients.map(i => K.toBuy(i, Calc.inRub(r, i) ? rk : k)), ...K.gear(r, v ? [v.setup, ...a.stepsOf(r, c)] : r.steps, c, v?.tempC || r.cookTempC, v?.minutes || r.cookMin)]; };
  async function addRecipes(list, how = a.chosen) {
    let out = shop(); for (const r of list) out = K.addTo(out, things(r, how(r)), r.name, id);
    if (await setShop(out)) say(`Added to your shopping list. Open it from the menu to change anything.`);
  }
  const shopButton = r => h('button', {id: 'toshop', style: 'width:100%;margin-top:14px', onclick: () => addRecipes([r])}, shop().some(x => !x.done && arr(x.from).includes(r.name)) ? 'On your shopping list. Add again?' : 'Add to shopping list');
  const prices = window.Prices({h, say, draw, arr, app, setApp: a.setApp, share: a.share, shrink: a.shrink, why: a.why, WEB, copy: t => a.shareText('Shopping list', t, 'Send list')});
  function viewShop() {
    const whereTo = prices.whereFor(), list = shop(), done = list.filter(x => x.done);
    const box = h('input', {id: 'shop-add', placeholder: 'Such as: paper towels', 'aria-label': 'Add something else', autocomplete: 'off', enterkeyhint: 'done', value: shopText, oninput: e => { shopText = e.target.value; }, onkeydown: e => { if (e.key === 'Enter') add(); }});
    const add = () => { const t = box.value.trim(); if (!t) { box.focus(); return; } shopText = ''; box.value = ''; setShop([...shop(), {id: id(), text: t.slice(0, 200), aisle: K.aisle(t) || 'Other things', from: [], done: false}]); };
    const less = (keep, t) => { const was = shop(); Promise.resolve(setShop(was.filter(keep))).then(() => say(t, false, () => setShop(was))); };
    const change = (x, patch) => setShop(shop().map(y => y.id === x.id ? {...y, ...patch} : y));
    // "Pudding, 250 g" under anything more than one recipe needs
    const forWhat = x => { const p = K.shares(x); return p.length ? h('span', {class: 'sub for'}, p.length > 1 ? p.map(y => h('span', {}, y.much ? `${y.name}: ${y.much}` : y.name)) : `For ${p[0].name}`) : null; };
    const rowOf = x => {
      if (editing === x.id) {
        const inp = h('input', {id: 'shop-edit', 'aria-label': 'Change this item', autocomplete: 'off', value: editText, oninput: e => { editText = e.target.value; }, onkeydown: e => { if (e.key === 'Enter') keep(); }});
        const keep = () => { const t = inp.value.trim(); editing = ''; if (t && t !== K.line(x)) change(x, {text: t.slice(0, 200)}); else draw(); };
        return h('li', {class: 'secrow'}, inp, h('div', {class: 'row'}, h('button', {class: 'link', onclick: keep}, 'Save'), h('button', {class: 'link', onclick: () => { editing = ''; less(y => y.id !== x.id, `Removed ${K.line(x)}.`); }}, 'Remove'), h('button', {class: 'link', onclick: () => { editing = ''; draw(); }}, 'Cancel')));
      }
      return h('li', {class: 'buy'}, h('button', {class: 'tick', role: 'checkbox', 'aria-checked': String(!!x.done), onclick: () => change(x, {done: !x.done})}, h('span', {class: 'box', 'aria-hidden': 'true'}, x.done ? '\u2713' : ''), h('span', {}, K.line(x), forWhat(x), !x.done && whereTo(x) ? h('span', {class: 'sub whereto'}, whereTo(x)) : null)),
        h('button', {class: 'link', 'aria-label': `Edit ${K.line(x)}`, onclick: () => { editing = x.id; editText = K.line(x); draw(); $('shop-edit')?.focus(); }}, 'Edit'));
    };
    return [h('h2', {}, 'Shopping list'), h('div', {class: 'adder'}, box, h('button', {class: 'main', onclick: add}, 'Add')),
      list.some(x => !x.done && x.key === 'charcoal' && x.g) ? h('p', {class: 'sub'}, 'The charcoal is a rough guide. Get a bit extra for a cold or windy day.') : null,
      list.length ? null : h('p', {class: 'late'}, 'Your list is empty. Type things in above, or open a recipe and tap Add to shopping list.'),
      daysAhead() ? shopPart(keyOf(dayAt(0)), true) : null,
      prices.card(),
      K.AISLES.map(n => [n, list.filter(x => !x.done && (x.aisle || 'Other things') === n)]).filter(x => x[1].length).map(([n, items]) => [h('h3', {}, n), h('ul', {class: 'list'}, items.map(rowOf))]),
      done.length ? [h('h3', {}, 'Got it'), h('ul', {class: 'list got'}, done.map(rowOf))] : null,
      list.length ? h('div', {class: 'row', style: 'margin-top:24px'}, h('button', {onclick: () => a.shareText('Shopping list', K.AISLES.map(n => [n, list.filter(x => !x.done && (x.aisle || 'Other things') === n)]).filter(x => x[1].length).map(([n, l]) => n + '\n' + l.map(x => '- ' + K.line(x) + (arr(x.from).length ? ` (${K.shares(x).map(y => y.much && x.from.length > 1 ? `${y.name} ${y.much}` : y.name).join(', ')})` : '')).join('\n')).join('\n\n') || 'Everything is ticked off.', 'Send list')}, WEB ? 'Copy list' : 'Send list'),
        done.length ? h('button', {onclick: () => less(x => !x.done, 'Removed what was ticked.')}, 'Remove ticked') : null,
        h('button', {onclick: () => less(() => false, 'The list is empty now.')}, 'Clear list')) : null];
  }

  /* ---------- 3. cook log ---------- */
  const drafts = {}; let removing = '';
  const draft = r => drafts[r.id] ||= {date: new Date().toLocaleDateString('en-CA'), stars: 0, weight: r.meatGrams ? String(+(r.meatGrams * a.scaleOf(r).k / 1000).toFixed(2)) : '', time: '', text: '', on: a.chosen(r)};
  const logs = r => arr(my(r.id).log), starText = n => ['\u2605'.repeat(n), h('span', {class: 'faint'}, '\u2605'.repeat(5 - n))];
  // One lasting file box: the screen can be redrawn while the camera or gallery is open.
  let photoFor = null; const camera = h('input', {type: 'file', accept: 'image/*', id: 'camera'}), pics = window.Pics({h, pic: a.pic, save: a.save}), PIC = /^p[\w-]{1,60}$/;
  camera.addEventListener('change', async () => {
    const files = [...camera.files], f = photoFor; if (!files.length || !f || !recipes.has(f.id)) return;
    say(files.length > 1 ? 'Adding your photos\u2026' : 'Adding your photo\u2026', true); let ok = 0;
    // Each is saved as soon as it is in, so nothing is lost if the phone closes the app half way through a cook.
    const added = [];
    for (const file of files) {
      let got; try { got = await pics.read(file); } catch (e) { console.error(e); continue; }
      const p = {id: 'p' + id(), ...got}, m = {...my(f.id), snaps: [...snaps(f), {id: p.id, at: Date.now(), step: f.step}], changed: Date.now()};
      try { await a.save((_, s, k) => { s.put(m); k.put(p); }); } catch (e) { console.error(e); say('That photo did not save. Your phone may be out of storage.', true); draw(); return; }
      a.mine.set(f.id, m); pics.keep(p); added.push(p.id); ok++;
    }
    draw(); say(ok === files.length ? (ok > 1 ? `${ok} photos added.` : 'Photo added.') : ok ? `${ok} of ${files.length} added. The rest could not be opened.` : 'That photo could not be opened. Try another one.');
    if (ok && a.share()?.shared(f.id)) await sharePics(f.id, added);
  });
  const photo = (r, take, step) => { photoFor = {id: r.id, step: step || ''}; camera.value = ''; camera.multiple = !take; if (take) camera.setAttribute('capture', 'environment'); else camera.removeAttribute('capture'); camera.click(); };
  // Photos taken while cooking wait in snaps until the cook is logged, then belong to that cook.
  const snaps = r => arr(my(r.id).snaps), picsOf = x => arr(x.pics).length ? x.pics : x.pic ? [x.pic] : [];
  const allPics = rid => [...snaps({id: rid}).map(x => x.id).reverse(), ...arr(my(rid).log).flatMap(x => [...picsOf(x)].reverse())];
  const coverOf = r => { const l = allPics(r.id), c = my(r.id).cover; return l.includes(c) ? c : l[0] || ''; };
  const strip = (r, ids) => ids.length ? h('div', {class: 'strip'}, ids.map((p, i) => h('button', {'aria-label': `Photo ${i + 1} of ${ids.length}`, onclick: () => go('pic-' + p)}, pics.img(p, {small: true, alt: ''})))) : null;
  const photoRow = (r, step) => h('div', {class: 'photorow'}, h('div', {class: 'row'}, WEB ? null : h('button', {onclick: () => photo(r, true, step)}, 'Take a photo'), h('button', {class: WEB ? null : 'link', onclick: () => photo(r, false, step)}, WEB ? 'Add a photo' : 'Pick a photo')), a.share()?.shared(r.id) ? h('p', {class: 'sub', id: 'publicpics', style: 'margin:6px 0 0'}, 'Everyone with the app or the link sees photos you add.') : null, strip(r, snaps(r).map(x => x.id)));
  // The page, screenshot or note a recipe was read from. Kept apart from photos of the food, so it is never the main photo.
  const pages = rid => arr(my(rid).source), everyPic = rid => [...allPics(rid), ...pages(rid)];
  async function keepPages(urls) {
    const out = [], put = [];
    for (const u of urls) try { const p = {id: 'pd-' + id() + out.length, ...await pics.page(u)}; put.push(p); out.push(p.id); } catch (e) { console.error(e); }
    try { await a.save((_, s, k) => put.forEach(p => k.put(p))); put.forEach(pics.keep); return out; } catch (e) { console.error(e); return []; }
  }
  const food = h('input', {type: 'file', accept: 'image/*', id: 'foodfiles'}); food.multiple = true;
  food.addEventListener('change', async () => {
    const files = [...food.files]; if (!files.length) return; say(files.length > 1 ? 'Adding your photos\u2026' : 'Adding your photo\u2026', true); let ok = 0;
    for (const f of files) try { const p = {id: 'pd-' + id() + ok, ...await pics.read(f)}; await a.save((_, s, k) => k.put(p)); pics.keep(p); const d = a.draft(); d.food = [...arr(d.food), p.id]; a.keepDraft(); ok++; } catch (e) { console.error(e); }
    draw(); say(ok ? ok > 1 ? `${ok} photos added.` : 'Photo added.' : 'That photo could not be opened. Try another one.', !ok);
  });
  const pickFood = take => { food.value = ''; food.multiple = !take; if (take) food.setAttribute('capture', 'environment'); else food.removeAttribute('capture'); food.click(); };
  const tellBox = (on, set) => [h('label', {class: 'tickline', style: 'margin:6px 0 0'}, h('input', {type: 'checkbox', id: 'tellfrom', checked: !!on, onchange: e => set(e.target.checked)}), h('span', {}, 'Let everyone see this photo too')), h('p', {class: 'sub'}, 'Check it for names, messages or faces first. If you leave this off, only you can see it.')];
  // Photos on the Add a recipe page.
  function newPics(d) {
    const row = k => arr(d[k]).length ? h('div', {class: 'strip'}, arr(d[k]).map((p, i) => h('div', {}, pics.img(p, {small: true, alt: `Photo ${i + 1}`}), h('button', {class: 'link', 'aria-label': `Remove photo ${i + 1}`, onclick: () => { d[k] = arr(d[k]).filter(x => x !== p); a.keepDraft(); draw(); }}, 'Remove')))) : null;
    return [h('div', {class: 'field', id: 'foodbox'}, h('span', {}, 'Photo of the food (optional)'), h('div', {class: 'row'}, WEB ? null : h('button', {onclick: () => pickFood(true)}, 'Take a photo'), h('button', {class: WEB ? null : 'link', id: 'pickfood', onclick: () => pickFood(false)}, WEB ? 'Add a photo' : 'Pick a photo')), row('food'), a.share() ? h('p', {class: 'sub', style: 'margin:6px 0 0'}, 'Everyone with the app or the link will see it.') : null),
      arr(d.from).length ? h('div', {class: 'field', id: 'frombox'}, h('span', {}, arr(d.from).length > 1 ? 'The photos it was read from' : 'The photo it was read from'), row('from'), a.share() ? tellBox(d.tell, v => { d.tell = v; a.keepDraft(); }) : null) : null];
  }
  // On a recipe: this phone's own, then any that other people let everyone see.
  function pagesOf(r) {
    const s = a.share()?.photos, own = pages(r.id), all = (s?.of(r.id, 's') || []).filter(x => !own.some(p => s.sent(p) === x)); if (!own.length && !all.length) return null;
    return [h('p', {class: 'sub'}, 'What the recipe was read from. Tap it to see it bigger.'), strip(r, own), all.length ? h('div', {class: 'strip', id: 'theirpages'}, all.map((x, i) => h('button', {'aria-label': `Original photo ${i + 1}`, onclick: () => go('shot-' + x)}, shot(x, true, '')))) : null];
  }
  // A photo added with a recipe that was then never saved is cleared away the next time the app opens.
  async function tidyPics() {
    try { const used = new Set([...a.mine.keys()].flatMap(everyPic)); for (const d of Object.values(a.drafts())) [...arr(d?.food), ...arr(d?.from)].forEach(p => used.add(p)); a.piled().forEach(p => used.add(p));
      const lost = (await a.allPicIds()).filter(p => p.startsWith('pd-') && !used.has(p)); if (lost.length) await a.save((_, s, k) => lost.forEach(p => k.delete(p))); } catch (e) { console.warn(e.message); }
  }
  // Photos everyone can see. They come from the shared recipes, so without internet they are left out.
  const theirs = r => a.share()?.photos.of(r.id) || [], shot = (sid, small, alt) => { const e = h('img', {class: small ? 'thumb' : 'pic', alt, loading: 'lazy'}); e.onerror = () => (e.closest('.cover, .strip button') || e).remove(); e.src = a.share().photos.url(sid, small); return e; };
  // New photos are shared as they are added. Ones that could not go yet wait here for internet.
  const list = k => { try { return arr(JSON.parse(localStorage.getItem(k) || '[]')).filter(x => typeof x === 'string'); } catch { return []; } }, keepList = (k, l) => { try { localStorage.setItem(k, JSON.stringify(l.slice(-300))); } catch (e) { console.error(e); } };
  let sharingPic = '';
  const queue = (rid, ids) => keepList('picwait', [...new Set([...list('picwait'), ...ids.map(p => rid + ' ' + p)])]);
  async function sharePics(rid, ids) { queue(rid, ids); keepList('pickept', list('pickept').filter(p => !ids.includes(p))); await sendPics(true); }
  async function sendPics(tell) {
    if (sharingPic || !a.share()) return; let n = 0, stop = '';
    const later = x => a.share().waiting(x.split(' ')[0]);      // the recipe itself has not gone up yet
    for (let x; !stop && (x = list('picwait').find(y => !later(y)));) {
      const [rid, pid] = x.split(' '), page = pages(rid).includes(pid); let went = 'lost'; sharingPic = pid; if (tell) draw();
      try { if (!a.share().photos.sent(pid) && a.share().shared(rid) && everyPic(rid).includes(pid)) { const pack = await pics.pack(pid, page); if (pack) went = await a.share().photos.send(rid, pid, pack, page ? 's' : 'h'); } } catch (e) { console.error(e); if (tell) say('That photo could not be shared.', true); }
      if (went === true) n++;
      if (went === 'later' || went === 'slow') stop = went; else keepList('picwait', list('picwait').filter(y => y !== x));
    }
    sharingPic = ''; if (tell || n) draw(); if (n && !stop) say(n > 1 ? `Everyone can see those ${n} photos now.` : 'Everyone can see that photo now.');
  }
  // Photos from before this go up by themselves for the owner, who asked for that. Anyone else is asked once, as theirs were added as private.
  const unsent = () => { const kept = list('pickept'); return a.share() ? [...a.mine.keys()].filter(k => recipes.has(k) && a.share().shared(k)).flatMap(k => allPics(k).filter(p => !a.share().photos.sent(p) && !kept.includes(p)).map(p => k + ' ' + p)) : []; };
  const oldPics = () => { try { return !localStorage.getItem('oldpics'); } catch { return false; } }, oldDone = () => { try { localStorage.setItem('oldpics', 'done'); } catch (e) { console.error(e); } };
  const addOld = () => { oldDone(); keepList('picwait', [...new Set([...list('picwait'), ...unsent()])]); return sendPics(true); };
  const askOld = () => { const n = oldPics() && !a.share()?.isOwner() ? unsent().filter(x => !list('picwait').includes(x)).length : 0; return n ? h('div', {class: 'note', id: 'askold'}, h('p', {}, `Photos are now shared, so everyone can see how a recipe turns out. Share the ${n > 1 ? n + ' photos' : 'photo'} you already added?`), h('div', {class: 'row'}, h('button', {class: 'main', onclick: addOld}, n > 1 ? 'Share them' : 'Share it'), h('button', {class: 'link', onclick: () => { oldDone(); draw(); }}, n > 1 ? 'No, leave them' : 'No, leave it'))) : null; };
  setTimeout(() => { if (oldPics() && a.share()?.isOwner()) { oldDone(); keepList('picwait', [...new Set([...list('picwait'), ...unsent()])]); } sendPics(); }, 4000); addEventListener('online', () => sendPics());
  const shareBtn = (r, ids, label) => h('button', {id: 'sharepic', disabled: !!sharingPic, onclick: () => sharePics(r.id, ids)}, sharingPic ? 'Sharing\u2026' : label);
  function photosOf(r) {
    const s = a.share(), all = theirs(r), can = s?.shared(r.id), kept = list('pickept'), next = can ? allPics(r.id).filter(p => !s.photos.sent(p) && !kept.includes(p)) : [];
    return [h('h3', {}, 'Photos'), all.length ? [h('p', {class: 'sub', style: 'margin:0'}, 'From everyone who has made it'), h('div', {class: 'strip', id: 'everyone'}, all.map((x, i) => h('button', {'aria-label': `Shared photo ${i + 1} of ${all.length}`, onclick: () => go('shot-' + x)}, shot(x, true, ''))))] : can ? h('p', {class: 'sub', style: 'margin:0 0 10px'}, 'Nobody has shared a photo of this yet.') : null,
      photoRow(r), next.length ? h('div', {class: 'photorow'}, shareBtn(r, next, next.length > 1 ? `Share my ${next.length} photos with everyone` : 'Share my photo with everyone'), h('p', {class: 'sub'}, 'Anyone with the app or the link will see it, so check there is nothing private in it.')) : null];
  }
  let ending = '';
  function viewShot(sid) {
    const s = a.share()?.photos, r = recipes.get(s?.recipe(sid)); if (!r) return [h('h2', {}, 'That photo is gone'), h('button', {onclick: () => go('')}, 'Front screen')];
    const stop = async () => { ending = ''; if (await s.drop(sid)) { say('That photo is taken down for everyone.'); history.back(); } else draw(); };
    return [h('h2', {}, r.name), shot(sid, false, `${r.name}, photo from someone who made it`), h('p', {class: 'sub'}, `${s.mine(sid) ? 'You shared this' : 'Shared'} ${day(s.at(sid))}`), h('button', {onclick: () => go(r.id)}, 'Open the recipe'),
      s.canDrop(sid) ? h('p', {style: 'margin-top:14px'}, ending === sid ? h('span', {class: 'row'}, h('button', {class: 'main', onclick: stop}, 'Take it down for everyone'), h('button', {onclick: () => { ending = ''; draw(); }}, 'Leave it up')) : h('button', {class: 'link', onclick: () => { ending = sid; draw(); }}, 'Take this photo down')) : h('p', {style: 'margin-top:14px'}, h('button', {class: 'link', onclick: async () => { await s.hide(sid); say('You will not see that photo again.'); history.back(); }}, 'Hide this photo'))];
  }
  let dropping = '', looking = '';
  function viewPic(pid) {
    const rid = [...a.mine.keys()].find(k => recipes.has(k) && everyPic(k).includes(pid)), r = recipes.get(rid), page = pages(rid).includes(pid); if (!r) return [h('h2', {}, 'That photo is gone'), h('button', {onclick: () => go(rid || '')}, 'Front screen')];
    const snap = snaps(r).find(x => x.id === pid), log = logs(r).find(x => picsOf(x).includes(pid)), main = coverOf(r) === pid, at = snap?.at || log?.at, looks = h('div', {class: 'even', role: 'group', 'aria-label': 'How the photo looks', id: 'looks'});
    const set = now => looks.replaceChildren(...Object.entries(pics.LOOKS).map(([k, t]) => h('button', {'aria-pressed': String(k === now), disabled: looking === pid, onclick: async () => { if (k === now || looking) return; looking = pid; set(k); try { await pics.change(pid, k); } catch (e) { console.error(e); say('That did not work. Try again.'); } looking = ''; draw(); }}, t)));
    pics.look(pid).then(set).catch(e => console.error(e));
    return [h('h2', {}, r.name), pics.img(pid, {alt: page ? `What ${r.name} was read from` : `Your ${r.name}`}), page ? h('p', {class: 'sub'}, 'The photo this recipe was read from.') : [h('p', {class: 'sub'}, [at && day(at), snap?.step].filter(Boolean).join(', ')), looks,
      h('p', {class: 'sub', style: 'margin-top:12px'}, 'This only changes how the photo looks. The one you took is always kept. Go by your thermometer, not the colour in a photo.')],
      page ? null : main ? h('p', {id: 'ismain'}, 'This is the main photo for the recipe.') : h('button', {class: 'main', id: 'makemain', style: 'width:100%', onclick: async () => { if (await setMine(rid, {cover: pid})) say('That is the main photo now.'); }}, 'Make it the main photo'),
      a.share()?.photos.sent(pid) ? h('p', {id: 'isshared', style: 'margin-top:14px'}, 'Everyone can see this photo. ', h('button', {class: 'link', onclick: async () => { if (await a.share().photos.drop(a.share().photos.sent(pid))) { keepList('pickept', [...list('pickept'), pid]); draw(); say('Only you can see that photo now.'); } }}, 'Stop sharing it')) : a.share()?.shared(rid) ? h('div', {style: 'margin-top:14px'}, shareBtn(r, [pid], 'Share it with everyone'), h('p', {class: 'sub'}, 'Anyone with the app or the link will see it, so check there is nothing private in it.')) : null,
      h('p', {style: 'margin-top:14px'}, dropping === pid ? h('span', {class: 'row'}, h('button', {class: 'main', onclick: () => dropPic(r, pid)}, 'Delete it'), h('button', {onclick: () => { dropping = ''; draw(); }}, 'Keep it')) : h('button', {class: 'link', onclick: () => { dropping = pid; draw(); }}, 'Delete this photo'))];
  }
  async function dropPic(r, pid) {
    const up = a.share()?.photos.sent(pid); if (up && !await a.share().photos.drop(up)) return;      // deleting your photo takes it down as well
    const m = {...my(r.id), source: pages(r.id).filter(x => x !== pid), snaps: snaps(r).filter(x => x.id !== pid), log: logs(r).map(x => picsOf(x).includes(pid) ? {...x, pic: '', pics: picsOf(x).filter(y => y !== pid)} : x), changed: Date.now()};
    try { await a.save((_, s, p) => { s.put(m); p.delete(pid); }); } catch (e) { console.error(e); say('That did not delete. Try again.'); return; }
    a.mine.set(r.id, m); pics.forget(pid); dropping = ''; history.back();
  }
  function viewLog(r) {
    const d = draft(r), set = k => e => { d[k] = e.target.value; };
    const field = (k, label, more) => h('label', {class: 'field'}, h('span', {}, label), a.hint(h('input', {id: 'log-' + k, autocomplete: 'off', value: d[k], oninput: set(k), ...more}), v => k === 'weight' && v.trim() && !(num(v.replace(',', '.')) > 0) ? 'Type the weight in kg, such as 2.3.' : k === 'time' && v.trim() && !Calc.duration(v) ? 'Try something like 45 min or 5 h 30.' : ''));
    return [h('h2', {}, 'Log this cook'), h('p', {}, r.name), h('p', {class: 'sub'}, 'Fill in what you like. Any of it can be left empty.'), field('date', 'Date', {type: 'date'}),
      h('div', {class: 'field'}, h('span', {}, 'How was it?'), h('div', {class: 'stars', role: 'group', 'aria-label': 'Stars'}, [1, 2, 3, 4, 5].map(n => h('button', {'aria-label': count(n, 'star'), 'aria-pressed': String(n === d.stars), class: n <= d.stars ? null : 'faint', onclick: () => { d.stars = d.stars === n ? 0 : n; draw(); }}, '\u2605')))),
      h('div', {class: 'pair'}, field('weight', 'Meat weight, kg', {inputmode: 'decimal', placeholder: 'Such as 2.3'}), field('time', 'Cooking time', {placeholder: 'Such as 5 h 30'})),
      h('p', {class: 'sub', id: 'timehelp'}, (d.filled ? 'Filled in from cooking mode, so change it if it is wrong. ' : '') + 'Count from putting it on to taking it off, not the rest. The app can use this to plan your next one.'),
      Object.values(r.versions).some(Boolean) ? h('div', {class: 'field'}, h('span', {}, 'Cooked how?'), (() => { const s = h('select', {id: 'log-on', 'aria-label': 'Cooked how?', onchange: e => { d.on = e.target.value; }}, Object.keys(COOKERS).filter(k => k === 'photo' || r.versions[k]).map(k => h('option', {value: k}, COOKERS[k]))); s.value = d.on; return s; })()) : null,
      h('label', {class: 'field'}, h('span', {}, 'What would you change next time?'), h('textarea', {id: 'log-text', placeholder: 'What worked, the wood you used, the weather\u2026', value: d.text, oninput: set('text')})),
      h('div', {class: 'field'}, h('span', {}, 'Photos'), photoRow(r, 'Finished')),
      h('p', {style: 'margin-top:22px'}, h('button', {class: 'main', id: 'log-save', style: 'width:100%', onclick: () => saveLog(r)}, 'Save this cook'))];
  }
  async function saveLog(r) {
    const d = draft(r), time = str(d.time), took = time ? Calc.duration(time) : null, kg = str(d.weight) ? num(d.weight) : null;
    if (time && !took) { say('The time was not clear. Try something like 45 min or 5 h 30.', true); $('log-time').focus(); return; }
    if (str(d.weight) && !kg) { say('The weight was not clear. Type it in kg, such as 2.3.', true); $('log-weight').focus(); return; }
    const at = new Date(d.date + 'T12:00').getTime() || Date.now(), entry = {id: id(), at, stars: d.stars, grams: kg ? Math.round(kg * 1000) : null, mins: took, on: d.on, one: d.one ?? a.oneJoint(r), text: str(d.text), pic: '', pics: snaps(r).map(x => x.id)};
    const m = {...my(r.id), cooked: true, want: false, log: [entry, ...logs(r)].sort((x, y) => y.at - x.at), snaps: [], changed: Date.now()};
    try { await a.save((_, s) => { s.put(m); }); } catch (e) { console.error(e); say('That did not save. Your phone may be out of storage.', true); return; }
    a.mine.set(r.id, m); delete drafts[r.id]; say('Saved. It is on the recipe and under My cooks.'); if (lastBeforeLog === r.id) history.back(); else location.replace('#' + r.id);
  }
  async function dropLog(r, x) {
    const m = {...my(r.id), log: logs(r).filter(y => y !== x), changed: Date.now()};
    try { await a.save((_, s, p) => { s.put(m); picsOf(x).forEach(y => { p.delete(y); pics.forget(y); }); }); a.mine.set(r.id, m); removing = ''; draw(); } catch (e) { console.error(e); say('That did not save. Try again.'); }
  }
  const logCard = (r, x, named) => h('div', {class: 'note logcard'}, named ? h('button', {class: 'link', onclick: () => go(r.id)}, r.name) : null, h('div', {class: 'sub'}, [day(x.at), x.grams && Calc.grams(x.grams), x.mins && mins(x.mins)].filter(Boolean).join(', ')),
    x.stars ? h('div', {class: 'gold', 'aria-label': count(x.stars, 'star')}, starText(x.stars)) : null, x.text ? h('div', {}, x.text) : null, strip(r, picsOf(x)),
    removing === x.id ? h('div', {class: 'row'}, h('button', {class: 'main', onclick: () => dropLog(r, x)}, 'Remove this cook'), h('button', {onclick: () => { removing = ''; draw(); }}, 'Keep it')) : h('button', {class: 'link', onclick: () => { removing = x.id; draw(); }}, 'Remove'));
  function took(r) {
    const t = logs(r).filter(x => x.mins).map(x => x.mins).sort((x, y) => x - y), per = logs(r).filter(x => x.mins && x.grams).map(x => x.mins / x.grams * 1000);
    if (!t.length) return null;
    return `Took you ${t.length === 1 || t[0] === t.at(-1) ? mins(t[0]) : `${mins(t[0])} to ${mins(t.at(-1))}`}${t.length > 1 ? ` over ${t.length} cooks` : ''}${per.length ? `, about ${mins(Math.round(per.reduce((x, y) => x + y, 0) / per.length))} a kilo` : ''}.`;
  }
  // Goes near the top of a recipe: what you learned last time is most use before you start.
  const lastTime = r => { const l = logs(r)[0]; if (!l) return null; const t = took(r); return h('div', {class: 'note', id: 'lasttime'}, h('strong', {}, 'Last time '), l.stars ? h('span', {class: 'gold'}, starText(l.stars)) : null, l.text ? '\n' + l.text : null, t ? '\n' + t : null); };
  const cooksOf = r => [photosOf(r), h('h3', {}, 'My cooks'), logs(r).map(x => logCard(r, x)), h('button', {id: 'tolog', onclick: () => go('log-' + r.id)}, 'Log a cook')];
  /* ---------- pages that belong together: one line in the menu, and a switch at the top ---------- */
  const TWINS = {calendar: 'week', plans: 'meal', 'meal-add': 'meal', temps: 'coals', 's-cooked': 'cooks', prices: 'shop', receipt: 'shop'};
  const PAIRS = [[['week', 'Week'], ['calendar', 'Calendar']], [['meal', 'One meal'], ['plans', 'My plans']], [['coals', 'Charcoal'], ['temps', 'Meat temps']], [['cooks', 'Logged'], ['s-cooked', 'Marked cooked']]];
  const tabs = at => { const l = PAIRS.find(l => l.some(x => x[0] === at)); return h('nav', {class: 'even tabs', 'aria-label': 'Pages that go together'}, l.map(([to, name]) => h('button', {'aria-current': to === at ? 'page' : null, onclick: () => { if (to !== at) location.replace('#' + to); }}, name))); };
  function viewCooks() {
    const list = [...recipes.values()].flatMap(r => logs(r).map(x => [r, x])).sort((x, y) => y[1].at - x[1].at);
    return [h('h2', {}, 'My cooks'), tabs('cooks'), list.length ? [h('p', {}, count(list.length, 'cook') + ' so far.'), list.map(([r, x]) => logCard(r, x, true))] : h('p', {}, 'Nothing here yet. After you cook something, open the recipe and tap Log a cook. Finishing cooking mode takes you there too.')];
  }

  /* ---------- 4. a whole meal ---------- */
  const meal = () => app().meal || {eat: 0, spare: 0, remind: false, ids: [], items: [], done: []};
  const dishes = m => arr(m.items).map(x => ({...x, r: recipes.get(x.id)})).filter(x => x.r).map(x => { const c = x.c !== 'photo' && x.r.versions[x.c] ? x.c : 'photo'; const flow = a.flowOf(x.r, c, x.meat); return {...x, c, flow, none: !flow}; });
  // The plan for one dish of a meal, with what keeps overnight taken out when that is done the day before.
  const planned = (x, ahead, others) => { const f = others ? Flow.forMeal(x.flow, x.r) : x.flow; return ahead && a.splitOf(x.r, x.c, f) || f; };
  const aheadFor = m => { const at = a.aheadTime(), l = m.eat && line({...m, ahead: at}); return l && l.cards[0]?.items[0].eve && l.cards[0].at > Date.now() ? at : 0; };
  const line = m => { const d = dishes(m), on = d.filter(x => x.flow), f = Flow.meal(on.map(x => ({plan: planned(x, m.ahead, on.length > 1), before: x.before || 0, cooker: a.heatOf(x.r, x.c), tempC: x.r.versions[x.c]?.tempC || x.r.cookTempC || 0, type: x.r.type, name: x.r.name})), m.eat, m.spare, m.ahead || undefined);
    return {d, ...f, items: f.items.map(x => ({...x, r: on[x.dish].r, key: on[x.dish].id + x.step})), cards: Flow.bundle(f.items).map(g => ({at: g.at, r: on[g.dish].r, id: on[g.dish].id, items: g.items, keys: g.items.map(x => on[g.dish].id + x.step)})), notes: on.map((x, i) => [x.r.name, f.notes[i]]).filter(x => x[1].length)}; };
  const isDone = (m, card) => card.keys.every(k => m.done.includes(k));
  let mealing = Promise.resolve(), mealName = null;
  const saved = () => arr(app().meals);
  const nameFor = m => { const n = dishes(m).map(x => x.r.name.split(/ [\u2013-] |\(/)[0].trim()); return n.slice(0, 2).join(', ') + (n.length > 2 ? ` and ${n.length - 2} more` : ''); };
  const keepMeal = (m, name) => { const x = {id: id(), name: str(name) || nameFor(m), items: m.items, eat: m.eat, spare: m.spare, ahead: m.ahead, people: m.people || 0, done: m.done}; return a.setApp({meals: [x, ...saved()], meal: {...m, saved: x.id}}).then(ok => ok && x); };
  const saveMeal = name => { mealName = null; mealing = mealing.then(async () => { const m = meal(), x = m.items.length && await keepMeal(m, name); if (x) say(`Saved as ${x.name}.`); }).catch(e => { console.error(e); say('That did not save. Try again.'); }); };
  // Opening a saved meal puts away the one that is open, and saves it first if it was not. A meal whose day has gone moves to the same time on the next day there is time for.
  const openMeal = async x => {
    mealName = null; let kept;
    mealing = mealing.then(async () => { const m = meal(); if (dishes(m).length && !saved().some(y => y.id === m.saved)) kept = await keepMeal(m); }).catch(e => { console.error(e); });
    await mealing; const old = meal(); if (dishes(old).length && !old.saved) { say('The meal you have open did not save, so it was left as it is.'); return; }
    let {eat, done} = x;
    if (!(eat > Date.now())) {
      const t = new Date(eat || new Date().setHours(18, 0, 0, 0)), d = new Date(), l = line({...x, eat: 1e12, ahead: 0, done: []}), need = l.cards.length ? 1e12 - l.cards[0].at : 0;
      d.setHours(t.getHours(), t.getMinutes(), 0, 0); while (d.getTime() - need < Date.now()) d.setDate(d.getDate() + 1); eat = d.getTime(); done = [];
    }
    await setMeal({items: x.items, spare: x.spare, eat, done, remind: false, saved: x.id, people: x.people || 0, ahead: eat === x.eat ? x.ahead || 0 : aheadFor({...x, eat})}); scrollTo(0, 0);
    say(`Opened ${x.name}.` + (kept ? ` Your other meal is saved as ${kept.name}.` : '') + (old.remind ? ' Reminders are off, so turn them on for this one if you want them.' : ''));
  };
  const savedMeals = m => { const list = saved().filter(x => x.id !== m.saved); const all = list.length ? h('ul', {class: 'list', id: 'saved'}, list.map(x => h('li', {class: 'buy'},
      h('div', {class: 'pickname'}, h('b', {}, x.name), h('span', {class: 'sub'}, [count(dishes(x).length, 'recipe'), x.eat > Date.now() ? when(x.eat, Date.now()) : ''].filter(Boolean).join(', '))),
      removing === x.id ? h('div', {class: 'row'}, h('button', {class: 'main', onclick: () => { removing = ''; a.setApp({meals: saved().filter(y => y.id !== x.id)}); }}, 'Remove it'), h('button', {onclick: () => { removing = ''; draw(); }}, 'Keep it'))
        : h('div', {class: 'row'}, h('button', {'aria-label': `Open ${x.name}`, onclick: () => openMeal(x)}, 'Open'), h('button', {class: 'link', 'aria-label': `Remove ${x.name}`, onclick: () => { removing = x.id; draw(); }}, 'Remove'))))) : null;
    return !all ? null : dishes(m).length ? h('details', removing ? {open: ''} : {}, h('summary', {}, `Open a saved meal (${list.length})`), all) : [h('h3', {}, 'Saved meals'), all]; };
  /* how many it feeds */
  // How much of the recipe is being made: by the weight of the meat when there is one, or else a plain multiple.
  const timesOf = x => x.r.meatGrams && x.meat?.grams ? x.meat.grams / x.r.meatGrams : num(x.k) || 1;
  const feeds = x => (x.r.serves || 0) * timesOf(x);
  const GROUPS = [['mains', 'mains'], ['sides', 'sides and bread'], ['sweets', 'sweets'], ['sauces', 'sauces'], ['drinks', 'drinks']];
  function groupOf(r) {
    if (!r.serves || r.type === 'Rubs') return '';
    const {dish} = Calc.kindOf(r);
    return dish === 'Main meals' ? 'mains' : r.type === 'Sides and salads' || r.type === 'Bread and sweets' && /bread|bun|roti|focaccia|scone/i.test(r.name) ? 'sides' : r.type === 'Bread and sweets' ? 'sweets' : r.type === 'Sauces and marinades' ? 'sauces' : /drink/i.test(dish) || /\b(punch|drink|lemonade|beer|wine)\b/i.test(r.name) ? 'drinks' : 'sides';
  }
  // How many the whole meal feeds. With one dish it is what the recipe says. With more, everyone has less of each: each main
  // counts for what it says or for the raw weight of its meat, whichever is more, and sides and sweets stretch the mains, up to a point.
  const portions = x => Math.max(x.r.serves || 0, x.r.meatGrams ? x.r.meatGrams / Calc.rawEach(x.r) : 0);
  function headcount(d) {
    const by = {}; let mains = 0, dishesIn = 0; for (const x of d) { const g = groupOf(x.r); if (!g) continue; by[g] = (by[g] || 0) + feeds(x); if (g === 'mains') mains += portions(x) * timesOf(x); if (['mains', 'sides', 'sweets'].includes(g)) dishesIn++; }
    const key = ['mains', 'sides', 'sweets'].find(g => by[g]), n = !key ? 0 : key !== 'mains' || dishesIn < 2 ? by[key] : mains + Math.min(.4 * mains, .35 * (by.sides || 0) + .1 * (by.sweets || 0));
    return {by, all: key ? Math.max(1, Math.round(n)) : 0, least: by.mains && dishesIn > 1 ? Math.max(1, Math.round(by.mains)) : 0};
  }
  // The change to one dish that makes it feed this many. Whole birds only come in whole numbers.
  function sizeFor(x, people, each = x.r.serves) {
    let k = people / each; const bird = x.r.type === 'Chicken' && x.r.ingredients.some(i => i.main && /\bwhole (chicken|bird)\b/i.test(i.item));
    if (bird) k = Math.max(1, Math.ceil(k - .2));
    return x.r.meatGrams ? {meat: {...x.meat, grams: Math.round(x.r.meatGrams * k), ...(bird ? {one: false} : {})}} : {k: +k.toFixed(3)};
  }
  // Sides, sweets, sauces and drinks for everyone, then as much of the mains as it takes.
  function fitted(d, people) {
    const n = {}; for (const x of d) { const g = groupOf(x.r); if (g) n[g] = (n[g] || 0) + 1; }
    const one = d.filter(x => ['mains', 'sides', 'sweets'].includes(groupOf(x.r))).length < 2;
    const at = s => new Map(d.filter(x => groupOf(x.r)).map(x => { const g = groupOf(x.r); return [x.id, g === 'mains' && !one ? sizeFor(x, s * people / n[g], portions(x)) : sizeFor(x, people / n[g])]; }));
    if (!n.mains || one) return at(1);
    for (let s = .25; s < 1; s += .01) { const f = at(s); if (headcount(d.map(x => ({...x, ...f.get(x.id)}))).all >= people) return f; }
    return at(1);
  }
  // The recipe and the shopping list are shown at the size this meal needs.
  const sizeUp = x => { if (x.r.type !== 'Rubs' && Math.abs(a.scaleOf(x.r).k - timesOf(x)) > .005) a.sizeK(x.r, timesOf(x)); };
  function peoplePanel(m, d) {
    const {by, all, least} = headcount(d); if (!all) return null;
    const want = m.people || 0, fit = want ? fitted(d, want) : null, best = fit && headcount(d.map(x => ({...x, ...fit.get(x.id)}))), off = fit && (all < want || all > Math.max(want, best.all) || Object.keys(by).some(g => g !== 'mains' && (by[g] < want - .6 || by[g] > Math.max(want, best.by[g]) + .6))), gap = all - want;
    return h('section', {class: 'panel', id: 'people', 'data-jump': ''}, h('h3', {}, 'How many will it feed?'), h('p', {class: 'big', id: 'feeds'}, `Enough for about ${count(all, 'person').replace('persons', 'people')}`),
      least && least < all ? h('p', {id: 'least'}, `Or about ${least} if everyone is very hungry and has a full helping of meat.`) : null,
      Object.keys(by).length > 1 ? h('p', {class: 'sub'}, 'What the recipes say on their own: ' + GROUPS.filter(([g]) => by[g]).map(([g, t], i) => `${t} for ${Math.max(1, Math.round(by[g]))}`).join(', ') + '.') : null,
      h('label', {class: 'gap'}, h('span', {}, 'How many people are eating?'), h('input', {id: 'eaters', inputmode: 'numeric', autocomplete: 'off', value: want || '', onfocus: e => e.target.select(), onchange: e => { const v = Math.round(Number(e.target.value)); if (e.target.value.trim() === '' || v >= 1 && v <= 500) setMeal({people: v || 0}); else { e.target.value = want || ''; say('Type a number of people, such as 8.'); } }})),
      !want ? h('p', {class: 'sub'}, 'Type it in to see if you have too much or not enough.')
        : off ? [h('p', {}, gap > 0 ? `That is enough for ${gap} more than you need.` : gap < 0 ? `That is ${-gap} short.` : 'The mains are right, but something else is too much or not enough.'), h('button', {class: 'main', id: 'fit', style: 'width:100%', onclick: () => setMeal(o => { const f = fitted(dishes(o), want); return {items: o.items.map(y => ({...y, ...f.get(y.id)}))}; })}, `Change the amounts to feed ${want}`)]
          : h('p', {class: 'sub', id: 'fits'}, `The amounts are right for ${count(want, 'person').replace('persons', 'people')}. If you cannot buy meat that size, type in what you got.`),
      h('p', {class: 'sub'}, 'This counts all the food together. With more on the table, people have a bit of each and less of any one dish.'));
  }
  const setMeal = patch => mealing = mealing.then(async () => {
    const old = meal(), m = {...old, ...(typeof patch === 'function' ? patch(old) : patch), ids: []}, N = plug()?.LocalNotifications;
    if (N && arr(old.ids).length) await N.cancel({notifications: old.ids.map(n => ({id: n}))}).catch(e => console.error(e));
    if (!m.items.length) m.saved = null;
    if (patch.ahead === undefined && (m.eat !== old.eat || m.items.length > arr(old.items).length)) m.ahead = m.eat === old.eat && old.ahead || aheadFor(m);
    // A saved meal follows the changes made to it while it is open.
    const meals = m.saved && saved().some(x => x.id === m.saved) ? {meals: saved().map(x => x.id === m.saved ? {...x, items: m.items, eat: m.eat, spare: m.spare, ahead: m.ahead, people: m.people || 0, done: m.done} : x)} : {};
    if (!await a.setApp({meal: m, ...meals}) || !m.remind || !N || a.quiet('steps') || !m.items.length) return;
    const l = line(m), d = l.d, base = 1000000000 + Math.floor(Date.now() / 1000) % 1000000 * 100, list = [];
    const add = (at, title, body) => { if (at <= Date.now() || list.length > 90) return; const same = list.find(n => n.schedule.at.getTime() === at); if (same) same.body += '. ' + body; else list.push({id: base + list.length, title, body, channelId: 'steps', actionTypeId: 'step', smallIcon: 'ic_stat_bbq', schedule: {at: new Date(at), allowWhileIdle: true}, extra: {to: 'meal'}}); };
    const soon = []; for (const x of l.cards) if (!isDone(m, x)) { soon.push([x.at, `${x.r.name}: ${x.items.map(y => y.text).join(' ')}`]); for (const y of x.items) for (const c of y.checks) soon.push([c, `${x.r.name}: quick check and spritz.`]); }
    for (const [at, text] of soon.sort((x, y) => x[0] - y[0])) add(at, `${clock(at)}: next job`, text);
    add(m.eat, 'Time to eat', d.map(x => x.r.name).join(', '));
    try {
      if (!await a.allowed(N)) { await a.setApp({meal: {...m, remind: false}}); say('Reminders are blocked. Allow notifications for What\u2019s Cooking in your phone settings, then try again.', true); return; }
      if (list.length) await N.schedule({notifications: list});
      await a.setApp({meal: {...m, ids: list.map(n => n.id)}});
    } catch (e) { console.error(e); await a.setApp({meal: {...m, remind: false}}); say('Reminders could not be set.'); }
  }).catch(e => { console.error(e); say('That did not work. Try again.'); });
  // Worked out from the meal as it is when its turn comes, so two quick taps both count.
  const addDish = (r, c = a.chosen(r)) => setMeal(m => {
    if (m.items.some(x => x.id === r.id)) return {};
    const meat = a.meatNow(r), times = r.meatGrams || r.type === 'Rubs' ? 1 : a.scaleOf(r).k, items = [...m.items, {id: r.id, c, before: 0, ...(meat ? {meat} : {}), ...(Math.abs(times - 1) > .005 ? {k: times} : {})}]; let eat = m.eat;
    if (!m.items.length || eat < Date.now()) { const d = new Date(), need = a.flowOf(r, c, meat)?.total || 60; d.setHours(18, 0, 0, 0); while (d.getTime() - need * MIN < Date.now()) d.setDate(d.getDate() + 1); eat = d.getTime(); }
    return {items, eat, ...(m.items.length ? {} : {done: []})};
  });
  function viewMeal() {
    const m = meal(), l = line(m), d = l.d, cards = l.cards, now = Date.now(), todo = cards.filter(x => !isDone(m, x)), first = cards.length ? cards[cards.findIndex(x => !x.items[0].eve || x.at > now)] || cards[0] : undefined, eves = cards.filter(x => x.items[0].eve), eveDone = eves.length > 0 && eves.at(-1).at < now, whole = m.ahead ? line({...m, ahead: 0}).cards[0] : first, late = first && !first.items[0].eve && first && !m.done.length && first.at < now - MIN && m.eat > now;
    const soon = first ? Math.ceil((now + (m.eat - whole.at)) / (5 * MIN)) * 5 * MIN : 0, item = (x, patch) => setMeal({items: m.items.map(y => y.id === x.id ? {...y, ...patch} : y)});
    const mine = saved().find(x => x.id === m.saved), groups = headcount(d).all;
    return [h('h2', {}, mine ? mine.name : 'Plan a meal'), tabs('meal'), d.length ? null : h('p', {}, 'Add your main, sides and sauces, and pick when you want to eat. You get one list that says when to start every step.'),
      a.temps(), d.length && cards.length ? a.jumpBar([['dishes', 'Dishes'], groups && ['people', 'People'], ['mealtime', 'Time'], ['jobs', 'Jobs']]) : null, d.length ? h('h3', {id: 'dishes', 'data-jump': ''}, 'Dishes') : null,
      d.map(x => h('details', {class: 'dish', id: 'dish-' + x.id}, h('summary', {}, h('b', {}, x.r.name), h('span', {class: 'sub'}, [groupOf(x.r) && `Feeds ${Math.max(1, Math.round(feeds(x)))}`, COOKERS[x.c], x.none ? 'no times known, so it is not in the list below' : mins(x.flow.total), (x.r.versions[x.c]?.tempC || x.r.cookTempC) && (x.r.versions[x.c]?.tempC || x.r.cookTempC) + ' °C'].filter(Boolean).join(', '))), h('div', {},
        Object.values(x.r.versions).some(Boolean) ? (() => { const s = h('select', {'aria-label': `How to cook ${x.r.name}`, onchange: e => item(x, {c: e.target.value})}, Object.keys(COOKERS).filter(k => k === 'photo' || x.r.versions[k]).map(k => h('option', {value: k}, COOKERS[k]))); s.value = x.c; return s; })() : null,
        groupOf(x.r) ? h('label', {class: 'gap'}, h('span', {}, 'Feeds how many people?'), h('input', {inputmode: 'numeric', autocomplete: 'off', 'aria-label': `How many ${x.r.name} feeds`, value: Math.max(1, Math.round(feeds(x))), onfocus: e => e.target.select(), onchange: e => { const v = Math.round(Number(e.target.value)); if (v >= 1 && v <= 500) item(x, sizeFor(x, v)); else e.target.value = Math.max(1, Math.round(feeds(x))); }})) : null,
        a.meatBox(x.r, x.c, x.meat, meat => item(x, {meat})),
        h('label', {class: 'gap'}, h('span', {}, 'Ready how many minutes before eating?'), h('input', {inputmode: 'numeric', value: x.before || 0, onchange: e => { const v = Math.round(Number(e.target.value)); if (v >= 0 && v <= 1440) item(x, {before: v}); else e.target.value = x.before || 0; }})),
        h('div', {class: 'row', style: 'gap:22px'}, h('button', {class: 'link', onclick: () => { sizeUp(x); go(x.id); }}, 'Open recipe'), h('button', {class: 'link', onclick: () => takeOut(x.id)}, 'Take out'))))),
      h('button', {id: 'pick', class: d.length ? null : 'main', style: 'width:100%', onclick: () => go('meal-add')}, d.length ? 'Add more recipes' : 'Choose recipes'),
      peoplePanel(m, d),
      d.length ? [h('h3', {id: 'mealtime', 'data-jump': ''}, 'When do you want to eat?'), h('input', {id: 'mealeat', type: 'datetime-local', 'aria-label': 'When do you want to eat?', value: local(m.eat), onchange: e => { const t = new Date(e.target.value).getTime(); if (t) setMeal({eat: t}); }}),
        late ? h('div', {class: 'late'}, h('p', {}, h('strong', {}, `You needed to start at ${when(first.at, now)}. `), `If you start now, it will be ready about ${when(soon)}.`), h('button', {class: 'main', onclick: () => setMeal({eat: soon})}, `Eat at ${when(soon)} instead`))
          : todo.length ? h('p', {class: 'big'}, m.done.length ? `Next at ${when(todo[0].at, now)}` : `Start at ${when(first.at, now)}`) : cards.length ? h('p', {class: 'big'}, 'All done. Enjoy it.') : null,
        h('p', {style: 'margin:14px 0 6px'}, 'Spare time, in case it runs slow'), h('div', {class: 'even', role: 'group', 'aria-label': 'Spare time'}, [0, 15, 30, 60].map(n => h('button', {'aria-pressed': String(n === m.spare), onclick: () => setMeal({spare: n})}, n ? mins(n) : 'None'))),
        a.aheadBox(m.ahead, aheadFor(m), eveDone, ahead => setMeal({ahead})),
        plug()?.LocalNotifications ? h('button', {style: 'width:100%;margin-top:12px', 'aria-pressed': String(!!m.remind && !a.quiet('steps')), onclick: () => m.remind && a.quiet('steps') ? a.unquiet('steps') : setMeal({remind: !m.remind}).then(() => !m.remind && a.quiet('steps') && a.unquiet('steps'))}, m.remind && !a.quiet('steps') ? 'Reminders are on' : 'Remind me at each step') : null,
        l.notices.map(n => h('div', {class: 'late'}, h('p', {}, h('strong', {}, `These two clash in the ${n.what}. `), `${n.a} needs ${n.x} °C and ${n.b} needs ${n.y} °C, both from ${when(n.from, now)} to ${clock(n.to)}. Change how one of them is cooked, or have it ready earlier.`))),
        cards.length ? [h('h3', {id: 'jobs', 'data-jump': ''}, 'What to do when'), h('p', {class: 'sub'}, 'Fitted together so you can get on with one dish while another cooks. Tap a job when it is done.' + (d.some(x => Math.abs(timesOf(x) - 1) > .02) ? ' Any amounts in the jobs are for the original recipe. Open a recipe to see the amounts for your size.' : '')), h('ul', {class: 'list', id: 'timeline'}, cards.map(x => { const on = isDone(m, x); return h('li', {class: 'buy' + (todo[0] === x ? ' next' : '')}, h('div', {class: 'job'}, h('button', {class: 'tick', role: 'checkbox', 'aria-checked': String(on), onclick: () => setMeal({done: on ? m.done.filter(k => !x.keys.includes(k)) : [...new Set([...m.done, ...x.keys])]})},
            h('span', {class: 'box', 'aria-hidden': 'true'}, on ? '\u2713' : ''), h('span', {}, h('span', {class: 'time'}, when(x.at, now), x.items[0].eve ? ', the day before' : ''), h('b', {}, x.r.name), x.items.map(y => [h('span', {class: 'part'}, y.text), on ? null : a.jobNotes(y)]))), on ? null : x.items.map(a.jobHow))); }), h('li', {class: 'buy'}, h('span', {class: 'time'}, `${when(m.eat, now)} Time to eat`))),
          l.notes.length ? h('details', {}, h('summary', {}, 'Good to know'), h('div', {}, l.notes.map(([name, t]) => [h('p', {}, h('b', {}, name)), t.map(y => h('p', {}, y))]))) : null,
          todo.length ? h('button', {style: 'margin-top:14px', onclick: () => setMeal({eat: m.eat + 15 * MIN})}, 'Running late: move it all 15 min') : null] : null,
        mine ? h('p', {class: 'sub'}, 'This meal is saved, and any changes you make are saved too.')
          : panel('Save this meal for later', h('input', {id: 'meal-name', 'aria-label': 'Name for this meal', autocomplete: 'off', value: mealName ?? nameFor(m), onfocus: e => e.target.select(), oninput: e => { mealName = e.target.value; }, onkeydown: e => { if (e.key === 'Enter') saveMeal(e.target.value); }}),
            h('button', {class: 'main', id: 'meal-save', style: 'width:100%;margin-top:10px', onclick: () => saveMeal($('meal-name').value)}, 'Save this meal')),
        askSend(), h('button', {id: 'sendmeal', style: 'width:100%;margin-top:14px', onclick: () => sendMeal({m, name: mine ? mine.name : str(mealName) || nameFor(m)})}, WEB ? 'Copy this meal to send' : 'Send this meal to someone'), d.some(x => a.share()?.changed(x.id)) ? h('p', {class: 'sub', id: 'theirs'}, `You have changed your copy of ${d.filter(x => a.share().changed(x.id)).map(x => x.r.name).join(', ')}. Other people see the original recipe.`) : null,
        savedMeals(m),
        h('div', {class: 'row', style: 'margin-top:24px'}, h('button', {onclick: () => { d.forEach(sizeUp); addRecipes(d.map(x => x.r), r => d.find(x => x.r === r).c); }}, 'Add it all to the shopping list'), h('button', {class: 'link', onclick: () => { mealName = null; setMeal({items: [], done: [], remind: false, saved: null, people: 0}); }}, mine ? 'Put it away and start a new meal' : 'Clear this meal'))] : null,
      d.length ? null : savedMeals(m)];
  }
  /* ---------- every plan in one place: whole meals and single recipes ---------- */
  const dated = t => `${new Date(t).toLocaleDateString('en-NZ', {weekday: 'short', day: 'numeric', month: 'short'}).replace(',', '')}, ${clock(t)}`;
  function plans() {
    const m = meal(), open = dishes(m).length > 0, isOpen = x => open && m.saved === x.id;
    const whole = x => { const l = line(x); return {id: x.id, name: x.name, m: x, sub: `Whole meal: ${l.d.map(y => y.r.name.split(/ [\u2013-] |\(/)[0].trim()).join(', ')}`, eat: x.eat, end: x.eat, start: (l.cards.find(y => !y.items[0].eve || y.at > Date.now()) || l.cards[0])?.at}; };
    const list = saved().filter(x => dishes(x).length).map(x => ({...whole(isOpen(x) ? {...x, ...m, id: x.id} : x), open: () => { go('meal'); if (!isOpen(x)) openMeal(x); },
      drop: async () => { if (isOpen(x)) await setMeal({items: [], done: [], remind: false, saved: null, people: 0}); await a.setApp({meals: saved().filter(y => y.id !== x.id)}); }}));
    if (open && !saved().some(isOpen)) list.push({...whole({...m, id: 'open', name: nameFor(m)}), note: 'Not saved yet', open: () => go('meal'), drop: () => setMeal({items: [], done: [], remind: false, saved: null, people: 0})});
    for (const r of recipes.values()) {
      const p = my(r.id).plan && a.planOf(r); if (!p) continue;
      list.push({id: r.id, name: r.name, m: {items: [{id: r.id, c: a.chosen(r), before: 0, ...(p.meat ? {meat: p.meat} : {}), ...(!p.meat && !r.meatGrams && r.type !== 'Rubs' && Math.abs(a.scaleOf(r).k - 1) > .005 ? {k: a.scaleOf(r).k} : {})}], eat: p.eat, spare: p.spare || 0, ahead: p.ahead || 0, people: 0, done: []}, sub: `One recipe: ${COOKERS[a.chosen(r)]}`, eat: p.eat, end: Math.max(p.eat, p.ready), start: a.leadOf(p.items).at, began: !!p.began, ready: p.ready, open: () => go(r.id), drop: () => a.setPlan(r, null)});
    }
    return list;
  }
  /* ---------- sending a planned meal to someone ---------- */
  // The link holds the whole plan, so nothing is stored anywhere. Each dish is [id, name, cooker, minutes before, times, grams, one piece].
  const pack = (m, name) => { const t = new TextEncoder().encode(JSON.stringify([1, name, m.eat, m.spare || 0, m.ahead || 0, m.people || 0, dishes(m).map(x => [x.id, x.r.name, x.c, x.before || 0, x.k || 0, x.meat?.grams || 0, x.meat?.one === undefined ? null : x.meat.one])])); return btoa(String.fromCharCode(...t)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  function unpack(code) {
    try {
      const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); if (d[0] !== 1 || !arr(d[6]).length) return null;
      const list = arr(d[6]).slice(0, 40).filter(Array.isArray), t = num(d[2]) || 0; let n = 0; for (const c of code) n = (n * 31 + c.charCodeAt(0)) >>> 0;
      const items = a.mealItems(list.map(([id, , c, before, k, grams, one]) => ({id, c, before, k, meat: {grams, one}})));
      return {id: 'sent' + n.toString(36), name: str(d[1]).slice(0, 80) || 'A meal', eat: t > 0 && t < 4e12 ? t : 0, spare: Math.min(240, Math.max(0, num(d[3]) || 0)), ahead: Math.max(0, num(d[4]) || 0), people: Math.min(500, Math.max(0, Math.round(num(d[5]) || 0))), done: [], items, names: Object.fromEntries(list.map(x => [str(x[0]), str(x[1]).slice(0, 120)]))};
    } catch { return null; }
  }
  let sending = null;
  // Friends can only open recipes that are shared, so any that are not get asked about first.
  const lonely = m => a.share() ? dishes(m).filter(x => !a.share().shared(x.id) && a.share().canShare(x.id)) : [];
  function sendMeal(x) { if (lonely(x.m).length) { sending = x; draw(); $('asksend')?.scrollIntoView({block: 'center'}); return; } send(x); }
  async function send({m, name}) {
    sending = null; draw(); const d = dishes(m), n = m.people || headcount(d).all, l = line(m), first = l.cards.find(y => !y.items[0].eve) || l.cards[0], s = a.share();
    await a.shareText(name, [name, m.eat ? `Eating ${dated(m.eat)}` : '', n ? `For about ${n} ${n === 1 ? 'person' : 'people'}` : '', '', ...d.map(x => `- ${x.r.name}`), '', first && m.eat ? `Cooking starts ${dated(first.at)}` : '', s ? `See the recipes and the full plan:\n${s.link()}/#meal-${pack(m, name)}` : ''].filter((t, i, l) => t || l[i - 1]).join('\n').trim(), 'Send this meal');
  }
  const sendButton = (x, label, cls) => h('button', {class: cls, 'aria-label': `Share ${x.name}`, onclick: () => sendMeal(x)}, label);
  const askSend = () => { if (!sending) return null; const x = sending, l = lonely(x.m), names = l.map(y => y.r.name).join(', '), one = l.length === 1;
    return h('section', {class: 'panel', id: 'asksend'}, h('h3', {}, 'Share the recipes too?'), h('p', {}, `Only you can see ${names}. Your friends can open ${one ? 'it' : 'them'} if you share ${one ? 'it' : 'them'} with everyone.`),
      h('div', {class: 'row'}, h('button', {class: 'main', onclick: async () => { await a.share().add(l.map(y => y.id)); send(x); }}, 'Share and send'), h('button', {onclick: () => send(x)}, 'Send without'), h('button', {class: 'link', onclick: () => { sending = null; draw(); }}, 'Cancel'))); };
  // What someone sees when they open the link.
  function viewSent(code) {
    const x = unpack(code); if (!x) return [h('h2', {}, 'This link did not work'), h('p', {}, 'Part of it may be missing. Ask for it to be sent again, and copy all of it.'), h('button', {onclick: () => go('recipes')}, 'See all the recipes')];
    const l = line(x), have = l.d, missing = x.items.filter(y => !recipes.has(y.id)), first = l.cards[0], now = Date.now(), had = saved().find(y => y.id === x.id), n = x.people || headcount(have).all;
    const use = async () => { if (!had) { const {names, ...m} = x; if (!await a.setApp({meals: [m, ...saved()]})) { say('That did not save. Try again.'); return; } } if (meal().saved !== x.id) await openMeal(saved().find(y => y.id === x.id)); location.replace('#meal'); };
    return [h('p', {class: 'sub', style: 'margin:0'}, 'A meal someone sent you'), h('h2', {}, x.name), x.eat ? h('p', {class: 'big'}, x.eat > now ? `Eat ${dated(x.eat)}` : `Was for ${dated(x.eat)}`) : null, n ? h('p', {}, `For about ${n} ${n === 1 ? 'person' : 'people'}.`) : null, first && x.eat > now ? h('p', {}, `Cooking starts ${dated(first.at)}.`) : null,
      have.length ? h('button', {class: 'main', id: 'usemeal', style: 'width:100%', onclick: use}, had ? 'Open it in my plans' : 'Use this meal') : null, have.length ? h('p', {class: 'sub'}, 'You get your own copy, with every step and time. Changing it does not change theirs.') : null,
      h('h3', {}, 'Dishes'), h('ul', {class: 'list', id: 'sentdishes'}, have.map(y => h('li', {}, h('button', {class: 'item', onclick: () => { sizeUp(y); go(y.id); }}, h('b', {}, y.r.name), h('span', {class: 'sub'}, [groupOf(y.r) && `Feeds ${Math.max(1, Math.round(feeds(y)))}`, y.c !== 'photo' && COOKERS[y.c], y.none ? '' : mins(y.flow.total)].filter(Boolean).join(', '))))), missing.map(y => h('li', {class: 'item'}, h('b', {}, x.names[y.id] || 'A recipe'), h('span', {class: 'sub'}, a.share()?.hidden(y.id) ? 'You deleted this one. Sharing in the menu can bring it back.' : 'Not here yet. It needs internet, or it may not be shared.')))),
      l.cards.length && x.eat ? [h('h3', {}, 'What to do when'), h('ul', {class: 'list', id: 'sentjobs'}, l.cards.map(y => h('li', {}, h('div', {}, h('span', {class: 'time'}, dated(y.at)), h('b', {style: 'display:block'}, y.r.name), y.items.map(z => h('span', {class: 'part'}, z.text))))))] : null];
  }
  // For someone with the app, as a link opens the website.
  const openLink = t => { const c = /#meal-([\w-]{20,})/.exec(t)?.[1]; if (c && unpack(c)) go('meal-' + c); else say('That is not a meal link. Copy the whole message, then paste it here.'); };
  const linkBox = () => h('details', {id: 'gotlink'}, h('summary', {}, 'Someone sent me a meal'), h('div', {}, h('p', {}, 'Copy the message they sent, then paste it here.'), h('textarea', {id: 'meallink', rows: 3, 'aria-label': 'The message with the link'}), h('button', {class: 'main', style: 'margin-top:10px', onclick: () => openLink($('meallink').value)}, 'Open it')));
  function viewPlans() {
    const now = Date.now(), all = plans(), next = all.filter(x => x.end > now).sort((x, y) => x.eat - y.eat), past = all.filter(x => !(x.end > now)).sort((x, y) => y.eat - x.eat);
    const row = (x, old) => h('li', {class: 'planrow'}, h('div', {class: 'pickname'}, h('b', {}, x.name), h('span', {class: 'sub'}, x.sub),
        h('span', {class: 'plantime'}, old ? `Was for ${dated(x.eat)}` : `Eat ${dated(x.eat)}`),
        old || !x.start ? null : h('span', {class: 'plantime'}, x.began ? `Cooking now, ready about ${when(x.ready, now)}` : x.start > now ? `Start ${dated(x.start)}` : `Start time was ${dated(x.start)}`), x.note ? h('span', {class: 'sub'}, x.note) : null),
      removing === x.id ? h('div', {class: 'row'}, h('button', {class: 'main', onclick: async () => { removing = ''; await x.drop(); draw(); }}, 'Remove it'), h('button', {onclick: () => { removing = ''; draw(); }}, 'Keep it'))
        : h('div', {class: 'row'}, h('button', {'aria-label': `Open ${x.name}`, onclick: x.open}, 'Open'), sendButton(x, 'Share'), h('button', {class: 'link', 'aria-label': `Remove ${x.name}`, onclick: () => { removing = x.id; draw(); }}, 'Remove')));
    return [h('h2', {}, 'My plans'), tabs('plans'), askSend(), all.length ? null : h('p', {}, 'Nothing planned yet. Open a recipe and tap More options, then Work out when to start. Or plan a whole meal.'),
      next.length ? [h('h3', {}, 'Coming up'), h('ul', {class: 'list', id: 'nextplans'}, next.map(x => row(x)))] : null,
      past.length ? [h('h3', {}, 'Earlier plans'), h('p', {class: 'sub'}, 'Open one to use it again. Removing a plan never removes the recipe.'), h('ul', {class: 'list', id: 'pastplans'}, past.map(x => row(x, true)))] : null,
      dishes(meal()).length ? h('button', {style: 'width:100%;margin-top:18px', onclick: () => go('meal')}, 'Go to the meal you have open') : null, linkBox()];
  }
  // Choosing the recipes: a search box and the same filters as everywhere else. Each one is added or taken out with a tap.
  let mealFind = '';
  const takeOut = rid => setMeal(m => ({items: m.items.filter(y => y.id !== rid), done: m.done.filter(k => !k.startsWith(rid))}));
  const viewMealAdd = () => chooser('meal', 'Choose recipes', () => meal().items.map(x => x.id), takeOut, (r, c) => addDish(r, c), () => { const n = meal().items.filter(x => recipes.has(x.id)).length; return n ? `Done, ${count(n, 'recipe')}${headcount(dishes(meal())).all ? `, feeds about ${headcount(dishes(meal())).all}` : ''}` : 'Back to my meal'; });
  function chooser(to, title, picked, out, put, label) {
    const f = a.filters(to), all = [...recipes.values()].sort((x, y) => x.name.localeCompare(y.name)), results = h('div', {id: 'mealhits'}), on = f.on;
    const show = () => {
      const chosen = picked(), hit = all.filter(r => f.fits(r) && a.matches(r, mealFind));
      results.replaceChildren(h('div', {class: 'found'}, h('span', {}, count(hit.length, 'recipe')), on || mealFind.trim() ? h('button', {class: 'link', onclick: () => { mealFind = ''; f.set({}); }}, 'Clear search and filters') : ''),
        hit.length ? h('ul', {class: 'list'}, hit.map(r => { const is = chosen.includes(r.id); return h('li', {class: 'buy'}, h('div', {class: 'pickname'}, h('b', {}, r.name), h('span', {class: 'sub'}, r.type)),
          h('button', {'aria-pressed': String(is), 'aria-label': `${is ? 'Take out' : 'Add'} ${r.name}`, onclick: () => is ? out(r.id) : put(r, f.version(r))}, is ? 'Added' : 'Add')); })) : h('p', {class: 'late'}, 'Nothing matches. Try fewer words or clear the filters.'));
    };
    show();
    return h('div', {class: 'cook'}, h('h2', {}, title), h('input', {id: 'meal-find', type: 'search', placeholder: 'Search by name or ingredient', 'aria-label': 'Search recipes for your meal', autocomplete: 'off', enterkeyhint: 'search', value: mealFind, oninput: e => { mealFind = e.target.value; show(); }, onkeydown: e => { if (e.key === 'Enter') e.target.blur(); }}),
      f.panel(all), results, h('div', {class: 'cookbar one'}, h('button', {class: 'main', id: 'meal-done', onclick: () => { if (cameFrom === to) history.back(); else location.replace('#' + to); }}, label())));
  }
  /* ---------- a whole week ---------- */
  // Kept as a list of recipes for each date. Everything is sized for the same number of people.
  let weekAt = 0, monthAt = 0, calDay = '', putting = '', putFrom = '', openDay = '', planAt = 'week', rolled = '', filling = false, shopping = null;
  const keyOf = t => a.local(t).slice(0, 10), dayAt = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d.getTime(); }, timeOf = k => new Date(k + 'T12:00').getTime();
  const week = () => { const w = app().week || {}; return {day: w.day ?? 60, end: w.end ?? 180, each: w.each || {}, byDay: !!w.byDay, people: num(w.people) || 4, days: w.days || {}, listed: arr(w.listed), auto: w.keep === true, reach: [14, 21, 28].includes(w.reach) ? w.reach : 7}; };
  const weekDay = k => arr(week().days[k]).filter(x => recipes.has(x)), dayName = (k, long) => (k === keyOf(dayAt(0)) ? 'Today, ' : k === keyOf(dayAt(1)) ? 'Tomorrow, ' : '') + new Date(timeOf(k)).toLocaleDateString('en-NZ', {weekday: long === false ? 'short' : 'long', day: 'numeric', month: 'short'});
  const sizeIn = (r, people = week().people) => r.type === 'Rubs' || !r.serves ? 1 : people / r.serves;
  // Saves the week. What was put on the shopping list follows it: meals taken out come off, and a new number of people resizes them.
  // New meals only go on by themselves when that was asked for (a week ahead, or up to four).
  // Later weeks wait, so a month of plans does not land on the list at once.
  let weeking = Promise.resolve();
  const setWeek = (patch, force, drop) => weeking = weeking.then(async () => {
    const was = week(), w = {...was, ...(typeof patch === 'function' ? patch(was) : patch)}, old = keyOf(dayAt(-21)), now = keyOf(dayAt(0)); w.days = Object.fromEntries(Object.entries(w.days).filter(([k, l]) => k >= old && arr(l).length));
    const all = Object.entries(w.days).flatMap(([k, l]) => l.filter(x => recipes.has(x)).map(x => k + ' ' + x)), ahead = all.filter(x => x.slice(0, 10) >= now), soon = keyOf(dayAt(w.reach - 1)), cut = x => w.auto && was.auto && x.slice(0, 10) > soon && x.slice(0, 10) <= keyOf(dayAt(was.reach - 1)), had = was.listed.filter(x => x.slice(0, 10) >= now), resize = w.people !== was.people; let list = shop(), n = 0;
    const off = had.filter(x => resize || !all.includes(x) || cut(x) || arr(drop).includes(x.slice(0, 10))), on = ahead.filter(x => had.includes(x) ? resize && !cut(x) && !arr(drop).includes(x.slice(0, 10)) : w.auto && x.slice(0, 10) <= soon || arr(force).includes(x.slice(0, 10)));
    for (const [l, fn, people] of [[off, K.takeOff, was.people], [on, K.addTo, w.people]]) for (const x of l) { const r = recipes.get(x.slice(11)); if (r) { list = fn(list, things(r, a.chosen(r), sizeIn(r, people)), r.name, id); n++; } }
    w.listed = [...was.listed.filter(x => x.slice(0, 10) >= old && !off.includes(x)), ...on]; w.keep = w.auto; return a.setApp({week: w, ...(n ? {shop: list} : {})});
  }).catch(e => { console.error(e); return false; });
  const setDay = (k, l) => setWeek(w => ({days: {...w.days, [k]: [...new Set(l)]}}));
  // Once a day, the days that have come within reach go on the list.
  const roll = () => { const t = keyOf(dayAt(0)), w = week(); if (rolled === t || !recipes.size) return; rolled = t; if (w.auto && [...Array(w.reach)].some((_, n) => { const k = keyOf(dayAt(n)); return weekDay(k).some(x => !w.listed.includes(k + ' ' + x)); })) setWeek({}); };
  // One meal for each empty day, never longer than the person asked for, and a change of meat from day to day.
  const LIMITS = [[30, 'Up to 30 minutes'], [60, 'Up to 1 hour'], [120, 'Up to 2 hours'], [180, 'Up to 3 hours'], [360, 'Up to 6 hours'], [0, 'Any length']], limits = () => { const w = app().week || {}, ok = (x, d) => LIMITS.some(l => l[0] === x) ? x : d; return {day: ok(w.day, 60), end: ok(w.end, 180)}; };
  // The time allowed on one day. Each day can have its own, kept by day of the week; -1 leaves that day empty.
  const limitOf = k => { const w = week(), m = limits(), own = w.each[new Date(timeOf(k)).getDay()]; return w.byDay && (own === -1 || LIMITS.some(l => l[0] === own)) ? own : weekend(k) ? m.end : m.day; };
  const weekend = k => [0, 6].includes(new Date(timeOf(k)).getDay()), meals = max => [...recipes.values()].filter(r => { const t = Calc.totalMin(r); return !Calc.needsFirst(r) && Calc.kindOf(r).dish === 'Main meals' && r.steps.length && (!max || t && t <= max); });
  async function fillWeek(keys) {
    const before = week().days, days = {...before}, used = new Set(keys.flatMap(weekDay)); let last = '', n = 0, short = 0;
    for (const k of keys) {
      if (weekDay(k).length) { last = recipes.get(weekDay(k)[0]).type; continue; }
      if (limitOf(k) < 0) continue;
      const fresh = meals(limitOf(k)).filter(r => !used.has(r.id)), l = [fresh.filter(r => r.type !== last), fresh].find(x => x.length); if (!l) { short++; continue; }
      const r = l[Math.floor(Math.random() * l.length)]; days[k] = [r.id]; used.add(r.id); last = r.type; n++;
    }
    if (!n) { say('No other recipes are that quick. Choose a longer time, or add a meal yourself.', true); return; }
    filling = false; if (await setWeek({days})) say(short ? `Filled ${count(n, 'day')}. Nothing else is that quick, so ${count(short, 'day')} ${short > 1 ? 'are' : 'is'} still empty.` : `Filled ${count(n, 'day')}. Change any you do not like.`, false, () => setWeek({days: before}));
  }
  function fillBox(keys) {
    const m = limits(), w = week(), empty = keys.filter(k => !weekDay(k).length), fill = empty.filter(k => limitOf(k) >= 0).length, pick = (k, name) => [h('label', {class: 'field'}, h('span', {}, name), h('select', {id: 'fill-' + k, onchange: e => setWeek({[k]: +e.target.value})}, LIMITS.map(([v, t]) => h('option', {value: v, selected: v === m[k]}, t)))), h('p', {class: 'sub', style: 'margin:4px 0 0'}, `${count(meals(m[k]).length, 'recipe')} to choose from`)];
    return h('section', {class: 'panel', id: 'fillbox', 'aria-label': 'Fill the week for me'}, h('h3', {style: 'margin-top:0'}, 'How long do you want to spend?'), h('p', {class: 'sub', style: 'margin:0'}, 'From starting to eating, with the time it cooks by itself.'),
      w.byDay ? h('div', {id: 'eachday'}, empty.map(k => { const d = new Date(timeOf(k)).getDay(), now = limitOf(k); return h('label', {class: 'eachday'}, h('span', {}, dayMonth(k, {weekday: 'long'})), h('select', {id: 'fill-' + d, onchange: e => setWeek(x => ({each: {...x.each, [d]: +e.target.value}}))}, [...LIMITS, [-1, 'Leave it empty']].map(([v, t]) => h('option', {value: v, selected: v === now}, t)))); }))
        : [empty.some(k => !weekend(k)) ? pick('day', 'Monday to Friday') : null, empty.some(weekend) ? pick('end', 'Saturday and Sunday') : null],
      h('button', {class: 'link', id: 'byday', style: 'display:block;margin-top:8px', onclick: () => setWeek({byDay: !w.byDay})}, w.byDay ? 'Set weekdays and the weekend instead' : 'Set each day on its own'),
      h('div', {class: 'row', style: 'margin-top:16px'}, h('button', {class: 'main', id: 'fillgo', disabled: !fill, onclick: () => fillWeek(keys)}, fill ? `Fill ${count(fill, 'day')}` : 'Nothing to fill'), h('button', {onclick: () => { filling = false; draw(true); $('fillweek')?.focus(); }}, 'Cancel')));
  }
  const glance = to => { roll(); if (to === 'shop') { const n = shop().filter(x => !x.done).length; return n ? count(n, 'thing') + ' to buy' : 'Nothing on it'; } const n = [...Array(7)].filter((_, i) => weekDay(keyOf(dayAt(i))).length).length; return n ? `${count(n, 'day')} planned` : 'Nothing planned yet'; };
  const weekItems = k => weekDay(k).map(x => { const r = recipes.get(x), c = a.chosen(r); return {id: x, c, ...(r.type === 'Rubs' || !r.serves ? {} : sizeFor({r, c}, week().people))}; });
  async function timeDay(k) {
    const d = new Date(k + 'T18:00'), was = location.hash; await openMeal({id: null, name: dayName(k), items: weekItems(k), eat: d.getTime(), spare: 0, people: week().people, done: []}); if (location.hash === was) go('meal');
  }
  // Nothing goes on the shopping list until someone asks. They choose how far to shop for, and can have new meals follow by themselves.
  const spanName = n => n === 7 ? '1 week' : n / 7 + ' weeks', laterOf = (from, n) => [...Array(n)].map((_, i) => keyOf(new Date(timeOf(from)).setDate(new Date(timeOf(from)).getDate() + i)));
  function shopPart(from, here) {
    const today = keyOf(dayAt(0)), w = week(), start = from > today ? from : today, soon = laterOf(start, 28), on = k => weekDay(k).map(x => k + ' ' + x), fresh = soon.flatMap(on).filter(x => !w.listed.includes(x)).length, any = soon.some(k => on(k).length), show = v => { shopping = v; draw(true); ($(v ? 'reach' : 'shopchange') || $('shopweek'))?.focus({preventScroll: true}); if (v) $('shopbox')?.scrollIntoView({block: 'nearest'}); };
    if (!any && !w.auto) return null;
    if (shopping) {
      const keys = laterOf(shopping.keep ? today : start, shopping.reach), n = keys.flatMap(on).filter(x => !w.listed.includes(x)).length, same = shopping.keep === w.auto && (!w.auto || shopping.reach === w.reach), had = w.listed.some(x => x.slice(0, 10) >= today), date = k => dayMonth(k, {weekday: 'short', day: 'numeric', month: 'short'});
      return h('section', {class: 'panel', id: 'shopbox', 'aria-label': 'Shopping list'}, h('label', {class: 'field', style: 'margin-top:0'}, h('span', {}, 'How much do you want to shop for?'), h('select', {id: 'reach', onchange: e => show({...shopping, reach: +e.target.value})}, [7, 14, 21, 28].map(v => h('option', {value: v, selected: v === shopping.reach}, spanName(v))))),
        h('p', {class: 'sub', style: 'margin:4px 0 0'}, `${date(keys[0])} to ${date(keys.at(-1))}`),
        h('label', {class: 'tickline'}, h('input', {type: 'checkbox', id: 'keepadding', checked: shopping.keep, onchange: e => { shopping = {...shopping, keep: e.target.checked}; draw(true); $('keepadding')?.focus({preventScroll: true}); }}), 'Also add meals I plan later'),
        h('div', {class: 'row', style: 'margin-top:10px'}, h('button', {class: 'main', id: 'shopgo', disabled: !n && same, onclick: async () => { const x = shopping; shopping = null; if (await setWeek({auto: x.keep, reach: x.reach}, keys)) say(n ? `Added ${count(n, 'meal')} to your shopping list.` : x.keep ? 'Meals you plan will go on by themselves.' : 'Meals only go on when you add them.'); }}, n ? `Add ${count(n, 'meal')}` : same ? 'Nothing new to add' : 'Save'), h('button', {onclick: () => show(null)}, 'Cancel')),
        had ? h('button', {class: 'link', id: 'offlist', style: 'display:block;margin-top:8px', onclick: async () => { const all = Object.keys(w.days), was = shop(), before = app().week; shopping = null; if (await setWeek({auto: false}, [], all)) say('Planned meals are off your shopping list.', false, () => a.setApp({shop: was, week: before})); }}, 'Take planned meals off the list') : null);
    }
    return h('div', {id: 'shoppart'}, fresh ? h('button', {class: here ? null : 'main', id: 'shopweek', onclick: () => show({reach: w.reach, keep: w.auto})}, here ? 'Add meals from the planner' : 'Add to the shopping list') : here ? null : h('button', {class: 'main', id: 'shopweek', onclick: () => go('shop')}, `See your shopping list (${glance('shop').toLowerCase()})`),
      fresh && !w.auto ? null : h('p', {class: 'sub', style: 'margin:8px 0 0'}, w.auto ? `Planned meals go on by themselves, ${spanName(w.reach)} ahead. ` : 'Planned meals only go on when you add them. ', h('button', {class: 'link', id: 'shopchange', onclick: () => show({reach: w.reach, keep: w.auto})}, 'Change')));
  }
  const daysAhead = () => Object.keys(week().days).some(k => k >= keyOf(dayAt(0)) && weekDay(k).length);
  // One day on one line: the date, what is on it, and Change for everything else. The calendar shows the chosen day opened out.
  const put = (r, from) => { putting = r.id; putFrom = from; const d = Object.keys(week().days).filter(k => k >= keyOf(dayAt(0)) && weekDay(k).includes(r.id)).sort()[0]; monthAt = d ? monthOf(d) : 0; if (location.hash === '#calendar') draw(true); else go('calendar'); scrollTo(0, 0); };
  const monthOf = k => { const d = new Date(timeOf(k)), t = new Date(dayAt(0)); return Math.min(11, Math.max(-1, (d.getFullYear() - t.getFullYear()) * 12 + d.getMonth() - t.getMonth())); };
  function dayBlock(k, full) {
    const l = weekDay(k).map(x => recipes.get(x)), today = k === keyOf(dayAt(0)), open = full || openDay === k, add = () => go('week-' + k), off = r => setDay(k, weekDay(k).filter(y => y !== r.id)).then(() => say(`${r.name} is off ${dayName(k)}.`, false, () => setDay(k, l.map(r => r.id))));
    return h('section', {class: full ? 'weekday full' : 'weekday', 'aria-label': dayName(k)}, h('h3', {'aria-label': dayName(k)}, full ? dayName(k) : [h('span', {}, today ? 'Today' : dayMonth(k, {weekday: 'short'})), ' ', h('b', {}, String(new Date(timeOf(k)).getDate()))]),
      l.length ? h('ul', {class: 'plain'}, l.map(r => { const t = Calc.totalMin(r), first = Calc.needsFirst(r); return h('li', {}, h('button', {class: 'pickname link', onclick: () => { if (r.type !== 'Rubs' && r.serves) a.sizeK(r, sizeIn(r)); go(r.id); }}, h('b', {}, r.name), t ? h('span', {class: 'sub'}, `${r.timesGuess ? 'About ' : ''}${mins(t)}${first ? `. Needs ${first} first` : ''}`) : null),
        open ? h('div', {class: 'row'}, h('button', {class: 'link', 'aria-label': `Change the days for ${r.name}`, onclick: () => put(r, full ? 'calendar' : 'week')}, 'Change days'), h('button', {class: 'link', 'aria-label': `Take ${r.name} off ${dayName(k)}`, onclick: () => off(r)}, 'Take out')) : null); }))
        : h('button', {class: 'addmeal', 'aria-label': `Add a meal on ${dayName(k)}`, onclick: add}, 'Add a meal'),
      l.length && !full ? h('button', {class: 'link', id: 'change-' + k, 'aria-expanded': String(open), 'aria-label': `${open ? 'Close' : 'Change'} ${dayName(k)}`, onclick: () => { const at = scrollY; openDay = open ? '' : k; draw(true); scrollTo(0, at); $('change-' + k)?.focus({preventScroll: true}); }}, open ? 'Close' : 'Change') : null,
      l.length && open ? h('div', {class: 'row dayrow'}, h('button', {'aria-label': `Add another meal on ${dayName(k)}`, onclick: add}, 'Add another'), k >= keyOf(dayAt(0)) ? h('button', {'aria-label': `When to start on ${dayName(k)}`, onclick: () => timeDay(k)}, 'When to start') : null) : null);
  }
  const weekStart = n => 7 * n - (new Date(dayAt(0)).getDay() + 6) % 7, dayMonth = (k, o) => new Date(timeOf(k)).toLocaleDateString('en-NZ', o);
  // A month at a time. Tap a day to see or change it, or, when placing one recipe, to put it on or take it off.
  function calendar(p) {
    const now = new Date(dayAt(0)), first = new Date(now.getFullYear(), now.getMonth() + monthAt, 1), today = keyOf(dayAt(0)), lead = (first.getDay() + 6) % 7, n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), name = first.toLocaleDateString('en-NZ', {month: 'long', year: 'numeric'});
    const move = d => { monthAt += d; const at = scrollY; draw(true); scrollTo(0, at); };
    return [h('div', {class: 'found weeknav'}, h('button', {class: 'link', disabled: monthAt <= -1, onclick: () => move(-1)}, 'Month before'), h('b', {id: 'month', role: 'status'}, name), h('button', {class: 'link', disabled: monthAt >= 11, onclick: () => move(1)}, 'Next month')),
      h('div', {id: 'cal', role: 'group', 'aria-label': name}, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => h('span', {class: 'sub', 'aria-hidden': 'true'}, d)), [...Array(n)].map((_, i) => {
        const k = keyOf(new Date(first.getFullYear(), first.getMonth(), i + 1, 12).getTime()), l = weekDay(k), on = p ? l.includes(p.id) : k === calDay;
        return h('button', {id: 'day-' + k, style: i ? null : `grid-column-start:${lead + 1}`, class: k === today ? 'today' : null, disabled: !!p && k < today, 'aria-pressed': String(on), 'aria-label': `${dayName(k)}, ${l.length ? l.map(x => recipes.get(x).name).join(', ') : 'nothing planned'}`, onclick: async () => {
          const at = scrollY; if (p) await setDay(k, on ? l.filter(x => x !== p.id) : [...l, p.id]); else { calDay = k; weekAt = weekNo(k); draw(true); } scrollTo(0, at); $('day-' + k)?.focus({preventScroll: true}); }}, String(i + 1), h('span', {class: 'dots', 'aria-hidden': 'true'}, '\u2022'.repeat(Math.min(3, l.length)))); })),
      p ? null : h('p', {class: 'sub', style: 'margin:8px 0 0'}, 'A dot means something is planned. Tap a day to see or change it.')];
  }
  const weekNo = k => Math.min(52, Math.max(-2, Math.floor((Math.round((timeOf(k) - dayAt(0)) / 864e5) - weekStart(0)) / 7)));
  // How many people, and how far ahead to shop. Set once, so it is folded, with the answer showing.
  function planSet() {
    const w = week(), set = v => v >= 1 && v <= 100 && setWeek({people: v});
    return h('details', {id: 'planset'}, h('summary', {}, `For ${count(w.people, 'person').replace('persons', 'people')}`),
      h('div', {class: 'weekpeople'}, h('span', {}, 'How many people?'), h('button', {'aria-label': 'One less person', disabled: w.people <= 1, onclick: () => set(w.people - 1)}, '\u2212'), h('b', {id: 'weekpeople', role: 'status'}, w.people), h('button', {'aria-label': 'One more person', onclick: () => set(w.people + 1)}, '+')));
  }
  const head = at => [h('h2', {}, 'Planner'), tabs(at)];
  // Placing one recipe on as many days as wanted.
  function viewPut(p) {
    const l = Object.keys(week().days).filter(k => k >= keyOf(dayAt(0)) && weekDay(k).includes(p.id)).sort();
    return [h('h2', {}, 'Choose the days'), h('div', {id: 'putting', role: 'status'}, h('strong', {}, p.name), h('p', {style: 'margin:4px 0 0'}, l.length ? 'On ' + l.map(k => dayMonth(k, {weekday: 'short', day: 'numeric', month: 'short'})).join('; ') + '.' : 'Tap a day. You can pick more than one.')), calendar(p),
      h('div', {class: 'cookbar one'}, h('button', {class: 'main', id: 'putdone', onclick: () => { const back = putFrom === 'week'; putting = ''; if (l.length) { calDay = l[0]; weekAt = weekNo(l[0]); say(`${p.name} is in your planner.`); } if (back) location.replace('#week'); else draw(true); scrollTo(0, 0); }}, l.length ? 'Done' : 'Not on any day'))];
  }
  function viewCalendar() {
    planAt = 'calendar'; const p = recipes.get(putting); if (p) return h('div', {class: 'cook'}, viewPut(p)); if (!calDay) calDay = keyOf(dayAt(0));
    return [head('calendar'), calendar(), h('div', {id: 'days'}, dayBlock(calDay, true)), shopPart(keyOf(dayAt(0))), planSet()];
  }
  function viewWeek() {
    planAt = 'week'; const today = keyOf(dayAt(0)), keys = [...Array(7)].map((_, n) => keyOf(dayAt(weekStart(weekAt) + n))), show = keys.filter(k => k >= today || weekDay(k).length), w = week(), n = keys.reduce((s, k) => s + weekDay(k).length, 0), ahead = keys.filter(k => k >= today), move = d => { weekAt += d; calDay = weekAt ? keyOf(dayAt(weekStart(weekAt))) : today; monthAt = monthOf(calDay); openDay = ''; filling = false; draw(true); scrollTo(0, 0); };
    return [head('week'),
      h('div', {class: 'found weeknav'}, h('button', {class: 'link', disabled: weekAt <= -2, onclick: () => move(-1)}, 'Week before'), h('b', {id: 'weekof', role: 'status'}, weekAt === 0 ? 'This week' : `${dayMonth(keys[0], {day: 'numeric', month: 'short'})} to ${dayMonth(keys[6], {day: 'numeric', month: 'short'})}`), h('button', {class: 'link', disabled: weekAt >= 52, onclick: () => move(1)}, 'Next week')),
      show.length ? h('div', {id: 'days'}, show.map(k => dayBlock(k))) : h('p', {class: 'late', id: 'days'}, 'Nothing was planned this week.'), shopPart(keys[0]), planSet(),
      filling && ahead.some(k => !weekDay(k).length) ? fillBox(ahead) : h('div', {class: 'row', id: 'planmore'}, ahead.some(k => !weekDay(k).length) ? h('button', {id: 'fillweek', onclick: () => { filling = true; draw(true); $('fillbox')?.scrollIntoView({block: 'center'}); $('fill-day')?.focus({preventScroll: true}); }}, n ? 'Fill empty days' : 'Fill the week for me') : null,
        n ? h('button', {id: 'sendweek', onclick: () => a.shareText('Our meals', keys.filter(k => weekDay(k).length).map(k => `${dayMonth(k, {weekday: 'long', day: 'numeric', month: 'short'})}: ${weekDay(k).map(x => recipes.get(x).name).join(', ')}`).join('\n'), 'Send')}, WEB ? 'Copy to send' : 'Send the plan') : null)];
  }
  const viewWeekAdd = k => chooser(planAt, dayName(k), () => weekDay(k), x => setDay(k, weekDay(k).filter(y => y !== x)), r => setDay(k, [...weekDay(k), r.id]), () => weekDay(k).length ? `Done, ${count(weekDay(k).length, 'recipe')}` : 'Back to the planner');
  const weekLink = r => h('button', {class: 'link', id: 'toweek', style: 'display:block', onclick: () => put(r, 'recipe')}, 'Put it in the planner');
  const mealLink = r => meal().items.some(x => x.id === r.id) ? h('button', {class: 'link', onclick: () => go('meal')}, 'Part of your meal plan. Open it') : h('button', {class: 'link', onclick: async () => { await addDish(r); go('meal'); }}, 'Cooking other things too? Plan a meal');

  /* ---------- 5. charcoal guide ---------- */
  let fire = 'snake', hours = 5;
  function viewCoals() {
    const f = K.FIRES[fire], c = K.charcoal(fire, hours), snake = fire === 'snake', range = x => `${x[0]} to ${x[1]}`, li = (...t) => h('li', {}, h('span', {}, ...t));
    const s = h('select', {id: 'fire', onchange: e => { fire = e.target.value; draw(); }}, Object.entries(K.FIRES).map(([k, x]) => h('option', {value: k}, `${x.name} (${x.heat})`))); s.value = fire;
    const steps = snake ? [li(`Lay two rows of briquettes side by side around ${c.circle} of the edge of the charcoal grate, then two more rows on top. That is the snake.`), c.refill ? li('That is more than one snake will last. Add more briquettes to the unlit end as it burns.') : null, li('Put wood chunks along the first part of it, and a foil tray of water beside it.'), li('Light about 10 briquettes in the chimney. When they are ashed over, tip them against one end.'), li('Put the food over the side with no coals. Open the bottom vent about a quarter and the top vent halfway, then adjust.')]
      : f.side ? [li(`Light ${range(f.side.map(x => x * 2))} briquettes in the chimney and wait until they are mostly grey, about 20 to 30 minutes.`), li(`Put ${range(f.side)} on each side, with a foil tray in the middle and the food above the tray. Charcoal baskets keep each pile tidy, or lean them against the sides.`), li('Bottom and top vents open. Lid on.'), c.extra ? li(`Add about ${K.TOP_UP} new briquettes to each side at the end of every hour. For ${mins(hours * 60)} that is about ${range(c.total)} altogether.`) : null]
      : [li(`Light ${range(f.all)} briquettes and wait until they are mostly grey, about 20 to 30 minutes.`), li('Spread them in one layer under the food. Leave a third of the grill with no coals, for anything that flares up.'), li('Bottom vent open. Keep the lid on between turns.'), c.relight ? li('This fire is best for the first 45 minutes. Light a second lot after about half an hour if you need longer.') : null];
    return [h('h2', {}, 'Charcoal guide'), tabs('coals'), h('p', {}, 'Set up for the Matador Radiant, using briquettes. It suits any round charcoal BBQ about 55 to 57 cm across.'), h('label', {class: 'field'}, h('span', {}, 'What kind of fire?'), s), h('p', {class: 'sub', style: 'margin-top:8px'}, 'Good for: ' + f.use.toLowerCase() + '.'),
      f.all ? null : [h('p', {style: 'margin:14px 0 0;font-weight:600'}, 'How long do you need it?'), h('div', {class: 'step'}, h('button', {'aria-label': 'Less', onclick: () => { hours = Math.max(1, hours - 1); draw(); }}, '\u2212'), h('p', {class: 'big', id: 'hours', style: 'text-align:center;margin:0'}, count(hours, 'hour')), h('button', {'aria-label': 'More', onclick: () => { hours = Math.min(14, hours + 1); draw(); }}, '+'))],
      h('h3', {}, 'What to do'), h('ol', {id: 'coals'}, steps),
      h('h3', {}, 'Vents'), h('ul', {class: 'todo'}, h('li', {}, 'The top vent is on the lid. The bottom one is worked by the handle underneath, which also sweeps out the ash.'), h('li', {}, 'Sweep the ash out and empty the ash catcher before you light it, and again every few hours on a long cook. Ash blocks the air and can put the coals out. Move the handle gently so you do not stir ash onto the food, then set the vent back where it was.'), h('li', {}, 'More air means more heat. Open the vents to go hotter and close them a little to cool down.'), h('li', {}, 'Change one vent a little, then wait 10 to 15 minutes before changing it again.'), h('li', {}, 'Keep the top vent at least partly open while you cook, or the smoke turns bitter.'), h('li', {}, 'To put the fire out, close both and leave the lid on.')),
      h('h3', {}, 'Good to know'), h('ul', {class: 'todo'}, h('li', {}, 'If the coals start to die, open both vents fully and sweep out the ash. Light them in a chimney and wait until they are grey, as half-lit briquettes often go out.'), h('li', {}, 'The thermometer in the lid reads the air up high, not where the food is. Put a probe on the grill beside the meat if you can.'), h('li', {}, 'Lump charcoal burns hotter and faster. Fill the same space, and check it sooner.'), h('li', {}, 'Wind, cold and opening the lid all use more fuel.'), h('li', {}, 'A smaller BBQ needs less, roughly two thirds for a 47 cm.'), h('li', {}, 'Never use charcoal inside, in a tent or in a closed garage. It gives off a gas you cannot smell that can kill.')),
      h('p', {class: 'sub'}, 'Briquette amounts are based on Weber\u2019s guides. Temperatures and times are a starting point, so go by your thermometer.')];
  }

  /* ---------- 6. meat temperatures ---------- */
  const viewTemps = () => [h('h2', {}, 'Meat temperatures'), tabs('temps'), h('p', {}, 'Measured in the thickest part, away from bone.'),
    K.TEMPS.map(([t, rows]) => [h('h3', {}, t), h('ul', {class: 'list temps'}, rows.map(([n, c, note]) => h('li', {}, h('div', {}, h('span', {}, n), note ? h('span', {class: 'sub'}, note) : null), h('b', {}, c))))]),
    h('h3', {}, 'Good to know'), h('ul', {class: 'todo'}, h('li', {}, 'Take steaks and roasts off about 3 °C early. They keep cooking while they rest.'), h('li', {}, 'Rolled, stuffed, injected or tenderised meat can have germs in the middle, so cook it to 75 °C, not rare.'), h('li', {}, 'For anyone pregnant, elderly, very young or unwell, cook all meat to 75 °C.'), h('li', {}, 'Big cuts often stop rising for hours at around 65 to 75 °C. That is normal.')),
    h('p', {class: 'sub'}, 'Safe temperatures follow New Zealand and US food safety advice. The low and slow ones are for tenderness, and are well past safe.')];

  /* ---------- 7. what can I make ---------- */
  let haveText = '';
  const COMMON = ['Chicken', 'Beef', 'Pork', 'Lamb', 'Mince', 'Brisket', 'Bacon', 'Prawns', 'Onion', 'Garlic', 'Lemon', 'Butter', 'Eggs', 'Honey', 'Soy sauce', 'Paprika', 'Garlic powder', 'Thyme', 'Rosemary', 'Flour'];
  function viewHave() {
    const have = arr(app().have), basics = app().basics !== false, has = t => have.some(x => K.keyOf(x) === K.keyOf(t)), toggle = t => a.setApp({have: has(t) ? have.filter(x => K.keyOf(x) !== K.keyOf(t)) : [...have, t]});
    const box = h('input', {id: 'have-add', placeholder: 'Such as: smoked paprika', 'aria-label': 'Something you have', autocomplete: 'off', enterkeyhint: 'done', value: haveText, oninput: e => { haveText = e.target.value; }, onkeydown: e => { if (e.key === 'Enter') add(); }});
    const add = () => { const t = box.value.split(',').map(x => x.trim()).filter(x => x && !has(x)); haveText = ''; if (t.length) a.setApp({have: [...have, ...t.map(x => x.slice(0, 60))]}); else { box.value = ''; box.focus(); } };
    const hit = have.length ? [...recipes.values()].map(r => [r, K.match(r, have, basics)]).filter(([, m]) => m.got).sort((x, y) => y[1].meat - x[1].meat || x[1].missing.length - y[1].missing.length || y[1].got - x[1].got).slice(0, 25) : [];
    return [h('h2', {}, 'What can I make?'), h('p', {}, 'Tap what you have, or type it in.'), h('div', {class: 'adder'}, box, h('button', {class: 'main', onclick: add}, 'Add')),
      h('div', {class: 'row tags'}, [...have, ...COMMON.filter(t => !has(t))].map(t => h('button', {'aria-pressed': String(has(t)), onclick: () => toggle(t)}, t))),
      h('div', {class: 'row', style: 'margin-top:10px;gap:22px'}, h('button', {class: 'tick', role: 'checkbox', 'aria-checked': String(basics), onclick: () => a.setApp({basics: !basics})}, h('span', {class: 'box', 'aria-hidden': 'true'}, basics ? '\u2713' : ''), h('span', {}, 'I have salt, pepper, oil and sugar')), have.length ? h('button', {class: 'link', onclick: () => a.setApp({have: []})}, 'Start again') : null),
      hit.length ? [h('h3', {}, 'Closest first'), h('ul', {class: 'list', id: 'canmake'}, hit.map(([r, m]) => h('li', {}, h('button', {class: 'item', onclick: () => go(r.id)}, h('b', {}, r.name), h('span', {class: 'sub'}, m.missing.length ? `You need ${m.missing.slice(0, 5).map(i => K.plainName(i.item)).join(', ')}${m.missing.length > 5 ? ` and ${m.missing.length - 5} more` : ''}` : 'You have everything')),
        m.missing.length ? h('button', {class: 'link', style: 'margin-bottom:8px', onclick: async () => { const {k, rk} = a.scaleOf(r); if (await setShop(K.addTo(shop(), m.missing.map(i => K.toBuy(i, Calc.inRub(r, i) ? rk : k)), r.name, id))) say('Added what you need to your shopping list.'); }}, 'Put these on my shopping list') : null)))] : have.length ? h('p', {class: 'late'}, 'Nothing uses those yet. Try adding a meat.') : null];
  }

  /* ---------- 8. backup reminder ---------- */
  const DAY = 24 * 60 * MIN;
  function nudge() {
    if (WEB) return null;
    const last = num(app().backedUp) || 0, now = Date.now(), changed = [...a.mine.values()].some(m => (m.changed || 0) > last && (m.fav || m.cooked || m.want || m.in || arr(m.notes).length || arr(m.log).length || arr(m.snaps).length)) || [...recipes.values()].some(r => (r.typed || r.from) && (my(r.id).changed || 0) > last);
    if (!changed || (last && now - last < 14 * DAY) || (app().snooze || 0) > now) return null;
    return h('section', {class: 'panel', id: 'nudge'}, h('p', {}, h('strong', {}, last ? `Your last backup was ${count(Math.floor((now - last) / DAY), 'day')} ago. ` : 'You have not saved a backup yet. '), 'Your notes, favourites and cooks are only on this phone.'),
      h('div', {class: 'row'}, h('button', {class: 'main', onclick: a.backup}, 'Save a backup'), h('button', {onclick: () => a.setApp({snooze: now + 7 * DAY})}, 'Not now')));
  }

  let cameFrom = '', lastBeforeLog = '', beforeCook = '', was = '';
  const VIEWS = {prices: prices.view, receipt: prices.viewReceipt, timers: viewTimers, shop: viewShop, cooks: viewCooks, meal: viewMeal, week: viewWeek, calendar: viewCalendar, plans: viewPlans, 'meal-add': viewMealAdd, coals: viewCoals, temps: viewTemps, have: viewHave};
  const TOOLS = [['shop', 'Shopping list'], ['meal', 'Plan a meal'], ['week', 'Planner'], ['timers', 'Timers'], ['have', 'What can I make?'], ['cooks', 'My cooks'], ['coals', 'BBQ guides']];
  return {weekLink, glance, photoOf: (pid, name) => pics.img(pid, {alt: `Your ${name}`}), meal, setMeal, timerTap, rearm, TWINS, tabs,
    img: (...x) => pics.img(...x), thumb: r => { const c = coverOf(r); return c ? pics.img(c, {small: true, alt: ''}) : theirs(r).length ? shot(theirs(r)[0], true, '') : null; }, picIds: everyPic, keepPages, newPics, pagesOf, tidyPics, tellBox, queue, sendPics,
    cover: r => { const c = coverOf(r); return c ? h('button', {class: 'cover', id: 'cover', 'aria-label': 'Your photo. Tap to change it.', onclick: () => go('pic-' + c)}, pics.img(c, {alt: `Your ${r.name}`})) : theirs(r).length ? h('button', {class: 'cover', id: 'cover', 'aria-label': 'Photo from someone who made it', onclick: () => go('shot-' + theirs(r)[0])}, shot(theirs(r)[0], false, r.name)) : null; },
    left: id => { if (cooking[id]) cooking[id].told = false; }, TOOLS, nudge, today, upTo, running, shopButton, lastTime, cooksOf, mealLink,
    toBuyCount: () => shop().filter(x => !x.done).length,
    askOld, cookButton: r => a.stepsOf(r, a.chosen(r)).length ? h('button', {class: 'main', id: 'startcook', onclick: () => startCook(r)}, cooking[r.id]?.c === a.chosen(r) && cooking[r.id].n ? 'Carry on cooking' : r.type === 'Rubs' ? 'Make it step by step' : 'Start cooking') : null,
    view(hash) {
      if (hash !== was) { cameFrom = was; if (hash === 'meal-add' && was === 'meal' || /^week-/.test(hash)) mealFind = ''; if (hash !== 'calendar') putting = ''; filling = false; shopping = null; if (!/^(week|calendar)/.test(hash) && !recipes.has(hash)) openDay = ''; if (/^cook-/.test(hash)) beforeCook = was; if (/^log-/.test(hash)) lastBeforeLog = /^cook-/.test(was) ? beforeCook : was; was = hash; editing = removing = ''; sending = null; }
      const m = /^(cook|log)-(.+)$/.exec(hash), r = m && recipes.get(m[2]);
      if (r) return m[1] === 'log' ? viewLog(r) : a.stepsOf(r, a.chosen(r)).length ? viewCook(r) : null;
      const wk = /^week-(\d{4}-\d\d-\d\d)$/.exec(hash); if (wk) return viewWeekAdd(wk[1]);
      const own = /^pic-(p[\w-]+)$/.exec(hash); if (own) return viewPic(own[1]); const all = /^shot-(h[0-9a-f]{24})$/.exec(hash); if (all) return viewShot(all[1]);
      const sent = !Object.hasOwn(VIEWS, hash) && /^meal-([\w-]{20,})$/.exec(hash); if (sent) return viewSent(sent[1]);
      return Object.hasOwn(VIEWS, hash) ? VIEWS[hash]() : null;
    },
    gone(rid) { delete cooking[rid]; keepCooking(); for (const t of timers.filter(t => t.recipe === rid)) cancel(t); timers = timers.filter(t => t.recipe !== rid); keepTimers(); if (meal().items.some(x => x.id === rid)) setMeal({items: meal().items.filter(x => x.id !== rid)}); },
  };
};

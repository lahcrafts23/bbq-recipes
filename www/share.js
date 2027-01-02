// Recipes that everyone with the app or the link can see. New ones go out, other people's come in. An edit is never sent, so it only changes
// this person's own copy. Not used in the Claude page, which cannot reach another website.
window.Sharing = a => {
  'use strict';
  const {h, say, draw, str, arr, count, recipes, my, save, clean, forget, HOME, SITE} = a, KEY = '_share';
  const PIC = /^[hs][0-9a-f]{24}$/, ID = /^(?=.*\d)[a-z][a-z0-9]{7,60}$/, fresh = () => ({id: KEY, key: '', rev: 0, on: [], mine: [], wait: [], hid: [], edited: [], redo: [], owner: false, name: '', pics: [], picRev: 0, blurbs: {}, blurbRev: 0, sent: {}, shy: []});
  let s = fresh(), claimed = true, busy = false, last = 0, trouble = '';
  const has = (k, id) => s[k].includes(id), put = (k, id) => { if (!has(k, id)) s[k] = [...s[k], id]; }, drop = (k, id) => { s[k] = s[k].filter(x => x !== id); };
  const keep = fn => save((r, m, p) => { fn?.(r, m, p); m.put(s); });
  const load = x => { s = {...fresh(), ...x}; if (!s.key) s.key = [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join(''); };
  const link = () => HOME || location.origin;
  async function ask(path, o, wait = 20000) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), wait);
    try { const r = await fetch(HOME + path, {...o, signal: stop.signal}), d = await r.json().catch(() => null); if (!d || !r.ok) throw Object.assign(new Error(d?.error || `status ${r.status}`), {code: d?.error || ''}); return d; } finally { clearTimeout(t); }
  }
  const post = (path, d, wait) => ask(path, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(d)}, wait);
  const NAMED = /^[\p{L}\p{M}\d][\p{L}\p{M}\d .'\u2019&-]{0,29}$/u, nameOf = t => { const n = str(t); return NAMED.test(n) ? n : ''; }, badName = t => str(t) && !nameOf(t) ? 'Use up to 30 letters, with no symbols or links.' : '';
  // Puts the name on everything already shared from this phone as well.
  async function setName(t, all) {
    const was = s.name; s.name = nameOf(t); await keep(); if (!all) return true;
    try { await post('/api/name', {key: s.key, by: s.name}); last = 0; await sync(true); return true; } catch (e) { console.error(e); s.name = was; await keep(); say(e.code === 'slow' ? 'You have changed your name a lot today. Try again tomorrow.' : 'That did not save. Check your internet, then try again.', true); return false; }
  }
  // Someone's notes on a recipe are theirs, so it stays with them even when it has been taken down for everyone.
  const used = id => { const m = my(id); return m.fav || m.cooked || m.want || m.plan || arr(m.notes).length || arr(m.log).length || arr(m.snaps).length; };
  const better = new Set();      // recipes that came down again after the AI's second look
  async function pull() {
    const first = !s.rev, came = [];
    for (let more = true, n = 0; more && n < 100; n++) {
      const d = await ask('/api/recipes?since=' + s.rev), add = [], gone = [], named = []; more = d.more === true; claimed = d.claimed === true;
      for (const x of arr(d.recipes)) {
        if (!ID.test(x?.id)) continue;
        if (x.gone) { drop('on', x.id); drop('wait', x.id); if (recipes.has(x.id) && !has('edited', x.id) && !has('mine', x.id) && !used(x.id)) gone.push(x.id); continue; }
        put('on', x.id); if (has('hid', x.id)) continue;
        if (recipes.has(x.id)) { const was = recipes.get(x.id), by = nameOf(x.recipe?.by); if (x.recipe?.checked && !was.checked && !has('edited', x.id) && !my(x.id).plan && !my(x.id).ask && !Object.keys(my(x.id).own || {}).length) { const r = clean(x.recipe); if (r && r.id === x.id) { named.push(r); better.add(x.id); continue; } } if ((was.by || '') !== by) named.push({...was, by}); continue; }      // only the name of who added it is taken in, never over someone's own changes
        const r = clean(x.recipe); if (r && r.id === x.id) add.push(r);
      }
      s.rev = Number(d.rev) || s.rev; await keep((r, m) => { [...add, ...named].forEach(x => r.put(x)); gone.forEach(id => { r.delete(id); m.delete(id); }); });
      named.forEach(x => recipes.set(x.id, x)); add.forEach(x => { recipes.set(x.id, x); came.push(x.id); }); gone.forEach(forget);
    }
    if (!first && came.length) a.jot('fresh', {...Object.fromEntries(unseen()), ...Object.fromEntries(came.map(id => [id, Date.now()]))});
  }
  // Recipes other people have added since last time, until they are opened or a week has gone by. Not everything on the first visit.
  const WEEK = 7 * 864e5, unseen = () => Object.entries(a.jotted('fresh', {})).filter(([id, at]) => recipes.has(id) && !has('mine', id) && Date.now() - at < WEEK);
  // Someone the recipe book was shared with, not the person whose book it is.
  const guest = () => !!SITE || !s.owner && claimed && s.rev > 0;
  const news = () => unseen().sort((x, y) => y[1] - x[1]).slice(0, 5).map(([id]) => recipes.get(id));
  const seen = id => { const l = unseen(); if (l.some(x => x[0] === id)) a.jot('fresh', Object.fromEntries(l.filter(x => x[0] !== id))); };
  async function push() {
    while (s.wait.length) {
      const ids = s.wait.slice(0, 10), list = ids.map(id => recipes.get(id)).filter(Boolean).map(r => ({...r, by: s.name})); list.forEach(r => recipes.set(r.id, r)); let d = {done: [], refused: []};
      if (list.length) d = await post('/api/recipes', {key: s.key, recipes: list});
      for (const id of ids) { drop('wait', id); if (arr(d.done).includes(id)) { put('mine', id); put('on', id); } }
      await keep(r => list.forEach(x => r.put(x))); if (arr(d.refused).length) say(`${count(d.refused.length, 'recipe')} could not be shared, but you still have ${d.refused.length === 1 ? 'it' : 'them'}.`, true);
    }
  }
  // A recipe this phone shared, checked again by the AI. The site takes that once for each recipe, and only from whoever shared it.
  async function resend() {
    for (const id of [...s.redo]) {
      const r = recipes.get(id); if (has('wait', id)) continue;
      if (r && has('mine', id) && !has('edited', id)) try { await ask('/api/recipes/' + id, {method: 'PUT', headers: {'content-type': 'application/json', 'x-key': s.key}, body: JSON.stringify(r)}); } catch (e) { if (!['gone', 'not yours', 'done', 'bad'].includes(e.code)) throw e; }
      drop('redo', id); await keep();
    }
  }
  async function redo(id) { if (!has('edited', id)) { put('redo', id); await keep(); last = 0; sync(true); } }
  // Photos people chose to share. Only the list is kept here; the pictures load when they are looked at.
  async function pullPics() {
    const was = s.pics.length; let got = false;
    for (let more = true, n = 0; more && n < 20; n++) {
      const d = await ask('/api/photos?since=' + s.picRev); more = d.more === true; const ids = new Set(arr(d.photos).map(x => str(x?.id))); if (!ids.size) break; got = true;
      s.pics = [...s.pics.filter(x => !ids.has(x.id)), ...arr(d.photos).filter(x => PIC.test(x?.id) && !x.gone && ID.test(x.recipe)).map(x => ({id: x.id, recipe: x.recipe, at: Number(x.at) || 0}))]; s.picRev = Number(d.rev) || s.picRev;
    }
    if (got) await keep(); return got || s.pics.length !== was;
  }
  // One line about each recipe, written once by the website. Asked for again shortly when some are still being written.
  let soon = 0, tries = 0;
  async function pullBlurbs() {
    let got = false, left = 0;
    for (let more = true, n = 0; more && n < 20; n++) { const d = await ask('/api/blurbs?since=' + s.blurbRev); more = d.more === true; left = Number(d.left) || 0; for (const x of arr(d.blurbs)) if (ID.test(x?.id) && str(x.text)) { s.blurbs = {...s.blurbs, [x.id]: str(x.text).slice(0, 200)}; got = true; } s.blurbRev = Number(d.rev) || s.blurbRev; }
    if (got) await keep();
    clearTimeout(soon); if (left && tries++ < 4) soon = setTimeout(async () => { try { if (!document.hidden && await pullBlurbs()) a.described?.(); } catch (e) { console.warn(e.message); } }, 15000);
    return got;
  }
  const picsFor = (id, kind = 'h') => s.pics.filter(x => x.recipe === id && x.id[0] === kind && !s.shy.includes(x.id)).sort((x, y) => x.at - y.at).map(x => x.id), picUrl = (id, small) => `${HOME}/api/photos/${id}${small ? '/s' : ''}`;
  const PICWHY = {slow: 'You have shared a lot of photos today. Try again tomorrow.', full: 'There is no room for more photos on this recipe.', gone: 'This recipe is not shared any more, so its photos cannot be.'};
  // pid is this phone's own name for the photo. It is made smaller first, and nothing but the picture goes with it.
  // Gives back true, or a word for why not.
  async function sendPic(recipe, pid, pack, kind = 'h') {
    const sid = kind + [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
    try { const d = await post('/api/photos', {key: s.key, id: sid, recipe, ...pack}, 60000); s.sent = {...s.sent, [pid]: sid}; s.pics = [...s.pics.filter(x => x.id !== sid), {id: sid, recipe, at: Number(d.at) || Date.now()}]; await keep(); return true; }
    catch (e) { console.error(e); say(PICWHY[e.code] || 'The photo is saved on your phone. It will be shared when you have internet.', true); return PICWHY[e.code] ? e.code : 'later'; }
  }
  async function dropPic(sid) {
    try { await ask('/api/photos/' + sid, {method: 'DELETE', headers: {'x-key': s.key}}); } catch (e) { if (e.code !== 'gone') { console.error(e); say('Could not take the photo down. Check your internet, then try again.', true); return false; } }
    s.pics = s.pics.filter(x => x.id !== sid); s.sent = Object.fromEntries(Object.entries(s.sent).filter(x => x[1] !== sid)); await keep(); return true;
  }
  const photos = {of: picsFor, url: picUrl, sent: pid => s.sent[pid] || '', recipe: sid => s.pics.find(x => x.id === sid)?.recipe || '', at: sid => s.pics.find(x => x.id === sid)?.at || 0, mine: sid => Object.values(s.sent).includes(sid), canDrop: sid => s.owner || Object.values(s.sent).includes(sid), send: sendPic, drop: dropPic, async hide(sid) { s.shy = [...s.shy, sid]; await keep(); }};
  const WHY = {slow: 'You have added a lot today, so the rest will be shared tomorrow.', full: 'The shared recipe book is full.'};
  async function sync(force) {
    if (busy || document.hidden || !force && Date.now() - last < 60000) return; busy = true; last = Date.now(); const before = recipes.size, waiting = [...s.wait]; better.clear();
    try { await pull(); await push(); await resend(); trouble = ''; } catch (e) { console.warn(e.message); trouble = WHY[e.code] || 'Could not reach the shared recipes. The app will try again.'; }
    let shots = false; try { shots = await pullPics(); } catch (e) { console.warn(e.message); }
    let lines = false; try { tries = 0; lines = await pullBlurbs(); } catch (e) { console.warn(e.message); }
    if (s.owner) await getMail();
    busy = false; a.synced?.(); const at = location.hash.slice(1), still = !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
    if (still && (at === 'sharing' || waiting.includes(at) || better.has(at) || (shots || lines) && (recipes.has(at) || at.startsWith('s-')) || (lines || recipes.size !== before) && (!at || at === 'recipes' || at.startsWith('meal-') && at !== 'meal-add' || at.startsWith('s-')))) draw();
  }
  // For a new recipe. Sent now, or the next time there is internet.
  async function add(ids) { const l = ids.filter(id => ID.test(id) && !has('on', id)); if (!l.length) return; l.forEach(id => put('wait', id)); await keep(); last = 0; sync(true); }
  async function edited(id) { if (has('on', id)) { put('edited', id); await keep(); } }
  // The shared recipe as it was put up, or null.
  const look = async id => { if (!has('edited', id)) return null; try { return clean((await ask('/api/recipes/' + id)).recipe); } catch (e) { console.warn(e.message); return null; } };
  async function original(id) {
    try { const r = clean((await ask('/api/recipes/' + id)).recipe); if (!r || r.id !== id) throw new Error('not readable'); drop('edited', id); await keep((t, m) => { t.put(r); m.put({...my(id), plan: null, ask: null, own: {}, changed: Date.now()}); }); await a.replaced(r); say('This is the original again.'); }
    catch (e) { console.error(e); say(e.code === 'gone' ? 'The original has been taken down, so only your copy is left.' : 'Could not get the original. Check your internet, then try again.', true); }
  }
  async function takeDown(id) { try { await ask('/api/recipes/' + id, {method: 'DELETE', headers: {'x-key': s.key}}); } catch (e) { if (e.code !== 'gone') { console.error(e); say('Could not take it down. Check your internet, then try again.', true); return false; } } drop('on', id); return true; }
  async function hide(id) { const was = ['wait', 'edited'].filter(k => has(k, id)); put('hid', id); for (const k of ['wait', 'edited']) drop(k, id); await keep(); return async () => { drop('hid', id); was.forEach(k => put(k, id)); await keep(); }; }
  const spare = () => [...recipes.keys()].filter(id => ID.test(id) && !has('on', id) && !has('wait', id));
  // The line about sharing near the bottom of a recipe.
  const about = r => has('edited', r.id) ? h('p', {class: 'sub', id: 'shared', style: 'margin-top:14px'}, 'You have changed your copy. Everyone else still sees the original.', h('button', {class: 'link', style: 'display:block', onclick: () => original(r.id)}, 'Go back to the original'))
    : has('on', r.id) ? h('p', {class: 'sub', id: 'shared', style: 'margin-top:14px'}, 'Everyone can see this recipe. If you edit it, only your copy changes.')
    : has('wait', r.id) ? h('p', {class: 'sub', id: 'shared', style: 'margin-top:14px'}, 'This will be shared when you have internet.')
    : ID.test(r.id) ? h('p', {class: 'sub', id: 'shared', style: 'margin-top:14px'}, 'Only you can see this recipe.', h('button', {class: 'link', style: 'display:block', onclick: async () => { await add([r.id]); draw(); }}, 'Share it with everyone')) : null;
  async function claim() { try { s.owner = (await post('/api/claim', {key: s.key})).owner === true; claimed = true; await keep(); say(s.owner ? 'Done. You can now take down any recipe.' : 'Someone else has already done this.', !s.owner); draw(); } catch (e) { console.error(e); say('Could not reach the shared recipes. Check your internet, then try again.', true); } }
  // The owner code is this phone's key. Typed into another phone, it makes that one the owner too.
  let code = '', showing = false, naming = null;
  async function useCode() {
    const k = code.toLowerCase().replace(/[^0-9a-f]/g, ''); if (k.length !== 48) { say('That is not an owner code. Copy all of it, then try again.', true); return; }
    let ok; try { ok = (await post('/api/claim', {key: k})).owner === true; } catch (e) { console.error(e); say('Could not reach the shared recipes. Check your internet, then try again.', true); return; }
    if (!ok) { say('That code is not the owner\u2019s. Check it, then try again.', true); return; }
    s.key = k; s.owner = true; claimed = true; code = ''; await keep(); say('Done. This phone is the owner now.'); draw();
  }
  const pairs = k => k.match(/.{4}/g).join(' ');
  const ownerCode = () => SITE ? null : s.owner ? h('section', {class: 'panel', id: 'ownercode'}, h('h3', {}, 'Changing phones?'), h('p', {}, 'Your owner code makes a new phone the owner. Keep it somewhere safe, because the backup does not include it.'),
      showing ? [h('p', {id: 'code', style: 'overflow-wrap:anywhere;user-select:text;-webkit-user-select:text'}, pairs(s.key)), h('p', {}, 'Do not send this to friends. Anyone with it can take down recipes.'), h('div', {class: 'row'}, h('button', {class: 'main', onclick: () => a.shareText('What\u2019s Cooking owner code', `What\u2019s Cooking owner code (keep private): ${pairs(s.key)}`)}, 'Save the code'), h('button', {onclick: () => { showing = false; draw(); }}, 'Hide it'))]
        : h('button', {onclick: () => { showing = true; draw(); }}, 'Show my owner code'))
    : claimed ? h('details', {id: 'usecode'}, h('summary', {}, 'I have an owner code'), h('label', {for: 'codebox'}, 'Owner code'), h('input', {id: 'codebox', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', value: code, oninput: e => { code = e.target.value.replace(/^.*:/, ''); }}), h('button', {class: 'main', onclick: useCode}, 'Make this phone the owner')) : null;
  // Each phone does its own search, which is free and needs no account. Only the part of each page with the recipe in it is sent on, for the AI to choose from.
  const SOCIAL = ['instagram.com', 'facebook.com', 'tiktok.com', 'pinterest.com', 'x.com', 'threads.net'];
  const recipePart = t => { let at = -1, best = 2; for (const m of [...t.matchAll(/ingredients/gi)].slice(0, 30)) { const n = (t.slice(m.index, m.index + 700).match(/\d|[\u00bc\u00bd\u00be\u2153\u2154]/g) || []).length; if (n > best) { best = n; at = m.index; } } return at < 0 ? '' : t.slice(Math.max(0, at - 250), at + 5000); };
  async function search(words) {
    const t = words.replace(/https?:\/\/\S+/g, ' ').replace(/[#@_]|\p{Extended_Pictographic}/gu, ' ').replace(/\s+/g, ' ').trim(), stop = new AbortController(), wait = setTimeout(() => stop.abort(), 20000);
    try {
      const r = await fetch('https://api.tavily.com/search', {method: 'POST', signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer', headers: {'content-type': 'application/json', 'x-tavily-access-mode': 'keyless'}, body: JSON.stringify({query: ((/recipe/i.test(t) ? '' : 'recipe ') + t).slice(0, 380), max_results: 6, search_depth: 'basic', include_raw_content: 'text', exclude_domains: SOCIAL})});
      if (!r.ok) throw new Error('search ' + r.status); return ((await r.json()).results || []).map(x => ({url: str(x.url), title: str(x.title).slice(0, 150), content: recipePart(str(x.raw_content || x.content))})).filter(x => x.content).slice(0, 4);
    } catch (e) { console.warn(e.message); return undefined; } finally { clearTimeout(wait); }
  }
  const find = async words => post('/api/find', {words: words.slice(0, 4000), pages: await search(words)}, 100000);
  // The owner's free key for the recipe search. It goes to the website once, and nobody can read it back.
  let token = '', tokenBusy = false;
  async function useToken() {
    const t = /tvly-[\w-]+/.exec(token)?.[0]; if (!t) { say('Paste the key first. It starts with tvly-', true); document.getElementById('searchkey')?.focus(); return; }
    tokenBusy = true; draw(); try { await ask('/api/search', {method: 'POST', headers: {'content-type': 'application/json', 'x-key': s.key}, body: JSON.stringify({token: t})}, 30000); s.finder = true; token = ''; await keep(); say('Saved. Searches use your key when they need to.'); }
    catch (e) { console.error(e); say(e.code === 'refused' ? 'Tavily did not accept that key. Copy it again and paste the whole thing.' : 'That did not save. Check your internet, then try again.', true); } tokenBusy = false; draw(); document.getElementById('finder')?.setAttribute('open', '');
  }
  const finder = () => h('details', {id: 'finder'}, h('summary', {}, s.finder ? 'Recipe search key: added' : 'Recipe search key'), h('div', {}, h('p', {}, 'You do not need this unless searches keep saying they are busy. A free key from Tavily gives everyone 1,000 more searches a month, with no card needed.'),
    h('ol', {class: 'todo'}, h('li', {}, h('a', {href: 'https://app.tavily.com', target: '_blank', rel: 'noopener noreferrer'}, 'Open Tavily'), ' and sign up.'), h('li', {}, 'Copy the key it shows you. It starts with tvly-'), h('li', {}, 'Paste it here and tap Save the key.')),
    h('label', {for: 'searchkey'}, 'Your key'), h('input', {id: 'searchkey', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', value: token, oninput: e => { token = e.target.value; }}), h('button', {class: 'main', id: 'savekey', disabled: tokenBusy, style: 'margin-top:10px', onclick: useToken}, tokenBusy ? 'Checking it\u2026' : 'Save the key')));
  function view() {
    const extra = spare();
    return [h('h2', {}, 'Sharing'), h('p', {}, 'New recipes go to everyone who has the app or the link. If someone edits a recipe, only their own copy changes. Notes, favourites and cooks are never shared. Photos you add to a shared recipe are shared too.'), trouble ? h('p', {class: 'panel', role: 'status'}, trouble) : null,
      h('h3', {}, 'Send it to a friend'), h('p', {style: 'overflow-wrap:anywhere;user-select:text;-webkit-user-select:text'}, link()), h('button', {class: 'main', id: 'sharelink', onclick: () => a.shareText('What\u2019s Cooking', link())}, SITE ? 'Copy the link' : 'Send the link'), h('p', {class: 'sub'}, 'Anyone with the link can see the recipes and add their own.'),
      !claimed && !SITE ? h('section', {class: 'panel', id: 'claim'}, h('p', {}, 'Is this your recipe book? Make this phone the owner, so you can take down any recipe. Only one phone can be.'), h('button', {class: 'main', onclick: claim}, 'Make this phone the owner')) : s.owner ? h('p', {class: 'sub'}, 'This phone is the owner, so you can take down any recipe.') : null, ownerCode(), s.owner ? finder() : null,
      h('h3', {}, 'Your name'), h('p', {}, 'It shows on the recipes you add, so people know who they came from. Everyone with the link can see it, so a first name is best. You can leave it empty.'), h('div', {class: 'adder'}, a.hint(h('input', {id: 'myname', 'aria-label': 'Your name', maxlength: 30, autocomplete: 'given-name', placeholder: 'Such as Sam', value: naming ?? s.name, oninput: e => { naming = e.target.value; }}), badName), h('button', {class: 'main', id: 'savename', onclick: async () => { const t = naming ?? s.name; if (badName(t)) { say(badName(t), true); return; } if (await setName(t, true)) { naming = null; draw(); say(s.name ? `Saved. Your recipes now say they were added by ${s.name}.` : 'Your name is off your recipes.'); } }}, 'Save')),
      s.wait.length ? h('p', {role: 'status'}, `${count(s.wait.length, 'recipe')} waiting to be shared.`) : null,
      extra.length ? [h('h3', {}, 'Not shared yet'), h('p', {}, `${count(extra.length, 'recipe')} can only be seen by you.`), h('button', {id: 'shareall', onclick: async () => { await add(extra); draw(); }}, extra.length === 1 ? 'Share it' : `Share all ${extra.length}`)] : null,
      s.hid.length ? [h('h3', {}, 'Recipes you deleted'), h('button', {onclick: async () => { s.hid = []; s.rev = 0; await keep(); say('Getting them back\u2026'); await sync(true); draw(); }}, `Bring back ${count(s.hid.length, 'shared recipe')}`)] : null];
  }
  // The page behind a link, fetched by the shared website because a browser may not read other sites. Three million letters is plenty.
  async function page({url}) {
    const r = await fetch('api/page', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({url}), signal: AbortSignal.timeout(20000)});
    if (!r.ok) throw Object.assign(new Error('page ' + r.status), {code: r.status === 429 ? 'slow' : 'page'});
    const read = r.body.getReader(), to = new TextDecoder(); let t = '';
    for (;;) { const {done, value} = await read.read(); if (done) break; t += to.decode(value, {stream: true}); if (t.length > 3e6) { await read.cancel(); break; } }
    return {status: Number(r.headers.get('x-page-status')) || 200, url: r.headers.get('x-page-url') || url, body: t};
  }
  // Problems people sent in, for the owner only. New ones since the page was last looked at are counted in the menu.
  let sentIn = null, readFail = false; const mail = () => s.owner ? {headers: {'x-key': s.key}} : null;
  async function getMail() { if (!s.owner) return; try { sentIn = arr((await ask('/api/report', mail())).reports); readFail = false; } catch (e) { console.warn(e.message); readFail = true; } }
  const newMail = () => s.owner && sentIn ? sentIn.filter(x => x.at > a.jotted('mailseen', 0)).length : 0;
  let asking = false;
  function viewMail() {
    if (!s.owner) return [h('h2', {}, 'Problem reports'), h('p', {}, 'Only the owner of the recipe book can read these.')];
    if (!asking && (!sentIn || Date.now() - asked > 20000)) { asking = true; getMail().then(() => { asking = false; asked = Date.now(); if (location.hash === '#reports') draw(); }); }
    const was = opened ??= a.jotted('mailseen', 0); if (sentIn?.length) a.jot('mailseen', Math.max(a.jotted('mailseen', 0), ...sentIn.map(x => x.at)));
    const part = (kind, title, sub) => { const l = (sentIn || []).filter(x => x.kind === kind); return l.length ? [h('h3', {}, `${title} (${l.length})`), h('p', {class: 'sub'}, sub), l.map(x => h('section', {class: 'panel report'}, h('p', {class: 'sub'}, `${x.at > was ? 'New. ' : ''}${new Date(x.at).toLocaleString('en-NZ', {day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'})}${x.n > 1 ? `, happened ${x.n} times` : ''}`), h('p', {style: 'white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text'}, str(x.body)),
      h('div', {class: 'row'}, h('button', {onclick: () => a.shareText('A problem with What\u2019s Cooking', str(x.body))}, SITE ? 'Copy it' : 'Send it on'), h('button', {class: 'link', onclick: async () => { try { await ask('/api/report/' + x.id, {method: 'DELETE', ...mail()}); sentIn = sentIn.filter(y => y !== x); draw(); say('Deleted.'); } catch (e) { console.error(e); say('That did not delete. Check your internet, then try again.', true); } }}, 'Delete'))))] : null; };
    return [h('h2', {}, 'Problem reports'), h('p', {}, 'What people using the app or website have sent you. Only you can see these.'),
      readFail ? h('p', {class: 'panel', role: 'status'}, 'Could not get the reports. Check your internet, then open this page again.') : !sentIn ? h('p', {role: 'status'}, 'Getting them\u2026') : !sentIn.length ? h('p', {class: 'late', id: 'nomail'}, 'Nothing has been reported. When someone sends a problem from Settings, it shows here.') : null,
      part('note', 'From people', 'Nobody\u2019s name is added, so you only know who it was if they said.'), part('crash', 'Crashes', 'The app sends these by itself when something breaks. Send one to Claude to get it fixed.')];
  }
  let asked = 0, opened = null; addEventListener('hashchange', () => { if (location.hash !== '#reports') opened = null; });
  return {KEY, blurb: id => s.blurbs[id] || '', changed: id => has('edited', id), redo, find, name: () => s.name, setName, badName, nameOf, viewMail, newMail, getMail, report: (text, crash) => post('/api/report', {text, crash: !!crash}), guest, link, look, photos, page, prices: () => ask('/api/prices'), sendPrices: l => post('/api/prices', {key: s.key, prices: l}), receipt: async parts => str((await ask('/api/receipt', {method: 'POST', headers: {'content-type': 'text/plain'}, body: parts}, 90000)).text), pile: async t => str((await ask('/api/read?pile=1', {method: 'POST', headers: {'content-type': 'text/plain'}, body: t}, 90000)).text), read: async parts => str((await ask('/api/read', {method: 'POST', headers: {'content-type': 'text/plain'}, body: parts}, 90000)).text), hear: async sound => str((await ask('/api/hear', {method: 'POST', headers: {'content-type': 'text/plain'}, body: sound}, 60000)).text), work: async (text, light) => str((await post('/api/change', light ? {text, light: true} : {text}, 150000)).text).replace(/\u2011/g, '-').replace(/\u202f/g, ' '), changed: id => has('edited', id), hidden: id => has('hid', id), canShare: id => ID.test(id), news, seen, load, start: () => { sync(true); document.addEventListener('visibilitychange', () => sync()); addEventListener('online', () => sync(true)); setInterval(() => sync(), 5 * 60000); }, add, edited, hide, takeDown, about, view,
    isOwner: () => s.owner, waiting: id => has('wait', id), shared: id => has('on', id), canTakeDown: id => has('on', id) && (s.owner || has('mine', id)), isMine: id => has('mine', id) || has('wait', id) || has('edited', id) || !has('on', id)};
};

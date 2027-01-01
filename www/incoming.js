// Things shared to the app from Facebook, Instagram, a browser or the gallery. Words are sorted into a recipe, a link has its
// public page read for a recipe or a caption, and pictures and videos go to "Add from photos".
window.Incoming = a => {
  'use strict';
  const {h, plug, draw, say, str, arr, Sorter, Calc} = a;
  let now = null, run = 0;      // {url, busy, words, title}
  const plain = t => { const d = new DOMParser().parseFromString(String(t ?? '').replace(/<\/(p|li|div)>|<br\s*\/?>/gi, '\n'), 'text/html'); return (d.body.textContent || '').replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n */g, '\n').trim(); };
  const unquote = t => { try { return JSON.parse(`"${t}"`); } catch { return ''; } };
  const urlIn = t => /https?:\/\/[^\s<>"]+/i.exec(t)?.[0].replace(/[).,;!?]+$/, '') || '';
  const host = u => { try { return new URL(u).hostname.replace(/^(www|m|mobile|web|l)\./, ''); } catch { return ''; } };
  const on = (u, ...names) => names.some(n => host(u) === n || host(u).endsWith('.' + n));
  // The address without the parts that say who shared it.
  function tidyLink(u) {
    try {
      const x = new URL(u); if (x.protocol === 'http:') x.protocol = 'https:'; if (x.protocol !== 'https:') return '';
      for (const k of [...x.searchParams.keys()]) if (/^(utm_|ig|fbclid|mibextid|si$|_r$|_t$|share_|sender_|rdid|feature$|gclid)/i.test(k)) x.searchParams.delete(k);
      x.hash = ''; return x.href.length > 500 ? '' : x.href;
    } catch { return ''; }
  }
  const good = text => { if (!str(text)) return 0; const x = Sorter.sort(text), n = Calc.ingredients(x.ing).length, m = Calc.lines(x.steps).length; return n >= 2 && m ? 2 : n >= 3 ? 1 : 0; };

  // Everything said in a video, copied from somewhere else: hundreds of words with times beside them, or that sound like someone talking.
  const TALK = /\b(?:i|i[’']m|i[’']ve|i[’']ll|we[’']re|we[’']ve|gonna|going to|yeah|okay|ok|um|uh|guys|you know|kind of|sort of|that[’']s|there[’']s|let[’']s|really|actually|basically)\b/gi;
  const isTalk = t => { t = str(t); const n = t.split(/\s+/).length; return n > 300 && ((t.match(/^\s*[\[(]?\d{1,2}:\d{2}/gm) || []).length > 5 || (t.match(TALK) || []).length > n * .03 && (t.match(/^\W*\d[\d.,\/]*\s*(?:g|kg|ml|l|tsp|tbsp|cups?)\b/gim) || []).length < 4); };
  const said = t => a.photos.take([], 'Said in the video: ' + str(t).replace(/^\s*[\[(]?\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d+)?(?:\s*(?:-->|-)\s*\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d+)?)?[\])]?\s*/gm, '').replace(/\s+/g, ' ').trim(), true);
  // A caption often opens with the name of the dish and then some chat: "Smoky beef ribs 🔥 You need these!"
  const nameFrom = t => {
    const first = str(t).split('\n').map(str).find(l => /[a-z]{3}/i.test(l)) || '', n = first.split(/[.!?|:#@]|\p{Extended_Pictographic}|\s[-\u2013\u2014]\s/u).map(x => x.replace(/[^\p{L}\p{N})]+$/u, '').replace(/^\s*how to make (?:the |a |an |my )?/i, '').trim()).find(x => /[a-z]{3}/i.test(x)) || '';
    return n.length <= 60 && !/^(ingredients?|method|directions|instructions|steps|serves|\d)/i.test(n) ? n : '';
  };

  /* ---------- a web page ---------- */
  const time = t => { const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i.exec(str(t)); return m ? (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };
  const list = x => Array.isArray(x) ? x : x == null ? [] : [x];
  function recipeNode(x, deep = 0) {
    if (!x || typeof x !== 'object' || deep > 6) return null;
    if (Array.isArray(x)) { for (const y of x) { const r = recipeNode(y, deep + 1); if (r) return r; } return null; }
    if (list(x['@type']).includes('Recipe') && list(x.recipeIngredient || x.ingredients).length) return x;
    return recipeNode(x['@graph'], deep + 1) || recipeNode(x.mainEntity, deep + 1) || recipeNode(x.itemListElement, deep + 1) || recipeNode(x.item, deep + 1);
  }
  const steps = x => typeof x === 'string' ? plain(x).split('\n').filter(Boolean) : Array.isArray(x) ? x.flatMap(steps) : !x || typeof x !== 'object' ? []
    : x.itemListElement ? [...(str(x.name) && list(x['@type']).includes('HowToSection') ? [plain(x.name).replace(/:?$/, ':')] : []), ...steps(x.itemListElement)] : steps(x.text || x.name || '');
  function written(doc) {
    for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
      let r = null; try { r = recipeNode(JSON.parse(s.textContent.replace(/[\u0000-\u001f]+/g, ' '))); } catch {}
      if (!r) continue;
      const prep = time(r.prepTime), cook = time(r.cookTime), feeds = /\d+/.exec(String(list(r.recipeYield)[0] ?? ''))?.[0];
      return [plain(r.name), '', feeds && `Serves ${feeds}`, prep && `Prep time: ${prep} min`, cook && `Cook time: ${cook} min`, '', 'Ingredients', ...list(r.recipeIngredient || r.ingredients).map(i => plain(i).replace(/\n/g, ' ')), '', 'Method', ...steps(r.recipeInstructions)].filter(x => x !== null && x !== undefined && x !== 0 && x !== false).join('\n');
    }
    return '';
  }
  // Captions as these sites wrap them: 12 likes, 3 comments - someone on May 1, 2026: "The caption"
  const unwrap = t => { const m = /^[^"\u201c]{0,200}(?:on (?:Instagram|TikTok|Facebook)|likes?,|comments?|\d{4})[^"\u201c]{0,120}:\s*["\u201c]([\s\S]+?)["\u201d]?\.?\s*$/i.exec(t); return (m ? m[1] : t).trim(); };
  // The page also carries captions of other posts, so the long version only counts when it opens with the same words as this post's own.
  const start20 = t => str(t).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '').slice(0, 24);
  function captions(body, doc) {
    const own = [], meta = n => doc.querySelector(`meta[property="${n}"],meta[name="${n}"]`)?.getAttribute('content') || '';
    const box = doc.querySelector('.Caption'); if (box) { box.querySelectorAll('.CaptionUsername,.CaptionComments').forEach(x => x.remove()); own.push(plain(box.innerHTML)); }
    for (const n of ['og:description', 'twitter:description', 'description', 'og:title']) if (meta(n)) own.push(unwrap(meta(n)).replace(/^[\d.,]+[KM]? (?:views|reactions|likes)[^|]{0,60}\|\s*/i, '').replace(/\s\|\s[^|\n]{1,60}$/, ''));
    const mine = own.map(str).filter(Boolean), keys = mine.map(start20).filter(k => k.length >= 8), long = [];
    for (const re of [/"text":"((?:[^"\\]|\\.){40,})"/g, /"shortDescription":"((?:[^"\\]|\\.)*)"/g, /"desc":"((?:[^"\\]|\\.)*)"/g])
      for (const m of [...body.matchAll(re)].slice(0, 400)) { const t = unquote(m[1]), k = start20(t); if (keys.some(x => k && (k.startsWith(x) || x.startsWith(k) && k.length >= 8))) long.push(str(t)); }
    return [...mine, ...long.sort((x, y) => y.length - x.length).slice(0, 3)];
  }
  function read(body) {
    if (/^\s*\{/.test(body)) { try { return {full: '', texts: [str(JSON.parse(body).title)].filter(Boolean)}; } catch { return {full: '', texts: []}; } }
    const doc = new DOMParser().parseFromString(body, 'text/html');
    return {full: written(doc), texts: captions(body, doc), who: /^(.{2,60}?)\s+on (?:Instagram|TikTok|Facebook)\b/i.exec(doc.querySelector('meta[property="og:title"]')?.getAttribute('content') || '')?.[1] || ''};
  }
  const code = u => on(u, 'instagram.com') ? /\/(?:reels?|p|tv)\/([\w-]{5,40})/.exec(u)?.[1] : '';
  const more = u => code(u) ? [`https://www.instagram.com/reel/${code(u)}/embed/captioned/`, `https://www.instagram.com/p/${code(u)}/`] : on(u, 'tiktok.com') && /\/video\/\d+/.test(u) ? ['https://www.tiktok.com/oembed?url=' + encodeURIComponent(u.split('?')[0])] : [];
  // The best words found: a written recipe first, then the longest caption. "real" is where the link ended up.
  async function look(url) {
    const seen = new Set(), queue = [...more(url), url]; let best = '', who = '', real = url, reached = false, slow = false;
    for (let n = 0; queue.length && n < 5; n++) {
      const u = queue.shift(); if (seen.has(u)) { n--; continue; } seen.add(u);
      let p; try { p = await (a.page() || (o => plug().ShareIn.page(o)))({url: u}); } catch (e) { console.warn(e?.message); if (e?.code === 'slow') slow = true; continue; }
      reached = true;
      if (u === url && !/\/(accounts\/)?login/.test(p.url) && p.status < 400) { real = p.url; queue.unshift(...more(p.url)); }
      if (p.status >= 400) continue;
      const {full, texts, who: by} = read(str(p.body)); who = who || str(by); if (good(full)) return {text: full, real, reached};
      for (const t of texts) if (!best || good(t) > good(best) || t.length > best.length && start20(t) === start20(best)) best = t;
      if (good(best) === 2) break;
    }
    return {text: best, who, real, reached, slow};
  }

  async function open(url, words, title) {
    const me = ++run; now = {url, words, title, busy: true}; show();
    let got = {text: '', real: url, reached: false}; try { got = await look(url); } catch (e) { console.error(e); }
    if (me !== run) return;
    const here = location.hash === '#incoming';
    if (good(got.text)) { const link = tidyLink(got.real); now = null; if (here) a.put(got.text, link, true); else { now = {url, ready: got.text, link}; } return; }
    // No recipe in it. What it does say is enough to look for the same one elsewhere, without being asked.
    const told = [str(words), got.text].map(str).filter(t => !EMPTY.test(t)).join('\n'), x = {url, words, title, reached: got.reached, slow: got.slow, text: told};
    if ((told.match(/\p{L}/gu) || []).length >= 12 && a.find()) return track([told, got.who && `Posted by ${got.who}`].filter(Boolean).join('\n'), x);
    now = {...x, busy: false}; if (here) draw(true);
  }
  const EMPTY = /^(?:(?:log ?in|sign up|instagram|facebook|tiktok)\b[^\n]{0,60}|)$/i;
  const WHY = {slow: 'You have looked up a lot of recipes today. Try again tomorrow, or paste in the whole recipe.', spent: 'The free searching for today is used up. It starts again at about 1 pm.', none: 'Nothing matched those words. Say what the dish is, or who cooked it.', other: 'The search did not work this time. Check your internet, then tap Find the recipe again.'};
  // The shared website searches for it, and an AI there copies out the page that fits, or writes one from the words.
  async function track(words, x) {
    const me = ++run; now = {...x, busy: true, hunt: true}; say(''); show();
    let got; try { got = await a.find()(words); } catch (e) { console.warn(e?.code || e?.message); if (me !== run) return; now = {...x, text: x.draft ?? x.text, draft: x.draft ?? x.text, busy: false, fail: WHY[e?.code] ? e.code : 'other'}; if (location.hash === '#incoming') draw(true); return; }
    if (me !== run) return; const link = got.url && tidyLink(got.url) || tidyLink(x.url), f = {how: got.how, busy: got.searched === false, host: got.url ? host(got.url) : ''}, text = str(got.text) + (got.how === 'made' ? `\n${(str(got.text).match(/^\s*\d+[.)] /gm) || []).length + 1}. Note: An AI wrote this recipe from the words under a post, so its amounts and times are a guess.` : '');
    now = null; if (location.hash === '#incoming') a.put(text, link, true, f); else now = {url: x.url, ready: text, link, found: f};
  }
  const show = () => { if (location.hash === '#incoming') draw(true); else location.hash = 'incoming'; };
  async function files(x) {
    const out = []; for (const f of arr(x.files)) try { const b = await (await fetch(window.Capacitor.convertFileSrc(f.path))).blob(); out.push(new File([b], f.name, {type: f.type || b.type})); } catch (e) { console.error(e); x.missed++; }
    return out;
  }
  async function take() {
    let x; try { x = await plug()?.ShareIn?.take(); } catch (e) { console.error(e); return; }
    // A shortcut on the app's icon
    if (['add', 'shop', 'timers', 's-fav'].includes(x?.page)) { document.getElementById('drawer')?.close?.(); location.hash = x.page; return; }
    if (!x || !str(x.text) && !arr(x.files).length && !x.missed && !x.talk) return;
    document.getElementById('drawer')?.close?.();
    if (x.talk) { a.long.begin(x.talk); return; }
    const text = str(x.text), url = urlIn(text), words = text.replace(url, ' ').trim();
    if (arr(x.files).length || x.missed) {
      const f = await files(x), missed = x.missed ? `${x.missed === 1 ? 'One file' : x.missed + ' files'} could not be brought in. It has to be a photo or a video.` : '';
      if (f.length) { await a.photos.take(f, words); if (missed) say(missed, true); } else say(missed, true);
      return;
    }
    if (isTalk(words)) return said(words);
    if (good(words) === 2 || !url) return a.put(words, tidyLink(url));
    await open(url, words, str(x.title));
  }
  function view() {
    const name = now && (on(now.url, 'instagram.com') ? 'Instagram' : on(now.url, 'facebook.com', 'fb.watch', 'fb.com') ? 'Facebook' : on(now.url, 'tiktok.com') ? 'TikTok' : ''), done = () => { run++; now = null; location.replace('#recipes'); };
    if (!now && !plug()) return [h('h2', {}, 'Add a recipe from a link'), h('p', {}, 'Copy the link of a post or a recipe page, then paste it into Add a recipe.'), h('button', {class: 'main', onclick: () => { location.hash = 'add'; }}, 'Add a recipe')];
    if (!now) return [h('h2', {}, 'Share a recipe to the app'), h('p', {}, 'In Facebook, Instagram or your browser, tap Share and choose What\u2019s Cooking. If it is not there, tap More or Share to first.'), h('p', {}, 'You can also share screenshots or a video from your gallery.'), h('button', {onclick: () => { location.hash = 'add'; }}, 'Add a recipe')];
    if (now.ready) return [h('h2', {}, 'Found a recipe'), h('button', {class: 'main', onclick: () => { const x = now; now = null; a.put(x.ready, x.link, true, x.found); }}, 'Check it')];
    if (now.busy) return [h('h2', {}, 'Looking for the recipe'), h('p', {role: 'status', id: 'reading'}, now.hunt ? 'The recipe was not in the post, so the app is searching the web for it. This can take up to a minute.' : `Reading ${host(now.url) || 'the page'}\u2026`), h('button', {class: 'link', onclick: done}, 'Stop')];
    const web = !plug(), box = () => str(now.draft ?? now.text ?? ''), use = () => { const t = box(); if (!t) { ask(); return; } const link = tidyLink(now.url); now = null; if (!web && isTalk(t)) said(t); else a.put(t, link, true); };
    const ask = () => { say('Type what the dish is first. Who cooked it helps too.', true); document.getElementById('inwords')?.focus(); };
    const why = WHY[now.fail] || (now.slow ? 'That is a lot of links for one day. You can still find the recipe by name below.' : !now.reached ? 'That page would not open. You can still find the recipe by name below.' : `${name ? `${name} did not show` : 'The page did not have'} enough to go on. Say what the dish is and the app will look for it.`);
    return [h('h2', {}, now.fail ? 'The recipe was not found yet' : 'What is the dish?'), h('p', {id: 'whynot'}, why),
      h('label', {class: 'field'}, h('span', {}, 'The dish, and who cooked it if you know'), h('textarea', {id: 'inwords', rows: box().length > 120 ? 6 : 3, placeholder: 'Such as: pickle brined fried chicken with ranch', value: box(), oninput: e => { now.draft = e.target.value; }})),
      h('button', {class: 'main', id: 'trackit', style: 'width:100%', onclick: () => { const t = box(); if ((t.match(/\p{L}/gu) || []).length < 4) return ask(); if (good(t) === 2 || !web && isTalk(t) || !a.find()) return use(); track(t, now); }}, 'Find the recipe'), h('p', {class: 'sub', style: 'margin-top:8px'}, 'If you can, paste in all the words under the post. The more it has, the better the match.'),
      h('details', {id: 'otherway'}, h('summary', {}, 'Other ways'), h('div', {}, h('ul', {class: 'todo'},
        web ? null : h('li', {}, 'If the recipe is in the words under it: open them out in full, take screenshots, then share those to What\u2019s Cooking.'),
        web ? null : h('li', {}, 'If it is only in the video: record your screen with the sound on while it plays, then share that video to What\u2019s Cooking.'),
        h('li', {}, 'If you have the whole recipe in words, paste it in the box above.')),
        h('div', {class: 'row'}, h('button', {id: 'inuse', onclick: use}, 'Just sort those words out'), h('button', {onclick: () => open(now.url, now.words, now.title)}, 'Try the link again'),
          web ? null : h('button', {onclick: () => { location.hash = 'photos'; }}, 'Pick screenshots or a video'),
          web ? null : h('button', {id: 'askclaude', onclick: () => { const t = box(); if (!t) return ask(); a.photos.find(`The link: ${tidyLink(now.url) || now.url}\nThe words with it: ${t}`); }}, 'Ask Claude instead'),
          web ? null : h('button', {id: 'copylink', onclick: async () => { try { await plug().Clipboard.write({string: tidyLink(now.url) || now.url}); say('Link copied.'); } catch { say('Could not copy the link. Hold your finger on it to copy it instead.', true); } }}, 'Copy the link')))),
      h('button', {class: 'link', onclick: done}, 'Leave it')];
  }
  // Just a link in the box, or a link with a few words around it: the page behind it is read.
  const linkOnly = t => { const u = urlIn(t); return !!u && (!!a.page() || !!plug()?.ShareIn?.page) && t.replace(u, '').trim().length < 200 && !good(t.replace(u, '')) ? u : ''; };
  const openLink = t => { const u = linkOnly(t); return open(u, t.replace(u, ' ').trim(), ''); };
  function start() { const p = plug()?.ShareIn; if (!p) return; p.addListener?.('shared', () => { take(); }); take(); }
  return {start, linkOnly, openLink, isTalk, said, view, host, nameFrom, tidyLink, look, good, hunt: t => track(t, {url: '', words: '', reached: true, text: t})};
};

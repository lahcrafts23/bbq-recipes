// Recipes from photos and videos. The pictures go to the Claude app through the phone's share screen, and Claude's reply
// is pasted back here. A video is turned into still pictures first, as Claude cannot watch one.
window.Photos = a => {
  'use strict';
  const {h, say, draw, plug, num, str, arr, count, Calc, TYPES} = a, MOST = 18, SHEET = 4;
  let shots = [], busy = '', notes = '', stage = '', found = null, stopped = 0;       // shots: {id, name, urls: [jpeg data], video}
  try { ({stage = '', notes = '', found = null} = JSON.parse(localStorage.photoAsk || '{}')); } catch {}
  const keep = () => { try { localStorage.photoAsk = JSON.stringify({stage, notes, found}); } catch {} };
  const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const pictures = () => shots.reduce((n, s) => n + s.urls.length, 0);
  const canvas = (w, t) => Object.assign(document.createElement('canvas'), {width: Math.round(w), height: Math.round(t)});
  const pause = () => new Promise(ok => setTimeout(ok));

  async function photo(file) {
    const im = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = canvas(im.width * k, im.height * k);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); im.close(); return [c.toDataURL('image/jpeg', .85)];
  }
  // Looks through the video, keeps the moments where the picture has changed, and puts four of them on each page.
  async function video(file, room, tell, ok) {
    const v = document.createElement('video'), url = URL.createObjectURL(file); v.muted = true; v.playsInline = true; v.preload = 'auto';
    const wait = (what, ms = 15000) => new Promise((yes, no) => { const t = setTimeout(() => no(new Error('slow')), ms); v.addEventListener(what, () => { clearTimeout(t); yes(); }, {once: true}); v.addEventListener('error', () => { clearTimeout(t); no(new Error('video')); }, {once: true}); });
    const seek = async t => { const w = wait('seeked'); v.currentTime = t; await w; };
    try {
      const loaded = wait('loadeddata'); v.src = url; await loaded;
      if (!Number.isFinite(v.duration)) await seek(1e7);
      const long = Number.isFinite(v.duration) ? v.duration : v.currentTime, n = Math.max(1, Math.min(90, Math.ceil(long / .7)));
      if (!v.videoWidth) throw new Error('video');
      const k = Math.min(1, 800 / Math.max(v.videoWidth, v.videoHeight) * (v.videoHeight > v.videoWidth ? 1.2 : 1)), w = Math.round(v.videoWidth * k), t = Math.round(v.videoHeight * k);
      const tiny = canvas(24, 24), g = tiny.getContext('2d', {willReadFrequently: true}); let last = null, kept = [];
      for (let i = 0; i < n; i++) {
        if (!ok()) return [];
        await seek(Math.min(long * (i + .5) / n, Math.max(0, long - .05))); tell(Math.round((i + 1) / n * 100));
        g.drawImage(v, 0, 0, 24, 24); const d = g.getImageData(0, 0, 24, 24).data, now = []; for (let j = 0; j < d.length; j += 4) now.push(d[j] * .3 + d[j + 1] * .6 + d[j + 2] * .1);
        if (last && now.reduce((s, x, j) => s + Math.abs(x - last[j]), 0) / now.length < 4) continue;
        last = now; const c = canvas(w, t); c.getContext('2d').drawImage(v, 0, 0, w, t); kept.push(c);
      }
      const most = room * SHEET; if (kept.length > most) kept = Array.from({length: most}, (_, i) => kept[Math.floor(i * kept.length / most)]);
      const out = [];
      for (let i = 0; i < kept.length; i += SHEET) {
        const l = kept.slice(i, i + SHEET), cols = l.length > 1 ? 2 : 1, c = canvas(w * cols, t * Math.ceil(l.length / cols)), x = c.getContext('2d');
        l.forEach((f, j) => { const px = j % 2 * w, py = Math.floor(j / 2) * t; x.drawImage(f, px, py); x.fillStyle = '#000'; x.fillRect(px, py, 54, 34); x.fillStyle = '#fff'; x.font = 'bold 24px sans-serif'; x.fillText(String(i + j + 1), px + 10, py + 26); });
        out.push(c.toDataURL('image/jpeg', .82)); await pause();
      }
      return out;
    } finally { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); }
  }
  async function add(files) {
    if (busy || !files.length) return;
    const run = ++stopped; let bad = 0, over = 0, badVideo = 0;
    for (const [i, f] of files.entries()) {
      if (run !== stopped) break;
      const room = MOST - pictures(), film = f.type.startsWith('video/') || /\.(mp4|mov|webm|mkv|3gp)$/i.test(f.name); if (room < 1) { over++; continue; }
      const tell = p => { busy = `${film ? 'Looking through the video' : 'Adding'} ${files.length > 1 ? `${i + 1} of ${files.length}` : ''}${p ? ` ${p}%` : ''}`; const el = document.getElementById('photobusy'); if (el) el.textContent = busy; };
      tell(0); draw();
      try { const urls = film ? await video(f, Math.min(12, room), tell, () => run === stopped) : await photo(f); if (run === stopped && urls.length) shots.push({id: id(), name: f.name, video: film, urls}); }
      catch (e) { console.warn(e); film ? badVideo++ : bad++; }
    }
    if (run !== stopped) return;
    busy = ''; draw();
    const t = [bad && `${count(bad, 'file')} could not be opened as a photo.`, badVideo && `${count(badVideo, 'video')} could not be read on this phone. Take screenshots of it instead.`, over && `${count(over, 'file')} left out, as Claude takes about ${MOST} pictures at a time. Send these first, then do the rest.`].filter(Boolean).join(' '); if (t) say(t, true);
  }
  // The file boxes stay the same through a redraw, as the screen can change while the gallery is open.
  const boxOf = accept => { const b = h('input', {type: 'file', ...(accept ? {accept} : {})}); b.multiple = true; b.addEventListener('change', () => add([...b.files])); return b; };
  const folders = boxOf(''), gallery = boxOf('image/*,video/*'), open = b => { b.value = ''; b.click(); };

  const question = () => `These pictures are from my phone. Copy every recipe in them into my recipe app.${shots.some(s => s.video) ? ' Some pictures are pages of numbered stills from a cooking video, in order: read any words on the screen and work out the steps from what is shown. You cannot hear the sound, so tell me what you could not be sure of.' : ''}

${notes.trim() ? `What I know about them: "${notes.trim()}"\n\n` : ''}One recipe may be split over several pictures, they may be out of order, and there may be more than one recipe. Keep to what they say. Do not fill a gap without telling me.

First, if an amount, a temperature, a step or a name is missing or unclear, ask me about all of it in one short message, with a suggestion for each, and wait for my answer. If nothing is missing, or once I have answered, reply with one JSON code block in exactly this shape, which my app reads, and nothing after it:
{"bbq":1,"recipes":[{"name":"","type":"one of: ${TYPES.join(', ')}","serves":4,"meatGrams":1500,"prepMin":20,"cookMin":90,"cookTempC":120,"coreTempC":75,"ingredients":[{"item":"brown sugar","amount":2,"unit":"g, kg, ml, l, tsp, tbsp, cup, or a word like cloves, or empty","grams":25,"gPerMl":0.83,"group":"Rub","main":false}],"steps":["..."],"minutes":[10,90]}]}
- Numbers are plain numbers, and null when they do not apply. I cook in New Zealand: use g, ml, °C, 15 ml tablespoons and 250 ml cups.
- "grams": the weight of that amount. "gPerMl": for dry spices, salt and sugar. "group": the heading it sits under, or empty. "main": true only for the main meat.
- "steps": the method in order, in clear plain sentences. "minutes": exactly one number for each step, the time from starting it to starting the next one, and for the last step until eating.
- "coreTempC": the safe temperature in the middle of the meat.`;
  async function send() {
    const p = plug(), text = question(); if (!pictures()) return;
    try {
      if (!p) throw new Error('phone');
      const files = []; let n = 0;
      for (const s of shots) for (const u of s.urls) files.push((await p.Filesystem.writeFile({path: `recipe-picture-${++n}.jpg`, data: u.split(',')[1], directory: 'CACHE'})).uri);
      try { await p.Clipboard.write({string: text}); } catch (e) { console.error(e); }
      stage = 'sent'; found = null; keep(); draw(true); scrollTo(0, 0);
      await p.Share.share({title: 'Recipes from photos', text, files, dialogTitle: 'Choose Claude'});
    } catch (e) { if (!a.cancelled(e)) { console.error(e); say('Those pictures could not be shared. Try fewer at a time.', true); } }
  }
  const typedText = r => { let g = ''; return r.ingredients.map(i => { const head = i.group && i.group !== g ? i.group + ':\n' : ''; g = i.group; return head + [i.amount, i.unit, i.item].filter(Boolean).join(' '); }).join('\n'); };
  // Goes through the same checks as a recipe file. It can be edited afterwards, like one that was typed in.
  function tidy(x, n) {
    const steps = arr(x?.steps).map(str).filter(Boolean), r = x && a.clean({...x, id: 't' + Date.now().toString(36) + n, steps, typed: false, from: '', versions: {}, gaps: {photo: arr(x.minutes)}});
    if (!r || !r.ingredients.length && !r.steps.length) return null;
    return {...r, typed: true, raw: {ing: typedText(r), steps: r.steps.join('\n')}};
  }
  let pasted = '', open2 = false;
  function take(text) {
    const d = Calc.readRecipes(text), list = d ? d.recipes.map(tidy).filter(Boolean) : [];
    if (!list.length) { open2 = true; say(text ? 'There is no finished recipe in that. If Claude asked you something, answer it first, then tap Copy under its last reply.' : 'Nothing has been copied yet. In Claude, tap Copy under the reply first.', true); draw(); return; }
    open2 = false; pasted = ''; found = list; stage = 'found'; keep(); say(''); draw(true); scrollTo(0, 0);
  }
  const clear = () => { stopped++; shots = []; busy = notes = stage = ''; found = null; open2 = false; keep(); };
  async function save() {
    const names = new Set([...a.recipes.values()].map(r => r.name)), list = found.map(r => { let name = r.name; for (let n = 2; names.has(name); n++) name = `${r.name} (${n})`; names.add(name); return {...r, name}; });
    if (!await a.saveAll(list)) return;
    clear(); location.replace(list.length === 1 ? '#' + list[0].id : '#recipes'); say(`Saved ${list.length === 1 ? list[0].name : count(list.length, 'recipe')}.`);
  }
  function view() {
    const top = h('h2', {}, 'Add from photos or a video'), again = t => h('button', {class: 'link', onclick: () => { clear(); draw(true); scrollTo(0, 0); }}, t);
    if (stage === 'found' && found) return [top, h('p', {class: 'big'}, `Found ${count(found.length, 'recipe')}`), found.map((r, i) => h('section', {class: 'panel found1'}, h('h3', {}, r.name),
        h('p', {class: 'sub'}, [r.type, r.serves && `feeds ${r.serves}`, r.cookMin && `cook ${a.mins(r.cookMin)}`].filter(Boolean).join(', ')),
        h('details', {}, h('summary', {}, `Check the ${count(r.ingredients.length, 'ingredient')} and ${count(r.steps.length, 'step')}`), h('ul', {class: 'ing'}, a.ingredientRows(r, 1)), h('ol', {}, r.steps.map(s => h('li', {}, h('span', {}, s))))),
        found.length > 1 ? h('button', {class: 'link', onclick: () => { found = found.filter((_, j) => j !== i); keep(); draw(); }}, 'Leave this one out') : null)),
      h('p', {class: 'sub'}, 'Check it against your pictures. You can change anything after saving.'), h('div', {class: 'row'}, h('button', {class: 'main', id: 'photosave', onclick: save}, found.length === 1 ? 'Save recipe' : 'Save them all'), again('Throw away'))];
    if (stage === 'sent') { const box = h('textarea', {id: 'photoreply', placeholder: 'Press and hold here, then tap Paste', 'aria-label': 'Claude\u2019s answer', value: pasted, oninput: e => { pasted = e.target.value; }});
      return [top, h('ul', {class: 'todo'}, h('li', {}, 'Choose Claude and send the message with the pictures. If the words are missing, press and hold in the message box and tap Paste.'), h('li', {}, 'If Claude asks you anything, answer it.'), h('li', {}, 'When it has finished, tap Copy under its last reply.'), h('li', {}, 'Come back here and tap the button below.')),
        h('button', {class: 'main', id: 'photopaste', style: 'width:100%', onclick: async () => { let t = ''; try { t = plug() ? (await plug().Clipboard.read()).value : await navigator.clipboard.readText(); } catch (e) { console.error(e); } take(t); }}, 'Paste Claude\u2019s answer'),
        open2 ? h('div', {style: 'margin-top:12px'}, box, h('button', {onclick: () => take(box.value)}, 'Use this')) : null,
        h('div', {class: 'row', style: 'gap:22px;margin-top:14px'}, shots.length ? h('button', {class: 'link', onclick: send}, 'Send them again') : null, again('Start again'))]; }
    const n = pictures();
    return [top, h('p', {}, 'Claude reads the pictures and writes the recipe out. It uses your own Claude app, so it costs nothing extra, but it does count towards your Claude limit.'),
      busy ? h('section', {class: 'panel'}, h('p', {id: 'photobusy', role: 'status'}, busy), h('button', {class: 'link', onclick: () => { stopped++; busy = ''; draw(); }}, 'Stop'))
        : h('div', {class: 'row'}, h('button', {class: n ? null : 'main', id: 'fromfolders', onclick: () => open(folders)}, 'Pick from my folders'), h('button', {id: 'fromgallery', onclick: () => open(gallery)}, 'Google Photos')),
      shots.length ? [h('ul', {class: 'shots'}, shots.map(s => h('li', {}, h('img', {src: s.urls[0], alt: s.name}), h('span', {class: 'sub'}, s.video ? `Video, ${count(s.urls.length, 'page')} of stills` : 'Photo'), h('button', {class: 'link', 'aria-label': `Remove ${s.name}`, onclick: () => { shots = shots.filter(x => x !== s); draw(); }}, 'Remove')))),
        h('label', {class: 'field'}, h('span', {}, shots.some(s => s.video) ? 'Claude cannot hear a video. Paste its caption, or type anything they said, such as amounts' : 'Anything to add? You can leave this empty'), h('textarea', {id: 'photonotes', rows: 3, value: notes, oninput: e => { notes = e.target.value; keep(); }})),
        h('button', {class: 'main', id: 'photosend', style: 'width:100%', disabled: !!busy, onclick: send}, `Send ${count(n, 'picture')} to Claude`)] : null];
  }
  return {view};
};

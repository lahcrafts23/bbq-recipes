// A long video: its sound is written down a piece at a time by the free AI on the shared website. The place is kept, so it carries
// on after the signal drops or the app is closed. When it is done, the words go to "Add from photos" to be sent to Claude.
window.Long = a => {
  'use strict';
  const {h, plug, draw, say, str, arr, num, hear, give, count} = a, ALLOW = {spent: 1, slow: 1};
  let job = null, going = false, taking = null, wait = null, note = '', turn = 0;      // job: {id, ms, at, text: [], stills, done}
  try { job = JSON.parse(localStorage.longTalk || 'null'); } catch {}
  const keep = () => { try { if (job) localStorage.longTalk = JSON.stringify(job); else delete localStorage.longTalk; return true; } catch { return false; } };
  const show = () => { if (location.hash === '#long') draw(true); }, mins = ms => Math.max(1, Math.round(ms / 60000));
  const bar = () => { const b = document.getElementById('longbar'), t = document.getElementById('longat'), p = document.getElementById('longwords'); if (b && job) b.value = job.at; if (t && job) t.textContent = where(); if (p && job) p.textContent = tail(); };
  const where = () => `${Math.floor(job.at / 60000)} of ${mins(job.ms)} minutes written down`, tail = () => job.text.slice(-4).join(' ').slice(-320);
  const later = ms => { clearTimeout(wait); wait = setTimeout(run, ms); };
  async function run() {
    clearTimeout(wait); if (going || !job || job.done || !plug()?.ShareIn?.piece) return;
    const me = ++turn, get = from => plug().ShareIn.piece({from}).then(p => ({p}), e => ({e})); going = true; note = ''; show();
    let next = get(job.at), why = '';
    try {
      while (me === turn && job && !job.done) {
        const {p, e} = await next; if (me !== turn || !job) return;
        if (e) { why = e.code === 'GONE' ? 'gone' : 'sound'; break; }
        const ahead = p.last ? null : get(p.next); let t = '';
        if (p.loud > .001 && str(p.sound).length > 22000) {
          try { t = str(await hear()(p.sound)); } catch (x) { why = ALLOW[x.code] ? 'spent' : 'net'; console.warn('long', x?.message); }
          if (me !== turn || !job) return; if (why) break;
        }
        if (t && t !== job.text.at(-1)) job.text.push(t);
        job.at = p.last ? job.ms : Math.min(job.ms, p.next); if (p.last) job.done = true;
        if (!keep()) { why = 'room'; break; }
        bar(); next = ahead;
      }
    } finally { if (me === turn) going = false; }
    if (me !== turn) return;
    if (why === 'net') { note = 'Lost the internet. It will carry on by itself when it is back.'; later(20000); }
    else if (why === 'spent') { note = 'Today\u2019s free listening has run out. It starts again at about 1 pm. Open this page after that and it carries on from here.'; later(30 * 60000); }
    else if (why === 'gone') note = 'The sound is not on the phone any more. Use what it has so far, or share the video again.';
    else if (why === 'sound') note = 'The phone could not read the next part. Use what it has so far, or share the video again.';
    else if (why === 'room') note = 'There is no room left on the phone to keep the words.';
    show(); if (job?.done && location.hash !== '#long') say('The long video has been written down. Tap Add, then Photo or video.', true);
  }
  const stop = () => { turn++; going = false; clearTimeout(wait); };
  async function finish() {
    if (!job?.text.length) { say('No words were heard in it. Record it again with media sounds turned on.', true); return; }
    const words = job.text.join(' '), files = []; stop();
    for (const s of arr(job.stills)) try { files.push(new File([await (await fetch(window.Capacitor.convertFileSrc(s))).blob()], 'still.jpg', {type: 'image/jpeg'})); } catch (e) { console.warn(e?.message); }
    const was = job; job = null; if (!await give(files, `Said in the video: ${words}`)) { job = was; return; }
    keep(); plug()?.ShareIn?.forget?.().catch(() => {});
  }
  function drop() { stop(); job = null; asking = false; keep(); plug()?.ShareIn?.forget?.().catch(() => {}); location.replace('#recipes'); }
  let asking = false;
  // The phone is getting the sound out of a video that was just shared.
  function busy({percent, ms}) { taking = {percent: num(percent) || 0, ms}; if (percent === 0) { stop(); if (location.hash !== '#long') location.hash = 'long'; else draw(true); } const b = document.getElementById('longbar'); if (b) b.value = taking.percent; }
  function begin(x) {
    taking = null; stop(); note = ''; asking = false;
    if (x.error !== undefined) { say(/no sound/.test(x.error) ? 'That video has no sound in it. Turn on media sounds in the screen recorder, then record it again.' : 'The phone could not get the sound out of that video. Check there is some room left on the phone, then try again.', true); if (job) run(); else location.replace('#photos'); draw(true); return; }
    job = {id: x.id, ms: x.ms, at: 0, text: [], stills: arr(x.stills), done: false}; keep(); if (location.hash !== '#long') location.hash = 'long'; else draw(true); run();
  }
  function view() {
    if (taking) return [h('h2', {}, 'Getting the sound out'), h('p', {}, `The video is ${mins(taking.ms)} minutes long. The video itself is not sent anywhere, only its sound. Keep the app open.`), h('progress', {id: 'longbar', max: 100, value: taking.percent, 'aria-label': 'Getting the sound out'})];
    if (!job) return [h('h2', {}, 'Long videos'), h('p', {}, 'Record your screen with media sounds on while the video plays, then share the recording to What\u2019s Cooking. The app writes down everything that is said.'), h('button', {onclick: () => { location.hash = 'photos'; }}, 'Photo or video')];
    const some = job.text.length > 0;
    return [h('h2', {}, job.done ? 'It is all written down' : 'Writing down the video'), h('p', {id: 'longat', class: 'big'}, where()), h('progress', {id: 'longbar', max: job.ms, value: job.at, 'aria-label': 'How far through'}),
      job.done ? h('p', {}, some ? 'Next, Claude turns the words into a recipe.' : 'No words were heard in it.') : h('p', {}, `Keep the app open. ${job.ms > 1200000 ? 'Use WiFi if you can, as a long video uses a lot of data. ' : ''}If you close it, it carries on from the same place when you come back to this page.`),
      note ? h('p', {class: 'panel', id: 'longnote', role: 'status'}, note) : null,
      job.done ? (some ? h('button', {class: 'main', id: 'longuse', style: 'width:100%', onclick: finish}, 'Use these words') : null) : going ? h('button', {id: 'longstop', onclick: () => { stop(); show(); }}, 'Pause') : h('button', {class: 'main', id: 'longgo', onclick: run}, 'Carry on'),
      some && !job.done && !going ? h('button', {class: 'link', id: 'longearly', style: 'margin-left:16px', onclick: finish}, 'Use what it has so far') : null,
      some ? h('details', {id: 'longall', style: 'margin-top:18px'}, h('summary', {}, 'What it has heard'), h('p', {id: 'longwords'}, tail())) : null,
      h('div', {style: 'margin-top:18px'}, asking ? h('div', {class: 'row'}, h('span', {}, 'Throw away what it has written down?'), h('button', {id: 'longyes', onclick: drop}, 'Yes, throw it away'), h('button', {class: 'link', onclick: () => { asking = false; draw(); }}, 'Keep it')) : h('button', {class: 'link', onclick: () => { asking = true; draw(); }}, 'Throw it away'))];
  }
  function start() { if (!plug()?.ShareIn?.piece) return; plug().ShareIn.addListener?.('long', busy); addEventListener('online', () => { if (job && !job.done && !going) run(); }); if (job && !job.done) later(4000); }
  return {start, view, begin, open: () => job && {done: job.done}, lit: () => !!taking || going};
};

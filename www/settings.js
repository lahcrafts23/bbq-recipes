// Settings in one place, what is shared and what is not, telling someone about a problem, and starting again from nothing.
window.Settings = a => {
  'use strict'; const {h, say, draw, jot, jotted, WEB, SITE, ONLY_CLAUDE, plug} = a, go = to => { location.hash = to; }, app = a.app;
  /* ---------- colours ---------- */
  // The dark colours are in "prefers-color-scheme: dark" blocks. Choosing light or dark turns those blocks off or on.
  const blocks = []; for (const s of document.styleSheets) try { for (const r of s.cssRules) if (r.media && /prefers-color-scheme:\s*dark/.test(r.media.mediaText)) blocks.push([r.media, r.media.mediaText]); } catch {}
  const THEMES = [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']];
  function theme() { const t = jotted('theme', 'auto'); for (const [m, was] of blocks) m.mediaText = t === 'dark' ? 'all' : t === 'light' ? 'not all' : was; window.Capacitor?.Plugins?.SystemBars?.setStyle?.({style: t === 'dark' ? 'DARK' : t === 'light' ? 'LIGHT' : 'DEFAULT'})?.catch?.(() => {}); }
  theme();
  /* ---------- crashes, kept on the phone in case someone wants to report one ---------- */
  const note = m => { const l = jotted('errors', []); jot('errors', [...l, `${new Date().toISOString().slice(0, 16)} ${location.hash.slice(0, 12)} ${String(m).slice(0, 160)}`].slice(-5)); };
  window.addEventListener('error', e => note(e.message)); window.addEventListener('unhandledrejection', e => note(e.reason?.message || e.reason));

  const pick = (label, list, now, set) => [h('h4', {}, label), h('div', {class: 'even', role: 'group', 'aria-label': label}, list.map(([v, t]) => h('button', {...(v === 'auto' ? {'aria-label': 'Auto, the same as your phone'} : {}), 'aria-pressed': String(v === now), onclick: () => { set(v); draw(); }}, t)))];
  const line = (to, name, sub) => h('li', {}, h('button', {class: 'item', onclick: () => go(to)}, h('span', {}, h('b', {}, name), h('span', {class: 'sub'}, sub))));
  let problem = '', sure = false, ticked = false;
  const lit = () => app().screen !== false;
  const changed = () => jotted('size', 1) !== 1 || jotted('theme', 'auto') !== 'auto' || Array.isArray(app().front) || !lit() || app().auto === false;
  function reset() {
    const was = {size: jotted('size', 1), theme: jotted('theme', 'auto'), front: app().front, screen: app().screen, auto: app().auto}, put = x => { jot('size', x.size); jot('theme', x.theme); a.textSize(); theme(); return a.setApp({front: x.front, screen: x.screen, auto: x.auto}); };
    put({size: 1, theme: 'auto'}); say('Settings are back to how they started. Your recipes were not touched.', false, () => put(was));
  }
  function view() {
    return [h('h2', {}, 'Settings'),
      h('h3', {}, 'How it looks'), pick('Text size', a.SIZES, jotted('size', 1), v => { jot('size', v); a.textSize(); }), pick('Colours', THEMES, jotted('theme', 'auto'), v => { jot('theme', v); theme(); }),
      h('h3', {}, 'While you cook'), h('label', {class: 'tickline'}, h('input', {type: 'checkbox', id: 'keeplit', checked: lit(), onchange: e => a.setApp({screen: e.target.checked})}), 'Keep the screen on while a recipe is open'),
      h('h3', {}, 'Your recipes and menu'), h('ul', {class: 'list'}, line('front', 'Choose your tools', 'Which ones are straight in the menu'), WEB ? null : line('sections', 'Your sections', 'Add, rename or remove them'), line('backup', WEB ? 'Keep a copy' : 'Back up, or open a file', WEB ? 'Save your notes, or bring them back' : 'Save your notes, photos and recipes'), a.share() ? line('sharing', 'Sharing', 'Send the link to friends') : null, ONLY_CLAUDE ? null : line('updates', 'Updates', 'Get the newest version')),
      h('h3', {}, 'Alerts'), WEB ? h('p', {}, 'Timers only ring while this page is open. Nothing else sends you alerts.') : [h('p', {}, 'You only get alerts for things you turn on yourself:'), h('ul', {class: 'todo'}, h('li', {}, 'Timers you start'), h('li', {}, 'Reminders on a plan or a meal'), h('li', {}, 'Thermometer alarms, while it is tracking')), h('p', {}, 'They come at any hour, so a cook overnight still wakes you. To turn all of them off, open your phone\u2019s Settings, then Apps, What\u2019s Cooking, Notifications.')],
      h('h3', {}, 'Privacy and help'), h('ul', {class: 'list'}, line('privacy', 'What is shared and what is not', 'In plain words'), line('help', 'How do I\u2026?', 'Short answers to common questions')),
      h('details', {id: 'problem'}, h('summary', {}, 'Something not working?'), h('div', {}, h('label', {for: 'problem-text'}, 'What happened, and what were you doing?'), h('textarea', {id: 'problem-text', rows: 4, value: problem, oninput: e => { problem = e.target.value; }}), h('p', {class: 'sub'}, 'Send it to whoever gave you the app. The version, your screen size and any recent errors are added. Your recipes and notes are not.'), h('button', {class: 'main', id: 'problem-send', onclick: () => {
        if (!problem.trim()) { say('Type what happened first.'); document.getElementById('problem-text')?.focus(); return; }
        a.shareText('A problem with What\u2019s Cooking', [problem.trim(), '', `Version: ${a.build() || (SITE ? 'website' : 'browser')}`, `Screen: ${innerWidth} by ${innerHeight}`, `Phone: ${(/Android [\d.]+|iPhone OS [\d_]+|Windows|Mac OS X/.exec(navigator.userAgent) || ['not known'])[0].replace(/_/g, '.')}`, ...jotted('errors', []).map(x => 'Error: ' + x)].join('\n'), 'Send this'); }}, WEB ? 'Copy it to send' : 'Send it'))),
      h('h3', {}, 'Start again'), changed() ? h('p', {}, h('button', {id: 'resetall', onclick: reset}, 'Put settings back to normal')) : h('p', {class: 'sub'}, 'Your settings are all the usual ones.'), h('p', {}, h('button', {class: 'link', id: 'towipe', onclick: () => { sure = ticked = false; go('wipe'); }}, 'Delete everything of mine'))];
  }
  function viewPrivacy() {
    const li = (...t) => h('li', {}, ...t);
    return [h('h2', {}, 'What is shared and what is not'), h('p', {}, 'There are no accounts, no ads and nothing to pay. The app never asks for your name.'),
      h('h3', {}, WEB ? 'Stays in this browser' : 'Stays on your phone'), h('ul', {class: 'todo'}, li('Your notes, favourites and the cooks you log'), li('Your plans, shopping list and timers'), li('Any changes you make to a recipe'), WEB ? null : li('Your thermometer\u2019s keys')),
      ONLY_CLAUDE ? null : [h('h3', {}, 'Everyone can see'), h('ul', {class: 'todo'}, li('Recipes you add'), li('Photos you add to a shared recipe. A photo a recipe was read from is only shared if you say so'), li('Prices you add: the shop, item, price, size and date')), h('p', {}, 'Nobody is told who added them. You can take down your own recipes and photos at any time. A price stays until someone adds a newer one.'),
      h('h3', {}, 'Goes out only when you use it'), h('ul', {class: 'todo'}, li('Asking for a change, or reading a photo, receipt, link or sound: what is needed is sent to a free AI at Cloudflare, the company that runs the website. The app does not keep a copy there.'), li('Sending something to Claude: that goes to your own Claude app.'), li('Sending a meal: the whole plan is inside the link, so anyone with the link can see it.'), WEB ? null : li('The thermometer: its readings come from Tuya, the company behind the Smart Life app.'), WEB ? null : li('Looking for a new version: the app asks GitHub, where it is kept.')),
      h('p', {}, 'To stop spam, the website counts how much each internet connection adds in a day. It keeps a scrambled code for that, not the address, and clears old ones.')],
      h('h3', {}, 'What the app asks your phone for'), h('ul', {class: 'todo'}, WEB ? li('Nothing, unless you choose a photo yourself') : [li('Alerts: only when you start a timer or turn on reminders'), li('Running in the background: only while the thermometer is tracking'), li('Installing an update: only when you tap to install one')]),
      h('div', {class: 'row'}, h('button', {onclick: () => go('backup')}, WEB ? 'Keep a copy' : 'Back up'), h('button', {onclick: () => go('wipe')}, 'Delete everything of mine'))];
  }
  function viewWipe() {
    return [h('h2', {}, 'Delete everything of mine'), h('p', {}, `This clears your notes, favourites, cooks, photos, plans, shopping list and settings from this ${WEB ? 'browser' : 'phone'}. It cannot be undone.`),
      ONLY_CLAUDE ? null : h('p', {}, 'Recipes, photos and prices you have already shared stay up for everyone, and you will not be able to take them down afterwards. Take down any you do not want left there first.'), a.share()?.isOwner() ? h('p', {class: 'care', id: 'ownerwarn'}, 'This phone is the owner of the recipe book. Copy your owner code from Sharing first, or nobody will be able to take down other people\u2019s recipes.') : null, WEB ? null : h('p', {}, 'Backups in your Downloads are not touched.'),
      h('p', {}, h('button', {onclick: () => go('backup')}, WEB ? 'Keep a copy first' : 'Save a backup first')),
      h('label', {class: 'tickline'}, h('input', {type: 'checkbox', id: 'wipe-sure', checked: ticked, onchange: e => { ticked = e.target.checked; draw(); }}), 'I want to delete it all'),
      h('div', {class: 'row'}, h('button', {class: 'danger', id: 'wipe-go', disabled: !ticked || sure, onclick: async () => {
        sure = true; draw(); try { await a.wipe(); } catch (e) { console.error(e); sure = false; draw(); say('That did not work, so nothing more was deleted. Close the app, open it and try again.', true); } }}, sure ? 'Deleting\u2026' : 'Delete it all'), h('button', {onclick: () => { ticked = false; history.back(); }}, 'Cancel'))];
  }
  return {view, viewPrivacy, viewWipe, theme};
};

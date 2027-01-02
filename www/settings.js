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
  // The same thing goes to the owner by itself, unless that is turned off. Anything in quotes is taken out first, as it could be someone's own words.
  const NET = /failed to fetch|load failed|networkerror|aborted|timed? ?out|resizeobserver|internet/i, where = () => { const p = location.hash.slice(1).split('-')[0]; return !p ? 'recipes' : /\d/.test(p) ? 'a recipe' : p.slice(0, 12); };
  const plain = t => String(t || 'Unknown').replace(/(["'`\u201c\u2018]).*?["'`\u201d\u2019]/g, '$1\u2026$1').replace(/https?:\S+/g, '(link)').slice(0, 160);
  const spot = e => (/(\w+\.js):(\d+)/.exec(e?.stack || '') || []).slice(1).join(' line ');
  function note(e, at) {
    const m = e?.message || e, l = jotted('errors', []); jot('errors', [...l, `${new Date().toISOString().slice(0, 16)} ${location.hash.slice(0, 12)} ${String(m).slice(0, 160)}`].slice(-5));
    if (NET.test(m) || app()?.crash === false) return; const v = a.build() || (SITE ? 'website' : 'browser'), text = `${plain(m)}\nIn: ${at || spot(e) || 'not known'}\nPage: ${where()}\nVersion: ${v}`;
    if (!jotted('crashsent', []).includes(text)) jot('crashes', [...new Set([...jotted('crashes', []), text])].slice(-5)); send();
  }
  let sending = false;
  async function send() {      // waits for internet. The same crash is only sent once from each phone
    if (sending || !a.share() || app()?.crash === false) return; sending = true;
    try { for (const t of jotted('crashes', [])) { await a.share().report(t, true); jot('crashsent', [...jotted('crashsent', []), t].slice(-20)); jot('crashes', jotted('crashes', []).filter(x => x !== t)); } } catch (e) { console.warn(e.message); } finally { sending = false; }
  }
  window.addEventListener('error', e => note(e.error || e.message, e.filename ? `${e.filename.split('/').pop()} line ${e.lineno}` : '')); window.addEventListener('unhandledrejection', e => note(e.reason));

  const pick = (label, list, now, set) => [h('h4', {}, label), h('div', {class: 'even', role: 'group', 'aria-label': label}, list.map(([v, t]) => h('button', {...(v === 'auto' ? {'aria-label': 'Auto, the same as your phone'} : {}), 'aria-pressed': String(v === now), onclick: () => { set(v); draw(); }}, t)))];
  const line = (to, name, sub) => h('li', {}, h('button', {class: 'item', onclick: () => go(to)}, h('span', {}, h('b', {}, name), h('span', {class: 'sub'}, sub))));
  const ALERTS = [['timers', 'Timer alerts', 'Ring when a timer finishes, even with the phone locked'], ['steps', 'Step reminders', 'For a recipe or meal you have planned'], ['thermo', 'Thermometer alarms', 'When the meat is ready, or the BBQ is too hot or cold']];
  const OFF = {timers: 'Timer alerts are off. Timers only beep while the app is open.', steps: 'Step reminders are off. Your plans are still there.', thermo: 'Thermometer alarms are off. Nothing will tell you when the meat is ready.'};
  const asked = () => { if (problem.trim()) return true; say('Type what happened first.'); document.getElementById('problem-text')?.focus(); return false; };
  const words = () => [problem.trim(), '', `Version: ${a.build() || (SITE ? 'website' : 'browser')}`, `Screen: ${innerWidth} by ${innerHeight}`, `Phone: ${(/Android [\d.]+|iPhone OS [\d_]+|Windows|Mac OS X/.exec(navigator.userAgent) || ['not known'])[0].replace(/_/g, '.')}`, ...jotted('errors', []).map(x => 'Error: ' + x)].join('\n');
  const other = () => a.shareText('A problem with What\u2019s Cooking', words(), 'Send this');
  let posting = false, problem = '', sure = false, ticked = false;
  const lit = () => app().screen !== false;
  const quiets = () => Object.keys(app().quiet || {}).filter(k => app().quiet[k]);
  const changed = () => jotted('size', 1) !== 1 || jotted('theme', 'auto') !== 'auto' || Array.isArray(app().front) || !lit() || app().auto === false || app().crash === false || quiets().length > 0;
  function reset() {
    const was = {size: jotted('size', 1), theme: jotted('theme', 'auto'), front: app().front, screen: app().screen, auto: app().auto, crash: app().crash, quiet: app().quiet}, put = async x => { jot('size', x.size); jot('theme', x.theme); a.textSize(); theme(); await a.setApp({front: x.front, screen: x.screen, auto: x.auto, crash: x.crash, quiet: x.quiet}); await a.requiet(); };
    put({size: 1, theme: 'auto'}); say('Settings are back to how they started. Your recipes were not touched.', false, () => put(was));
  }
  function view() {
    return [h('h2', {}, 'Settings'),
      h('h3', {}, 'How it looks'), pick('Text size', a.SIZES, jotted('size', 1), v => { jot('size', v); a.textSize(); }), pick('Colours', THEMES, jotted('theme', 'auto'), v => { jot('theme', v); theme(); }),
      h('h3', {}, 'While you cook'), h('label', {class: 'tickline'}, h('input', {type: 'checkbox', id: 'keeplit', checked: lit(), onchange: e => a.setApp({screen: e.target.checked})}), 'Keep the screen on while a recipe is open'),
      h('h3', {}, 'Your recipes and menu'), h('ul', {class: 'list'}, line('front', 'Choose your tools', 'Which ones are straight in the menu'), WEB ? null : line('sections', 'Your sections', 'Add, rename or remove them'), line('backup', WEB ? 'Keep a copy' : 'Back up, or open a file', WEB ? 'Save your notes, or bring them back' : 'Save your notes, photos and recipes'), a.share() ? line('sharing', 'Sharing and your name', 'Send the link to friends, and put your name on recipes you add') : null, ONLY_CLAUDE ? null : line('updates', 'Updates', 'Get the newest version')),
      h('h3', {}, 'Alerts'), WEB ? h('p', {}, 'Timers only ring while this page is open. Nothing else sends you alerts.') : [h('p', {class: 'sub'}, 'You only get these for things you start yourself. They come at any hour, so a cook overnight still wakes you.'),
        ALERTS.map(([k, name, sub]) => h('label', {class: 'tickline'}, h('input', {type: 'checkbox', id: 'alert-' + k, checked: !app().quiet?.[k], onchange: async e => { await a.setApp({quiet: {...app().quiet, [k]: !e.target.checked}}); await a.requiet(k); say(e.target.checked ? `${name} are on.` : OFF[k]); }}), h('span', {}, name, h('span', {class: 'sub', style: 'display:block'}, sub)))),
        h('p', {class: 'sub'}, 'To change the sound, open your phone\u2019s Settings, then Apps, What\u2019s Cooking, Notifications.')],
      h('h3', {}, 'Privacy and help'), h('ul', {class: 'list'}, line('privacy', 'What is shared and what is not', 'In plain words'), line('help', 'How do I\u2026?', 'Short answers to common questions'), a.share()?.isOwner() ? line('reports', `Problem reports${a.share().newMail() ? ` (${a.share().newMail()} new)` : ''}`, 'What people have sent you') : null),
      h('details', {id: 'problem'}, h('summary', {}, 'Something not working?'), h('div', {}, h('label', {for: 'problem-text'}, 'What happened, and what were you doing?'), h('textarea', {id: 'problem-text', rows: 4, value: problem, oninput: e => { problem = e.target.value; }}), h('p', {class: 'sub'}, `${a.share() ? 'This goes to the owner of the recipe book. Add your name if you want an answer.' : 'Send it to whoever gave you the app.'} The version, your screen size and any recent errors are added. Your recipes and notes are not.`),
        h('div', {class: 'row'}, h('button', {class: 'main', id: 'problem-send', disabled: posting, onclick: async () => {
          if (!asked()) return; if (!a.share()) return other(); posting = true; draw();
          try { await a.share().report(words().slice(0, 3000)); problem = ''; say('Sent. Thank you, that helps.'); } catch (e) { console.error(e); say(e.code === 'slow' ? 'You have sent a lot today. Try again tomorrow, or tap Send it another way.' : 'That did not send. Check your internet, or tap Send it another way.', true); } posting = false; draw(); document.getElementById('problem')?.setAttribute('open', ''); }}, posting ? 'Sending\u2026' : a.share() ? 'Send it' : WEB ? 'Copy it to send' : 'Send it'),
          a.share() ? h('button', {class: 'link', id: 'problem-other', onclick: () => { if (asked()) other(); }}, WEB ? 'Copy it instead' : 'Send it another way') : null))),
      a.share() ? h('label', {class: 'tickline'}, h('input', {type: 'checkbox', id: 'crash', checked: app().crash !== false, onchange: e => { if (!e.target.checked) jot('crashes', []); a.setApp({crash: e.target.checked}); }}), h('span', {}, 'Report crashes by itself', h('span', {class: 'sub', style: 'display:block'}, 'Sends what broke and the version, and nothing about you or your recipes'))) : null,
      h('h3', {}, 'Start again'), changed() ? h('p', {}, h('button', {id: 'resetall', onclick: reset}, 'Put settings back to normal')) : h('p', {class: 'sub'}, 'Your settings are all the usual ones.'), h('p', {}, h('button', {class: 'link', id: 'towipe', onclick: () => { sure = ticked = false; go('wipe'); }}, 'Delete everything of mine'))];
  }
  function viewPrivacy() {
    const li = (...t) => h('li', {}, ...t);
    return [h('h2', {}, 'What is shared and what is not'), h('p', {}, 'There are no accounts, no ads and nothing to pay. You only give a name if you want it on recipes you add.'),
      h('h3', {}, WEB ? 'Stays in this browser' : 'Stays on your phone'), h('ul', {class: 'todo'}, li('Your notes, favourites and the cooks you log'), li('Your plans, shopping list and timers'), li('Any changes you make to a recipe'), WEB ? null : li('Your thermometer\u2019s keys')), WEB ? null : h('p', {class: 'sub'}, 'If your phone backs up to your Google account, it may keep a copy there too.'),
      ONLY_CLAUDE ? null : [h('h3', {}, 'Everyone can see'), h('ul', {class: 'todo'}, li('Recipes you add, and the name you put on them if you gave one'), li('Photos you add to a shared recipe. A photo a recipe was read from is only shared if you say so'), li('Prices you add: the shop, item, price, size and date')), h('p', {}, 'Photos and prices do not say who added them. You can take down your own recipes and photos at any time. A price stays until someone adds a newer one.'),
      h('h3', {}, 'Goes out only when you use it'), h('ul', {class: 'todo'}, li('Publishing a recipe: the same free AI reads it once, to write the line about what it is like.'), li('Asking for a change, or reading a photo, receipt, link or sound: what is needed is sent to a free AI at Cloudflare, the company that runs the website. The app does not keep a copy there.'), li('Sharing a link with no recipe in it: the words under the post are sent to a search company, Tavily, to look for the recipe. Tavily can see your internet address, as any website can.'), li('Sending a problem from Settings: what you typed, the version, your screen size and recent errors. Only the owner of the recipe book can read it.'), li('If something breaks: what broke, the page it was on and the version. You can turn this off in Settings.'), li('Sending something to Claude: that goes to your own Claude app.'), li('Sending a meal: the whole plan is inside the link, so anyone with the link can see it.'), WEB ? null : li('The thermometer: its readings come from Tuya, the company behind the Smart Life app.'), WEB ? null : li('Looking for a new version: the app asks GitHub, where it is kept.')),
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
  return {view, viewPrivacy, viewWipe, theme, send};
};

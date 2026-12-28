// The Inkbird IBBQ-4T, read through the person's own free Tuya developer account (the company behind Smart Life), so it
// works at home and away. The keys are typed in here and stay on this phone: they are not in backups or in this project.
window.Thermo = a => {
  'use strict';
  const {h, say, draw, plug, num, str, arr, clock, mins, MIN, recipes, allowed} = a;
  // New Zealand accounts are in the first one. The others are only tried when that does not work.
  const HOSTS = ['openapi.tuyaus.com', 'openapi-ueaz.tuyaus.com', 'openapi.tuyaeu.com', 'openapi-weaz.tuyaeu.com', 'openapi-sg.iotbing.com', 'openapi.tuyain.com'];
  const EVERY = 30000, OLD = 10 * MIN, KEEP = 12 * 60 * MIN;
  const fresh = () => ({probes: [1, 2, 3, 4].map(n => ({name: `Probe ${n}`, kind: n === 4 ? 'bbq' : 'meat', target: 0, low: 0, high: 0})), hist: [], on: 0});
  let s = fresh(), token = null, now = null, err = '', busy = false, setup = {}, found = [], timer = 0, trouble = 0, last = 0, free = true, checked = 0;
  try { const x = JSON.parse(localStorage.thermo || '{}'); s = {...s, ...x, probes: s.probes.map((p, i) => ({...p, ...arr(x.probes)[i]})), hist: arr(x.hist)}; } catch {}
  const keep = () => { try { localStorage.thermo = JSON.stringify(s); } catch (e) { console.error(e); } };
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const sha = async t => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
  const mac = async (key, t) => hex(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', new TextEncoder().encode(key), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']), new TextEncoder().encode(t))).toUpperCase();

  class Refused extends Error { constructor(d) { super(d?.msg || 'refused'); this.code = Number(d?.code) || 0; } }
  async function get(k, path, tok = '') {
    const t = String(Date.now()), sign = await mac(k.secret, `${k.id}${tok}${t}GET\n${await sha('')}\n\n${path}`);
    const r = await plug().CapacitorHttp.request({method: 'GET', url: `https://${k.host}${path}`, headers: {client_id: k.id, sign, t, sign_method: 'HMAC-SHA256', ...(tok ? {access_token: tok} : {})}, connectTimeout: 12000, readTimeout: 12000});
    const d = typeof r.data === 'string' ? JSON.parse(r.data) : r.data; if (!d?.success) throw new Refused(d); return d.result;
  }
  async function signIn(k) { const r = await get(k, '/v1.0/token?grant_type=1'); return {v: r.access_token, until: Date.now() + (num(r.expire_time) || 3600) * 1000 - MIN}; }
  async function call(path) {
    if (!token || token.until < Date.now()) token = await signIn(s);
    try { return await get(s, path, token.v); } catch (e) { if (e.code !== 1010 && e.code !== 1011) throw e; token = await signIn(s); return get(s, path, token.v); }
  }
  // Tuya's reasons, in words that say what to do.
  // On the phone, a part of the app that runs behind the lock screen does the watching and the ringing. This only shows it.
  const behind = () => plug()?.Thermo;
  const watch = () => behind().start({config: JSON.stringify({id: s.id, secret: s.secret, host: s.host, device: s.device, celsius: !!s.celsius, on: s.on, probes: s.probes.map(({name, kind, target, low, high, rev}) => ({name, kind, target, low, high, rev: rev || 0}))})});
  async function look() {
    if (busy || document.hidden) return; busy = true;
    try {
      const x = await behind().state({since: s.hist.at(-1)?.[0] || 0}); free = x.free;
      if (!x.running && x.stopped === s.on) { s.on = 0; keep(); say('Tracking has stopped.'); }      // from the notification, or after a day
      else if (!x.running && Date.now() - checked > 15000) { checked = Date.now(); await watch(); }      // the phone closed the app, so carry on
      else if (x.running && x.on === s.on) {
        checked = 0; const newer = x.at !== now?.at || x.failed !== trouble; trouble = x.failed; err = x.failed ? why(x.code === -1 ? null : new Refused({code: x.code, msg: x.message})) : '';
        if (x.temps) now = {at: x.at, sent: x.sent, temps: x.temps, battery: x.battery < 0 ? null : x.battery};
        if (x.hist.length) { s.hist.push(...x.hist); s.hist = s.hist.filter(y => y[0] > Date.now() - KEEP); keep(); }
        if (!newer) { busy = false; return; }
      }
    } catch (e) { console.error(e); }
    busy = false; redraw();
  }
  function why(e) {
    if (!(e instanceof Refused)) return 'Could not reach Tuya. Check your internet, then try again.';
    const m = e.message;
    if (e.code === 1005 || /client.?id/i.test(m)) return 'Tuya does not know that Access ID. Copy it again from your project\u2019s Overview page.';
    if (e.code === 1004 || /sign invalid/i.test(m)) return 'The Access Secret does not match. Copy it again, and check the time on your phone is right.';
    if (/expired|subscri/i.test(m) || [28841002, 28841004].includes(e.code)) return 'Your free Tuya plan has run out or is used up for the month. On the Tuya website, open Cloud, My Services, IoT Core, then choose Extend Trial Period.';
    if (/ip/i.test(m) && /white|allow/i.test(m) || e.code === 1114) return 'Your Tuya project only allows certain addresses. On the Tuya website, turn off the IP allowlist for the project.';
    if (e.code === 1106 || e.code === 28841105 || /permission|author/i.test(m)) return 'Tuya will not let this project see the thermometer. Check that your Smart Life account is linked to the project, and that IoT Core is on its Service API list.';
    return `Tuya said: ${m}${e.code ? ` (${e.code})` : ''}`;
  }
  // Four probes, four bytes each, low byte first, in hundredths of a degree Fahrenheit. An empty socket reads -0.1.
  function decode(v) {
    let b; try { b = /^[0-9a-f]{32,}$/i.test(v) ? v.match(/../g).map(x => parseInt(x, 16)) : [...atob(v)].map(c => c.charCodeAt(0)); } catch { return null; }
    if (b.length < 16) return null;
    return [0, 4, 8, 12].map(i => {
      const lo = b[i] | b[i + 1] << 8, hi = b[i + 2] | b[i + 3] << 8, raw = hi === 65535 || lo > 65000 ? lo - 65536 : hi === 1 ? lo + 65536 : lo; if (raw === -10) return null;
      const t = s.celsius ? raw / 100 : (raw / 100 - 32) / 1.8; return t > -40 && t < 500 ? Math.round(t * 10) / 10 : null;
    });
  }
  async function read() {
    const r = await call(`/v2.0/cloud/thing/${s.device}/shadow/properties`), dp = n => arr(r?.properties).find(p => Number(p.dp_id) === n), t = dp(107), temps = t && decode(str(t.value));
    if (!temps) throw new Refused({msg: 'the thermometer has not sent any temperatures yet. Turn it on and check it in Smart Life'});
    const off = num(dp(111)?.value), newest = Math.max(0, ...arr(r.properties).map(p => Number(p.time) || 0));
    return {at: Date.now(), sent: newest, temps: temps.map((x, i) => off && off < 16 && off >> i & 1 ? null : x), battery: dp(101) ? Number(dp(101).value) : null};
  }
  const onPage = () => location.hash === '#thermo', typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  const redraw = () => { if (onPage() && !typing() && !document.getElementById('thermodetails')?.childElementCount) draw(); };
  const ready = () => !!(plug() && s.id && s.secret && s.device);
  async function tick(force) {
    if (s.on && behind()) return look();
    if (!ready() || busy || !force && (!s.on && !onPage() || document.hidden && !s.on || Date.now() - last < (trouble ? 2 : 1) * EVERY - 2000)) return;
    if (s.on && Date.now() - s.on > 24 * 60 * MIN) { s.on = 0; keep(); return; }
    busy = true; last = Date.now();
    try {
      now = await read(); err = ''; trouble = 0;
      if (s.on && Date.now() - now.sent < OLD) { s.hist.push([now.at, ...now.temps]); s.hist = s.hist.filter(x => x[0] > Date.now() - KEEP); await alarms(); }
      keep();
    } catch (e) { console.warn(e.message); err = why(e); if (++trouble === 6 && s.on) ring('No temperatures', 'The app has not been able to read the thermometer for a few minutes.'); }
    busy = false; redraw();
  }
  async function ring(title, body) {
    say(`${title}. ${body}`, true); const N = plug()?.LocalNotifications;
    try { if (N && await allowed(N)) await N.schedule({notifications: [{id: Math.floor(Date.now() / 1000) % 1e9 + Math.floor(Math.random() * 1e6), title, body, channelId: 'steps', smallIcon: 'ic_stat_bbq', extra: {to: 'thermo'}}]}); } catch (e) { console.error(e); }
  }
  // Meat rings once when it gets there. The BBQ only rings after it has been up to heat, then every 15 minutes while it is out.
  async function alarms() {
    for (const [i, p] of s.probes.entries()) {
      const t = now.temps[i]; if (t == null) continue;
      if (p.kind === 'meat') { if (p.target && t >= p.target && !p.rung) { p.rung = Date.now(); await ring(`${p.name} is ready`, `It has reached ${Math.round(t)} \u00b0C.`); } }
      else if (p.kind === 'bbq' && p.low && p.high) {
        const out = t < p.low ? 'cold' : t > p.high ? 'hot' : ''; if (!out) { p.warm = true; p.rung = 0; }
        else if ((p.warm || out === 'hot') && Date.now() - (p.rung || 0) > 15 * MIN) { p.rung = Date.now(); await ring(`The BBQ is too ${out}`, `It is ${Math.round(t)} \u00b0C. You want ${p.low} to ${p.high} \u00b0C.`); }
      }
    }
  }
  // Goes by how fast the last half hour has been. Big cuts slow right down at about 65 to 77 degrees.
  function guess(i) {
    const p = s.probes[i], t = now?.temps[i], l = s.hist.filter(x => x[0] > Date.now() - 30 * MIN && x[i + 1] != null); if (p.kind !== 'meat' || !p.target || t == null) return '';
    if (t >= p.target) return 'Ready'; if (l.length < 5 || l.at(-1)[0] - l[0][0] < 12 * MIN) return s.on ? 'Working out when it will be ready. This takes about 15 minutes.' : '';
    const mx = l.reduce((n, x) => n + x[0], 0) / l.length, my = l.reduce((n, x) => n + x[i + 1], 0) / l.length, rate = l.reduce((n, x) => n + (x[0] - mx) * (x[i + 1] - my), 0) / l.reduce((n, x) => n + (x[0] - mx) ** 2, 0) * MIN;
    const left = (p.target - t) / rate; if (!(rate > .02) || left > 24 * 60) return t > 60 && t < 80 ? 'It has nearly stopped climbing. That is normal for big cuts at this heat.' : 'It is not climbing at the moment.';
    return `Ready about ${clock(Date.now() + left * MIN)}, in ${mins(Math.max(1, Math.round(left / 5) * 5))}. This is a guess.`;
  }
  function chart() {
    const l = s.hist, use = [0, 1, 2, 3].filter(i => s.probes[i].kind !== 'off' && l.some(x => x[i + 1] != null)); if (l.length < 3 || !use.length) return s.on ? h('p', {class: 'sub'}, 'The graph starts after a minute or two.') : null;
    const W = 330, H = 210, L = 34, R = 26, B = 24, t0 = l[0][0], t1 = Math.max(l.at(-1)[0], t0 + 10 * MIN), all = l.flatMap(x => use.map(i => x[i + 1])).filter(x => x != null), step = [5, 10, 20, 25, 50, 100].find(q => (Math.max(...all) - Math.min(...all)) / q <= 5) || 100;
    const lo = Math.floor(Math.min(...all) / step) * step, hi = Math.max(lo + step, Math.ceil(Math.max(...all) / step) * step), X = t => L + (t - t0) / (t1 - t0) * (W - L - R), Y = v => 8 + (hi - v) / (hi - lo) * (H - B - 8);
    const el = (n, at, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const k in at) e.setAttribute(k, at[k]); e.append(...kids); return e; }, svg = el('svg', {viewBox: `0 0 ${W} ${H}`, class: 'thermo', role: 'img', 'aria-label': 'Temperatures over time'});
    for (let v = lo; v <= hi; v += step) svg.append(el('line', {x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'grid'}), el('text', {x: L - 6, y: Y(v) + 4, 'text-anchor': 'end'}, `${v}`));
    svg.append(el('text', {x: L, y: H - 4}, clock(t0)), el('text', {x: W - R, y: H - 4, 'text-anchor': 'end'}, clock(t1)));
    const every = Math.max(1, Math.floor(l.length / 300)), ends = [];
    for (const i of use) {
      let d = '', pen = false, end = null; l.forEach((x, n) => { const v = x[i + 1], gap = n && x[0] - l[n - 1][0] > 5 * MIN; if (v == null) { pen = false; return; } if (gap) pen = false; if (n % every && n < l.length - 1 && pen) return; d += `${pen ? 'L' : 'M'}${X(x[0]).toFixed(1)} ${Y(v).toFixed(1)}`; pen = true; end = [X(x[0]), Y(v)]; });
      svg.append(el('path', {d, class: `line s${i + 1}`}), el('circle', {cx: end[0], cy: end[1], r: 4, class: `dot s${i + 1}`})); ends.push({i, x: end[0], y: end[1]});
    }
    ends.sort((p, q) => p.y - q.y).forEach((e, n) => { if (n) e.y = Math.max(e.y, ends[n - 1].y + 14); }); for (const e of ends) svg.append(el('text', {x: e.x + 9, y: Math.min(e.y + 4, H - B + 4), class: 'end'}, String(e.i + 1)));
    const rule = el('line', {y1: 8, y2: H - B, class: 'rule', visibility: 'hidden'}), tip = h('p', {class: 'sub', id: 'thermotip'}, 'Touch the graph to see the temperatures at that time.'); svg.append(rule);
    const touch = e => { const b = svg.getBoundingClientRect(), t = t0 + ((e.clientX - b.left) / b.width * W - L) / (W - L - R) * (t1 - t0), x = l.reduce((m, y) => Math.abs(y[0] - t) < Math.abs(m[0] - t) ? y : m); rule.setAttribute('x1', X(x[0])); rule.setAttribute('x2', X(x[0])); rule.setAttribute('visibility', 'visible'); tip.textContent = `${clock(x[0])}: ${use.filter(i => x[i + 1] != null).map(i => `${s.probes[i].name} ${Math.round(x[i + 1])} \u00b0C`).join(', ')}`; };
    svg.addEventListener('pointerdown', touch); svg.addEventListener('pointermove', touch);
    return h('section', {class: 'panel'}, h('h3', {}, 'So far, in \u00b0C'), h('ul', {class: 'key'}, use.map(i => h('li', {}, h('i', {class: `s${i + 1}`}), `${i + 1}. ${s.probes[i].name}`))), svg, tip);
  }
  const field = (id, label, value, more) => h('label', {class: 'field'}, h('span', {}, label), h('input', {id, value, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', ...more}));
  async function connect() {
    const k = {id: str(document.getElementById('tuya-id').value), secret: str(document.getElementById('tuya-secret').value)}, typed = str(document.getElementById('tuya-device')?.value); setup = {...k, device: typed};
    if (!k.id || !k.secret) return say('Paste in both the Access ID and the Access Secret.', true); if (busy) return;
    busy = true; setup.busy = true; say(''); draw(); let first = null, list = [], good = null;
    for (const host of HOSTS) {
      try {
        const x = {...k, host}, t = await signIn(x); let got = [];
        if (typed) { await get(x, `/v2.0/cloud/thing/${typed}/shadow/properties`, t.v); got = [{id: typed, name: 'IBBQ-4T'}]; }
        else for (const p of ['/v1.0/iot-01/associated-users/devices?size=50', '/v2.0/cloud/thing/device?page_no=1&page_size=20']) { try { const r = await get(x, p, t.v); got = arr(Array.isArray(r) ? r : r?.devices || r?.list); if (got.length) break; } catch (e) { first ||= e; } }
        if (got.length) { good = {x, t}; list = got; break; }
        setup.empty = true;
      } catch (e) { first ||= e; if (!(e instanceof Refused) || e.code === 1004) break; }
    }
    busy = false; setup.busy = false;
    if (!good) { setup.ask = true; say(first ? why(first) : 'That worked, but no thermometer was found. On the Tuya website, open your project, then Devices, and link your Smart Life account.', true); draw(); return; }
    token = good.t; s = {...s, ...good.x}; const bbq = list.filter(d => /bbq|probe|thermomet|inkbird/i.test([d.name, d.custom_name, d.product_name, d.productName, d.model].join(' ')));
    found = bbq.length === 1 ? bbq : list; if (found.length === 1) return pick(found[0].id); draw();
  }
  function pick(id) { s.device = id; found = []; setup = {}; keep(); say(''); draw(); tick(true); }
  function viewSetup() {
    const top = h('h2', {}, 'Thermometer');
    if (!plug()) return [top, h('p', {}, 'This only works in the app on your phone.')];
    if (found.length) return [top, h('p', {}, 'Which one is your thermometer?'), found.map(d => h('button', {style: 'width:100%;margin-bottom:10px', onclick: () => pick(d.id)}, str(d.custom_name) || str(d.name) || d.id))];
    return [top, h('p', {}, 'Connects your Inkbird IBBQ-4T. It must be working in the Smart Life app first.'), h('p', {}, 'Paste in the two keys from your project on the Tuya website. They stay on this phone, and are not put in your backups.'),
      field('tuya-id', 'Access ID', setup.id || s.id || ''), field('tuya-secret', 'Access Secret', setup.secret || '', {type: 'password'}), setup.ask ? field('tuya-device', 'Device ID, only if the app cannot find it by itself', setup.device || '') : null,
      h('button', {class: 'main', id: 'tuya-go', style: 'width:100%;margin-top:16px', disabled: !!setup.busy, onclick: connect}, setup.busy ? 'Connecting\u2026' : 'Connect'), h('p', {class: 'sub'}, 'Never share these keys, as they give access to everything in your Smart Life account.')];
  }
  function setProbe(i, patch) { const p = s.probes[i]; Object.assign(p, patch, Object.keys(patch).every(k => k === 'name') ? {} : {rung: 0, warm: false, rev: (p.rev || 0) + 1}); keep(); draw(); if (s.on && behind()) watch().catch(e => console.error(e)); }
  const degrees = (id, label, i, k) => h('label', {class: 'gap'}, h('span', {}, label), h('input', {id, inputmode: 'numeric', autocomplete: 'off', value: s.probes[i][k] || '', onfocus: e => e.target.select(), onchange: e => { const t = e.target.value.trim(), v = Math.round(Number(t)); if (!t || v >= 1 && v <= 400) setProbe(i, {[k]: t ? v : 0}); else { e.target.value = s.probes[i][k] || ''; say('Type a temperature in \u00b0C, such as 95.'); } }}));
  function card(p, i) {
    const t = now?.temps[i], n = i + 1, kind = h('select', {'aria-label': `What probe ${n} is in`, onchange: e => setProbe(i, {kind: e.target.value})}, [['meat', 'In the meat'], ['bbq', 'Measuring the BBQ'], ['off', 'Not using it']].map(([v, x]) => h('option', {value: v}, x))); kind.value = p.kind;
    const list = [...recipes.values()].filter(r => r.coreTempC).sort((x, y) => x.name.localeCompare(y.name)), from = h('select', {'aria-label': `Recipe for probe ${n}`, onchange: e => { const r = recipes.get(e.target.value); if (!r) return; const q = s.probes.findIndex(x => x.kind === 'bbq'), heat = num(r.cookTempC); if (q >= 0 && heat) Object.assign(s.probes[q], {low: heat - 15, high: heat + 15, rung: 0, warm: false, rev: (s.probes[q].rev || 0) + 1}); setProbe(i, {name: r.name.split(/ [\u2013-] /)[0].slice(0, 30), target: r.coreTempC}); }}, h('option', {value: ''}, 'Fill in from a recipe'), list.map(r => h('option', {value: r.id}, r.name)));
    return h('section', {class: 'panel probe'}, h('div', {class: 'reading'}, h('h3', {}, h('i', {class: `s${n}`}), `${n}. ${p.name}`), p.kind === 'off' ? null : h('b', {class: 'big'}, t == null ? 'No probe' : `${Math.round(t)} \u00b0C`)), p.kind === 'off' ? null : h('p', {class: 'sub'}, p.kind === 'meat' ? guess(i) : p.low && p.high && t != null ? t < p.low ? 'Colder than you want' : t > p.high ? 'Hotter than you want' : 'Just right' : ''),
      h('details', {}, h('summary', {}, p.kind === 'meat' ? p.target ? `Alarm at ${p.target} \u00b0C` : 'Set an alarm' : p.kind === 'bbq' ? p.low && p.high ? `Alarm outside ${p.low} to ${p.high} \u00b0C` : 'Set an alarm' : 'Use this probe'), h('div', {}, kind,
        p.kind === 'off' ? null : field(`probe-name-${n}`, 'Name', p.name, {maxlength: 30, onchange: e => setProbe(i, {name: str(e.target.value) || `Probe ${n}`})}),
        p.kind === 'meat' ? [list.length ? h('div', {style: 'margin-top:12px'}, from) : null, degrees(`target-${n}`, 'Ready at, in \u00b0C', i, 'target')] : p.kind === 'bbq' ? [degrees(`low-${n}`, 'Too cold under, in \u00b0C', i, 'low'), degrees(`high-${n}`, 'Too hot over, in \u00b0C', i, 'high')] : null)));
  }
  // The thermometer's own settings, to work out how its built-in alarm is set. Only reads. Leaves out the keys, the device ID and its network address.
  async function details() {
    const at = `/v2.0/cloud/thing/${s.device}/`, tried = async f => { try { return await f(); } catch (e) { console.error(e); return {failed: e.code || 0}; } };
    const x = await call(at + 'shadow/properties'), m = await tried(async () => { const r = await call(at + 'model'), d = typeof r.model === 'string' ? JSON.parse(r.model) : r.model; return d.services.flatMap(v => v.properties || []); });
    const secret = v => typeof v === 'string' && (v.includes(s.device) || /^([0-9a-f]{2}[:-]?){6}$/i.test(v));
    const lines = (x.properties || []).filter(q => q.dp_id !== 106).map(q => [q.dp_id, q.code, secret(q.value) ? 'left out' : JSON.stringify(q.value)].join(' | '));
    const rules = Array.isArray(m) ? m.map(q => [q.abilityId, q.code, q.accessMode, JSON.stringify(q.typeSpec)].join(' | ')) : [`not available (${m.failed})`];
    return ['Thermometer settings from What\u2019s Cooking', '', 'Now:', ...lines, '', 'Rules:', ...rules].join('\n');
  }
  async function showDetails() {
    const box = document.getElementById('thermodetails'); if (!box) return; box.replaceChildren(h('p', {role: 'status'}, 'Reading\u2026'));
    try {
      const text = await details(); box.replaceChildren(h('p', {}, 'This has no keys or passwords in it.'), h('button', {class: 'main', id: 'thermocopy', onclick: async () => { try { if (plug()?.Clipboard) await plug().Clipboard.write({string: text}); else await navigator.clipboard.writeText(text); say('Copied. Paste it to Claude.'); } catch (e) { console.error(e); say('Could not copy. Hold your finger on the text to copy it.', true); } }}, 'Copy it'), h('pre', {style: 'white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px;user-select:text;-webkit-user-select:text'}, text));
    } catch (e) { box.replaceChildren(h('p', {role: 'status'}, why(e))); }
  }
  async function battery() { if (behind() && onPage()) try { const x = await behind().state({since: 1e15}); if (x.free !== free) { free = x.free; redraw(); } } catch (e) { console.error(e); } }
  function view() {
    if (!ready()) return viewSetup();
    if (!now && !busy && !err) setTimeout(() => { tick(true); battery(); });
    const old = now && Date.now() - now.sent > OLD;
    return [h('h2', {}, 'Thermometer'), err ? h('p', {class: 'panel', id: 'thermoerr', role: 'status'}, err) : !now ? h('p', {role: 'status'}, 'Reading the thermometer\u2026') : old ? h('p', {class: 'panel', role: 'status'}, `The last reading was at ${clock(now.sent)}. Check the thermometer is on and has WiFi.`) : h('p', {class: 'sub', role: 'status'}, [`Read at ${clock(now.at)}`, now.battery != null && `battery ${now.battery}%`].filter(Boolean).join(', ')),
      s.probes.map(card),
      s.on ? h('button', {id: 'thermostop', style: 'width:100%', onclick: () => { s.on = 0; checked = 0; keep(); draw(); behind()?.stop().catch(e => console.error(e)); }}, 'Stop tracking') : h('button', {class: 'main', id: 'thermostart', style: 'width:100%', onclick: async () => { s.on = Date.now(); s.hist = []; s.probes.forEach(p => { p.rung = 0; p.warm = false; }); keep(); draw(); const N = plug()?.LocalNotifications; if (N && !await allowed(N).catch(() => false)) say('Notifications are blocked, so you will not hear any alarms. Allow them for What\u2019s Cooking in your phone settings.', true); if (behind()) { checked = Date.now(); await watch().catch(e => { console.error(e); s.on = 0; keep(); say('Tracking could not start. Close the app, open it and try again.', true); }); setTimeout(tick, 2500); draw(); } else tick(true); }}, 'Start tracking this cook'),
      h('p', {class: 'sub'}, s.on ? behind() ? 'You can lock your phone or use other apps. Your phone needs internet, and the thermometer needs WiFi.' : 'Keep this app open on the screen, or the alarms stop.' : 'Tracking turns on the alarms, the graph and the ready time.'),
      behind() && !free ? h('section', {class: 'panel', id: 'thermobattery'}, h('p', {}, 'Your phone may put the tracking to sleep on a long cook to save battery. Let the app keep running.'), h('button', {class: 'main', onclick: () => behind().battery().catch(e => { console.error(e); say('Open your phone settings, then Apps, What\u2019s Cooking, Battery, and choose Unrestricted.', true); })}, 'Keep it running')) : null,
      behind() ? h('button', {id: 'thermotest', style: 'width:100%;margin-bottom:14px', onclick: async () => { const N = plug()?.LocalNotifications; if (N && !await allowed(N).catch(() => false)) return say('Notifications are blocked. Allow them for What\u2019s Cooking in your phone settings.', true); behind().test().catch(e => console.error(e)); say('Lock your phone now. The alarm will ring in 10 seconds.'); }}, 'Test the alarm') : null, chart(),
      h('details', {}, h('summary', {}, 'Thermometer settings'), h('div', {}, h('p', {}, 'Do the temperatures look far too high or too low? Try the other way of reading them.'), h('button', {onclick: () => { s.celsius = !s.celsius; s.hist = []; now = null; keep(); draw(); if (s.on && behind()) watch().catch(e => console.error(e)); }}, 'Change how it is read'), h('p', {style: 'margin-top:14px'}, 'For working out the thermometer\u2019s own beep:'), h('button', {id: 'thermoread', onclick: showDetails}, 'Read its settings'), h('div', {id: 'thermodetails'}), h('button', {class: 'link', style: 'display:block;margin-top:14px', onclick: () => { behind()?.stop().catch(e => console.error(e)); s = {...fresh(), id: s.id}; token = now = null; err = ''; last = 0; keep(); draw(); }}, 'Disconnect the thermometer'))) ];
  }
  if (plug()) { timer = setInterval(() => tick(), 5000); document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); battery(); } }); setTimeout(battery); behind()?.addListener?.('open', () => { location.hash = 'thermo'; }); }
  return {view, decode, tick, tracking: () => !!s.on};
};

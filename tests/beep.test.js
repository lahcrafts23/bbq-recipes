// Working out how the thermometer's own alarm is set, against pretend thermometers that each store it a different way.
const {chromium} = require('./quiet.js'), http = require('http'), fs = require('fs'), path = require('path'), a = require('assert'), C = require('crypto');
const root = path.join(__dirname, '../www'), srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html'}[path.extname(f)] || ''); r.end(fs.readFileSync(f)); }).listen(8147);
const F = c => c * 1.8 + 32, sha = t => C.createHash('sha256').update(t).digest('hex');
function device(o) {
  const d = {size: 16, slot: 0, unit: 'f', by: 100, low: false, temp: 45, ringer: true, sound: true, preset: Buffer.alloc(o.size || 16).toString('base64'), writes: 0, ...o};
  d.beeping = () => { const b = Buffer.from(d.preset, 'base64'), v = b.readUInt16LE(d.slot), t = d.unit === 'f' ? F(d.temp) : d.temp; return !d.dead && v > 0 && t >= v / d.by; };
  d.tuya = (o, now) => {
    const u = new URL(o.url), p = u.pathname + u.search, H = o.headers, tok = H.access_token || '', yes = result => ({status: 200, data: {success: true, result}}), no = (code, msg) => ({status: 200, data: {success: false, code, msg}});
    const want = C.createHmac('sha256', 'x').update('i' + tok + H.t + o.method + '\n' + sha(o.data || '') + '\n\n' + p).digest('hex').toUpperCase(); if (H.sign !== want) return no(1004, 'sign invalid');
    if (p.startsWith('/v1.0/token')) return yes({access_token: 'tok', expire_time: 7200});
    if (o.method === 'POST') {
      if (d.readonly) return no(1106, 'permission deny'); let set; if (p.endsWith('/issue')) { if (d.old) return no(1108, 'uri path invalid'); set = JSON.parse(JSON.parse(o.data).properties); } else set = Object.fromEntries(JSON.parse(o.data).commands.map(c => [c.code, c.value]));
      if ('Preset_Temperature' in set) { a.equal(Buffer.from(set.Preset_Temperature, 'base64').length, d.size); d.preset = set.Preset_Temperature; } if ('Ringer_Or_Silent' in set) d.ringer = set.Ringer_Or_Silent; d.writes++; return yes(true);
    }
    const b = Buffer.alloc(16); [d.temp, 24, 24, 24].forEach((c, i) => b.writeInt32LE(Math.round(F(c) * 100), i * 4));
    return yes({properties: [{dp_id: 107, code: 'Temperature_1_2_3_4', value: b.toString('base64'), time: now}, {dp_id: 106, code: 'Preset_Temperature', value: d.preset}, {dp_id: 105, code: 'Alert_State', value: d.beeping() && d.tells ? 1 : 0}, {dp_id: 104, code: 'Ringer_Or_Silent', value: d.ringer}, {dp_id: 111, code: 'Probe_Fault', value: 0}, {dp_id: 101, code: 'Battery_Percentage', value: 80}]});
  };
  return d;
}
const cases = [
  [{}, {slot: 0, unit: 'f', by: 100}], [{slot: 2, unit: 'c', by: 10}, {slot: 2, unit: 'c', by: 10}], [{size: 8, unit: 'c', by: 100, old: true}, {slot: 0, unit: 'c', by: 100}], [{slot: 2, unit: 'f', by: 1, tells: true}, {slot: 2, unit: 'f', by: 1}],
  [{unit: 'c', by: 1, tells: true, sound: false}, {slot: 0, unit: 'c', by: 1}], [{dead: true, preset: Buffer.from([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 9]).toString('base64')}, null], [{readonly: true}, 'refused'],
];
(async () => {
  const b = await chromium.launch();
  await Promise.all(cases.map(async ([o, want], n) => {
    const d = device(o), was = d.preset, c = await b.newContext({viewport: {width: 360, height: 780}}), p = await c.newPage(), errs = []; p.setDefaultTimeout(20000); p.on('pageerror', e => errs.push(e.message)); await p.clock.install({time: new Date('2026-12-28T10:00:00')});
    let time = 0; await p.exposeFunction('tuya', async (q, t) => { time = t; return d.tuya(q, t); });
    await p.addInitScript(() => { if (!localStorage.thermo) localStorage.thermo = JSON.stringify({id: 'i', secret: 'x', host: 'openapi.tuyaus.com', device: 'd'}); window.Capacitor = {isNativePlatform: () => true, Plugins: {ScreenOn: {set: async () => {}, build: async () => ({build: 0})}, CapacitorHttp: {request: q => window.tuya(q, Date.now())}, Clipboard: {write: async x => { window.copied = x.string; }}, LocalNotifications: {checkPermissions: async () => ({display: 'granted'}), createChannel: async () => {}, schedule: async () => {}, cancel: async () => {}, addListener: () => {}}}}; });
    await p.route('https://api.github.com/**', r => r.abort()); await p.goto('http://localhost:8147/#thermo'); await p.waitForSelector('.reading >> text=45 °C'); await p.click('text=Thermometer settings'); await p.click('#thermobeep');
    // the person: listens, and taps what they hear
    const hear = () => d.beeping() && (d.sound || !d.ringer), saved = () => p.evaluate(() => JSON.parse(localStorage.thermo)), tap = t => p.click(`#hunt >> text="${t}"`); let end = '';
    for (let i = 0; i < 400 && !end; i++) {
      const [t, up] = await p.evaluate(() => { const e = document.querySelector('#hunt'); return [e.innerText, e.querySelectorAll('button').length]; });
      if (/It works|None of those|will not let/.test(t)) end = t; else if (!up) await p.waitForTimeout(8);
      else if (/Listen/.test(t)) { if (hear()) { if (n === 0) await p.screenshot({path: path.join(__dirname, 'shots/47-hunt.png')}); await tap('It beeped'); } else await p.clock.runFor(15100); }
      else if (/go quiet/.test(t)) await tap(hear() ? 'It keeps beeping' : 'It is quiet'); else if (/One more time/.test(t)) await tap(hear() ? 'Yes, it beeped' : 'No, wait 20 seconds first'); else if (/hear it/.test(t)) await tap(hear() ? 'Yes' : 'No');
    }
    const s = await saved();
    if (want === 'refused') { a.match(end, /will not let the app change/); a.equal(d.writes, 0); }
    else if (!want) { a.match(end, /back as they were/); a.equal(d.preset, was); await p.click('#huntcopy'); a.match(await p.evaluate(() => copied), /12\. slot 2 c x1: sent/); a.equal(s.beepWas, undefined); a.equal(s.beep, undefined); }
    else {
      a.match(end, /It works/, JSON.stringify(o)); a.deepEqual({slot: s.beep.slot, unit: s.beep.unit, by: s.beep.by}, want); a.ok(!d.beeping());
      // a tracked cook sets it, a changed alarm changes it, and stopping clears it
      const at = i => Buffer.from(d.preset, 'base64').readUInt16LE(i * d.size / 4 + d.slot) / d.by, deg = c => d.unit === 'f' ? F(c) : c, until = async f => { for (let i = 0; i < 100 && !f(); i++) { await p.clock.runFor(200); await p.waitForTimeout(5); } a.ok(f(), d.preset); };
      await p.click('#huntstop'); await p.click('.probe >> nth=0 >> summary'); await p.fill('#target-1', '95'); await p.locator('#target-1').blur(); await p.click('#thermostart'); await until(() => Math.abs(at(0) - deg(95)) < 1); a.equal(at(1), 0);
      await p.fill('#target-1', '40'); await p.locator('#target-1').blur(); await until(() => d.beeping()); await p.click('#thermostop'); await until(() => /^A+=*$/.test(d.preset));
    }
    // closed half way through: the old settings go back at the next test, and Stop puts them back straight away
    if (n === 5) { await p.click('#huntstop'); await p.click('text=Thermometer settings'); await p.click('#thermobeep'); await p.waitForSelector('text=Try 1 of'); a.notEqual(d.preset, was); await p.click('#huntstop'); await p.waitForSelector('#thermostart'); a.equal(d.preset, was); }
    if (n === 5) { await p.click('text=Thermometer settings'); await p.click('#thermobeep'); await p.waitForSelector('text=Try 1 of'); a.notEqual(d.preset, was); await p.reload(); await p.waitForSelector('#thermostart'); await p.clock.runFor(3500); for (let i = 0; i < 100 && d.preset !== was; i++) await p.waitForTimeout(10); a.equal(d.preset, was); }
    a.deepEqual(errs, []); await c.close();
  }));
  console.log('beep ok'); await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });

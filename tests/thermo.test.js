// The Inkbird thermometer, against a pretend Tuya that checks every signature on its own.
const {chromium} = require('./quiet.js'), http = require('http'), fs = require('fs'), path = require('path'), a = require('assert'), C = require('crypto');
const root = path.join(__dirname, '../www'), srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html'}[path.extname(f)] || ''); r.end(fs.readFileSync(f)); }).listen(8145);
const f = c => Math.round((c * 1.8 + 32) * 100), raw = l => { const b = Buffer.alloc(16); l.forEach((c, i) => b.writeInt32LE(c == null ? -10 : f(c), i * 4)); return b.toString('base64'); };
let temps = [24.4, null, null, 210], sent = 0, mode = 'ok', calls = 0; const ID = 'testid', SECRET = 'testsecret';
function tuya(o) {
  const u = new URL(o.url), p = u.pathname + u.search, H = o.headers, tok = H.access_token || '', no = (code, msg) => ({status: 200, data: {success: false, code, msg}}), yes = result => ({status: 200, data: {success: true, result}}); calls++;
  if (mode === 'down') throw new Error('offline'); if (H.client_id !== ID) return no(1005, 'clientId is invalid');
  const want = C.createHmac('sha256', SECRET).update(ID + tok + H.t + 'GET\n' + C.createHash('sha256').update('').digest('hex') + '\n\n' + p).digest('hex').toUpperCase(); if (H.sign !== want) return no(1004, 'sign invalid');
  if (p.startsWith('/v1.0/token')) return yes({access_token: 'tok' + (mode === 'renew' ? 2 : 1), expire_time: 7200}); if (!tok || mode === 'renew' && tok === 'tok1') return no(1010, 'token invalid');
  if (mode === 'expired') return no(28841002, 'Your subscription to cloud development plan has expired.');
  if (p.includes('associated-users')) return yes({devices: mode === 'none' || u.host !== 'openapi.tuyaus.com' ? [] : [{id: 'lamp', name: 'Lamp'}, {id: 'dev1', name: 'IBBQ-4T'}]}); if (p.includes('thing/device?')) return yes([]);
  if (p === '/v2.0/cloud/thing/dev1/shadow/properties') return yes({properties: [{dp_id: 107, value: raw(temps), time: sent || Date.now()}, {dp_id: 101, value: 80, time: 1}, {dp_id: 111, value: 6, time: 1}, {dp_id: 149, code: 'mac', value: 'AA:BB:CC:DD:EE:01'}, {dp_id: 150, code: 'x', value: 'aabbccddee02'}, {dp_id: 120, code: 'preset', value: 'AAAA'}]}); if (p === '/v2.0/cloud/thing/dev1/model') return mode === 'nomodel' ? no(1106, 'no') : yes({model: JSON.stringify({services: [{properties: [{abilityId: 120, code: 'preset', accessMode: 'rw', typeSpec: {type: 'raw', maxlen: 32}}]}]})}); return no(1106, 'permission deny');
}
const file = {format: 'bbq-recipes', version: 1, recipes: [{id: 'b', name: 'Brisket \u2013 Low and Slow', type: 'Beef', cookTempC: 120, coreTempC: 95, steps: ['Cook.'], ingredients: [{item: 'brisket', amount: 5, unit: 'kg', grams: 5000, main: true}]}]};
(async () => {
  const b = await chromium.launch(), c = await b.newContext({viewport: {width: 360, height: 780}}), p = await c.newPage(), errs = []; p.setDefaultTimeout(6000); p.on('pageerror', e => errs.push(e.message)); await p.clock.install({time: new Date('2026-12-28T10:00:00')});
  const real = Date.now, at = () => p.evaluate(() => Date.now()); await p.exposeFunction('tuya', async o => { sent = await at(); return tuya(o); });
  await p.addInitScript(() => { window.rang = []; window.lit = false; window.Capacitor = {isNativePlatform: () => true, Plugins: {ScreenOn: {set: async o => { window.lit = o.on; }, build: async () => ({build: 0})}, CapacitorHttp: {request: o => window.tuya(o)},
    LocalNotifications: {checkPermissions: async () => ({display: 'granted'}), requestPermissions: async () => ({display: 'granted'}), createChannel: async () => {}, schedule: async o => { rang.push(...o.notifications.map(n => n.title)); }, cancel: async () => {}, addListener: () => {}}}}; });
  await p.route('https://api.github.com/**', r => r.abort()); await p.goto('http://localhost:8145/'); await p.setInputFiles('#file', {name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file))}); await p.waitForSelector('.item, .filters');
  const shot = n => p.screenshot({path: path.join(__dirname, 'shots', n + '.png'), fullPage: true}), say = t => p.waitForSelector('#msg >> text=' + t), rang = () => p.evaluate(() => rang), leave = async (q, v) => { await p.fill(q, v); await p.locator(q).blur(); };
  await p.click('#menu'); await p.click('.menuitem >> text=Thermometer'); await p.waitForSelector('#tuya-id'); await shot('43-setup');
  // each thing that can go wrong while connecting
  await p.fill('#tuya-id', 'nope'); await p.fill('#tuya-secret', SECRET); await p.click('#tuya-go'); await say('Tuya does not know that Access ID'); await p.fill('#tuya-id', ID); await p.fill('#tuya-secret', 'wrong'); await p.click('#tuya-go'); await say('The Access Secret does not match');
  mode = 'none'; await p.fill('#tuya-secret', SECRET); await p.click('#tuya-go'); await say('That worked, but no thermometer was found'); mode = 'ok'; await p.click('#tuya-go');
  // 24 degrees, as in Smart Life, two empty sockets, and a hot BBQ
  await p.waitForSelector('.reading >> text=24 °C'); await p.waitForSelector('.reading >> text=210 °C'); a.equal(await p.locator('text=No probe').count(), 2); await p.waitForSelector('text=battery 80%'); a.equal(await p.evaluate(() => lit), true);
  // the alarms come from the recipe
  await p.click('.probe >> nth=0 >> summary'); await p.selectOption('[aria-label="Recipe for probe 1"]', 'b'); await p.waitForSelector('text=Alarm at 95 °C'); await p.waitForSelector('text=Alarm outside 105 to 135 °C'); await p.waitForSelector('h3 >> text=1. Brisket');
  temps = [60, null, null, 90]; await p.click('#thermostart'); await p.waitForSelector('text=Keep this app open'); const go = async n => { for (let i = 0; i < n; i++) { await p.clock.runFor(30000); await p.waitForTimeout(12); temps[0] += .25; } };
  await go(4); a.deepEqual(await rang(), []);                                              // still warming up, so no cold alarm
  temps[3] = 120; await go(40); await p.waitForSelector('text=/Ready about .* in/'); await shot('44-thermo'); temps[3] = 80; await go(4); a.deepEqual(await rang(), ['The BBQ is too cold']); await go(32); a.equal((await rang()).length, 2); temps[3] = 121; await go(2);
  await p.locator('.thermo').click({position: {x: 100, y: 80}}); await p.waitForSelector('#thermotip >> text=/Brisket \\d+ °C/');
  temps[0] = 95.2; await go(3); await p.waitForSelector('text=Ready'); const all = await rang(); a.equal(all.filter(t => t === 'Brisket is ready').length, 1);
  // a new sign-in when the old one runs out, a lost connection, a plan that has run out
  mode = 'renew'; await go(2); a.equal(await p.locator('#thermoerr').count(), 0); mode = 'down'; await go(14); await p.waitForSelector('#thermoerr >> text=Could not reach Tuya'); a.ok((await rang()).includes('No temperatures')); mode = 'expired'; await go(3); await p.waitForSelector('text=Extend Trial Period'); mode = 'ok'; await go(3); a.equal(await p.locator('#thermoerr').count(), 0);
  // about two calls a minute, and none once it is stopped and off the page
  // the temperatures follow you to the pages used while cooking, and keep changing there
  const keepAt = temps; temps = [61, null, null, 118]; await p.evaluate(() => { location.hash = 'cook-b'; }); await p.waitForSelector('text=Step 1 of 1'); await go(2); await p.waitForSelector('#temps >> text=/Brisket 61° of \\d+°/'); temps = [64, null, null, 118]; await go(2); await p.waitForSelector('#temps >> text=64°'); await p.waitForSelector('#temps >> text=118°'); await p.waitForSelector('#temps >> text=/BBQ 118/'); await shot('59-strip'); await p.evaluate(() => { location.hash = 'recipes'; }); await p.waitForSelector('#tofilter'); await p.click('#temps'); await p.waitForSelector('#thermostop'); temps = keepAt;
  const was = calls; await go(10); a.ok(calls - was <= 11, String(calls - was)); await p.click('#thermostop'); await p.evaluate(() => { location.hash = 'recipes'; }); await p.waitForTimeout(50); const then = calls; await go(6); a.equal(calls, then);
  // the keys never go into a backup
  a.ok(!(await p.evaluate(async () => JSON.stringify(await new Promise(r => { const q = indexedDB.open('bbq-recipes'); q.onsuccess = () => { const t = q.result.transaction('mine').objectStore('mine').getAll(); t.onsuccess = () => r(t.result); }; })))).includes(SECRET));
  await p.goto('http://localhost:8145/#thermo'); await p.waitForSelector('.reading >> text=121 °C'); await p.click('text=Thermometer settings');
  // the settings it reads out have the codes in them, but no keys, device ID or network address, and stay put while they are copied
  await p.click('#thermoread'); await p.waitForSelector('#thermodetails pre'); const seen = await p.innerText('#thermodetails pre'); a.match(seen, /120 \| preset \| "AAAA"/); a.match(seen, /120 \| preset \| rw \| .*"maxlen":32/); a.match(seen, /150 \| x \| left out/); for (const t of [ID, SECRET, 'dev1', 'AA:BB', 'aabbcc']) a.ok(!seen.includes(t), t);
  await go(3); a.equal(await p.innerText('#thermodetails pre'), seen); await shot('46-details'); mode = 'nomodel'; await p.click('#thermoread'); await p.waitForSelector('#thermodetails >> text=not available (1106)'); mode = 'ok'; await p.click('text=Disconnect the thermometer'); await p.waitForSelector('#tuya-id'); a.ok(!(await p.evaluate(() => localStorage.thermo)).includes(SECRET));
  a.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); a.deepEqual(errs, []); console.log('thermo ok'); await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });

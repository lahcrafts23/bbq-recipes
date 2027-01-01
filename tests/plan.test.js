const {chromium} = require('./quiet.js'), http = require('http'), fs = require('fs'), path = require('path'), a = require('assert');
const root = path.join(__dirname, '../www'), srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html'}[path.extname(f)] || ''); r.end(fs.readFileSync(f)); }).listen(8125);
const steps = ['Light the charcoal.', 'Put the meat on.', 'Wrap it.', 'Rest it.'], kettle = {setup: 'Bank the coals.', steps: ['Light it.', 'Cook it.'], tempC: 120, minutes: 300};
const base = {type: 'Beef', serves: 6, meatGrams: 3000, prepMin: 20, cookMin: 360, coreTempC: 95, ingredients: [{item: 'brisket', amount: 3, unit: 'kg', grams: 3000, main: true}], steps, versions: {kettle}};
const file = {format: 'bbq-recipes', version: 1, recipes: [{...base, id: 'full', name: 'Brisket', gaps: {photo: [40, 240, 120, 60], kettle: [40, 300]}}, {...base, id: 'old', name: 'Old one', gaps: {photo: [1, 2]}}, {...base, id: 'wine', name: 'Plum wine', meatGrams: null, gaps: {photo: [60, 2880, 40000, 259200], kettle: [40, 300]}}]};
(async () => {
  const b = await chromium.launch(), c = await b.newContext({viewport: {width: 390, height: 800}, timezoneId: 'Pacific/Auckland'}), p = await c.newPage(), errs = [];
  p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message)); await p.clock.install({time: new Date('2027-01-08T20:00:00Z')});   // Sat 9 am in NZ
  await p.addInitScript(() => { window.log = {on: [], off: []}; window.allow = 'granted'; window.Capacitor = {isNativePlatform: () => true, Plugins: {LocalNotifications: {checkPermissions: async () => ({display: allow}), requestPermissions: async () => ({display: allow}), createChannel: async () => {}, schedule: async o => log.on.push(o.notifications), cancel: async o => log.off.push(...o.notifications.map(n => n.id)), addListener: (n, f) => { window.tap = f; }}}}; });
  await p.goto('http://localhost:8125/'); await p.setInputFiles('#file', {name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file))});
  await p.click('.item >> text=All recipes'); await p.click('.item >> text=Brisket'); await p.click('text=Plan my cook'); await p.waitForSelector('#eat');
  a.equal(await p.inputValue('#eat'), '2027-01-09T18:00'); const t = async () => (await p.locator('ol .time').allInnerTexts()).map(x => x.replace(/[\u202f\u00a0]/g, ' '));
  a.deepEqual(await t(), ['9:20 am', '10:00 am', '2:00 pm', '4:00 pm', '6:00 pm']);     // 7 h 40 of cooking and 1 h spare
  await p.click('text=Remind me at each step'); await p.waitForSelector('text=Reminders are on'); let on = await p.evaluate(() => log.on.at(-1).map(n => [n.id, n.schedule.at.toISOString(), n.title])); a.equal(on.length, 5); a.equal(on[0][1], '2027-01-08T20:20:00.000Z');
  await p.click('[aria-label="Spare time"] >> text=30 min'); await p.waitForFunction(() => log.on.length === 2); a.equal((await p.evaluate(() => log.off)).length, 5); a.equal((await t())[0], '9:50 am');
  await p.screenshot({path: path.join(__dirname, 'shots/4-plan.png'), fullPage: true});
  await p.clock.setFixedTime(new Date('2027-01-08T21:45:00Z')); await p.locator('ol li').nth(1).getByText('Starting this now').click(); await p.waitForSelector('text=You started this at');   // 10:45, 15 min late
  a.deepEqual((await t()).map(x => x.replace(' (now)', '')).slice(1), ['10:45 am', '2:45 pm', '4:45 pm', '5:45 pm']); a.equal(await p.locator('li.now').count(), 1);
  await p.click('summary >> text=Change how long'); await p.fill('#gap1', '300'); await p.locator('#gap1').blur(); await p.waitForSelector('text=later than you wanted'); a.equal((await t())[4], '6:45 pm');
  await p.fill('#eat', '2027-01-09T12:00'); await p.locator('#eat').blur(); await p.waitForSelector('text=You needed to start at'); await p.click('text=instead'); await p.waitForSelector('text=Start at');
  await p.click('#way button:not(:first-child) >> text=Charcoal'); await p.waitForFunction(() => document.querySelectorAll('ol .time').length === 3);
  await p.click('text=Clear this plan'); await p.waitForSelector('text=Plan my cook'); a.equal(await p.locator('ol .time').count(), 0); a.equal(await p.evaluate(() => log.on.flat().length - log.off.length), 0);
  await p.goBack(); await p.click('.item >> text=Old one'); await p.click('text=Plan my cook'); await p.waitForSelector('text=no step times yet'); a.ok(await p.isVisible('.plan >> text=Start cooking')); a.ok(await p.isVisible('.plan >> text=Light the BBQ'));
  await p.evaluate(() => { window.allow = 'denied'; }); await p.click('text=Remind me at each step'); await p.waitForSelector('text=Reminders are blocked');
  await p.evaluate(() => tap({notification: {extra: {recipe: 'full'}}})); await p.waitForSelector('h2 >> text=Brisket');
  await p.evaluate(() => { location.hash = 'wine'; }); await p.click('text=Plan my cook'); await p.waitForSelector('ol .time'); const w = await t(); a.equal(w.length, 5); a.match(w[4], /7 Aug/); a.match(w[3], /8 Feb/);   // months of ageing: dates, not just weekdays
  a.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); a.deepEqual(errs, []); console.log('plan ok'); await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });

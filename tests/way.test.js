const {chromium} = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), a = require('assert');
const root = path.join(__dirname, '../www'), srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html'}[path.extname(f)] || ''); r.end(fs.readFileSync(f)); }).listen(8132);
const ing = [{item: 'pork ribs', amount: 1, unit: 'kg', grams: 1000, main: true}];
const file = {format: 'bbq-recipes', version: 1, recipes: [
  {id: 'ribs', name: 'Ribs', type: 'Pork', serves: 4, cookMin: 300, cookTempC: 120, ingredients: ing, steps: ['Light the charcoal.', 'Smoke them.'], gaps: {photo: [30, 300], kettle: [20, 280]}, versions: {kettle: {setup: 'Coals to one side of the kettle.', steps: ['Light it.', 'Lid on.'], tempC: 125, minutes: 280}}},
  {id: 'rub', name: 'Rub', type: 'Rubs', ingredients: [{item: 'salt', amount: 1, unit: 'tbsp', grams: 18, gPerMl: 1.2}], steps: ['Mix.'], versions: {}}, {id: 'wine', name: 'Plum wine', type: 'Other', ingredients: ing, steps: ['Wait.'], versions: {}}]};
const ok = {bbq: 1, works: 'yes', answer: 'Less smoke, still tender.', version: {setup: 'Fan oven, middle rack.', steps: ['Heat the oven.', 'Bake them.', 'Rest.'], minutes: [15, 180, 10], tempC: 140, cookMin: 180}, tips: ['Add smoked paprika.']};
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({viewport: {width: 360, height: 780}})).newPage(), errs = []; p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { window.clip = ''; window.Capacitor = {isNativePlatform: () => true, Plugins: {Clipboard: {write: async o => { clip = o.string; }, read: async () => ({value: clip})}, Share: {share: async () => {}}}}; });
  const up = () => p.setInputFiles('#file', {name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file))}), go = id => p.evaluate(i => { location.hash = i; }, id), way = t => p.click(`#way .ways >> text=${t}`), give = t => p.evaluate(x => { clip = x; }, t), paste = () => p.click('button >> text=Paste Claude');
  await p.goto('http://localhost:8132/'); await up(); await p.waitForSelector('.section');
  for (const id of ['rub', 'wine']) { await go(id); await p.waitForSelector('text=Want to change it'); a.equal(await p.locator('#way').count(), 0); }
  await go('ribs'); await p.waitForSelector('#way'); a.equal(await p.locator('#way .small').count(), 2);
  await way('Charcoal'); await p.waitForSelector('text=Showing a charcoal BBQ version'); a.match(await p.innerText('#way'), /125 °C, 4 h 40 min/); await p.waitForSelector('ol >> text=Lid on.'); await p.waitForSelector('text=one side of the charcoal BBQ');
  await way('Oven'); await p.waitForSelector('text=no oven version of this yet'); await p.click('text=Not now'); await p.waitForSelector('text=Showing a charcoal BBQ version'); await way('Oven');
  await p.click('text=Write an oven version'); await p.waitForSelector('button >> text=Paste Claude'); await p.waitForFunction(() => /a home oven/.test(clip)); const q = await p.evaluate(() => clip); a.match(q, /2\. \[300 min\] Smoke them/); a.match(q, /- 1 kg pork ribs/); fs.writeFileSync(path.join(__dirname, 'shots/way-question.txt'), q);
  await paste(); await p.waitForSelector('text=not look like the whole answer'); await give('{"bbq":1,"works":"yes","answer":"x","changes":[]}'); await paste(); await p.waitForSelector('text=different question');
  await p.reload(); await p.waitForSelector('button >> text=Paste Claude'); await give('Sure.\n```json\n' + JSON.stringify(ok) + '\n```'); await paste();                     // survives the app being closed
  await p.waitForSelector('text=Showing an oven version'); await p.waitForSelector('ol >> text=Bake them.'); await p.waitForSelector('text=Add smoked paprika'); await p.screenshot({path: path.join(__dirname, 'shots/17-way.png'), fullPage: true});
  await p.click('text=Plan my cook'); await p.waitForSelector('ol .time'); a.ok(await p.locator('ol .time').count() >= 3);
  await way('As written'); await p.waitForSelector('ol >> text=Smoke them.');
  await up(); await p.waitForSelector('text=Updated 3 recipes'); await go('ribs'); await p.waitForSelector('#way'); a.equal(await p.locator('#way .small').count(), 1);           // the sorter's file does not wipe it
  await way('Normal BBQ'); await p.screenshot({path: path.join(__dirname, 'shots/18-way-ask.png')}); await p.click('text=Write a normal BBQ version'); await p.waitForFunction(() => /which burners/.test(clip)); await give('{"bbq":1,"works":"no","answer":"Too hot.","version":null}'); await paste(); await p.waitForSelector('text=will not work well'); await p.click('#way >> text=OK'); a.equal(await p.locator('#way .small').count(), 1);
  a.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); a.deepEqual(errs, []); console.log('way ok'); await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });

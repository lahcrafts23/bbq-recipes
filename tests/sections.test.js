const {chromium} = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), a = require('assert');
const root = path.join(__dirname, '../www'), srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html'}[path.extname(f)] || ''); r.end(fs.readFileSync(f)); }).listen(8129);
const rec = (id, name, type, step) => ({id, name, type, ingredients: [{item: 'salt', amount: 1, unit: 'tsp', grams: 6}], steps: [step], versions: {}});
const file = {format: 'bbq-recipes', version: 1, recipes: [rec('a', 'Brisket', 'Beef', 'Light the charcoal.'), rec('b', 'Roast chook', 'Chicken', 'Put it in the oven.'), rec('c', 'Brownies', 'Bread and sweets', 'Mix.'), rec('d', 'Plum wine', 'Other', 'Wait.')]};
(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async () => { const p = await (await b.newContext({viewport: {width: 360, height: 780}, acceptDownloads: true})).newPage(); p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message)); await p.goto('http://localhost:8129/'); return p; };
  const up = (p, o) => p.setInputFiles('#file', {name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(o))});
  const home = async p => { await p.click('#menu'); const t = (await p.locator('.menuitem').allInnerTexts()).map(t => t.split(/\n+/)), n = Object.fromEntries(t.slice(1, t.findIndex(x => /^Rubs for/.test(x[0]))).filter(x => x.length > 1)); await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.getElementById('drawer').open); return n; };
  const p = await open(); await up(p, file); await p.waitForSelector('.section');
  a.deepEqual(await home(p), {Favourites: 'None yet', 'Charcoal BBQ': '1', 'Normal BBQ': 'None yet', Oven: '1', 'Everyday dinners': 'None yet', 'Slow cooker': 'None yet', 'Baking and sweets': '1', 'Drinks and preserves': '1', 'All recipes': '4'});
  await p.screenshot({path: path.join(__dirname, 'shots/8-home.png'), fullPage: true});
  // add, rename, reorder
  await p.click('#menu'); await p.click('#drawer >> text=Add or change sections'); await p.fill('#newsec', 'oven'); await p.click('button >> text=Add section'); await p.waitForSelector('text=already have a section');
  await p.fill('#newsec', 'Camping'); await p.click('button >> text=Add section'); await p.waitForSelector('text=Added Camping'); await p.locator('#secs input').nth(3).fill('Weeknights'); await p.locator('#secs li').nth(7).locator('text=Move up').click();
  await p.waitForFunction(() => document.querySelectorAll('#secs input')[6].value === 'Camping'); await p.screenshot({path: path.join(__dirname, 'shots/9-sections.png'), fullPage: true});
  // put one recipe in two sections, then take its first one away
  await p.goBack(); await p.click('#menu'); await p.click('#drawer >> text=Charcoal BBQ'); await p.click('.item >> text=Brisket'); await p.click('summary >> text=Section: Charcoal BBQ'); await p.click('#where button >> text=Camping'); await p.waitForSelector('summary >> text=Section: Charcoal BBQ, Camping'); await p.locator('#where').scrollIntoViewIfNeeded(); await p.screenshot({path: path.join(__dirname, 'shots/10-move.png')});
  await p.goBack(); await p.goBack(); let n = await home(p); a.equal(n.Camping, '1'); a.equal(n['Charcoal BBQ'], '1'); a.equal(n.Weeknights, 'None yet');
  // removing a section keeps its recipes
  await p.click('#menu'); await p.click('#drawer >> text=Add or change sections'); await p.locator('#secs li').nth(2).locator('text=Remove').click(); await p.waitForSelector('text=Its 1 recipe will be kept'); await p.click('button >> text=Remove section'); await p.waitForFunction(() => document.querySelectorAll('#secs input').length === 7);
  await p.reload(); await p.goto('http://localhost:8129/#recipes'); await p.waitForSelector('.section'); a.equal(await p.locator('.section').count(), 2); await p.selectOption('#by-cook', {label: 'Camping (1)'}); await p.waitForSelector('.item >> text=Brisket'); a.equal(await p.locator('.item').count(), 1); await p.goBack(); await p.waitForSelector('.section'); n = await home(p); a.equal(n['Not in a section'], '1'); a.equal(n.Oven, undefined); a.equal(n['All recipes'], '4');
  // the same file again must not undo any of it, and a backup carries it to another phone
  await up(p, file); await p.waitForSelector('text=Updated 4 recipes'); a.deepEqual(await home(p), n);
  await p.click('#menu'); await p.click('#drawer >> text=Open a file or back up'); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("Save a backup")')]); const bk = JSON.parse(fs.readFileSync(await dl.path())); a.ok(!bk.mine.some(m => m.id === '_app'));
  const p2 = await open(); await up(p2, bk); await p2.waitForSelector('.section'); a.deepEqual(await home(p2), n);
  await p2.fill('#find', 'brow'); await p2.waitForSelector('h2 >> text=Search'); a.equal(await p2.locator('.item').count(), 1); a.ok(await p2.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  a.deepEqual(errs, []); console.log('sections ok'); await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });

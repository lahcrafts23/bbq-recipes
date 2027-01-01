const {chromium} = require('./quiet.js'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '../www'), T = {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.woff2': 'font/woff2'};
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', T[path.extname(f)] || ''); r.end(fs.readFileSync(f)); }).listen(8124);
const ver = n => ({setup: n + ' set up.', steps: [n + ' step.'], tempC: 130, minutes: 200});
const file = {format: 'bbq-recipes', version: 1, recipes: [
  {id: 'r1', name: 'Test <b>shoulder</b> with a fairly long name to wrap', type: 'Pork', serves: 8, meatGrams: 2000, prepMin: 30, cookMin: 480, cookTempC: 120, coreTempC: 95, ingredients: [{item: 'pork shoulder', amount: 2, unit: 'kg', grams: 2000, main: true, original: '2kg shoulder'}, {item: 'brown sugar', amount: 2, unit: 'tbsp', grams: 25, gPerMl: .83, group: 'Rub'}, {item: 'paprika', amount: 1, unit: 'tbsp', grams: 7, gPerMl: .47, group: 'Rub'}, {item: 'water', amount: null}], steps: ['Rub with 32 g of rub.', 'Cook to 95 °C.'], versions: {kettle: ver('Kettle'), oven: ver('Oven'), gas: ver('Gas')}, swaps: [{from: 'Paprika', to: 'smoked paprika', how: 'Same amount.'}], warning: ''},
  {id: 'r2', name: 'Plain glaze', type: 'Sauces and marinades', ingredients: [{item: 'honey', amount: 60, unit: 'ml', grams: 85}], steps: ['Simmer.'], versions: {}}, {id: 'bad id!', name: 'x'}]};
(async () => {
  const b = await chromium.launch(), c = await b.newContext({viewport: {width: 390, height: 800}}), p = await c.newPage(), errs = [], shots = path.join(__dirname, 'shots'); fs.mkdirSync(shots, {recursive: true});
  p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/favicon/.test(m.location().url) && errs.push(m.text()));
  const up = (o, n = 'bbq-recipes.json') => p.setInputFiles('#file', {name: n, mimeType: 'application/json', buffer: Buffer.from(typeof o === 'string' ? o : JSON.stringify(o))});
  const shot = n => p.screenshot({path: path.join(shots, n + '.png'), fullPage: true});
  await p.goto('http://localhost:8124/'); await p.waitForSelector('text=Bring in your recipes');
  await up('junk'); await p.waitForSelector('text=not a recipe file'); await up(file); await p.waitForSelector('text=Added 2 recipes');
  await shot('1-list'); await p.fill('#find', 'papr'); await p.waitForSelector('h2 >> text=Search'); assert.equal(await p.locator('.item').count(), 1); await p.goBack(); await p.waitForSelector('.section'); assert.equal(await p.inputValue('#find'), '');
  await p.click('.item >> text=All recipes'); await p.click('.item >> text=shoulder'); await p.waitForSelector('#ing li'); assert.equal(await p.locator('h2 b').count(), 0);
  const ing = () => p.innerText('#ing');
  await p.fill('#size', '16'); assert.match(await ing(), /4 kg/); assert.match(await ing(), /50 g \(4 tbsp\)/); assert.ok(await p.isVisible('.stepnote'));
  await p.click('text=Meat weight'); assert.equal(await p.inputValue('#size'), '4'); await p.fill('#size', '1'); assert.match(await ing(), /13 g \(1 tbsp\)/);
  await p.click('[aria-label=More]'); assert.equal(await p.inputValue('#size'), '1.1');
  const meat = (await ing()).split('\n')[0]; assert.equal(await p.locator('button >> text=Container').count(), 0); { const at = await p.evaluate(() => location.hash), name = await p.innerText('#view h2'); await p.evaluate(() => { location.hash = 'rubs'; }); await p.waitForSelector('h3 >> text=Rubs inside other recipes'); await p.locator('.item', {hasText: name}).first().click(); await p.waitForSelector('#size'); assert.equal(await p.evaluate(() => location.hash), at); } assert.equal((await ing()).split('\n')[0], meat);      // changing the way of sizing changes nothing yet
  const was = await ing(); await p.fill('#size', '250'); assert.notEqual(await ing(), was); assert.equal((await ing()).split('\n')[0], meat); assert.match(await p.innerText('#sizenote'), /About .* of rub.*Only the rub changes/s); await shot('2-fill');
  await p.click('text=Back to the original size'); assert.match(await ing(), /25 g \(2 tbsp\)/); await p.click('text=Use my 250 ml container'); assert.equal(await p.inputValue('#size'), '250'); assert.equal(await p.locator('#ml').count(), 0);
  await p.click('text=Meat weight'); assert.equal(await p.inputValue('#size'), '2');
  await p.click('#way button >> text=Charcoal'); await p.waitForSelector('text=Charcoal BBQ set up.'); await p.click('button >> text=Favourite'); await p.fill('#note', 'Needed more wood'); await p.click('text=Save note'); await p.waitForSelector('.note >> text=Needed more wood');
  await shot('2-recipe'); await p.goBack(); await p.waitForSelector('h2 >> text=Rubs'); await p.goBack(); await p.waitForSelector('#ing'); await p.goBack(); await p.waitForSelector('h2 >> text=All recipes'); await p.goBack(); await p.waitForSelector('.section >> text=Favourites');
  await c.setOffline(true); await p.click('#menu'); await p.click('#drawer >> text=Rubs for your container'); await p.waitForSelector('text=Pick a rub'); assert.equal(await p.locator('.item').count(), 1); await p.click('#menu'); await p.click('#drawer >> text=Settings'); await p.click('#view >> text=Back up, or open a file');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("Save a backup")')]); const bk = JSON.parse(fs.readFileSync(await dl.path())); assert.equal(bk.recipes.length, 2); assert.equal(bk.mine[0].notes.length, 1); await c.setOffline(false);
  file.recipes[0].name = 'Renamed'; await up(file); await p.waitForSelector('text=Updated 2 recipes'); await p.reload(); await p.click('.item >> text=All recipes'); await p.click('.item >> text=Renamed'); await p.waitForSelector('text=Needed more wood');
  await p.click('text=Delete this recipe'); await p.click('button >> text=Delete recipe'); await p.waitForSelector('h2 >> text=All recipes'); assert.equal(await p.locator('.item').count(), 1);
  await up(bk); await p.waitForSelector('text=Added 1 recipe.'); await p.click('.item >> text=All recipes'); await p.click('.item >> text=shoulder'); await p.waitForSelector('text=Needed more wood');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.emulateMedia({colorScheme: 'dark'}); await p.screenshot({path: path.join(shots, '3-dark.png')});
  assert.deepEqual(errs, []); console.log('app ok'); await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });

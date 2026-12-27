const {chromium} = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), a = require('assert');
const root = path.join(__dirname, '../www'), srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html'}[path.extname(f)] || ''); r.end(fs.readFileSync(f)); }).listen(8130);
const rec = (id, name, type, step) => ({id, name, type, ingredients: [{item: 'salt', amount: 1, unit: 'tsp', grams: 6}], steps: Array(12).fill(step), versions: {}});
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({viewport: {width: 360, height: 780}})).newPage(), errs = []; p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { window.Capacitor = {isNativePlatform: () => true, Plugins: {ScreenOn: {set: async () => {}, build: async () => ({build: 16})}}}; });
  const shot = n => p.screenshot({path: path.join(__dirname, 'shots', n + '.png')}), closed = () => p.waitForFunction(() => !document.getElementById('drawer').open), hash = () => p.evaluate(() => location.hash);
  await p.goto('http://localhost:8130/');
  await p.click('#menu'); await p.click('#drawer >> text=Updates'); await p.waitForSelector('text=You have build 16'); a.match(await p.getAttribute('a.button', 'href'), /releases\/tag\/android-latest$/); await shot('12-updates');      // works before any recipes are in
  await p.setInputFiles('#file', {name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({format: 'bbq-recipes', version: 1, recipes: [rec('a', 'Brisket', 'Beef', 'Light the charcoal.'), rec('b', 'Roast chook', 'Chicken', 'Put it in the oven.')]}))}); await p.waitForSelector('.section');
  await p.click('#menu'); await p.waitForTimeout(250); await shot('11-menu'); await p.goBack(); await closed(); a.equal(await hash(), '#recipes');                           // Back only closes it
  await p.click('#menu'); await p.click('#drawer >> text=Front screen'); await closed(); a.equal(await hash(), '#recipes');                                              // already there
  await p.click('#menu'); await p.mouse.click(350, 400); await closed(); await p.click('#menu'); await p.keyboard.press('Escape'); await closed();
  await p.click('#menu'); await p.click('#drawer >> text=Oven'); await p.waitForSelector('h2 >> text=Oven'); await closed(); await p.goBack(); await p.waitForSelector('.section');   // one Back, not two
  // search from inside a recipe, scrolled down
  await p.click('.section >> text=Charcoal'); await p.click('.item >> text=Brisket'); await p.waitForSelector('#ing li'); await p.evaluate(() => scrollTo(0, 9999)); a.ok(await p.evaluate(() => document.getElementById('find').getBoundingClientRect().top < 40));
  await p.click('#find'); await p.keyboard.type('chook', {delay: 15}); await p.waitForSelector('.item >> text=Roast chook'); a.equal(await p.inputValue('#find'), 'chook'); a.equal(await p.evaluate(() => document.activeElement.id), 'find'); await shot('13-search');
  await p.click('.item >> text=Roast chook'); await p.waitForSelector('#ing li'); await p.goBack(); await p.waitForSelector('.item >> text=Roast chook'); a.equal(await p.inputValue('#find'), 'chook');
  await p.fill('#find', 'zzz'); await p.waitForSelector('text=Nothing matches that'); await p.click('#menu'); await p.click('#drawer >> text=Rubs for your container'); await p.waitForFunction(() => document.getElementById('find').value === '');
  a.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); a.deepEqual(errs, []); console.log('menu ok'); await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });

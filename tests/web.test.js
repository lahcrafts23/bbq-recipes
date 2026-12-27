// The browser version, with storage working and with it blocked. Needs a built folder: node tests/web.test.js <folder>
const {chromium} = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), a = require('assert');
const root = process.argv[2], srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json'}[path.extname(f)] || ''); r.end(fs.readFileSync(f)); }).listen(8128);
(async () => {
  const b = await chromium.launch(), total = JSON.parse(fs.readFileSync(path.join(root, 'recipes.json'))).length;
  for (const blocked of [false, true]) {
    const p = await (await b.newContext({viewport: {width: 390, height: 844}, permissions: ['clipboard-write'], origin: 'http://localhost:8128'})).newPage(), errs = []; p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message));
    if (blocked) await p.addInitScript(() => { const no = {get() { throw new DOMException('no', 'SecurityError'); }}; Object.defineProperty(window, 'localStorage', no); indexedDB.open = () => { throw new DOMException('no', 'SecurityError'); }; });
    await p.goto('http://localhost:8128/'); await p.waitForSelector('.item'); a.equal(await p.locator('text=Add or change sections').count(), 0); await p.click('text=All recipes'); await p.waitForSelector('h2 >> text=All recipes'); a.equal(await p.locator('.item').count(), total); await p.goBack(); await p.waitForSelector('.section'); a.equal(await p.locator('nav').count(), 0);
    if (!blocked) await p.screenshot({path: path.join(__dirname, 'shots/7-web.png')});
    await p.fill('#find', 'pastrami'); await p.click('.item >> text=Pastrami'); await p.click('text=Favourite'); await p.click('text=Plan my cook'); await p.waitForSelector('ol .time');
    a.equal(await p.locator('text=Remind me').count() + await p.locator('text=Delete this').count(), 0); await p.click('text=Copy recipe'); await p.waitForSelector('text=Copied.');
    await p.fill('#want', 'less salt'); await p.click('text=Ask Claude'); await p.waitForSelector('text=Open Claude, paste it'); await p.fill('#reply', '{"bbq":1,"works":"yes","answer":"Fine.","changes":[{"do":"remove","n":2}],"minutes":null}'); await p.click('text=Use this'); await p.click('text=Save as my version'); await p.waitForSelector('h2 >> text=(my version)');
    // filters, from the front screen and then narrowed down
    await p.goto('http://localhost:8128/#recipes'); await p.waitForSelector('.section'); await p.screenshot({path: path.join(__dirname, 'shots/18-front.png')}); await p.selectOption('#by-meat', 'Lamb'); await p.waitForSelector('h2 >> text=All recipes'); const lamb = await p.locator('.item').count(); a.ok(lamb > 3 && lamb < total); a.match(await p.innerText('.found'), new RegExp(`^${lamb} recipes`));
    await p.selectOption('#by-cook', 'oven'); await p.waitForFunction(n => document.querySelectorAll('.item').length < n, lamb); await p.selectOption('#by-dish', 'Main meals'); await p.screenshot({path: path.join(__dirname, 'shots/19-filter.png')}); const left = await p.locator('.item').count(); a.ok(left > 0);
    await p.click('.item >> text=Greek Style'); await p.waitForSelector('#way button[aria-pressed=true]:has-text("Oven")'); await p.goBack(); await p.waitForSelector('.found'); a.equal(await p.locator('.item').count(), left);
    await p.click('text=Clear filters'); a.equal(await p.locator('.item').count(), total + 1); await p.goBack(); await p.waitForSelector('.section'); a.equal(await p.inputValue('#by-meat'), '');
    await p.click('#menu'); await p.click('#drawer >> text=Rubs for your container'); await p.locator('.item').first().click(); const rubBefore = await p.innerText('#ing'); await p.fill('#size', '250'); await p.waitForSelector('text=of rub.'); a.notEqual(await p.innerText('#ing'), rubBefore);
    await p.click('#menu'); await p.click('#drawer >> text=Rubs for your container'); await p.click('.item >> text=Chicken Rub'); await p.waitForSelector('h2 >> text=Chicken Rub'); a.ok(!/chickens|lemon/i.test(await p.innerText('#ing'))); a.equal(await p.locator('ol li').count(), 4); a.equal(await p.locator('#way').count(), 0); a.ok(!/Cook the chicken|Meat middle/.test(await p.innerText('#view'))); await p.screenshot({path: path.join(__dirname, 'shots/16-fill.png'), fullPage: true});
    a.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); a.deepEqual(errs, []);
  }
  console.log('web ok', total); await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });

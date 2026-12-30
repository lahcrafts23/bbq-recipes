// A rub settles as it is mixed: container sizes allow for that, and can go by a batch someone measured.
const {chromium, unfold} = require('./quiet.js'), a = require('assert'), fs = require('fs'), path = require('path'), www = path.join(__dirname, '../www');
const file = {format: 'bbq-recipes', version: 1, recipes: [{id: 'r', name: 'Pepper rub', type: 'Rubs', steps: ['Mix it all together.'], ingredients: [['salt', 120, 1.2], ['pepper', 40, .4]].map(([item, grams, gPerMl]) => ({item, amount: grams, unit: 'g', grams, gPerMl, group: 'Rub'})).concat({item: 'MSG', amount: 10, unit: 'g', grams: 10, gPerMl: 1, group: 'Rub'})}]};
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({viewport: {width: 360, height: 780}})).newPage(), errs = []; p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', q => { const u = new URL(q.request().url()), f = path.join(www, u.pathname === '/' ? 'index.html' : u.pathname); return u.host === 'phone.test' && fs.existsSync(f) ? q.fulfill({path: f}) : q.abort(); });
  await p.goto('http://phone.test/'); await p.setInputFiles('#file', {name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file))}); await p.waitForSelector('.section');
  await p.evaluate(() => { location.hash = 'r'; }); await p.waitForSelector('#size');
  const total = async () => Number(/About (\d+) g of rub/.exec(await p.innerText('#sizenote'))[1]);
  await p.fill('#size', '600'); a.equal(await total(), 648);      // 170 g is 210 ml of spices apart, 157.5 ml mixed
  await unfold(p); await p.click('#packbox .main'); await p.waitForSelector('text=Fill in both boxes'); await p.fill('#packg', '486'); await p.fill('#packml', '4000'); await p.click('#packbox .main'); await p.waitForSelector('text=go together');
  await p.screenshot({path: path.join(__dirname, 'shots/84-pack.png'), fullPage: true});
  await p.fill('#packml', '400'); await p.click('#packbox .main'); await p.waitForSelector('#packed'); a.equal(await p.inputValue('#size'), '600'); a.equal(await total(), 729);      // 486 g made 400 ml, so 600 ml is half as much again
  await p.reload(); await p.waitForSelector('#packed'); await p.fill('#size', '600'); a.equal(await total(), 729); await p.click('text=Forget that'); await p.waitForSelector('#packbox'); a.equal(await total(), 648);
  a.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); a.deepEqual(errs, []); console.log('pack ok'); await b.close();
})().catch(e => { console.error(e.stack.slice(0, 900)); process.exit(1); });

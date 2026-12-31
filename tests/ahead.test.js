// Rubs made first, and getting ready the day before.
const {chromium} = require('./quiet.js'), http = require('http'), fs = require('fs'), path = require('path'), a = require('assert');
const root = path.join(__dirname, '../www'), srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html'}[path.extname(f)] || ''); r.end(fs.readFileSync(f)); }).listen(8141);
const file = {format: 'bbq-recipes', version: 1, recipes: [
  {id: 'joint', name: 'Brisket', type: 'Beef', serves: 6, steps: ['Trim the fat off.', 'Light the charcoal.', 'Rub it all over and leave it on the bench for 30 minutes.', 'Put the meat on and close the lid.', 'Rest it.'], gaps: {photo: [15, 40, 30, 240, 60]}, versions: {}, ingredients: [{item: 'brisket', main: true}]},
  {id: 'rub', name: 'House rub', type: 'Rubs', steps: ['Combine it all in a bowl.', 'Rub the meat 20 minutes before cooking.'], gaps: {photo: [10, 20]}, versions: {}, ingredients: [{item: 'salt', amount: 10, unit: 'g', grams: 10}]}]};
(async () => {
  const b = await chromium.launch(), c = await b.newContext({viewport: {width: 360, height: 780}, timezoneId: 'Pacific/Auckland'}), p = await c.newPage(), errs = [], go = h => p.evaluate(x => { location.hash = x; }, h), start = async () => (await p.innerText('#planline')).replace(/[\u202f\u00a0]/g, ' '), until = x => p.waitForFunction(x => document.getElementById('planline')?.textContent.replace(/[\u202f\u00a0]/g, ' ').includes(x), x);
  p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message)); await p.clock.install({time: new Date('2027-01-08T18:00:00Z')});   // Sat 7 am in NZ
  await p.goto('http://localhost:8141/'); await p.setInputFiles('#file', {name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file))}); await p.waitForSelector('.section');
  const T = async q => (await p.innerText(q)).replace(/[\u202f\u00a0]/g, ' '), shot = n => p.screenshot({path: path.join(__dirname, 'shots', n + '.png'), fullPage: true});
  // today at 6 pm: yesterday has gone, so it is all on the day and the choice is not offered
  await go('joint'); await p.click('text=Plan my cook'); await p.waitForSelector('#eat'); a.equal(await p.locator('#ahead').count(), 0); a.ok(!/the day before/.test(await T('.plan')));
  // tomorrow: the trimming and the rub are tonight, and the meat comes out of the fridge in the morning
  await p.fill('#eat', '2027-01-10T18:00'); await p.locator('#eat').blur(); await until('Start at 6:00 pm'); let t = await T('.plan'); a.match(t, /6:00 pm, the day before\s+Prepare the brisket\s+Trim the fat off/); a.match(t, /Rub it all over\.\s+Then cover it and keep it in the fridge/); a.match(t, /Take the meat out of the fridge and leave it on the bench/); await shot('35-ahead');
  await p.fill('#ahead input', '20:30'); await p.locator('#ahead input').blur(); await until('Start at 8:30 pm'); await p.reload(); await until('Start at 8:30 pm');
  await p.click('text=All on the day'); await until('Start at Sun'); a.ok(!/fridge/.test(await T('.plan'))); await p.click('#ahead >> text=The day before'); await until('Start at 8:30 pm');
  // a whole meal: the rub comes first, both ways, and its step for putting it on is left to the meat
  await go('meal'); await p.click('#pick'); await p.click('[aria-label="Add Brisket"]'); await p.click('[aria-label="Add House rub"]'); await p.waitForSelector('text=Done, 2 recipes'); await p.click('#meal-done'); await p.fill('#mealeat', '2027-01-10T18:00'); await p.locator('#mealeat').blur(); await p.waitForSelector('#ahead');
  await p.waitForFunction(() => /the day before/.test(document.querySelector('#timeline li').innerText)); a.match(await T('#timeline li >> nth=0'), /8:30 pm, the day before\s+House rub/); a.ok(!/20 minutes before cooking/.test(await T('#timeline'))); await shot('36-mealahead');
  await p.click('text=All on the day'); await p.waitForFunction(() => !/the day before/.test(document.querySelector('#timeline').innerText)); a.match(await T('#timeline li >> nth=0'), /House rub/); await p.click('#ahead >> text=The day before'); await p.waitForFunction(() => /the day before/.test(document.querySelector('#timeline').innerText));
  // the next morning: not late just because last night has gone, and it can still go back to the day
  await p.clock.fastForward(21 * 36e5); await p.reload(); await p.waitForSelector('text=If you did not get to it the day before'); a.equal(await p.locator('text=You needed to start').count(), 0); await go('joint'); await until('Start at'); a.equal(await p.locator('text=You needed to start').count(), 0); await go('plans'); a.match(await T('#nextplans'), /Start Sun 10 Jan/);
  await go('joint'); await p.click('#startcook'); await p.waitForSelector('.huge >> text=Trim the fat off');
  a.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); a.deepEqual(errs, []); console.log('ahead ok'); await b.close(); srv.close();
})().catch(async e => { console.error(e); process.exit(1); });

// A recipe with the same thing in two parts, saved before the headings were understood. It has to be right after opening the app again.
const {chromium, unfold} = require('./quiet.js'), a = require('assert'), fs = require('fs'), path = require('path'), www = path.join(__dirname, '../www');
const C = require('../www/calc.js'), K = require('../www/kitchen.js'), X = require('../www/sort.js');
const i = (amount, unit, item) => ({item, amount, unit, original: '', grams: unit === 'g' ? amount : null, gPerMl: null, group: '', main: false});
const ing = 'Pudding\n225g plain flour\n40g cocoa powder\n165g brown sugar\n110g butter, melted\nSauce\n330g brown sugar\n40g cocoa powder\nHot Liquid\n750g boiling water\n75g butter';
const steps = ['Grease a baking dish.', 'In a large bowl, combine: 225g plain flour 40g cocoa powder 165g brown sugar', 'Add: 110g melted butter', 'Mix together: 330g brown sugar', '40g cocoa powder', 'Stir in: 75g butter', 'Bake for 45 minutes.'];
const old = {id: 'tpud0001', name: 'Self-Saucing Pudding', type: 'Bread and sweets', serves: 8, typed: true, raw: {ing, steps: steps.join('\n')}, steps, versions: {kettle: null, oven: null, gas: null}, swaps: [], gaps: {}, unanswered: [], warning: '', about: '',
  ingredients: [i(null, '', 'Pudding'), i(225, 'g', 'plain flour'), i(40, 'g', 'cocoa powder'), i(165, 'g', 'brown sugar'), i(110, 'g', 'butter, melted'), i(null, '', 'Sauce'), i(330, 'g', 'brown sugar'), i(40, 'g', 'cocoa powder'), i(null, '', 'Hot Liquid'), i(750, 'g', 'boiling water'), i(75, 'g', 'butter')]};
// headings: only plain part names, and only with something under them
a.deepEqual(C.ingredients(ing).map(x => x.group), ['Pudding', 'Pudding', 'Pudding', 'Pudding', 'Sauce', 'Sauce', 'Hot Liquid', 'Hot Liquid']);
a.deepEqual(C.ingredients('soy sauce\nbeef rub\n2 onions').map(x => x.group), ['', '', '']); a.deepEqual(C.regroup([i(2, '', 'onions'), i(null, '', 'BBQ sauce'), i(1, 'kg', 'mince')]).length, 3);
const l = C.regroup(old.ingredients), used = n => K.uses(l, steps[n], steps.slice(0, n)).map(x => `${x.amount} ${x.item} ${x.group}`);
a.deepEqual(used(0), []); a.deepEqual(used(1), ['225 plain flour Pudding', '40 cocoa powder Pudding', '165 brown sugar Pudding']); a.deepEqual(used(2), ['110 butter, melted Pudding']); a.deepEqual(used(3), ['330 brown sugar Sauce']); a.deepEqual(used(4), ['40 cocoa powder Sauce']); a.deepEqual(used(5), ['75 butter Hot Liquid']);
const s = X.sort('Pudding cake\nIngredients\nPudding\n100g flour\n50g sugar\nSauce\n80g sugar\nMethod\nMix together:\n80g sugar\n1 cup water\nBake it for an hour.'); a.equal(s.ing, 'Pudding:\n100g flour\n50g sugar\nSauce:\n80g sugar'); a.equal(s.steps.split('\n')[0], 'Mix together: 80g sugar, 1 cup water');
(async () => {
  const b = await chromium.launch(), errs = [], p = await (await b.newContext({viewport: {width: 390, height: 844}})).newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', q => { const u = new URL(q.request().url()), f = path.join(www, u.pathname === '/' ? 'index.html' : u.pathname); return u.host === 'phone.test' && fs.existsSync(f) ? q.fulfill({path: f}) : q.abort(); }); await p.goto('http://phone.test/');
  await p.waitForTimeout(400);
  await p.evaluate(r => new Promise((ok, no) => { const o = indexedDB.open('bbq-recipes'); o.onerror = no; o.onsuccess = () => { const t = o.result.transaction('recipes', 'readwrite'); t.objectStore('recipes').put(r); t.oncomplete = ok; t.onerror = no; }; }), old);
  await p.goto('http://phone.test/#tpud0001'); await p.reload(); await p.waitForSelector('h2 >> text=Self-Saucing');  await unfold(p);
  a.deepEqual((await p.locator('.ing li.g').allInnerTexts()).slice(0, 3).map(t => t.toLowerCase()), ['pudding', 'sauce', 'hot liquid']);
  await p.click('text=Start cooking'); await p.click('button:text-is("Next")');
  const need = await p.innerText('#need'); a.match(need, /165 g[\s\S]*brown sugar \(Pudding\)/); a.doesNotMatch(need, /330/); await p.screenshot({path: path.join(__dirname, 'shots/89-parts.png')});
  await p.click('button:text-is("Next")'); await p.click('button:text-is("Next")'); const sauce = await p.innerText('#need'); a.match(sauce, /330 g[\s\S]*brown sugar \(Sauce\)/); a.doesNotMatch(sauce, /165/);
  a.deepEqual(errs, []); await b.close(); console.log('parts ok');
})().catch(e => { console.error(String(e.stack || e).slice(0, 900)); process.exit(1); });

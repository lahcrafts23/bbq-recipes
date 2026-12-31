// A recipe with the same thing in two parts, saved before the headings were understood. It has to be right after opening the app again.
const {chromium, unfold} = require('./quiet.js'), a = require('assert'), fs = require('fs'), path = require('path'), www = path.join(__dirname, '../www');
const C = require('../www/calc.js'), K = require('../www/kitchen.js'), X = require('../www/sort.js');
const i = (amount, unit, item) => ({item, amount, unit, original: '', grams: unit === 'g' ? amount : null, gPerMl: null, group: '', main: false});
const ing = 'Pudding\n225g plain flour\n40g cocoa powder\n165g brown sugar\n110g butter, melted\nSauce\n330g brown sugar\n40g cocoa powder\nHot Liquid\n750g boiling water\n75g butter';
const steps = ['Grease a baking dish.', 'In a large bowl, combine: 225g plain flour 40g cocoa powder 165g brown sugar', 'Add: 110g melted butter', 'Mix together: 330g brown sugar', '40g cocoa powder', 'Stir in: 75g butter', 'Bake for 45 minutes.'];
const saved = [steps[0], 'Make the batter', ...steps.slice(1, 3), 'Make the sauce', ...steps.slice(3)];
const old = {id: 'tpud0001', name: 'Self-Saucing Pudding', type: 'Bread and sweets', serves: 8, typed: true, raw: {ing, steps: saved.join('\n')}, steps: saved, versions: {kettle: null, oven: null, gas: null}, swaps: [], gaps: {}, unanswered: [], warning: '', about: '',
  ingredients: [i(null, '', 'Pudding'), i(225, 'g', 'plain flour'), i(40, 'g', 'cocoa powder'), i(165, 'g', 'brown sugar'), i(110, 'g', 'butter, melted'), i(null, '', 'Sauce'), i(330, 'g', 'brown sugar'), i(40, 'g', 'cocoa powder'), i(null, '', 'Hot Liquid'), i(750, 'g', 'boiling water'), i(75, 'g', 'butter')]};
// headings: only plain part names, and only with something under them
a.deepEqual(C.ingredients(ing).map(x => x.group), ['Pudding', 'Pudding', 'Pudding', 'Pudding', 'Sauce', 'Sauce', 'Hot Liquid', 'Hot Liquid']);
a.deepEqual(C.ingredients('soy sauce\nbeef rub\n2 onions').map(x => x.group), ['', '', '']); a.deepEqual(C.regroup([i(2, '', 'onions'), i(null, '', 'BBQ sauce'), i(1, 'kg', 'mince')]).length, 3);
const l = C.regroup(old.ingredients), used = n => K.uses(l, steps[n], steps.slice(0, n)).map(x => `${x.amount} ${x.item} ${x.group}`);
a.deepEqual(used(0), []); a.deepEqual(used(1), ['225 plain flour Pudding', '40 cocoa powder Pudding', '165 brown sugar Pudding']); a.deepEqual(used(2), ['110 butter, melted Pudding']); a.deepEqual(used(3), ['330 brown sugar Sauce']); a.deepEqual(used(4), ['40 cocoa powder Sauce']); a.deepEqual(used(5), ['75 butter Hot Liquid']);
const s = X.sort('Pudding cake\nIngredients\nPudding\n100g flour\n50g sugar\nSauce\n80g sugar\nMethod\nMix together:\n80g sugar\n1 cup water\nBake it for an hour.'); a.equal(s.ing, 'Pudding:\n100g flour\n50g sugar\nSauce:\n80g sugar'); a.equal(s.steps.split('\n')[0], 'Mix together: 80g sugar, 1 cup water');
// titles and one-thing-on-a-line steps go together, and nothing is lost
const long = ['Prepare', 'Grease a dish.', 'Make the batter', 'In a bowl, combine: 225g plain flour 165g brown sugar', 'Add: 110g melted butter', '2 large eggs', 'Mix it.', 'Make the sauce', 'Mix together: 330g brown sugar', '40g cocoa powder', 'Pinch of salt', 'Sprinkle it over.', 'Bake', 'Bake for 45 minutes.'], pt = X.parts(long).map(x => x.t);
a.deepEqual(pt, ['Prepare: Grease a dish.', 'Make the batter: In a bowl, combine: 225g plain flour 165g brown sugar', 'Add: 110g melted butter, 2 large eggs', 'Mix it.', 'Make the sauce: Mix together: 330g brown sugar, 40g cocoa powder, Pinch of salt', 'Sprinkle it over.', 'Bake: Bake for 45 minutes.']);
a.deepEqual(X.parts(pt).map(x => x.t), pt); a.deepEqual(X.show(pt[1]), {title: 'Make the batter', lead: 'In a bowl, combine', text: '', list: ['225g plain flour', '165g brown sugar']});
a.equal(X.parts(['Slice onions', 'Make the sauce', 'Fry onions', 'Serve', 'Eat']).length, 5);      // no full stops anywhere, so nothing says which are titles
// methods with no titles of their own get them, and say when something needs a bowl to itself
const lamb = {id: 'tlamb0001', name: 'Lamb Shoulder with Couscous', type: 'Lamb', serves: 6, typed: false, versions: {kettle: null, oven: null, gas: null}, swaps: [], gaps: {}, unanswered: [], warning: '', about: '', meatGrams: 2000, cookMin: 300, cookTempC: 135,
  ingredients: [{...i(2, 'kg', 'lamb shoulder'), main: true, grams: 2000}, ...[[20, 'g', 'salt'], [5, 'g', 'cumin']].map(x => ({...i(...x), group: 'Rub'})), ...[[300, 'g', 'couscous'], [400, 'ml', 'stock']].map(x => ({...i(...x), group: 'Couscous'}))],
  steps: ['Mix the salt and cumin in a small bowl.', 'Trim the fat off the lamb.', 'Rub the lamb all over.', 'Preheat your smoker to 135 °C.', 'Put the lamb in the smoker and cook for 5 hours.', 'Wrap the lamb tightly in foil.', 'Rest the lamb for 1 hour.', 'While it rests, make the couscous. Put the couscous in a large bowl and pour over the stock.', 'Slice and serve.']};
a.deepEqual(X.titles(lamb, lamb.steps), ['Make the rub', 'Prepare the lamb', 'Prepare the lamb', 'Get the BBQ ready', 'Cook', 'Wrap', 'Rest and serve', 'Make the couscous', 'Rest and serve']);
a.deepEqual(X.separate(lamb, lamb.steps, X.titles(lamb, lamb.steps)).map((v, n) => v && `${n} ${v}`).filter(Boolean), ['7 bowl']);
a.deepEqual(X.separate({typed: true}, pt, X.titles({typed: true}, pt)).map((v, n) => v && `${n} ${v}`).filter(Boolean), ['4 bowl']);      // the sauce is not mixed in with the batter
a.equal(X.titles(lamb, lamb.steps.slice(0, 3)), null);
// the shopping list says what each lot is for
let sl = K.addTo([], [K.toBuy(C.ingredient('250 g plain flour'), 1)], 'Pudding', () => 'a'); sl = K.addTo(sl, [K.toBuy(C.ingredient('250 g plain flour'), 1)], 'Brownie', () => 'b');
a.equal(sl.length, 1); a.equal(K.line(sl[0]), '500 g plain flour'); a.deepEqual(K.shares(sl[0]), [{name: 'Pudding', much: '250 g'}, {name: 'Brownie', much: '250 g'}]);
sl = K.addTo(sl, [K.toBuy(C.ingredient('100 g plain flour'), 1)], 'Pudding', () => 'c'); a.equal(K.shares(sl[0])[0].much, '350 g');
const before = K.addTo([{id: 'z', key: sl[0].key, name: 'plain flour', g: 100, from: ['Old'], done: false}], [K.toBuy(C.ingredient('50 g plain flour'), 1)], 'New', () => 'd'); a.deepEqual(K.shares(before[0]).map(x => x.much), ['', '']);
// and what the cook needs that is not food
const G = (r, st, how, t, m) => K.gear({ingredients: [], type: 'Lamb', ...r}, st, how, t, m).map(x => K.line(x)), low = ['Light the charcoal in a chimney.', 'Add 3 to 4 chunks of cherry wood.', 'Move it to a foil tray, then cover with foil.', 'Tie it with string.'];
a.deepEqual(G({}, low, 'kettle', 135, 480), ['3 kg charcoal', 'firelighters', '4 chunks smoking wood', '1 foil tray', 'foil', 'kitchen string']);
a.deepEqual(G({ingredients: [i(4, '', 'cherry wood chunks'), i(1, '', 'foil tray'), i(null, '', 'water, to top up the tray')]}, low, 'kettle', 135, 480), ['3 kg charcoal', 'firelighters', 'foil', 'kitchen string']);      // not twice
a.deepEqual(G({}, ['Heat the oven.', 'Wrap it in foil. Add wood chunks if you have a smoker box.'], 'oven', 135, 480), ['foil']); a.deepEqual(G({}, ['Put wood chips in a smoker box.'], 'gas', 135, 480), ['smoking wood chips']);
a.deepEqual(G({}, ['Light the BBQ.', 'Do not use smoking wood.'], 'kettle', 230, 20), ['1.5 kg charcoal', 'firelighters']); a.deepEqual(G({type: 'Rubs'}, ['Good on anything cooked over charcoal.'], 'photo'), []); a.deepEqual(G({}, ['Pour a kettle of boiling water over it.', 'Bake for an hour.'], 'photo', 180, 60), []);
a.equal(K.line(K.addTo(K.addTo([], K.gear({ingredients: []}, low, 'kettle', 135, 480), 'A', () => 'a'), K.gear({ingredients: []}, low, 'kettle', 135, 480), 'B', () => 'b').find(x => x.key === 'foil tray')), '2 foil trays');
(async () => {
  const b = await chromium.launch(), errs = [], p = await (await b.newContext({viewport: {width: 390, height: 844}})).newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', q => { const u = new URL(q.request().url()), f = path.join(www, u.pathname === '/' ? 'index.html' : u.pathname); return u.host === 'phone.test' && fs.existsSync(f) ? q.fulfill({path: f}) : q.abort(); }); await p.goto('http://phone.test/');
  await p.waitForTimeout(400);
  const put = r => p.evaluate(r => new Promise((ok, no) => { const o = indexedDB.open('bbq-recipes'); o.onerror = no; o.onsuccess = () => { const t = o.result.transaction('recipes', 'readwrite'); t.objectStore('recipes').put(r); t.oncomplete = ok; t.onerror = no; }; }), r);
  await put(old);
  await p.goto('http://phone.test/#tpud0001'); await p.reload(); await p.waitForSelector('h2 >> text=Self-Saucing');  await unfold(p);
  a.deepEqual((await p.locator('.ing li.g').allInnerTexts()).slice(0, 3).map(t => t.toLowerCase()), ['pudding', 'sauce', 'hot liquid']);
  a.deepEqual((await p.locator('ol h4').allInnerTexts()).slice(0, 2), ['Make the batter', 'Make the sauce']); a.deepEqual((await p.locator('ol .bits').last().innerText()).split('\n').filter(Boolean), ['330g brown sugar', '40g cocoa powder']);
  await p.locator('#ingredients').scrollIntoViewIfNeeded(); await p.screenshot({path: path.join(__dirname, 'shots/90-parts.png'), fullPage: true});
  await p.click('text=Start cooking'); await p.click('button:text-is("Next")'); a.equal(await p.innerText('.partname'), 'Make the batter');
  const need = await p.innerText('#need'); a.match(need, /165 g[\s\S]*brown sugar \(Pudding\)/); a.doesNotMatch(need, /330/); a.equal(await p.locator('.huge').innerText(), 'In a large bowl, combine'); a.equal(await p.locator('.bits').count(), 0); await p.screenshot({path: path.join(__dirname, 'shots/89-parts.png')});
  await p.click('button:text-is("Next")'); await p.click('button:text-is("Next")'); const sauce = await p.innerText('#need'); a.match(sauce, /330 g[\s\S]*brown sugar \(Sauce\)/); a.doesNotMatch(sauce, /165/);
  await p.goto('http://phone.test/#tpud0001'); await p.reload(); await p.click('#toshop'); await p.waitForTimeout(300);
  await put({...old, id: 'tbrown01', name: 'Brownie'}); await p.goto('http://phone.test/#tbrown01'); await p.reload(); await p.waitForSelector('h2 >> text=Brownie'); await p.click('#toshop'); await p.waitForTimeout(300);
  await p.evaluate(() => { location.hash = 'shop'; }); await p.waitForSelector('.for'); const flour = await p.innerText('.buy:has-text("plain flour")'); a.match(flour, /450 g plain flour\s+Self-Saucing Pudding: 225 g\s+Brownie: 225 g/); await p.screenshot({path: path.join(__dirname, 'shots/91-shop.png')});
  await put(lamb); await p.goto('http://phone.test/#tlamb0001'); await p.reload(); await p.waitForSelector('h2 >> text=Lamb Shoulder'); await unfold(p);
  a.deepEqual(await p.locator('ol h4').allInnerTexts(), ['Make the rub', 'Prepare the lamb', 'Get the BBQ ready', 'Cook', 'Wrap', 'Rest and serve', 'Make the couscous', 'Rest and serve']); a.deepEqual(await p.locator('ol .apart').allInnerTexts(), ['Use a separate bowl']);
  a.equal(await p.locator('ol.steps > li:not(.parthead)').count(), 9); await p.locator('#method').scrollIntoViewIfNeeded(); await p.screenshot({path: path.join(__dirname, 'shots/92-titles.png'), fullPage: true});
  await p.click('#toshop'); await p.waitForTimeout(300); await p.evaluate(() => { location.hash = 'shop'; }); await p.waitForSelector('h3 >> text=BBQ gear'); const list = await p.innerText('#view'); for (const x of [/kg charcoal/, /firelighters/, /foil/, /rough guide/, /300 g couscous/]) a.match(list, x); await p.screenshot({path: path.join(__dirname, 'shots/94-gear.png'), fullPage: true}); await p.goBack(); await p.waitForSelector('text=Start cooking');
  await p.click('text=Start cooking'); a.equal(await p.innerText('.partname'), 'Make the rub'); for (let n = 0; n < 7; n++) await p.click('button:text-is("Next")'); a.equal(await p.innerText('.partname'), 'Make the couscous'); a.equal(await p.innerText('.cook .apart'), 'Use a separate bowl'); await p.screenshot({path: path.join(__dirname, 'shots/93-bowl.png')});
  a.deepEqual(errs, []); await b.close(); console.log('parts ok');
})().catch(e => { console.error(String(e.stack || e).slice(0, 900)); process.exit(1); });

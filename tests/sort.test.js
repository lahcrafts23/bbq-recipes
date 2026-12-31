// A whole recipe pasted in one go is sorted into its parts, nothing goes missing, and the boxes can be checked before saving.
const {chromium} = require('./quiet.js'), fs = require('fs'), path = require('path'), a = require('assert'), {sort, group} = require('../www/sort.js'), www = path.join(__dirname, '../www');
const web = `Smoked Pulled Pork 🐷🔥\n\nJump to Recipe\nPrint\nMy family loves this one every summer.\nPrep Time\n20 mins\nCook Time\n8 hours\nServings: 8 people\nCourse: Main\n\nIngredients\n1x 2x 3x\n▢ 2kg/4.4lb pork shoulder, bone in\n▢ 1 cup apple cider vinegar\n\nFor the rub\n▢ ¼ cup brown sugar\n▢ 1 tbsp smoked paprika\n▢ salt and pepper to taste\n\nInstructions\n1. Preheat your smoker to 225°F (110°C).\n2. Mix the rub and coat the pork.\n3. Smoke until the internal temperature reaches 95°C, about 8 hours.\n4. Rest for 1 hour, then pull.\n\nNotes\nUse a drip tray.\nNutrition Facts\nCalories: 400`;
const w = sort(web), L = t => t.split('\n');
a.deepEqual([w.name, w.type, w.serves, w.prep, w.cook, w.heat, w.core], ['Smoked Pulled Pork', 'Pork', 8, 20, 480, 110, 95]);
a.deepEqual(L(w.ing), ['2kg pork shoulder, bone in', '1 cup apple cider vinegar', 'Rub:', '¼ cup brown sugar', '1 tbsp smoked paprika', 'salt and pepper to taste']); a.equal(L(w.steps).length, 4); a.match(L(w.steps)[2], /^Smoke until the internal/); a.deepEqual(w.left, ['My family loves this one every summer.', 'Use a drip tray.']);
// a caption with no headings at all, and a paste that lost its line breaks
const cap = sort('GARLIC BUTTER PRAWNS\n500g raw prawns\n50g butter\n4 cloves garlic, crushed\nJuice of 1 lemon\nMelt the butter in a pan.\nAdd the prawns and cook 3 minutes each side\nServe with lemon. Enjoy!\n#prawns #dinner'); a.deepEqual([cap.name, cap.type, L(cap.ing).length, L(cap.steps).length, cap.left], ['Garlic butter prawns', 'Seafood', 4, 3, []]);
const one = sort('Mum\'s Meatloaf Ingredients: 1 kg beef mince, 1 onion, 2 eggs, salt Method: Preheat oven to 180C. Mix it all. Press into a tin and bake for 1 hour. Rest for 10 minutes and slice it up nicely for everyone.'); a.deepEqual([one.name, L(one.ing), L(one.steps).length, one.heat], ["Mum's Meatloaf", ['1 kg beef mince', '1 onion', '2 eggs', 'salt'], 4, 180]);
// amounts and numbers on their own lines, wrapped steps, steps that look like times
const odd = sort('Steak\nYou\'ll need\n4\nscotch fillet steaks\n2 tbsp\nolive oil\nHow to make it\n1\nLight the charcoal and wait until it is very hot and the flames\nhave died down.\n2\nCook 3 minutes a side.\n3\nRest: 10 min'); a.deepEqual(L(odd.ing), ['4 scotch fillet steaks', '2 tbsp olive oil']); a.deepEqual(L(odd.steps), ['Light the charcoal and wait until it is very hot and the flames have died down.', 'Cook 3 minutes a side.', 'Rest: 10 min']);
a.equal(L(sort('Beans\nIngredients\n1 can beans\nMethod\n1. Rinse them. This serves 4. Adjust the salt.\n2. Eat.').steps).length, 2);
// a gap after every line of a wrapped recipe does not make every line a step
const gaps = sort('Ribs\nIngredients\n1 rack pork ribs\n2 tbsp rub\nMethod\n1. Rub the ribs all over and leave them on the\nbench while you light the charcoal and get\nit ready.\n2. Cook for 4 hours over indirect heat with\nthe lid down.\nKeep the vents half open.'.split('\n').join('\n\n')); a.equal(L(gaps.steps).length, 2); a.match(gaps.steps, /with the lid down\. Keep the vents half open\.$/);
// joining short steps keeps every word in order, and leaves long waits and cooking to a temperature on their own
const many = ['Peel the onion.', 'Chop it.', 'Add the garlic', 'Stir.', 'Simmer for 2 hours.', 'Cook until the internal temperature is 95°C.', 'Slice it.', 'Plate it.'], g = group(many), z = t => t.replace(/[^a-z0-9]/gi, ''); a.deepEqual(g.flatMap(x => x.from), many); a.equal(z(g.map(x => x.t).join('')), z(many.join(''))); a.deepEqual(g.map(x => x.t), ['Peel the onion. Chop it. Add the garlic. Stir.', 'Simmer for 2 hours.', 'Cook until the internal temperature is 95°C. Slice it. Plate it.']);
for (const t of ['', '   ', 'hello', '\n\n:::\n', '1', 'Ingredients', 'Method:\n1.', '🔥🔥']) sort(t);
// A caption that lost its line breaks, with tips above the ingredients.
{ const x = sort(`Pork and prawn dumplings. The key is the crispy bottom. Once you’ve got that, you’re golden.

BFC tips:
* Makes about 30 to 40 dumplings. Freeze some for later.
* For a milder sauce, use less or no chilli flakes
* Play with the filling. Any meat or meat substitute works

Ingredients for dumplings:400g minced pork300g minced shrimpHandful of coriander (minced)1 large knob of ginger (minced or grated)2 garlic cloves, minced3 spring onions, chopped1/2 tsp white pepper1 tsp light soy saucePinch of MSG
Dumpling wrappers
Dipping sauce:1 tbsp chilli flakes1 tsp paprika1 tsp grated ginger1 tsp grated garlic1 tbsp sesame seeds2 tsp sugar3/4 cup vegetable oil1/2 cup light soy sauce
1/2 cup Chinese black vinegar

Method
1. Mix the pork and shrimp with half the spring onions, the coriander, white pepper, soy sauce, ginger, garlic and MSG until fully combined. Rest in the fridge for 30 min.
2. Add a teaspoon of filling to each wrapper and fold. Any fold works. I find the tortellini fold the easiest, so have fun with it.
3. Freeze any dumplings you’re not cooking now.
4. Heat some vegetable oil in a skillet and fry the dumplings on medium for about 5 min, until the bottoms are golden and crispy.
5. Add a splash of water, cover and steam for about 5 min. Remove the lid and let any remaining water cook off so they don’t stick.
6. For the sauce, mix the chilli flakes, paprika, ginger, garlic, sesame seeds and sugar in a heatproof bowl. Heat the oil and pour it over while hot. Stir in the soy sauce and vinegar.
7. Top the dumplings with the remaining spring onions and serve with the dipping sauce less`), c = require('../www/calc.js').ingredients(x.ing);
  a.deepEqual(c.map(i => [i.group, i.amount, i.unit, i.item].join('|')).slice(0, 4), ['Dumplings|400|g|minced pork', 'Dumplings|300|g|minced shrimp', 'Dumplings|||Handful of coriander (minced)', 'Dumplings|1||large knob of ginger (minced or grated)']);
  a.equal(c.length, 19); a.equal(c.filter(i => i.group === 'Dipping sauce').length, 9); a.ok(!/tips|milder/i.test(x.ing + x.name)); a.equal(x.steps.split('\n').length, 7); a.match(x.steps, /dipping sauce$/); }
{ const {type} = require('../www/sort.js'), {kindOf} = require('../www/calc.js');
  for (const [n, i, t] of [['Venison burgers', '500 g venison mince', 'Wild game'], ['Smoked wild pork leg', '2 kg wild pork leg', 'Wild game'], ['Roast duck', '1 duck', 'Wild game'], ['Backstrap', '1 kg venison backstrap', 'Wild game'], ['Goat cheese pizza', '100 g goat cheese', 'Other'], ['Cheeseburgers', '500 g beef mince', 'Beef'], ['Turkey crown', '2 kg turkey', 'Other meat'], ['Venison rub', '2 tbsp salt', 'Rubs']]) a.equal(type(n, i), t, n);
  a.deepEqual(kindOf({name: 'Venison burgers', type: 'Wild game', steps: [], ingredients: []}), {meat: 'Wild game', dish: 'Main meals'}); a.equal(kindOf({name: 'Venison rub', type: 'Rubs'}).meat, 'Wild game'); }
// Instagram's invisible line break, U+2028.
{ const x = sort('Pork dumplings\n\nBFC tips:\n* Makes about 30. Freeze some for later.\n* For a milder sauce, use less chilli\n\nIngredients for dumplings:\u2028400g minced pork\u2028300g minced shrimp\u2028Handful of coriander (minced)\u2028\nDumpling wrappers\nDipping sauce:\u20281 tbsp chilli flakes\u20281/2 cup light soy sauce\u2028\nMethod\n1. Mix the pork and shrimp.\n2. Fill each wrapper and fold.');
  a.equal(x.name, 'Pork dumplings'); a.equal(x.ing, 'Dumplings:\n400g minced pork\n300g minced shrimp\nHandful of coriander (minced)\nDumpling wrappers\nDipping sauce:\n1 tbsp chilli flakes\n1/2 cup light soy sauce'); a.equal(x.type, 'Pork'); }
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({viewport: {width: 360, height: 780}})).newPage(), errs = []; p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message)); await p.route('https://api.github.com/**', r => r.abort());
  await p.route('http://phone.test/**', r => { const f = path.join(www, new URL(r.request().url()).pathname.replace(/^\/$/, '/index.html')); return fs.existsSync(f) ? r.fulfill({path: f}) : r.fulfill({status: 404}); });
  await p.goto('http://phone.test/#add'); await p.waitForSelector('#add-whole'); await p.screenshot({path: path.join(__dirname, 'shots/65-paste.png')});
  await p.click('#sortit'); await p.waitForSelector('text=Paste the recipe in the box first'); await p.fill('#add-name', 'Typed before'); await p.fill('#add-whole', web.replace('Smoked Pulled Pork', 'Mum <b>best</b> pork')); await p.click('#sortit'); await p.waitForSelector('#sorted >> text=Sorted: 5 ingredients and 4 steps');
  await p.waitForSelector('#sorted >> text=feeds 8, prep 20 min, cook 8 h, heat 110 °C, meat middle 95 °C'); a.equal(await p.inputValue('#add-name'), 'Mum <b>best</b> pork'); await p.screenshot({path: path.join(__dirname, 'shots/66-sorted.png')});
  await p.click('text=Undo the sorting'); await p.waitForSelector('#pastebox'); a.equal(await p.inputValue('#add-name'), 'Typed before'); a.equal(await p.inputValue('#add-ing'), ''); a.match(await p.inputValue('#add-whole'), /best/); await p.click('#sortit');
  await p.click('#leftout summary'); await p.locator('.leftline').nth(1).locator('text=Add to steps').click(); await p.waitForSelector('text=not used (1)'); a.match(await p.inputValue('#add-steps'), /Use a drip tray\.$/);
  await p.reload(); await p.waitForSelector('#sorted'); a.equal(await p.inputValue('#add-serves'), '8'); await p.click('#add-save'); await p.waitForSelector('h2 >> text=Mum <b>best</b> pork'); const t = await p.innerText('#view'); a.match(t, /110 °C/); a.match(t, /95 °C/); a.match(t, /2 kg\s+pork shoulder/); a.equal(await p.locator('ol li:not(.parthead)').count(), 5);
  await p.evaluate(() => { location.hash = 'add'; }); await p.waitForSelector('#pastebox'); a.equal(await p.inputValue('#add-whole'), '');
  // a site with prices, and its buttons
  await p.fill('#add-whole', 'Go Back\nCreamy Garlic Chicken\n$9.05 recipe / $2.26 serving\nIngredients\n2 chicken breasts (about 600g total)* $6.49\n1/2 tsp salt ($0.02)\n2 Tbsp olive oil $0.32\nInstructions\nSeason the chicken with the salt.\nFry it in the oil for 8 minutes.\nSee how we calculate recipe costs here.'); await p.click('#sortit'); await p.waitForSelector('#sorted'); a.equal(await p.inputValue('#add-name'), 'Creamy Garlic Chicken'); a.ok(!/[$*]/.test(await p.inputValue('#add-ing')), await p.inputValue('#add-ing')); a.equal(L(await p.inputValue('#add-steps')).length, 2); await p.click('text=Clear it');
  // the type is worked out from the name when it was not picked, and left alone when it was
  for (const [name, choose, want] of [['Nana garlic chicken', false, /Chicken/], ['Nana roast chicken', true, /Other/]]) { await p.fill('#add-name', name); await p.fill('#add-ing', '600 g chicken breast\n1 tsp salt'); if (choose) await p.evaluate(() => { const s = document.querySelector('#add-type'); s.value = 'Other'; s.dispatchEvent(new Event('change')); }); await p.click('#add-save'); await p.waitForSelector(`h2 >> text=${name}`); a.match(await p.evaluate(n => new Promise(ok => { const q = indexedDB.open('bbq-recipes'); q.onsuccess = () => { q.result.transaction('recipes').objectStore('recipes').getAll().onsuccess = e => ok(e.target.result.find(r => r.name === n).type); }; }), name), want); await p.evaluate(() => { location.hash = 'add'; }); await p.waitForSelector('#pastebox'); }
  // a long one: offered on the form, put back, then done on a saved recipe and undone
  const long = Array.from({length: 40}, (_, i) => i === 20 ? 'Cook for 3 hours.' : `Chop up vegetable number ${i + 1} and set it aside.`), bits = () => p.locator('ol li').count(); await p.fill('#add-name', 'Long one'); await p.fill('#add-steps', long.join('\n')); await p.click('#fewer button'); await p.waitForSelector('#shortened >> text=instead of 40'); const n = L(await p.inputValue('#add-steps')).length; a.ok(n < 16, n); await p.click('text=Put them back'); a.equal(L(await p.inputValue('#add-steps')).length, 40);
  await p.click('#add-save'); await p.waitForSelector('#shorten'); a.equal(await bits(), 40); await p.screenshot({path: path.join(__dirname, 'shots/67-long.png')}); await p.click('#shorten button'); await p.waitForSelector('text=with nothing taken out. Undo'); a.equal(await bits(), n); const all = await p.innerText('ol'); for (let i = 1; i <= 40; i++) if (i !== 21) a.ok(all.includes(`number ${i} `)); a.match(all, /Cook for 3 hours/); a.equal(await p.locator('#shorten').count(), 0);
  await p.reload(); await p.waitForSelector('ol'); a.equal(await bits(), n); await p.click('text=Edit recipe'); a.equal(L(await p.inputValue('#add-steps')).length, n); await p.click('text=Cancel'); await p.click('text=Undo the last change'); await p.waitForSelector('#shorten'); a.equal(await bits(), 40);
  a.deepEqual(errs, []); console.log('sort ok'); await b.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });

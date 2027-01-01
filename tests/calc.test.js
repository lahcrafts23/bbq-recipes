const a = require('assert'), c = require('../www/calc.js');
a.equal(c.fraction(1.52), '1½'); a.equal(c.fraction(.98), '1'); a.equal(c.fraction(.01), '⅛'); a.equal(c.fraction(12.4), '12');
a.equal(c.amount({amount: 4.25, unit: 'kg', grams: 4250}, 2), '8.5 kg');
a.equal(c.amount({amount: 2, unit: 'tbsp', grams: 25}, 1), '25 g (2 tbsp)');
a.equal(c.amount({amount: 1, unit: 'tbsp', grams: 12}, .5), '6 g (1½ tsp)');
a.equal(c.amount({amount: .6, unit: 'ml', grams: .3}, 1), '0.3 g (⅛ tsp)');
a.equal(c.amount({amount: 45, unit: 'ml', grams: 50}, 1), '45 ml (3 tbsp)');
a.equal(c.amount({amount: 200, unit: 'ml'}, 6), '1.2 L');
a.equal(c.amount({amount: 8, unit: 'whole'}, .5), '4');
a.equal(c.amount({amount: 1.5, unit: 'bunches'}, 1), '1½ bunches');
a.equal(c.amount({amount: null, unit: ''}, 3), '');
const rub = {type: 'Rubs', ingredients: [{item: 'salt', amount: 2, unit: 'tbsp', grams: 36, gPerMl: 1.2}, {item: 'paprika', amount: 4, unit: 'tbsp', gPerMl: .5}, {item: 'love', amount: null}]};
const p = c.rubParts(rub, 1); a.equal(Math.round(p.ml), 90); a.equal(Math.round(c.rubParts(rub).ml * 4), 270); a.equal(Math.round(c.rubParts(rub, .5).ml), 45); a.deepEqual(p.left, ['love']);
const f = c.fill(p, 180); a.equal(Math.round(f.parts[0].grams), 72); a.equal(Math.round(f.parts[1].grams), 60); a.equal(Math.round(f.parts.reduce((s, x) => s + x.ml, 0)), 180);
a.equal(c.rubParts({type: 'Pork', ingredients: [{item: 'pork rub', amount: 150, unit: 'g', grams: 150, gPerMl: .6, group: 'Rub'}]}), null);
a.equal(c.rubParts({type: 'Pork', ingredients: [{item: 'butter', amount: 150, unit: 'g', grams: 150, gPerMl: .9, group: 'Sauce'}, ...rub.ingredients]}), null);
const H = 3600000, eat = 100 * H; let s = c.schedule([30, 90, 60], eat, 0);
a.deepEqual(s.starts, [eat - 3 * H, eat - 2.5 * H, eat - H]); a.equal(s.ready, eat);
s = c.schedule([30, 90, 60], eat, 60); a.equal(s.starts[0], eat - 4 * H); a.equal(s.ready, eat - H);
s = c.schedule([30, 90, 60], eat, 60, {step: 1, at: eat - 2 * H}); a.equal(s.starts[1], eat - 2 * H); a.equal(s.starts[2], eat - .5 * H); a.equal(s.ready, eat + .5 * H);
const ing = [{item: 'honey', amount: 100, unit: 'g', grams: 100, group: 'Sauce'}, {item: 'water', amount: 50, unit: 'ml', grams: 50, group: 'Sauce'}, {item: 'salt', amount: 1, unit: 'tsp', grams: 6, group: 'Rub'}];
const reply = 'Yes.\n```json\n{"bbq":1,"works":"yes","answer":"ok","changes":[{"do":"change","n":2,"item":"water","amount":300,"unit":"ml"},{"do":"add","item":"vinegar","amount":20,"unit":"ml","grams":20,"group":"sauce"},{"do":"remove","n":3},{"do":"change","n":9,"amount":5}]}\n```';
const got = c.readAnswer(reply), res = c.change(ing, got, 2);        // asked at double size
a.deepEqual(res.ingredients.map(i => [i.item, i.amount, i.group]), [['honey', 100, 'Sauce'], ['water', 150, 'Sauce'], ['vinegar', 10, 'Sauce']]);
a.equal(res.ingredients[1].grams, 150); a.deepEqual(res.diff.map(d => d.kind), ['change', 'add', 'remove']); a.equal(c.amount(res.diff[0].by, 2), '200 ml'); a.equal(ing[1].amount, 50);
a.ok(c.readAnswer(reply.replace(/```(json)?/g, ''))); a.equal(c.readAnswer('Yes it works'), null); a.equal(c.readAnswer('{"bbq":1,"works":"may'), null);
const sec = (name, steps, type = 'Beef') => c.section({name, type, steps: [steps]});
a.equal(sec('Stew', 'Heat the pan until smoking. Add smoked paprika and BBQ sauce.'), 'dinner'); a.equal(sec('Roast', 'Put it under the grill, or bake it.'), 'oven'); a.equal(sec('Steak', 'Cook it on the barbecue.'), 'gas');
a.equal(sec('Ribs', 'Set up for indirect heat with smoking wood.'), 'charcoal'); a.equal(sec('Curry', 'Tip it into the slow cooker.'), 'slow'); a.equal(sec('Ginger beer', 'Bottle it.', 'Other'), 'drinks'); a.equal(sec('Beer can chicken', 'Light the coals.', 'Chicken'), 'charcoal');
a.equal(c.amount({item: 'sweet paprika', amount: 60, unit: 'ml', grams: 33, gPerMl: .55}, 1), '33 g (4 tbsp)'); a.equal(c.amount({item: 'sweet paprika', amount: 60, unit: 'ml', gPerMl: .55}, 2), '66 g');
a.equal(c.amount({item: 'caster sugar', amount: 250, unit: 'ml', grams: 210, gPerMl: .84}, 1), '210 g'); a.equal(c.amount({item: 'maple syrup', amount: 60, unit: 'ml', grams: 81, gPerMl: 1.35}, 1), '60 ml (4 tbsp)'); a.equal(c.amount({item: 'water', amount: 200, unit: 'ml', grams: 200}, 1), '200 ml');
const one = t => { const i = c.ingredient(t); return [i.amount, i.unit, i.item]; };
for (const [t, want] of [['2 tbsp brown sugar', [2, 'tbsp', 'brown sugar']], ['1.5kg pork shoulder', [1.5, 'kg', 'pork shoulder']], ['- 1 1/2 cups of flour', [1.5, 'cup', 'flour']], ['1½ tsp salt', [1.5, 'tsp', 'salt']], ['½ cup water', [.5, 'cup', 'water']], ['salt 1 tsp', [1, 'tsp', 'salt']], ['Brown sugar - 100g', [100, 'g', 'Brown sugar']],
  ['salt', [null, '', 'salt']], ['2 large onions', [2, '', 'large onions']], ['2-3 cloves garlic', [2, 'cloves', 'garlic (up to 3)']], ['2 x 400g cans tomatoes', [800, 'g', 'cans tomatoes']], ['1 lb mince', [454, 'g', 'mince']], ['1 lemon', [1, '', 'lemon']], ['3 garlic cloves', [3, '', 'garlic cloves']], ['Salt and pepper to taste', [null, '', 'Salt and pepper to taste']], ['1/0 cup x', [null, '', '1/0 cup x']], ['500', [null, '', '500']]]) a.deepEqual(one(t), want, t);
const typed = c.ingredients('2 kg beef brisket\n1 L beef stock\n\nRub:\n4 tbsp black pepper\n2 tbsp salt\n1 tsp fresh thyme');
a.deepEqual(typed.map(i => [i.group, i.main]), [['', true], ['', false], ['Rub', false], ['Rub', false], ['Rub', false]]); a.equal(c.rubParts({type: 'Beef', ingredients: typed}).parts.length, 2); a.equal(c.amount(typed[3], 1), '36 g (2 tbsp)'); a.equal(typed[4].grams, null);
a.deepEqual(['45', '45 min', '2 h 30', '2 h', '1.5 hours', '2h30m', '1 day', '6 h 5 min', 'soon', ''].map(c.duration), [45, 45, 150, 120, 90, 150, 1440, 365, null, null]);
a.deepEqual(['Simmer for 20 to 30 minutes.', 'Cook 5 hours, then rest 30 min.', 'Mix well at 120 °C.'].map(c.stepTime), [30, 330, null]); a.deepEqual(c.lines('1. Mix\n2) Cook 2 hours\n\n- 3 eggs go in\n10 minutes later, stir'), ['Mix', 'Cook 2 hours', '3 eggs go in', '10 minutes later, stir']);
a.deepEqual(['Set up the kettle for indirect heat.', 'Bring the charcoal kettle to 135 °C.', 'Kettle BBQ lid on.', 'Pour a full kettle of boiling water in.', 'The kettles'].map(c.noKettle), ['Set up the charcoal BBQ for indirect heat.', 'Bring the charcoal BBQ to 135 °C.', 'Charcoal BBQ lid on.', 'Pour a full kettle of boiling water in.', 'The kettles']);
for (const [t, want] of [['Pulled Pork by Meat Mafia', 'Pulled Pork'], ['All Purpose Rub by Meat Mafia Collective (KETO)', 'All Purpose Rub (KETO)'], ['Mafia Chimichurri', 'Chimichurri'], ['MM – Pork Rub', 'Pork Rub (mild)'], ['Pork Rub by Meat Mafia Collective', 'Pork Rub'], ['Meat Mafia pulled pork', 'Pulled pork'],
  ['Pastrami by Meat Mafia (my version 2)', 'Pastrami (my version 2)'], ['Rub it with Meat Mafia beef rub and rest.', 'Rub it with your favourite beef rub and rest.'], ['Use the Meat Mafia Collective All Purpose Rub.', 'Use your favourite all purpose rub.'], ['Meat Mafia Pork rub, or your favourite pork rub', 'your favourite pork rub'],
  ['pork rub (off the shelf, or Pork Rub by Meat Mafia)', 'your favourite pork rub'], ['lamb rub (suggested: your own or a bought lamb rub, in place of Meat Mafia Lamb Rub)', 'your favourite lamb rub'], ['4 teaspoons Meat Mafia Lamb Rub, Please refer to the recipe', '4 teaspoons your favourite lamb rub'], ['Cut to 5 MM – thin', 'Cut to 5 MM – thin']]) a.equal(c.noBrand(t), want, t);
for (const [t, want] of [['Meat Mafia Beef Rub', 'Beef Rub'], ['The Meat Mafia Collective Pork Rub', 'Pork Rub'], ['Pulled Pork by Meat Mafia', 'Pulled Pork'], ['Pork Rub by Meat Mafia Collective', 'Pork Rub'], ['Pastrami by Meat Mafia (my version)', 'Pastrami (my version)'], ['Ribs with Meat Mafia Rub', 'Ribs with Rub'], ['MM – Pork Rub', 'Pork Rub (mild)'], ['Mafia Chimichurri', 'Chimichurri']]) a.equal(c.noBrand(t, true), want, t);
const spice = (item, grams, group = 'Rub') => ({item, amount: grams, unit: 'g', grams, gPerMl: 1, group}), msgs = r => r.ingredients.map((i, n) => /MSG/.test(i.item) ? [n, i.amount, i.grams, i.group] : 0).filter(Boolean);
const made = c.withMsg({type: 'Pork', ingredients: [spice('salt', 60), spice('pepper', 40), spice('butter', 75, 'Sauce')]});
a.deepEqual(msgs(made), [[2, 1, 5, 'Rub']]); a.equal(msgs(c.withMsg(made)).length, 1);
a.equal(msgs(c.withMsg({...made, ingredients: made.ingredients.filter(i => !/MSG/.test(i.item))})).length, 0);      // taken out, stays out
for (const ing of [[spice('salt', 5), spice('monosodium glutamate, optional', 5)], [spice('beef rub of your choice', 35), spice('pepper', 2)], [spice('flour', 14), spice('sugar', 100)], [spice('salt', 5, 'Sauce'), spice('sugar', 5, 'Sauce')]]) a.equal(c.withMsg({type: 'Beef', ingredients: ing}).ingredients.length, 2);
a.equal(msgs(c.withMsg({type: 'Rubs', typed: true, ingredients: [spice('salt', 5), spice('pepper', 5)]})).length, 0);
const weak = (more, g = 1) => c.withMsg({type: 'Rubs', ingredients: [spice('salt', 100), spice('sugar', 100), {...spice('MSG, optional', g), amount: g / 5, unit: 'tsp'}], ...more});
a.deepEqual(msgs(weak()), [[2, 2, 10, 'Rub']]); a.deepEqual(msgs(weak({}, 5)), [[2, 1, 5, 'Rub']]); for (const m of [{from: 'x'}, {msg: true}, {type: 'Pork'}]) a.equal(msgs(weak(m))[0][2], 1);
const bird = more => ({type: 'Rubs', serves: 6, meatGrams: 4500, cookMin: 90, cookTempC: 180, coreTempC: 75, ingredients: [spice('salt', 5), {...spice('whole chickens', 4500, ''), main: true}, spice('lemon', 50, 'To serve')], steps: ['Combine it.', 'Rub the meat.', 'Cook the chicken.', 'Once cooked, add lemon.'], gaps: {photo: [5, 20, 90, 2], oven: [1]}, versions: {oven: {}}, ...more});
const plain = c.justRub(bird()); a.deepEqual([plain.ingredients.length, plain.steps, plain.gaps, plain.serves, plain.cookMin, plain.versions.oven], [1, ['Combine it.', 'Rub the meat.'], {photo: [5, 20]}, null, null, null]);
for (const m of [{typed: true}, {from: 'x'}, {type: 'Chicken'}]) a.equal(c.justRub(bird(m)).steps.length, 4);
for (const [name, type, want] of [['Brisket', 'Beef', ['Beef', 'Main meals']], ['Pork Rub', 'Rubs', ['Pork', 'Rubs']], ['Steak Marinade', 'Sauces and marinades', ['Beef', 'Sauces and marinades']], ['Plum wine', 'Other', ['No meat', 'Drinks and preserves']], ['Hamburger buns', 'Bread and sweets', ['No meat', 'Baking and sweets']]]) a.deepEqual(Object.values(c.kindOf({name, type, steps: []})), want, name);
// every recipe for food says how many it serves, also with cups and whole things instead of grams
{ const sv = (name, type, text) => { const r = c.withServes({name, type, steps: ['x'], ingredients: c.ingredients(text)}); return [r.serves, r.servesGuess]; };
  const [n, g] = sv('Roast squash and beet salad', 'Sides and salads', '4 cups butternut squash, cubed\n3 cups Brussels sprouts\n2 large beets\n1/2 cup pecans\n1/2 cup olive oil'); a.ok(n >= 6 && n <= 10, n); a.equal(g, true);
  a.deepEqual(sv('Toasties', 'Other', 'bread\ncheese'), [4, true]); a.ok(sv('Dumplings', 'Pork', '400 g minced pork\n300 g minced shrimp\n30 wrappers\n1/2 cup soy sauce')[0] >= 2); a.equal(sv('Beef Rub', 'Rubs', '2 tbsp salt')[0], undefined); a.equal(sv('Beef tallow', 'Other', '3 kg fat')[0], undefined);
  const cup = c.ingredient('4 cups squash'); a.equal(c.amount(cup, 1), '4 cups'); a.equal(c.amount(cup, .25), '1 cup'); }
// The cooking times in a step go with the size of the joint. Resting, the fridge, short jobs and times for a stated weight do not.
for (const [was, now] of [['Cook for 2.5 hours to set the bark.', 'Cook for 5 hours to set the bark.'], ['Spritz at the 1.5 hour and 3 hour marks.', 'Spritz at the 3 hour and 6 hour marks.'], ['Smoke for 45 to 60 minutes at 230 °C.', 'Smoke for 90 to 120 minutes at 230 °C.'], ['Expect around 1 hour 30 minutes.', 'Expect around 3 hours.'], ['Cook for about 1 hour.', 'Cook for about 2 hours.'],
  ...['Rest it for 2 hours.', 'Cover and refrigerate. At least 8 hours is preferred.', 'Cook for 30 minutes.', 'It takes about 1.5 hours for a leg over 2 kg.', 'Cook to 97 °C.', 'Spritz every 1.5 hours while it cooks.', 'Vent after 1 hour.'].map(x => [x, x])]) a.equal(c.retime(was, 2), now);
a.equal(c.retime('Cook for 4 hours.', 1), 'Cook for 4 hours.');
for (const [steps, on] of [[['Heat a frying pan.', 'Fry the dumplings.'], true], [['Simmer it in a pot.'], true], [['Brown in a pan.', 'Put it in the oven.'], false], [['Smoke it over charcoal.'], false], [['Toss it together.'], false]]) a.equal(c.onStove({name: 'Dinner', type: 'Pork', steps}), on, steps[0]);
{ const L = (prepMin, cookMin, steps = 5, type = 'Beef') => c.levelOf({name: 'X', type, prepMin, cookMin, ingredients: [{item: 'a'}], steps: Array(steps).fill('Mix.')}); a.deepEqual([L(10, 50), L(20, 60), L(null, null), L(30, 600), L(5, 10, 18), L(5, 5, 3, 'Rubs')], ['Quick meals', 'Easy meals', 'Easy meals', 'More time or steps', 'More time or steps', '']); }
console.log('calc ok');

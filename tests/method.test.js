// A method written without the AI: every line is something to do, every ingredient is used, meat reaches a safe temperature, and risky things are left alone.
const a = require('assert'), {methodFor} = require('../www/method.js'), S = require('../www/sort.js');
const plan = (name, ing) => methodFor(name, ing.join('\n')), text = (...x) => plan(...x).steps.join('\n');
const DISHES = [
  ['Creamy garlic chicken', ['500 g chicken thighs', '1 onion, diced', '4 garlic cloves', '1 cup cream', '1/2 cup chicken stock', '1 tsp paprika', '50 g parmesan', '300 g pasta'], 74, /chicken|onion|garlic|cream|stock|paprika|parmesan|pasta/g, 8],
  ['Spaghetti bolognese', ['500 g beef mince', '1 onion', '2 carrots', '400 g tinned tomatoes', '1 tsp oregano', '300 g spaghetti'], 74, /mince|onion|carrots|tomatoes|oregano|spaghetti/g, 6],
  ['Beef burgers', ['500 g beef mince', '1 egg', '1 tsp garlic powder', '4 burger buns', 'lettuce', '2 tomatoes', 'mayonnaise'], 74, /mince|egg|garlic powder|buns|lettuce|tomatoes|mayonnaise/g, 7],
  ['Chicken stir fry', ['500 g chicken breast', '1 broccoli', '2 tbsp soy sauce', '2 cups rice'], 74, /chicken|broccoli|soy sauce|rice/g, 4],
  ['Pulled pork', ['2.5 kg pork shoulder', '2 tbsp brown sugar', '1 tbsp salt', '1 cup apple juice', '8 buns'], 95, /pork|sugar|salt|apple juice|buns/g, 5],
  ['Lamb chops', ['8 lamb chops', '1 tbsp rosemary', '2 garlic cloves'], 63, /lamb chops|rosemary|garlic/g, 3],
  ['Roast chicken', ['1.6 kg whole chicken', '4 potatoes', '1 tsp thyme'], 74, /chicken|potatoes|thyme/g, 3],
  ['Pumpkin soup', ['1 kg pumpkin', '1 onion', '1 l vegetable stock', '1/2 cup cream'], null, /pumpkin|onion|stock|cream/g, 4],
  ['Banana muffins', ['2 cups flour', '1 cup sugar', '2 tsp baking powder', '2 eggs', '3 bananas', '100 g butter'], null, /flour|sugar|baking powder|eggs|bananas|butter/g, 6],
  ['Greek salad', ['1 cucumber', '4 tomatoes', '100 g feta', '3 tbsp olive oil'], null, /cucumber|tomatoes|feta|olive oil/g, 4]];
for (const [name, ing, core, re, n] of DISHES) {
  const p = plan(name, ing), t = p.steps.join('\n').toLowerCase(); a.ok(p.steps.every(S.acts), name + '\n' + p.steps.filter(s => !S.acts(s))); a.equal(p.core, core, name); a.equal(new Set(t.match(re)).size, n, name + '\n' + t);
  if (core) a.ok(t.includes(core + ' \u00b0c'), name); a.doesNotMatch(t, /undefined|null|nan\b|  |the the/);
}
a.match(text('Chicken tacos', ['Marinade:', '2 tbsp lime juice', '1 tsp cumin', 'Chicken:', '600 g chicken thighs', '8 tortillas']), /for the marinade[^]*fridge[^]*74[^]*tortillas/);
a.match(text('Steamed mussels', ['1 kg mussels', '1 cup white wine', '3 garlic cloves']), /shells open/); a.match(text('Smoked chicken breasts', ['4 chicken breasts', '1 tsp salt', '2 chunks manuka wood']), /add the wood to the hot charcoal/i); a.doesNotMatch(text('Smoked chicken breasts', ['4 chicken breasts', '1 tsp salt', '2 chunks manuka wood', '1 roll foil']), /foil|the manuka/);
a.match(text('Lemon chicken marinade', ['2 tbsp oil', '1 lemon']), /^Mix everything together in a bowl/);
// there is always something to bubble, and it goes in before the bubbling
for (const [n, i, wet] of [['Creamy shrimp', ['200 g shrimp', '1 tbsp butter', '1 onion', '2 tbsp tomato paste', '100 ml evaporated milk', '100 g cottage cheese', '1 slice sourdough bread'], /evaporated milk/], ['Tuscan salmon', ['2 salmon fillets', '100 g spinach', '1/2 cup cream', '2 tbsp tomato paste'], /cream/], ['Seafood chowder', ['300 g fish', '2 potatoes', '1 onion', '2 cups milk'], /milk/], ['Beef curry', ['500 g beef', '1 onion', '1/2 cup yoghurt', '1 cup water'], /water/], ['Chicken curry', ['500 g chicken breast', '3 tbsp curry paste', '1/2 cup yoghurt'], /a cup of water/]]) {
  const p = plan(n, i).steps, b = p.findIndex(s => /bubble/.test(s)); a.ok(b > 0, n); a.ok(p.slice(0, b).some(s => /^Add/.test(s) && wet.test(s)), n + '\n' + p.join('\n')); }
a.match(text('Creamy shrimp', ['200 g shrimp', '1 onion', '2 tbsp tomato paste', '100 ml evaporated milk', '100 g cottage cheese']), /tomato paste, and cook for 1 minute[^]*Stir in the cottage cheese/);
a.equal(S.type('Creamy shrimp on sourdough', '200 g shrimp\n1 slice sourdough bread'), 'Seafood'); a.equal(S.type('Bacon sourdough', '4 rashers bacon\n2 slices bread'), 'Pork'); a.equal(S.type('Sourdough', '500 g flour\n1 cup starter'), 'Bread and sweets');
// left for the AI, or for whoever added it
for (const [n, i] of [['Pastrami', ['2 kg brisket', '1 tsp prague powder']], ['Plum jam', ['1 kg plums', '1 kg sugar']], ['Pork dumplings', ['500 g pork mince', '40 wrappers']], ['Steak pie', ['500 g beef', '2 sheets pastry']], ['Mystery', ['1 tin condensed milk', '400 g chocolate']], ['Steak', ['1 steak']]]) a.equal(plan(n, i), null, n);
// every cut is cooked the way that cut is cooked, and what goes with it is used at the right time
const way = (n, i) => { const m = plan(n, i); a(m, n); return {...m, text: m.steps.join('\n')}; }, both = [['4 lamb shanks', '1 onion', '500 ml beef stock', '250 ml red wine']];
{ let m = way('Smoked pulled pork', ['3 kg pork shoulder', '3 tbsp pork rub', '100 ml low salt chicken stock', '100 ml beer', '2 chunks cherry wood']); a.match(m.text, /Coat the pork shoulder all over in the pork rub/); a(!/all over in.*stock/.test(m.text)); a.match(m.text, /foil tray and add the low salt chicken stock and the beer/); a.equal(m.heat, 135); a.equal(m.core, 95); a.equal(m.text.match(/wood to the hot charcoal/g).length, 1); a(m.steps.findIndex(x => /^Trim/.test(x)) < m.steps.findIndex(x => /^Coat/.test(x)));
  m = way('Hot and fast brisket', ['5 kg brisket', '100 g beef rub']); a.equal(m.heat, 175); a(m.cook < way('Low and slow brisket', ['5 kg brisket', '100 g beef rub']).cook);
  m = way('Pork roast with crackling', ['2 kg pork shoulder, rolled', '1 tbsp salt', '1 tbsp oil']); a.match(m.text, /Score the skin/); a(m.core >= 71); a(!/Pull it apart/.test(m.text));
  m = way('Chicken burgers', ['4 chicken breast fillets', '4 burger buns', '4 tbsp mayonnaise']); a(!/Cook.*buns/.test(m.text)); a.match(m.text, /together in the burger buns/);
  m = way('Corned beef', ['1.5 kg corned silverside', '1 onion', '2 tbsp vinegar']); a.match(m.text, /Cover it with cold water/);
  m = way('Lamb shanks in red wine', both[0]); a.match(m.text, /Cover it tightly/); a.equal(plan('Plum wine', ['2 kg plums', '1 kg sugar', '1 tsp yeast']), null);
  m = way('Steak with mushroom sauce', ['2 scotch fillet steaks', '200 g mushrooms', '200 ml cream', '1 tbsp butter']); a.match(m.text, /3 to 5 minutes on each side/); a.match(m.text, /pour the sauce over/);
  m = way('Smoked salmon fillet', ['1 kg salmon fillet', '2 tbsp brown sugar', '1 tbsp salt', '2 chunks manuka wood']); a.match(m.text, /flakes easily/); a(!/a pan/.test(m.text));
  m = way('Chicken souvla', ['2 kg chicken thighs', '5 tbsp yoghurt', '3 tbsp lemon juice', '1 tsp oregano', '1 tsp salt']); a.match(m.text, /onto skewers/); a.match(m.text, /at least 74/); a.equal(m.text.match(/leave in the fridge/g).length, 1);
  m = way('Lamb koftas', ['500 g lamb mince', '1 onion', '1 tsp cumin', '4 pita breads']); a.match(m.text, /onto skewers/); a.match(m.text, /74 \u00b0C/);
  m = way('Pulled pork rotis', ['8 rotis', '700 g leftover pulled pork', '2 spring onions', '60 ml hoisin sauce']); a.match(m.text, /hot all the way through, at least 74/);
  m = way('Sticky pork ribs', ['2 racks pork ribs', '3 tbsp pork rub', 'Glaze:', '100 ml bbq sauce']); a.match(m.text, /Wrap the ribs tightly/); a.match(m.text, /Brush the barbecue sauce/); }
// whatever it writes, chicken and mince are never left under 74
for (const [n, i] of [['Smoked chicken breasts', ['1 kg chicken breasts', '1 tsp salt']], ['Chicken nibbles', ['1 kg chicken nibbles', '2 tbsp chicken rub']], ['Roast chicken', ['1.6 kg whole chicken', '1 tsp salt']], ['Turkey', ['5 kg whole turkey', '100 g butter']], ['Jerk chicken on charcoal', ['1.6 kg whole chicken', '2 tbsp jerk seasoning']], ['Beef burgers', ['500 g beef mince', '4 buns']]]) a(way(n, i).core >= 74, n);
{ const m = way('Korean fried chicken', ['600 g chicken thighs', '20 g plain flour', '30 g whey protein', '30 g corn flakes', '1 egg', '45 ml soy sauce', '1 tbsp sesame seeds']); a.match(m.text, /coat well in the plain flour, the whey protein and the corn flakes/); a(!/Cook the corn flakes/.test(m.text)); }
console.log('method ok');

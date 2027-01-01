// Ways people write recipes. Each one either keeps its ingredients, or is noticed, so that the AI can sort it out. None may slip through.
'use strict';
const a = require('assert'), S = require('../www/sort.js'), C = require('../www/calc.js');
const T = {
 sentence: ['Fried chicken 🍗\nButtermilk, egg, pickle juice, hot sauce, garlic powder, onion powder, MSG. Marinate thighs + drumsticks.\nMayo, sour cream, lemon juice + zest, honey, dill. Mix and chill.\nFry at 175C for 12 min.', 12],
 inline: ['Garlic butter steak bites\nIngredients: 500g rump steak, 50g butter, 4 cloves garlic, 1 tbsp parsley, salt and pepper\nMethod: Cut the steak. Sear in a hot pan for 2 min. Add butter and garlic. Toss and serve.', 5],
 emoji: ['HONEY GARLIC WINGS 🔥\n\n🍗 1kg chicken wings\n🍯 3 tbsp honey\n🧄 4 cloves garlic\n🧂 1 tsp salt\n\n1️⃣ Season the wings\n2️⃣ Bake at 200C for 40 mins\n3️⃣ Toss in honey and garlic', 4],
 after: ['Creamy pasta\nYou will need\nPasta - 250g\nCream - 200ml\nParmesan - 50g\nBacon - 4 rashers\nHow to\nBoil the pasta. Fry the bacon. Mix it all together.', 4],
 noamount: ['Easy Tacos\nIngredients\nBeef mince\nTaco shells\nLettuce\nTomato\nCheese\nSour cream\nDirections\nBrown the mince.\nFill the shells.', 6],
 nohead: ['Banana bread\n3 ripe bananas\n75g melted butter\n1/2 tsp baking soda\n150g sugar\n1 egg\n200g flour\nMash the bananas and mix in the butter.\nAdd the rest.\nBake at 175C for 50 minutes.', 6],
 stepsfirst: ['Smash burgers. Divide the mince into balls. Smash them in a hot pan for 2 minutes a side.\nAdd cheese and serve in buns.\n\nIngredients:\n500g beef mince\n4 slices cheese\n4 burger buns\nPickles', 4],
 oneline: ['Slow cooker pulled beef! 2kg beef chuck, 1 cup beef stock, 2 tbsp brown sugar, 1 tbsp paprika, 1 tsp cumin, 1 onion. Put everything in the slow cooker on low for 8 hours then shred. #beef #slowcooker', 6],
 dots: ['Chimichurri • 1 cup parsley • 4 cloves garlic • 2 tbsp oregano • 1/2 cup olive oil • 2 tbsp red wine vinegar • Blend it all together and rest for 20 minutes', 5],
 plusses: ['Dinner idea: chicken thighs + coconut milk + red curry paste + fish sauce + lime + basil. Simmer 25 min and serve on rice.', 6],
 ocr: ['Seafood Boil (2 people\nIx Mild Chorizo 4k - 500g Peeled Prawns 4.\nWhole Eggs - 8x Baby Potatos -10× Button Mushrooms lx Lemon Ix whole Corn Perce (Cut in half) Ix Large Onion (Quartered) In Cajun Seasoning (Mis Rogers Brand) Jartic Paprika Cayenne Pepper Salt NB: Additional Seafood like.\nMussels, Crab, Crawfish car be added but are excess 100g Butter', 10],
 mixed: ['Lamb koftas\n500g lamb mince\n1 onion\nFor the yoghurt sauce mix Greek yoghurt, mint, lemon, garlic, cucumber and salt.\nSpices: cumin, coriander, paprika, chilli, salt.\nShape onto skewers and grill for 10 minutes.', 8],
 woven: ['Mac and cheese. Melt 50g butter in a pot, whisk in 50g flour, then slowly add 600ml milk. Stir in 300g grated cheddar and 1 tsp mustard. Mix with 400g cooked macaroni, top with breadcrumbs and bake at 200C for 20 min.', 6],
 aigemma: ['Buttermilk, Egg, Pickle Juice, Hot Sauce\nServes: \nPrep time: \nCook time: \n\nIngredients\nButtermilk\nEgg\nPickle Juice\nHot Sauce\n\nMethod\n1. Marinate thighs + drumsticks.\n\nSauce:\nMayo\nSour Cream\nHoney\nDill\n\nMethod\n1. Mix and chill in the fridge.', 8],
};
for (const [k, [t, want]] of Object.entries(T)) { const x = S.sort(t), n = C.ingredients(x.ing).length; a.ok(n >= want * .8 || S.lost(x.ing, x.steps, t, x.left), `${k} lost its ingredients`); }
for (const k of ['inline', 'emoji', 'after', 'noamount', 'nohead', 'dots']) { const x = S.sort(T[k][0]); a.ok(!S.lost(x.ing, x.steps, T[k][0], x.left), k + ' was fine'); }
a.ok(!S.lost('500 g mince\n1 onion', 'Brown the mince.\nServe with guacamole, salsa and sour cream.')); a.ok(!S.lost('1 kg pork', 'Trim cartilage, veins and fat.\nCook it.')); a.ok(S.lost('', 'Toast it.')); a.ok(!S.lost('2 eggs', ''));
a.equal(C.ingredients(S.listed(T.sentence[0]).ing).length, 12);
for (const t of ['Serves: [unclear]', 'Serves 4', 'Prep time: 10 min', 'Method', '[unclear]', 'Cook time: unknown', 'Steps: [not shown]']) a.ok(S.scrap(t), t);
for (const t of ['Serve.', 'Serve hot', 'Bake 20 min', 'Simmer', 'Mix the sauce', 'Steam for 8 min', 'Note: rest it well', 'Cook the dumplings', 'Add [unclear] soy sauce']) a.ok(!S.scrap(t), t);
a.equal(S.type('Korean Spicy Sweet Chicken Marinade', '500 g chicken breast\n2 tbsp gochujang'), 'Sauces and marinades');
const korean = ['Trim and cut the chicken breast and thighs into bite-size pieces.', 'Mince the garlic cloves and grate the ginger.', 'In a bowl combine gochujang, honey and soy sauce to make the marinade.', 'Add the chicken pieces to the bowl and toss to coat evenly.', 'Cover and refrigerate the marinated chicken for at least 30 minutes.', 'Preheat the oven to 200 °C.', 'Bake until the chicken is cooked through, about 20 minutes.', 'Serve warm.'], king = '500 g chicken breast + thighs\n2 tbsp gochujang\n1 tbsp honey\n1 tbsp soy sauce\n2 garlic cloves\n2 tsp ginger';
a.deepEqual(S.onlyMaking('Korean Chicken Marinade', king, korean), [korean[1], korean[2], 'Coat the meat in it, cover, and leave in the fridge for at least 30 minutes.']); a.deepEqual(S.onlyMaking('Korean Chicken', king, korean), korean);
const satay = ['Whisk the peanut butter and coconut milk.', 'Simmer for 5 minutes until thick.']; a.deepEqual(S.onlyMaking('Satay sauce', '100 g peanut butter\n1 cup coconut milk', satay), satay);
for (const n of ['Meatballs and tomato sauce', 'Steak & pepper sauce', 'French dip', 'Korean chicken', 'Pasta and meat sauce']) a.equal(S.makes(n), '', n);
for (const n of ['Garlic and herb marinade', 'Steak and chicken marinade', 'Peri peri sauce recipe', 'Salsa', 'Marinade for lamb']) a.ok(S.makes(n), n);
const ragu = ['Brown the beef mince.', 'Add the tomatoes and simmer for an hour.']; a.deepEqual(S.onlyMaking('Bolognese sauce', '500 g beef mince\n2 cans tomatoes', ragu), ragu);      // the meat is part of this one
const pep = ['Fry the steak.', 'Melt the butter and soften the shallot.', 'Add the cream and cook until the sauce coats a spoon.', 'Serve over the steak.']; a.deepEqual(S.onlyMaking('Pepper sauce', '2 steaks\n20 g butter\n1 shallot\n1 cup cream', pep), pep.slice(1, 3));
a.equal(S.enoughFor('Korean Chicken Marinade', king), 'Written for 500 g chicken breast + thighs.'); a.equal(S.enoughFor('Korean chicken', king), ''); a.equal(S.enoughFor('Satay sauce', '100 g peanut butter'), '');
// short forms and American names
for (const [t, want] of [['3 tbsp EVOO', '3 tbsp extra virgin olive oil'], ['1/2 stick butter', '57 g butter'], ['2 sticks of unsalted butter', '226 g unsalted butter'], ['1 cup AP flour', '1 cup plain flour'], ['1 tsp cornstarch', '1 tsp cornflour'], ['Cilantro', 'Coriander'], ['2 red bell peppers', '2 red capsicums'], ['500 g ground beef', '500 g beef mince'], ['S&P', 'salt and pepper'], ['1 tsp ground coriander', '1 tsp ground coriander'], ['1 tsp MSG', '1 tsp MSG'], ['Serve w/ rice', 'Serve with rice'], ['1 cinnamon stick', '1 cinnamon stick'], ['OJ', 'orange juice']]) a.equal(C.spell(t), want);
a.deepEqual(C.shorts('3 tbsp EVOO\n1 tsp MSG\n1 cup BBQ sauce\n2 tbsp TVP\nSALT AND PEPPER TO TASTE'), ['EVOO', 'TVP']);
// how much meat a marinade is for
const oil = '3 tbsp extra virgin olive oil\n1 lemon\n3 garlic cloves\n1 1/2 tsp dried oregano\n1 tsp dried basil\n2 tsp fresh rosemary';
a.deepEqual(S.meatFor('Tuscan chicken marinade', oil), {grams: 500, text: '500 g of chicken', guess: true}); a.deepEqual(S.meatFor('Tuscan marinade', oil, 'Great for 1kg chicken thighs'), {grams: 1000, text: '1 kg of chicken thighs', guess: false});
a.equal(S.meatFor('Lamb marinade', '2 lb lamb leg\n1 cup yoghurt').text, '900 g of lamb leg'); a.equal(S.meatFor('Beef rub', '2 tbsp salt'), null); a.equal(S.meatFor('Beef rub', '2 tbsp salt', 'enough for 2kg brisket').text, '2 kg of brisket'); a.equal(S.meatFor('Tuscan chicken', oil), null); a.equal(S.meatFor('Pepper sauce', '1 cup cream\n500 g steak'), null);
// a name made without the AI
for (const [ing, words, want] of [['Marinade:\n2 tbsp gochujang\n1 tbsp honey\n500 g chicken thighs', '', 'Korean chicken marinade'], ['3 tbsp EVOO\n1 lemon\n3 garlic cloves\n2 tsp fresh rosemary\nSalt', 'Chicken marinade', 'Lemon and rosemary chicken marinade'], ['500 g beef mince\n200 g mushrooms\n1 cup cream\nSalt', '', 'Beef mince with mushrooms and cream'], ['2 cups flour\n1 cup sugar\n200 g dark chocolate\n2 bananas', '', 'Dark chocolate and bananas'], ['Dressing:\n2 tbsp honey\n1 tbsp wholegrain mustard\n100 ml olive oil', '', 'Honey and wholegrain mustard dressing'], ['', '', '']]) a.equal(S.nameFor(ing, words), want);
a.equal(S.mixOnly('Lemon chicken marinade').length, 2); a.equal(S.mixOnly('Beef mince with cream').length, 0); a.ok(S.mixOnly('Beef rub').every(S.acts));
// every line in steps.txt, as people and posts write them: add any new one that is taken the wrong way
{ const [no, yes] = require('fs').readFileSync(__dirname + '/steps.txt', 'utf8').split('\n\nA step:\n'); for (const t of no.split('\n').slice(1)) a.ok(!S.acts(t), 'not a step: ' + t); for (const t of yes.trim().split('\n')) a.ok(S.acts(t) && !S.onlyFood(t), 'a step: ' + t); }
// a step says what to do; food on its own is an ingredient
for (const t of ['Salt + pepper.', 'Salt & pepper to taste', '2 tbsp honey', 'Minced garlic, grated ginger', 'Juice of 1 lemon', 'Toasted sesame oil', 'Fresh parsley for garnish', '1 kg beef mince']) a.ok(S.onlyFood(t) && !S.acts(t), t);
for (const t of ['Butter the bread.', 'Salt the steak', 'Fry onions', 'Chill', 'Mix', 'Season chicken', 'Onions and garlic in the pan', '180C for 1 hour', 'Dry rub the brisket', 'Zest the lemon', 'Salt both sides', 'Decorate with melted chocolate.']) a.ok(S.acts(t) && !S.onlyFood(t), t);
for (const t of ['Delicious!', 'Enjoy!', 'My nan\u2019s favourite']) a.ok(!S.acts(t) && !S.onlyFood(t), t);
a.deepEqual(S.settle('1 tsp cumin\n2 tsp paprika', 'Salt + pepper.'), {ing: '1 tsp cumin\n2 tsp paprika\nSalt + pepper', steps: '', moved: 1, add: ['Salt + pepper']});
a.equal(S.settle('1 tsp cumin\n2 tsp paprika\n1 cup milk', 'Salt, pepper, oil.').ing, '1 tsp cumin\n2 tsp paprika\n1 cup milk\nSalt\npepper\noil');
a.equal(S.settle('1 tsp cumin', 'Mix the cumin in.\nSalt + pepper.\nServe.').steps, 'Mix the cumin in.\nServe.');
for (const t of ['Whisk together:\n2 eggs\n50 g cream\nBake it.', 'Mix it.\nChocolate Ganache Frosting\nBeat it.', 'Rub pork\nSmoke for 5 hours']) a.equal(S.settle('1 kg pork\n1 egg', t).moved, 0, t);
a.equal(S.makes('Chicken in black bean sauce'), ''); a.equal(S.makes('Steak with pepper sauce'), ''); a.equal(S.makes('Marinade for chicken'), 'marinade');
a.ok(!/oven/i.test(S.titles({name: 'Korean chicken', type: 'Chicken', ingredients: C.ingredients(king)}, korean.slice(1))?.[0] || ''));
// a bare list under its heading, even when a food starts with a cooking word. Real steps still go to the steps
const bare = ['top sirloin steak', 'high-protein pasta', 'cottage cheese', 'roast beef', 'smoked paprika', 'baking powder', 'garlic', 'red pepper flakes'];
for (const h of ['Ingredients\n', 'Creamy steak pasta\n\nIngredients\n']) { const x = S.sort(h + bare.join('\n')); a.equal(x.ing, bare.join('\n')); a.equal(x.steps, ''); }
for (const b of bare) { const l = [b, ...bare.filter(x => x !== b)]; a.equal(S.sort('Ingredients\n' + l.join('\n')).ing.split('\n').length, 8, b); }
{ const x = S.sort('Steak\nIngredients\n500 g steak\n1 onion\nChop the onion\nCook the steak in a hot pan'); a.equal(x.ing.split('\n').length, 2); a.match(x.steps, /Chop the onion/); }
{ const x = S.sort('TOP SIRLOIN STEAK\nIngredients\nTOP SIRLOIN STEAK\nCOTTAGE CHEESE\nBBQ SAUCE\nMSG\nGARLIC'); a.equal(x.name, ''); a.equal(x.ing, 'top sirloin steak\ncottage cheese\nBBQ sauce\nMSG\ngarlic'); }
console.log('layouts ok');

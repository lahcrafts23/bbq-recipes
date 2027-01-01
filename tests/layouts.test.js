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
a.equal(S.type('Korean Spicy Sweet Chicken Marinade', '500 g chicken breast\n2 tbsp gochujang'), 'Chicken'); a.equal(S.type('Chicken Marinade', '100 ml soy sauce\n2 tbsp honey'), 'Sauces and marinades'); a.equal(S.type('BBQ rib glaze', '1 cup ketchup'), 'Sauces and marinades');
console.log('layouts ok');

const K = require('../www/kitchen.js'), a = require('assert');
let n = 0; const id = () => 'x' + ++n, i = (item, amount, unit, more = {}) => ({item, amount, unit, grams: null, ...more});
// shopping: the same thing from two recipes becomes one line, at the size being made
let l = K.addTo([], [K.toBuy(i('Himalayan pink salt', 10, 'g', {grams: 10}), 2), K.toBuy(i('lemon', 1, ''), 1), K.toBuy(i('garlic cloves', 4, ''), 1), K.toBuy(i('hot water', 1, 'l'), 1)], 'A', id);
a.equal(l.length, 3); l = K.addTo(l, [K.toBuy(i('salt, to taste', 5, 'g', {grams: 5}), 1), K.toBuy(i('fresh lemons', 1.5, ''), 1), K.toBuy(i('garlic', 2, 'cloves'), 1)], 'B', id);
a.deepEqual(l.map(K.line), ['25 g salt', '3 lemons', '6 cloves garlic']); a.deepEqual(l[0].from, ['A', 'B']);
l[0].done = true; a.equal(K.addTo(l, [K.toBuy(i('salt', 5, 'g'), 1)], 'C', id).length, 4);      // already bought, so it goes on again
a.equal(K.aisle('paper towels'), null); a.equal(K.aisle('garlic powder'), 'Herbs, spices and rubs'); a.equal(K.aisle('chicken stock'), 'Pantry'); a.equal(K.aisle('milk'), 'Fridge and freezer');
// what can I make
a.ok(K.covers('chicken', i('chicken breasts', 1, '', {main: true}))); a.ok(!K.covers('chicken', i('chicken stock', 1, ''))); a.ok(K.covers('lemon', i('lemon juice', 1, ''))); a.ok(!K.covers('garlic', i('garlic powder', 1, '')));
const m = K.match({ingredients: [i('beef brisket', 4, 'kg', {main: true}), i('salt', 1, 'g'), i('beef rub', 1, 'g'), i('wood chunks', 2, '')]}, ['brisket'], true); a.equal(m.got, 1); a.deepEqual(m.missing.map(x => x.item), ['beef rub']); a.ok(m.meat);
// a meal: everything finishes together, less the dish that should be ready early
const M = 60000, t = K.timeline([{steps: ['a', 'b'], gaps: [30, 60]}, {steps: ['c'], gaps: [20], before: 10}], 1000 * M, 0);
a.deepEqual(t.map(x => [x.text, x.at / M]), [['a', 910], ['b', 940], ['c', 970]]);
// charcoal
a.deepEqual(K.charcoal('mid', 1).total, [36, 40]); a.deepEqual(K.charcoal('mid', 3).total, [64, 68]); a.equal(K.charcoal('snake', 5).circle, 'half'); a.ok(K.charcoal('snake', 14).refill); a.ok(K.charcoal('direct', 1).relight);
console.log('kitchen ok');

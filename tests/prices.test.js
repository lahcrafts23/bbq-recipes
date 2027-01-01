// What a list costs at each shop: the sums.
const P = require('../www/prices.js'), a = require('assert'), at = 1;
// one name for the same thing, however it is written
for (const [t, want] of Object.entries({'cows milk feta': 'feta', 'natural full cream yoghurt': 'yoghurt', 'wooden skewers or toothpicks': 'skewers', 'Maggi Seasoning': 'Maggi seasoning', 'cherry wood chunks': 'smoking wood', 'plain flour': 'flour', cornflour: 'cornflour', 'apple cider vinegar': 'cider vinegar', 'peanut butter': 'peanut butter', butternutsquash: 'butternut', 'garlic powder': 'garlic powder', 'dark soy sauce': 'soy sauce', 'whole point end brisket': 'beef brisket', '2 kg potatoes': 'potatoes', 'whole chicken': 'whole chicken', 'chicken stock': 'chicken stock', 'rice wine vinegar': 'rice vinegar', 'pork butt / shoulder': 'pork shoulder', 'beef short ribs': 'beef short ribs', milk: 'milk', eggs: 'eggs'})) a.equal(P.nameOf(t), want, t);
a.deepEqual(P.sizeOf('1.5 kg'), {q: 1500, u: 'g'}); a.deepEqual(P.sizeOf('2L'), {q: 2000, u: 'ml'}); a.deepEqual(P.sizeOf('12 pack'), {q: 12, u: 'n'}); a.equal(P.sizeOf('x'), null);
// whole packs for most things, by weight for meat
const near = (x, y) => a.ok(Math.abs(x - y) < .01, x + ' is not ' + y);
near(P.cost({g: 1600}, 'flour', {p: 2, q: 1500, u: 'g'}), 4); near(P.cost({g: 20}, 'flour', {p: 2, q: 1500, u: 'g'}), 2); near(P.cost({g: 2500}, 'beef brisket', {p: 20, q: 1000, u: 'g'}), 50);
near(P.cost({n: 3, unit: ''}, 'lemons', {p: 5, q: 1000, u: 'g'}), 1.8); near(P.cost({n: 14, unit: ''}, 'eggs', {p: 9, q: 12, u: 'n'}), 18); near(P.cost({n: 4, unit: 'clove'}, 'garlic', {p: 2, q: 10, u: 'n'}), 2); near(P.cost({n: 2, unit: 'bunch'}, 'fresh herbs', {p: 3.5, q: 1, u: 'n'}), 3.5);
const thing = (id, name, more) => ({id, name, key: name, from: [], ...more}), list = [thing(1, 'flour', {g: 500}), thing(2, 'butter', {g: 250}), thing(3, 'beef short ribs', {g: 2000}), thing(4, 'widget', {n: 1}), {id: 5, text: '2 kg potatoes', from: []}, thing(6, 'milk', {ml: 500, done: true})];
let c = P.compare(list); a.equal(c.real, false); a.equal(c.cheapest, ''); a.deepEqual(c.away.map(r => r.where), ['A butcher']); a.equal(c.unknown.length, 1); a.equal(c.shops[0].items, 3); near(c.shops[0].total, 2.5 + 9 + 6); a.ok(c.rows.every(r => !r.best));
// a real price takes over, and makes a better guess for the others
const book = {flour: {pns: {p: 2, q: 1500, u: 'g', at}, nw: {p: 4, q: 1500, u: 'g', at}}, butter: {pns: {p: 8, q: 500, u: 'g', at}}}; c = P.compare(list, {book}); a.equal(c.rows[0].best, 'pns'); near(c.rows[1].at.ww.cost, 8 * 1.06); a.equal(c.rows[1].at.ww.real, false);
c = P.compare(list.slice(0, 2), {book: {...book, butter: {pns: {p: 8, q: 500, u: 'g', at}, nw: {p: 9, q: 500, u: 'g', at}}}}); a.equal(c.cheapest, 'pns');
c = P.compare(list.slice(0, 1), {no: {flour: {nw: true}}}); a.deepEqual(c.shops[2].missing.map(r => r.c), ['flour']); c = P.compare(list.slice(2, 3), {place: {'beef short ribs': P.SUPER}}); a.equal(c.away.length, 0); near(c.shops[0].total, 52);
c = P.compare(list.slice(0, 1), {place: {flour: 'A butcher'}}); a.equal(c.away[0].where, 'A butcher');
// shared prices: the newest wins, and silly ones are ignored
const m = P.merge({flour: {pns: {p: 2, q: 1500, u: 'g', at: 5}}}, [{name: 'flour', shop: 'pns', p: 3, q: 1500, u: 'g', at: 4}, {name: 'flour', shop: 'ww', p: 3, q: 1500, u: 'g', at: 9}, {name: 'butter', shop: 'ww', p: 900, q: 500, u: 'g', at: 9}, {name: 'rude words', shop: 'ww', p: 1, q: 1, u: 'n', at: 9}]); a.equal(m.flour.pns.p, 2); a.equal(m.flour.ww.p, 3); a.ok(!m.butter && !m['rude words']);
// a receipt
const r = P.receipt("PAK'nSAVE Albany\nplain flour | 2.49 | 1.5 kg | 1\nbutter | 17.98 | 500 g | 2\nbeef brisket | $92.00 | 5 kg | 1\nlemons | 1.20 | | 1\nTOTAL"); a.equal(r.shop, 'pns'); a.deepEqual(r.items.map(x => [x.c, x.p, x.q, x.u]), [['flour', 2.49, 1500, 'g'], ['butter', 8.99, 500, 'g'], ['beef brisket', 92, 5000, 'g'], ['lemons', 1.2, 1000, 'g']]); a.equal(P.receipt('Countdown\nmilk | 5 | 2 L | 1').shop, 'ww'); a.deepEqual(P.receipt('NO RECEIPT').items, []);
a.deepEqual(P.tidy('prices', {flour: {pns: {p: 2, q: 1500, u: 'g', at: 5}, zz: 1}, x: 3}), {flour: {pns: {p: 2, q: 1500, u: 'g', at: 5}}}); a.equal(P.tidy('prices', null), null);
console.log('prices ok');
